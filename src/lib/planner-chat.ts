/**
 * Planner chat: turn free text into draft tasks or planner intents, and build replies.
 * Scheduling itself always goes through useAIScheduler (daily limits, category hours, calendar events).
 */

import { PLANNER_ANALYSIS_CONFIG, PLANNER_CHAT_CONFIG, PLANNER_PROJECT_CONFIG, PLANNER_THOUGHTS_CONFIG, type PlannerProjectKind } from './ai-config';
import {
  DAYS_IN_WEEK,
  DEFAULT_PROJECT_ID,
  END_OF_DAY_HOUR,
  END_OF_DAY_MILLISECOND,
  END_OF_DAY_MINUTE,
  END_OF_DAY_SECOND,
  MINUTES_PER_HOUR,
  RECURRENCE_NONE_CONFIG,
  TWO_WEEKS_DAYS,
} from './business-constants';
import { estimateTaskHours } from './daily-hours-utils';
import { COLOR_POP_NEUTRAL } from './color-theme';
import { tagShade } from './tag-shades';
import { DEFAULT_CREATED_BY, DEFAULT_TASK_PRIORITY, DEFAULT_TASK_STATUS } from './task-constants';
import { getTaskNotificationTargetDate, getTaskNotificationTargetRaw, isDateOnlyNotificationTarget } from './notification-task-filters';
import { generateId, getClockHourCycle, getWeekStart } from './utils';
import { PLANNER_UI_TEXT, type PlannerRescheduleRange } from './navigation-constants';
import { parsePlannerWhen, stripPlannerWhen } from './planner-commands';
import {
  cleanSteps,
  estimateWithSubtasks,
  extractEmbeddedAction,
  improveTitle,
  impliedAction,
  isFactSentence,
  isNoteSentence,
  isPleasantry,
  isSignOff,
  normalizeShorthand,
  splitTitleDetail,
  splitClauses,
  splitInlineSteps,
  suggestSubtasksIfNeeded,
  taskTitleKey,
  toActionWording,
} from './planner-analysis';
import type { Subtask, Task, TaskPriority } from '../types';

export type PlannerCategory = 'work' | 'personal' | 'projects';

/** Gray dot for a task category, unique per category (neutral when uncategorized). */
export function plannerCategoryColor(category: PlannerCategory | null): string {
  return category ? tagShade(category) : COLOR_POP_NEUTRAL;
}

/** Length and time of one step of a mini project. */
export interface StepPlan {
  /** Left out while the step just gets an even share of the project's total. */
  minutes?: number;
  slot?: string;
  slotPinned?: boolean;
  slotMissing?: boolean;
  noSlot?: boolean;
}

export interface PlannerDraft {
  id: string;
  title: string;
  priority: TaskPriority;
  category: PlannerCategory | null;
  estimatedMinutes: number;
  /**
   * Date/time the user wrote ("tomorrow at 3pm"); a time books the task there, a day sets its due date.
   * `suggested` marks a time the enhanced AI proposed, which only stands when it fits category hours.
   */
  when?: { date: string; hasTime: boolean; suggested?: boolean; /** "by Friday": a deadline, not the day to do it. */ by?: boolean };
  /** Steps the planner found or suggested; created as subtasks when the draft is accepted. A draft with steps is a mini project. */
  subtasks?: string[];
  /** The steps are the planner's guess, so it checks them with the user. */
  stepsSuggested?: boolean;
  /** The user's choice to book steps separately or as one block. Unset: decided by size (see `spreadsSteps`). */
  spread?: boolean;
  /** Each step's own length and time, keyed by step title. */
  stepPlans?: Record<string, StepPlan>;
  /** First day the steps may start on. */
  startOn?: string;
  /** Time the draft will be booked at if accepted now. */
  slot?: string;
  /** The user wrote or picked `slot`; the planner never moves it. */
  slotPinned?: boolean;
  /** No open time was found. Cleared when something that affects the search changes. */
  slotMissing?: boolean;
  /** The user wants it in the Inbox without a time. */
  noSlot?: boolean;
  /** What the enhanced planner wants to know about this item. */
  question?: string;
  /** Cleaned full sentence kept as the task description when the title had to be shortened. */
  notes?: string;
}

export type PlannerIntent =
  | { kind: 'question' }
  | { kind: 'scheduleInbox' }
  | { kind: 'reschedule'; range: PlannerRescheduleRange }
  | { kind: 'drafts'; drafts: PlannerDraft[] };

const RESCHEDULE_RANGES: PlannerRescheduleRange[] = ['day', 'week', 'month'];

export function detectPlannerIntent(text: string): PlannerIntent {
  const trimmed = text.trim();
  if (PLANNER_CHAT_CONFIG.scheduleInboxPattern.test(trimmed)) return { kind: 'scheduleInbox' };
  for (const range of RESCHEDULE_RANGES) {
    if (PLANNER_CHAT_CONFIG.reschedulePatterns[range].test(trimmed)) return { kind: 'reschedule', range };
  }
  if (PLANNER_CHAT_CONFIG.questionPattern.test(trimmed)) return { kind: 'question' };
  return { kind: 'drafts', drafts: parsePlannerDrafts(trimmed) };
}

/** True when the item has a deadline within the next few days. */
function isDueSoon(when: PlannerDraft['when']): boolean {
  if (!when?.by) return false;
  const limit = endOfDay(new Date());
  limit.setDate(limit.getDate() + PLANNER_THOUGHTS_CONFIG.highPriorityDeadlineDays);
  return new Date(when.date) <= limit;
}

function inferPriority(title: string): TaskPriority {
  const { priorityPatterns } = PLANNER_CHAT_CONFIG;
  if (priorityPatterns.urgent.test(title)) return 'urgent';
  if (priorityPatterns.high.test(title)) return 'high';
  if (priorityPatterns.low.test(title)) return 'low';
  return DEFAULT_TASK_PRIORITY;
}

function inferCategory(title: string): PlannerCategory | null {
  const { categoryPatterns, personalFirstPattern } = PLANNER_CHAT_CONFIG;
  if (personalFirstPattern.test(title)) return 'personal';
  if (categoryPatterns.work.test(title)) return 'work';
  if (categoryPatterns.personal.test(title)) return 'personal';
  if (categoryPatterns.projects.test(title)) return 'projects';
  return null;
}

function explicitMinutes(title: string): number | null {
  const match = title.match(PLANNER_CHAT_CONFIG.durationPattern);
  if (!match) return null;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round(PLANNER_CHAT_CONFIG.hourUnitPattern.test(match[2]) ? amount * MINUTES_PER_HOUR : amount);
}

function cleanTitle(raw: string): string {
  const withoutMarker = raw.replace(PLANNER_CHAT_CONFIG.listMarker, '');
  const withoutDuration = withoutMarker
    .replace(PLANNER_CHAT_CONFIG.durationPattern, '')
    .replace(PLANNER_CHAT_CONFIG.priorityTagPattern, '');
  return withoutDuration.replace(/\s{2,}/g, ' ').replace(/[\s,.?(-]+$/, '').replace(/\(\s*\)/g, '').trim();
}

/** Build a full Task (unsaved) so the scheduler and estimator can work with a draft. */
export function draftToTask(draft: PlannerDraft, createdBy?: string | null): Task {
  const now = new Date().toISOString();
  return {
    id: draft.id,
    title: draft.title,
    description: draft.notes ?? '',
    status: DEFAULT_TASK_STATUS,
    priority: draft.priority,
    dueDate: draft.when && !draft.when.hasTime ? endOfDay(new Date(draft.when.date)).toISOString() : null,
    scheduledDate: draft.when?.hasTime ? draft.when.date : null,
    projectId: DEFAULT_PROJECT_ID,
    tags: draft.category ? [draft.category] : [],
    assignedTo: [],
    createdBy: createdBy || DEFAULT_CREATED_BY,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    estimatedTime: draft.estimatedMinutes,
    actualTime: null,
    dependencies: [],
    subtasks: (draft.subtasks ?? []).map((title): Subtask => ({ id: generateId(), title, completed: false, createdAt: now })),
    recurrence: RECURRENCE_NONE_CONFIG,
    notes: '',
  };
}

/** On-device estimate for a draft, used when another source gives no usable estimate. */
export function estimateDraftMinutes(draft: PlannerDraft): number {
  const base = Math.round(estimateTaskHours({ ...draftToTask(draft), estimatedTime: null }) * MINUTES_PER_HOUR);
  const steps = draft.subtasks?.length ?? 0;
  return steps > 0 ? estimateWithSubtasks(base, steps) : base;
}

/**
 * One draft from one task's text: tidied title, estimate, and subtasks only when the task needs them.
 * `allowGeneralSteps` gives projects that fit no template the general project steps.
 */
export function buildDraft(rawSource: string, explicitSteps?: string[], allowGeneralSteps = false): PlannerDraft | null {
  const source = normalizeShorthand(rawSource);
  const listedSteps = explicitSteps?.slice(0, PLANNER_ANALYSIS_CONFIG.maxSubtasks);
  const inline = listedSteps?.length ? { title: source, steps: listedSteps } : splitInlineSteps(source);
  const titleSource = inline ? inline.title : source;
  const when = parsePlannerWhen(source, new Date());
  const titleWithoutWhen = when ? cleanTitle(stripPlannerWhen(titleSource)) : '';
  const keepsWhen = titleWithoutWhen.length >= PLANNER_CHAT_CONFIG.minTitleLength;
  const { title: shortTitle, detail } = splitTitleDetail(keepsWhen ? titleWithoutWhen : cleanTitle(titleSource));
  const title = improveTitle(shortTitle);
  if (title.length < PLANNER_CHAT_CONFIG.minTitleLength) return null;
  const draft: PlannerDraft = {
    id: generateId(),
    title,
    ...(detail ? { notes: detail } : {}),
    priority: inferPriority(source),
    category: inferCategory(source),
    estimatedMinutes: 0,
    ...(when && keepsWhen ? {
      when: {
        date: when.date.toISOString(),
        hasTime: when.hasTime,
        ...(PLANNER_CHAT_CONFIG.when.deadlinePattern.test(source) ? { by: true } : {}),
      },
    } : {}),
  };
  if (draft.priority === DEFAULT_TASK_PRIORITY && isDueSoon(draft.when)) draft.priority = 'high';
  const floorMinutes = PLANNER_THOUGHTS_CONFIG.minimumEstimates.find(({ pattern }) => pattern.test(title))?.minutes ?? 0;
  const baseMinutes = Math.max(
    floorMinutes,
    Math.round(estimateTaskHours({ ...draftToTask(draft), estimatedTime: null }) * MINUTES_PER_HOUR),
  );
  const statedMinutes = explicitMinutes(source);
  const suggestion = inline
    ? null
    : suggestSubtasksIfNeeded(title, source, { explicitMinutes: statedMinutes, allowGeneral: allowGeneralSteps });
  const subtasks = cleanSteps(inline?.steps ?? suggestion?.steps ?? [], title);
  if (subtasks.length > 0) draft.subtasks = subtasks;
  if (subtasks.length > 0 && !inline) draft.stepsSuggested = true;
  draft.estimatedMinutes =
    statedMinutes ??
    (subtasks.length > 0 ? estimateWithSubtasks(baseMinutes, subtasks.length, suggestion?.minutesPerStep) : baseMinutes);
  return draft;
}

/** Task-sized pieces of one line: a line with its own steps stays one task; otherwise each clause can be its own task. */
function linePieces(text: string): string[] {
  const pieces: string[] = [];
  for (const rawLine of text.split(PLANNER_CHAT_CONFIG.draftSeparator)) {
    const line = rawLine.replace(PLANNER_CHAT_CONFIG.listMarker, '').trim();
    if (!line) continue;
    const lineAsAction = toActionWording(line);
    if (splitInlineSteps(lineAsAction)) {
      pieces.push(lineAsAction);
      continue;
    }
    pieces.push(...splitClauses(line).map((piece) => toActionWording(extractEmbeddedAction(piece))).filter(Boolean));
  }
  return pieces;
}

/** Context rather than something to do: a greeting, a feeling, a remark, or a statement of fact. */
function isContextSentence(piece: string): boolean {
  return isPleasantry(piece) || isNoteSentence(piece) || isFactSentence(piece);
}

export interface ChatDraftsResult {
  drafts: PlannerDraft[];
  /** Pieces left out because they read like context, not tasks. */
  skipped: number;
}

/** A thought that states a problem becomes the to-do it implies, with the original wording kept as a note. */
function draftFromThought(piece: string): PlannerDraft | null {
  const implied = impliedAction(piece);
  if (!implied) return null;
  const draft = buildDraft(implied, undefined, true);
  return draft ? { ...draft, notes: asDetailSentence(piece) } : null;
}

/** Drafts from a chat message; remarks and facts are left out instead of becoming tasks. */
export function parseChatDrafts(text: string): ChatDraftsResult {
  const drafts: PlannerDraft[] = [];
  let skipped = 0;
  for (const piece of linePieces(text)) {
    const implied = draftFromThought(piece);
    if (!implied && isContextSentence(piece)) {
      skipped += 1;
      continue;
    }
    const draft = implied ?? buildDraft(piece, undefined, true);
    if (!draft) continue;
    drafts.push(draft);
    if (drafts.length >= PLANNER_CHAT_CONFIG.maxDraftsPerMessage) break;
  }
  return { drafts, skipped };
}

export function parsePlannerDrafts(text: string): PlannerDraft[] {
  return parseChatDrafts(text).drafts;
}

/** "Can you help me plan the launch?" → "plan the launch", so the request itself is parsed. */
export function stripAssistantRequest(text: string): string {
  const trimmed = text.trim();
  if (!PLANNER_CHAT_CONFIG.assistantLeadPattern.test(trimmed)) return trimmed;
  const stripped = trimmed.replace(PLANNER_CHAT_CONFIG.assistantRequestPattern, '').replace(/\?+\s*$/, '').trim();
  return stripped.length >= PLANNER_CHAT_CONFIG.minTitleLength ? stripped : trimmed;
}

export function projectKind(text: string): PlannerProjectKind {
  const kinds = Object.entries(PLANNER_PROJECT_CONFIG.kindPatterns) as Array<[PlannerProjectKind, RegExp]>;
  return kinds.find(([, pattern]) => pattern.test(text))?.[0] ?? 'general';
}

/** A long or many-line message is someone unloading their head, not a single request. */
export function looksLikeThoughtDump(text: string): boolean {
  const lines = text.split(/\r?\n/).filter((line) => line.trim()).length;
  return lines >= PLANNER_THOUGHTS_CONFIG.dumpMinLines || text.trim().length >= PLANNER_THOUGHTS_CONFIG.dumpMinChars;
}

export interface BrainDumpResult {
  drafts: PlannerDraft[];
  /** Thoughts that don't ask for anything; shown to the user so nothing they wrote is lost. */
  setAside: string[];
  /** Tasks left out because they repeat one in the dump or one already open. */
  skippedDuplicates: number;
  /** Facts from the notes kept as details on the task they follow. */
  details: number;
}

/** A fact kept in a task's description, written as a sentence. */
function asDetailSentence(text: string): string {
  const trimmed = text.trim().replace(/\s+/g, ' ');
  const sentence = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
}

interface BrainDumpBlock {
  text: string;
  indent: number;
  isHeader: boolean;
  steps: string[];
  /** Starts a new paragraph (first line, or after a blank line). */
  afterBlank: boolean;
}

/** Group a brain dump into blocks: a "Header:" line or a less-indented line owns the bulleted/indented lines under it. */
function groupBrainDump(text: string): BrainDumpBlock[] {
  const blocks: BrainDumpBlock[] = [];
  let parent: BrainDumpBlock | null = null;
  let afterBlank = true;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) {
      parent = null;
      afterBlank = true;
      continue;
    }
    const indent = (raw.match(/^\s*/)?.[0] ?? '').replace(/\t/g, '  ').length;
    const isListItem = PLANNER_CHAT_CONFIG.listMarker.test(raw);
    const content = raw.replace(PLANNER_CHAT_CONFIG.listMarker, '').trim();
    if (parent && (indent > parent.indent || (parent.isHeader && isListItem))) {
      parent.steps.push(content);
      continue;
    }
    const block: BrainDumpBlock = {
      text: content,
      indent,
      isHeader: PLANNER_ANALYSIS_CONFIG.groupHeaderPattern.test(content),
      steps: [],
      afterBlank,
    };
    blocks.push(block);
    parent = block;
    afterBlank = false;
  }
  return blocks;
}

/**
 * Turn a messy brain dump (notes, an email, a rambling list) into clean draft tasks: headers and indented
 * lists become a task with subtasks, notes and feelings are left out, and repeats of open tasks are skipped.
 */
export function parseBrainDump(text: string, existingTitles: string[] = []): BrainDumpResult {
  const seen = new Set(existingTitles.map(taskTitleKey));
  const drafts: PlannerDraft[] = [];
  const setAside: string[] = [];
  let skippedDuplicates = 0;
  let details = 0;
  let lastDraft: PlannerDraft | null = null;

  const push = (draft: PlannerDraft | null) => {
    if (!draft) return;
    const key = taskTitleKey(draft.title);
    if (seen.has(key)) {
      skippedDuplicates += 1;
      lastDraft = null;
      return;
    }
    seen.add(key);
    drafts.push(draft);
    lastDraft = draft;
  };

  let inSignature = false;
  for (const block of groupBrainDump(text)) {
    if (drafts.length >= PLANNER_CHAT_CONFIG.maxDraftsPerBrainDump) break;
    if (block.afterBlank) inSignature = false;
    if (inSignature || isSignOff(block.text)) {
      inSignature = true;
      continue;
    }
    if (block.steps.length > 0) {
      push(buildDraft(block.text.replace(PLANNER_ANALYSIS_CONFIG.groupHeaderPattern, ''), block.steps));
      continue;
    }
    for (const piece of linePieces(block.text)) {
      if (drafts.length >= PLANNER_CHAT_CONFIG.maxDraftsPerBrainDump) break;
      if (isPleasantry(piece)) continue;
      const implied = draftFromThought(piece);
      if (implied) {
        push(implied);
        continue;
      }
      if (isNoteSentence(piece)) {
        setAside.push(asDetailSentence(piece));
        continue;
      }
      if (isFactSentence(piece)) {
        const target = lastDraft as PlannerDraft | null;
        if (target) {
          target.notes = [target.notes, asDetailSentence(piece)].filter(Boolean).join(' ');
          details += 1;
        } else {
          setAside.push(asDetailSentence(piece));
        }
        continue;
      }
      push(buildDraft(piece, undefined, true));
    }
  }
  return { drafts, setAside: setAside.slice(0, PLANNER_THOUGHTS_CONFIG.maxSetAside), skippedDuplicates, details };
}

export function endOfDay(date: Date): Date {
  const end = new Date(date);
  end.setHours(END_OF_DAY_HOUR, END_OF_DAY_MINUTE, END_OF_DAY_SECOND, END_OF_DAY_MILLISECOND);
  return end;
}

/** Scheduling window for accepted drafts: today through the next two weeks. */
export function plannerScheduleWindow(now: Date): { startDate: Date; endDate: Date } {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + TWO_WEEKS_DAYS - 1);
  return { startDate: start, endDate: endOfDay(end) };
}

/** First day of the week containing `date`, honoring the user's week-start setting. */
export function startOfPlannerWeek(date: Date): Date {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const weekStartsMonday = getWeekStart() === 'monday';
  const offset = weekStartsMonday ? (start.getDay() + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK : start.getDay();
  start.setDate(start.getDate() - offset);
  return start;
}

/** "Fri, Oct 16, 3:00 PM" for a booked time, "Due Fri, Oct 16" for a day only. */
export function formatDraftWhen(when: NonNullable<PlannerDraft['when']>): string {
  const date = new Date(when.date);
  if (when.hasTime) return formatPlannedWhen(date);
  return PLANNER_UI_TEXT.chat.dueOn(date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }));
}

export function formatPlannedWhen(date: Date): string {
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: getClockHourCycle(),
  });
}

function isOpen(task: Task): boolean {
  return task.status !== 'done';
}

/** A task's scheduled (or due) time in the user's local time; time only when it falls on `now`'s day, if given. */
export function formatTaskWhen(task: Task, now?: Date): string | null {
  const raw = getTaskNotificationTargetRaw(task);
  const date = getTaskNotificationTargetDate(task);
  if (!raw || !date) return null;
  const sameDay = now ? date.toDateString() === now.toDateString() : false;
  if (isDateOnlyNotificationTarget(raw, date)) {
    return sameDay ? null : date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  }
  if (!sameDay) return formatPlannedWhen(date);
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hourCycle: getClockHourCycle() });
}

/** Open tasks scheduled today, earliest first. */
export function plannerTodayTaskIds(tasks: Task[], now: Date): string[] {
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = endOfDay(dayStart);
  return tasks
    .filter((task) => isOpen(task) && task.scheduledDate)
    .map((task) => ({ id: task.id, at: new Date(task.scheduledDate as string) }))
    .filter(({ at }) => !Number.isNaN(at.getTime()) && at >= dayStart && at <= dayEnd)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .map(({ id }) => id);
}

export function plannerSummary(tasks: Task[], now: Date): string {
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = endOfDay(dayStart);
  const weekStart = startOfPlannerWeek(now);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + DAYS_IN_WEEK);

  const scheduled = tasks
    .filter((task) => isOpen(task) && task.scheduledDate)
    .map((task) => ({ task, at: new Date(task.scheduledDate as string) }))
    .filter(({ at }) => !Number.isNaN(at.getTime()));

  const today = scheduled.filter(({ at }) => at >= dayStart && at <= dayEnd);
  const next = scheduled.filter(({ at }) => at >= now).sort((a, b) => a.at.getTime() - b.at.getTime())[0];
  const weekMinutes = scheduled
    .filter(({ at }) => at >= weekStart && at < weekEnd)
    .reduce((sum, { task }) => sum + (task.estimatedTime ?? 0), 0);

  return PLANNER_UI_TEXT.replies.summary({
    today: today.length,
    next: next ? `${next.task.title} (${formatPlannedWhen(next.at)})` : null,
    inbox: tasks.filter((task) => isOpen(task) && !task.scheduledDate).length,
    weekHours: Number((weekMinutes / MINUTES_PER_HOUR).toFixed(1)),
  });
}
