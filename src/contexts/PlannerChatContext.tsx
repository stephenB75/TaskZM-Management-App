import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTasks } from './TaskContext';
import { useAI } from './AIContext';
import { useAuth } from './AuthContext';
import { useSubscription } from './SubscriptionContext';
import { usePomodoro } from './PomodoroContext';
import { useTeam } from './TeamContext';
import { usePermissions } from '../hooks/usePermissions';
import { useAIScheduler, type ScheduleResult } from '../hooks/useAIScheduler';
import { categoryWindows, movesOffCalendarEvents } from '../lib/schedule-guard';
import { hasReachedLimit, incrementAIUsage } from '../lib/ai-scheduler-usage';
import { PLANNER_CHAT_CONFIG, PLANNER_ENHANCED_CONFIG, PLANNER_PROJECT_CONFIG, PLANNER_STEPS_CONFIG, PLANNER_THOUGHTS_CONFIG } from '../lib/ai-config';
import { DAY_RESET_OPEN_EVENT, MINI_PROJECT_TEXT, PLANNER_UI_TEXT, type PlannerRescheduleRange } from '../lib/navigation-constants';
import {
  detectPlannerIntent,
  draftToTask,
  endOfDay,
  estimateDraftMinutes,
  formatPlannedWhen,
  looksLikeThoughtDump,
  parseBrainDump,
  parseChatDrafts,
  parsePlannerDrafts,
  plannerScheduleWindow,
  plannerSummary,
  plannerTodayTaskIds,
  formatTaskWhen,
  startOfPlannerWeek,
  stripAssistantRequest,
  type PlannerCategory,
  type PlannerDraft,
} from '../lib/planner-chat';
import {
  findTaskByReference,
  findTeamMember,
  normalizeTag,
  parseDurationMinutes,
  parsePlannerCommand,
  parsePlannerWhen,
  splitList,
  type PlannerCommand,
} from '../lib/planner-commands';
import { applyAnswer, isSeparateThought, questionsFor, questionText, type PlannerQuestion } from '../lib/planner-questions';
import { getCategoryFromTags } from '../lib/ai-config';
import { dayResetCandidates, splitDay, type DayEnergy, type DayResetPlan } from '../lib/day-reset';
import { getActiveWorkspace } from '../lib/workspace-session';
import { describeCategoryHours, fitsForcedCategoryHours } from '../lib/category-hours-utils';
import { breakDownSteps, cleanSteps, estimateWithSubtasks, taskTitleKey } from '../lib/planner-analysis';
import {
  applyStepSlots,
  bookingTask,
  carrySteps,
  changeStep,
  clearStepSlots,
  draftBookings,
  draftNeedsSlot,
  draftSteps,
  dropStepSlots,
  needsSlot,
  spreadsSteps,
  startStepsOn,
  stepBookingId,
  stepTasks,
  type DraftBooking,
} from '../lib/planner-steps';
import { endOfSlot } from '../lib/mini-project';
import { requestEnhancedPlanner, type EnhancedPlannerDraft, type EnhancedPlannerEdit } from '../lib/api';
import {
  MILLISECONDS_PER_DAY,
  MILLISECONDS_PER_MINUTE,
  POMODORO_WORK_DURATION,
  RECURRENCE_NONE_CONFIG,
  SECONDS_PER_MINUTE,
} from '../lib/business-constants';
import { generateId } from '../lib/utils';
import { DEFAULT_TASK_PRIORITY } from '../lib/task-constants';
import { logger } from '../lib/logger';
import type { Subtask, Task, TaskPriority } from '../types';

export interface PlannerMessage {
  id: string;
  role: 'user' | 'planner';
  text: string;
  createdAt: string;
  /** Task the reply is about, so the chat can offer to open it. */
  taskId?: string;
  /** Existing tasks the reply lists, shown as task rows under the text. */
  taskIds?: string[];
}

interface PlannerChatValue {
  messages: PlannerMessage[];
  drafts: PlannerDraft[];
  busy: boolean;
  send: (text: string) => Promise<void>;
  /** Sort raw thoughts into tasks, mini projects and things to set aside. */
  sortThoughts: (text: string) => void;
  /** Unsorted text in the thought dump, kept so nothing is lost when leaving the screen. */
  thoughtText: string;
  setThoughtText: (text: string) => void;
  /** Thoughts that didn't sound like something to do. */
  setAside: string[];
  makeTaskFromThought: (thought: string) => void;
  dismissThought: (thought: string) => void;
  /** The question being asked now, if any. */
  question: PlannerQuestion | null;
  questionIndex: number;
  questionTotal: number;
  /** What the planner just said, shown with the next question so the reply isn't missed. */
  questionLead: string;
  answerQuestion: (answer: string, label?: string) => Promise<void>;
  skipQuestion: () => void;
  skipAllQuestions: () => void;
  updateDraft: (id: string, patch: Partial<PlannerDraft>) => void;
  /** Look for a time on a later day than the one suggested now, for the draft or for one of its steps. */
  tryAnotherDay: (id: string, stepKey?: string) => Promise<void>;
  /** False when auto scheduling is off or used up, so drafts get no suggested time. */
  suggestsTimes: boolean;
  acceptDraft: (id: string) => Promise<void>;
  skipDraft: (id: string) => void;
  acceptAll: () => Promise<void>;
  skipAll: () => void;
  scheduleInbox: () => Promise<void>;
  reschedule: (range: PlannerRescheduleRange) => Promise<void>;
  /** How many planned tasks a reschedule of this range would move. */
  rescheduleCount: (range: PlannerRescheduleRange) => number;
  /** Preview a lighter day. Changes nothing. */
  planDayReset: (energy: DayEnergy) => Promise<DayResetPlan>;
  applyDayReset: (plan: DayResetPlan) => Promise<void>;
  /** Put every task back where it was before the reset. */
  undoDayReset: (plan: DayResetPlan) => Promise<void>;
  clear: () => void;
}

const PlannerChatContext = createContext<PlannerChatValue | null>(null);

interface StoredChat {
  messages: PlannerMessage[];
  drafts: PlannerDraft[];
  /** Waiting to be asked, one at a time; the first is the current one. */
  questions: PlannerQuestion[];
  /** How many there were when this round started, for "2 of 4". */
  questionTotal: number;
  questionLead: string;
  setAside: string[];
  thoughtText: string;
}

const EMPTY_CHAT: StoredChat = { messages: [], drafts: [], questions: [], questionTotal: 0, questionLead: '', setAside: [], thoughtText: '' };

function readStoredChat(key: string): StoredChat {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return EMPTY_CHAT;
    const parsed = JSON.parse(raw) as Partial<StoredChat>;
    const list = <T,>(value: T[] | undefined): T[] => (Array.isArray(value) ? value : []);
    const questions = list(parsed.questions);
    return {
      messages: list(parsed.messages),
      // Times found in an earlier visit may be taken or past by now, so they are looked up again.
      drafts: list(parsed.drafts).map((draft) => (draft.slotPinned ? draft : clearSlot(pinStatedTime(draft)))),
      questions,
      questionTotal: Math.max(parsed.questionTotal ?? 0, questions.length),
      questionLead: typeof parsed.questionLead === 'string' ? parsed.questionLead : '',
      setAside: list(parsed.setAside),
      thoughtText: typeof parsed.thoughtText === 'string' ? parsed.thoughtText : '',
    };
  } catch {
    return EMPTY_CHAT;
  }
}

function clearSlot(draft: PlannerDraft): PlannerDraft {
  if (draft.slotPinned) return draft;
  const { slot: _slot, slotMissing: _missing, ...rest } = draft;
  return clearStepSlots(rest);
}

function startOfDay(date: Date): Date {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  return start;
}

/** A time the user wrote ("friday 3pm") is booked as written. */
function pinStatedTime(draft: PlannerDraft): PlannerDraft {
  return draft.when?.hasTime && !draft.when.suggested && !draft.slot && !draft.spread
    ? { ...draft, slot: draft.when.date, slotPinned: true }
    : draft;
}

/** Apply a change to a draft; anything that affects where it fits sends it back for a new suggested time. */
function patchDraft(draft: PlannerDraft, patch: Partial<PlannerDraft>): PlannerDraft {
  let next = { ...draft, ...patch };
  if ('slot' in patch || 'noSlot' in patch || patch.stepPlans) return next;
  const stepsReset = 'stepPlans' in patch;
  // Steps added or removed: the others keep their lengths and times.
  const carries = Boolean(patch.subtasks?.length && draft.subtasks?.length && !stepsReset && spreadsSteps(draft));
  if (carries) next = { ...next, ...carrySteps(draft, patch.subtasks as string[]) };
  const resized = !carries && next.estimatedMinutes !== draft.estimatedMinutes;
  if (resized) next = clearStepSlots(next, true);
  const raised = patch.priority !== undefined && patch.priority !== draft.priority && (patch.priority === 'high' || patch.priority === 'urgent');
  const moves =
    raised ||
    stepsReset ||
    resized ||
    next.startOn !== draft.startOn ||
    next.category !== draft.category ||
    next.when?.date !== draft.when?.date ||
    next.when?.by !== draft.when?.by;
  return moves ? pinStatedTime(clearSlot(next)) : next;
}

const PRIORITIES: readonly TaskPriority[] = ['low', 'medium', 'high', 'urgent'];
const CATEGORIES: readonly PlannerCategory[] = ['work', 'personal', 'projects'];

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function isOpenTask(task: Task): boolean {
  return task.status !== 'done';
}

/** A draft from the enhanced planner, checked and filled in with on-device defaults. */
function toPlannerDraft(raw: EnhancedPlannerDraft): PlannerDraft | null {
  const title = raw.title?.trim();
  if (!title || title.length < PLANNER_CHAT_CONFIG.minTitleLength) return null;
  const when = raw.when && !Number.isNaN(Date.parse(raw.when.date))
    ? { date: new Date(raw.when.date).toISOString(), hasTime: Boolean(raw.when.hasTime), suggested: true }
    : undefined;
  const subtasks = cleanSteps(raw.subtasks ?? [], title);
  const draft: PlannerDraft = {
    id: generateId(),
    title,
    priority: PRIORITIES.includes(raw.priority as TaskPriority) ? (raw.priority as TaskPriority) : DEFAULT_TASK_PRIORITY,
    category: CATEGORIES.includes(raw.category as PlannerCategory) ? (raw.category as PlannerCategory) : null,
    estimatedMinutes: 0,
    ...(raw.notes ? { notes: raw.notes } : {}),
    ...(when ? { when } : {}),
    ...(subtasks.length > 0 ? { subtasks, stepsSuggested: true } : {}),
    ...(raw.question?.trim() ? { question: raw.question.trim() } : {}),
  };
  const { minEstimateMinutes, maxEstimateMinutes } = PLANNER_ENHANCED_CONFIG;
  const estimate = raw.estimatedMinutes ?? 0;
  draft.estimatedMinutes =
    estimate >= minEstimateMinutes && estimate <= maxEstimateMinutes ? estimate : estimateDraftMinutes(draft);
  return draft;
}

function listValue(value: EnhancedPlannerEdit['value']): string[] {
  if (Array.isArray(value)) return value.filter((item) => typeof item === 'string' && item.trim().length > 0);
  return typeof value === 'string' ? splitList(value) : [];
}

/** An edit from the enhanced planner as a planner command on a known task. */
function editToCommand(edit: EnhancedPlannerEdit, task: Task): PlannerCommand | null {
  const ref = task.title;
  const text = typeof edit.value === 'string' ? edit.value.trim() : '';
  switch (edit.action) {
    case 'move': {
      if (!text) return null;
      if (/^\d{4}-\d{2}-\d{2}/.test(text) && !Number.isNaN(Date.parse(text))) {
        return { kind: 'move', ref, when: text, at: { date: new Date(text), hasTime: /T\d{2}:\d{2}/.test(text) }, suggested: true };
      }
      return { kind: 'move', ref, when: text, suggested: true };
    }
    case 'rename':
      return text ? { kind: 'rename', ref, title: text } : null;
    case 'priority':
      return PRIORITIES.includes(text.toLowerCase() as TaskPriority)
        ? { kind: 'priority', ref, priority: text.toLowerCase() as TaskPriority }
        : null;
    case 'duration': {
      const minutes = typeof edit.value === 'number' ? Math.round(edit.value) : parseDurationMinutes(text);
      return minutes && minutes > 0 ? { kind: 'duration', ref, minutes } : null;
    }
    case 'subtasks': {
      const items = listValue(edit.value);
      return items.length > 0 ? { kind: 'subtasks', ref, items } : null;
    }
    case 'tags': {
      const tags = listValue(edit.value);
      return tags.length > 0 ? { kind: 'tags', ref, tags } : null;
    }
    case 'notes':
      return text ? { kind: 'notes', ref, text } : null;
    case 'done':
      return { kind: 'done', ref, reported: true };
    case 'unschedule':
      return { kind: 'unschedule', ref };
    case 'pomodoro':
      return { kind: 'pomodoro', ref };
    case 'find':
      return { kind: 'find', ref };
    default:
      return null;
  }
}

function message(role: PlannerMessage['role'], text: string, taskId?: string, taskIds?: string[]): PlannerMessage {
  return {
    id: generateId(),
    role,
    text,
    createdAt: new Date().toISOString(),
    ...(taskId ? { taskId } : {}),
    ...(taskIds && taskIds.length > 0 ? { taskIds } : {}),
  };
}

/** Commands whose wording also reads like a new task ("Finish the report", "Schedule dentist for Friday"). */
const DRAFT_FALLBACK_KINDS = new Set<PlannerCommand['kind']>(['done', 'move', 'find', 'duplicate', 'rename', 'breakDown']);

function dayLabel(date: Date): string {
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function taskEnd(task: Task, start: Date): number {
  return start.getTime() + (task.estimatedTime ?? 0) * MILLISECONDS_PER_MINUTE;
}

export function PlannerChatProvider({ children }: { children: React.ReactNode }) {
  const { tasks, addTask, addTaskSeries, updateTask, availableTags, addAvailableTag, hoursSettings } = useTasks();
  const { startTimer } = usePomodoro();
  const { teamMembers } = useTeam();
  const { canEditTask, canAssignTask, canCreateTask } = usePermissions();
  const lastTaskIdRef = useRef<string | null>(null);
  const lastDraftIdRef = useRef<string | null>(null);
  const { settings: aiSettings } = useAI();
  const { user } = useAuth();
  const { hasFeature, features } = useSubscription();
  const {
    generateSchedulePlan,
    fetchCalendarEvents,
    scheduleAllTasks,
    rescheduleDay,
    rescheduleWeek,
    rescheduleMonth,
    getScheduledTasksForDay,
    getScheduledTasksForWeek,
    getScheduledTasksForMonth,
    unscheduledCount,
  } = useAIScheduler();

  const storageKey = `${PLANNER_CHAT_CONFIG.storageKey}_${user?.id ?? 'guest'}`;
  const [state, setState] = useState<StoredChat>(() => readStoredChat(storageKey));
  const [busy, setBusy] = useState(false);
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  /** Always the newest state, so several changes in one handler build on each other. */
  const stateRef = useRef(state);
  const change = useCallback((update: (prev: StoredChat) => StoredChat) => {
    const next = update(stateRef.current);
    const draftIds = new Set(next.drafts.map((draft) => draft.id));
    const questions = next.questions.filter((question) => draftIds.has(question.draftId));
    stateRef.current = { ...next, questions, questionTotal: questions.length === 0 ? 0 : next.questionTotal };
    setState(stateRef.current);
  }, []);

  useEffect(() => {
    change(() => readStoredChat(storageKey));
  }, [change, storageKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ ...state, messages: state.messages.slice(-PLANNER_CHAT_CONFIG.maxStoredMessages) }),
      );
    } catch {
      // Storage full or unavailable: chat still works for this session.
    }
  }, [state, storageKey]);

  const say = useCallback((...next: PlannerMessage[]) => {
    change((prev) => ({
      ...prev,
      messages: [...prev.messages, ...next].slice(-PLANNER_CHAT_CONFIG.maxStoredMessages),
    }));
  }, [change]);

  const canAutoSchedule = useCallback((): boolean => {
    if (!hasFeature('aiScheduler')) return false;
    if (!aiSettings.autoSchedulingEnabled || !aiSettings.scheduleUnscheduledTasks) return false;
    if (features.aiSchedulerLimit !== undefined && hasReachedLimit(features.aiSchedulerLimit)) return false;
    return true;
  }, [hasFeature, aiSettings.autoSchedulingEnabled, aiSettings.scheduleUnscheduledTasks, features.aiSchedulerLimit]);

  const countUsage = useCallback(() => {
    if (features.aiSchedulerLimit !== undefined) incrementAIUsage();
  }, [features.aiSchedulerLimit]);

  const run = useCallback(async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      logger.error('Planner chat action failed', error);
      say(message('planner', PLANNER_UI_TEXT.replies.failed));
    } finally {
      setBusy(false);
    }
  }, [say]);

  const schedulerRef = useRef(generateSchedulePlan);
  schedulerRef.current = generateSchedulePlan;
  const calendarRef = useRef(fetchCalendarEvents);
  calendarRef.current = fetchCalendarEvents;

  /** Is this time already taken by a saved task, or by another draft? */
  const isTaken = useCallback((booking: Pick<DraftBooking, 'id' | 'slot' | 'minutes'>, drafts: PlannerDraft[] = []): boolean => {
    const start = new Date(booking.slot).getTime();
    const end = endOfSlot(booking.slot, booking.minutes).getTime();
    return tasksRef.current.some((task) => {
      if (!isOpenTask(task) || !task.scheduledDate) return false;
      const other = new Date(task.scheduledDate);
      return other.getTime() < end && start < taskEnd(task, other);
    }) || drafts.flatMap(draftBookings).some((other) =>
      other.id !== booking.id && new Date(other.slot).getTime() < end && start < endOfSlot(other.slot, other.minutes).getTime());
  }, []);

  /**
   * Open times for drafts inside category hours, daily limits and calendar events, keyed by booking id. Saves nothing.
   * `after` looks past a day the user turned down, for the whole draft or for one step.
   */
  const findSlots = useCallback(async (drafts: PlannerDraft[], held: PlannerDraft[], after?: { day: Date; stepKey?: string }): Promise<Map<string, Date>> => {
    const now = new Date();
    const base = plannerScheduleWindow(now);
    const nextDay = (day: Date, days = 1) => {
      const next = startOfDay(day);
      next.setDate(next.getDate() + days);
      return next;
    };
    const slots = new Map<string, Date>();
    const heldTasks = new Map([...held, ...drafts].flatMap((draft) =>
      draftBookings(draft).map((booking) => [booking.id, bookingTask(draft, booking)] as const)));
    const loadedRange = { startDate: base.startDate, endDate: after ? plannerScheduleWindow(nextDay(after.day)).endDate : base.endDate };
    for (const { startOn } of drafts) {
      if (startOn) loadedRange.endDate = new Date(Math.max(loadedRange.endDate.getTime(), plannerScheduleWindow(new Date(startOn)).endDate.getTime()));
    }
    const calendarEvents = await calendarRef.current(loadedRange.startDate, loadedRange.endDate);

    const place = async (tasksToPlace: Task[], range: { startDate: Date; endDate: Date }, earliest = now, latest = range.endDate) => {
      if (tasksToPlace.length === 0 || range.startDate > range.endDate) return;
      const unplaced = tasksToPlace.map((task) => ({ ...task, scheduledDate: null }));
      const result = await schedulerRef.current(unplaced, range, { forceCategoryHours: true, heldTasks: [...heldTasks.values()], calendarEvents });
      for (const { task, scheduledDate } of result.scheduled) {
        if (scheduledDate <= now || scheduledDate < earliest || scheduledDate < range.startDate || scheduledDate > range.endDate) continue;
        if (latest < range.endDate && endOfSlot(scheduledDate, task.estimatedTime ?? 0) > latest) continue;
        slots.set(task.id, scheduledDate);
        heldTasks.set(task.id, { ...task, scheduledDate: scheduledDate.toISOString() });
      }
    };

    /** Steps go in order, a day or so apart; they only share a day when the deadline leaves too few. */
    const placeSteps = async (draft: PlannerDraft, range: { startDate: Date; endDate: Date }) => {
      const steps = draftSteps(draft);
      const daysBetween = (from: Date, to: Date) => Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / MILLISECONDS_PER_DAY) + 1;
      const perDay = Math.ceil(steps.length / Math.max(daysBetween(range.startDate, range.endDate), 1));
      const onDay = new Map<string, number>();
      let day = startOfDay(range.startDate);
      let earliest = now;
      const settle = (start: Date, minutes: number) => {
        const key = start.toDateString();
        onDay.set(key, (onDay.get(key) ?? 0) + 1);
        const end = endOfSlot(start, minutes);
        if (end > earliest) earliest = end;
        const next = nextDay(start);
        if (next > day) day = next;
      };
      for (const [index, step] of steps.entries()) {
        if (step.slot) settle(new Date(step.slot), step.minutes);
        if (!needsSlot(step)) continue;
        if (after?.stepKey === step.key) day = new Date(Math.max(day.getTime(), nextDay(after.day).getTime()));
        // A later step with a time already caps this one.
        const capAt = steps.slice(index + 1).findIndex((item) => item.slot);
        const cap = capAt >= 0 ? new Date(steps[index + 1 + capAt].slot as string) : null;
        const latest = cap && cap > earliest && cap < range.endDate ? cap : range.endDate;
        const left = (latest === cap ? steps.slice(index, index + 1 + capAt) : steps.slice(index)).filter(needsSlot).length;
        const id = stepBookingId(draft, step.key);
        const task = bookingTask(draft, { id, title: step.title, minutes: step.minutes });
        const tryDays = async (from: Date, to: Date) => {
          if (slots.has(id) || from > latest) return;
          const endDate = endOfDay(to);
          await place([task], { startDate: from, endDate: endDate < range.endDate ? endDate : range.endDate }, earliest, latest);
        };

        const canShare = onDay.size > 0 && after?.stepKey !== step.key;
        if (canShare && (onDay.get(earliest.toDateString()) ?? 0) < perDay) await tryDays(startOfDay(earliest), earliest);
        const pace = Math.min(Math.max(Math.floor(daysBetween(day, latest) / left), 1), PLANNER_STEPS_CONFIG.maxDaysBetweenSteps);
        for (let from = day; from <= latest && !slots.has(id); from = nextDay(from, pace)) {
          await tryDays(from, nextDay(from, pace - 1));
          // The scheduler can offer today's earlier hours, so give the rest of the window its own try.
          if (pace > 1 && !slots.has(id)) await tryDays(nextDay(from), nextDay(from, pace - 1));
        }
        // No day left of its own: share one with the step before.
        if (canShare) await tryDays(startOfDay(earliest), earliest);
        const slot = slots.get(id);
        if (slot) settle(slot, step.minutes);
      }
    };

    const groups = new Map<string, { startDate: Date; endDate: Date; drafts: PlannerDraft[]; isSteps: boolean }>();
    for (const draft of drafts) {
      let { startDate, endDate } = base;
      const isSteps = spreadsSteps(draft);
      if (isSteps && draft.startOn && new Date(draft.startOn) > startDate) {
        startDate = startOfDay(new Date(draft.startOn));
        endDate = plannerScheduleWindow(startDate).endDate;
      }
      if (draft.when && (!draft.when.hasTime || isSteps)) {
        const day = new Date(draft.when.date);
        if (endOfDay(day) >= now) {
          // Steps lead up to the day they are for, like a deadline.
          if (draft.when.by || isSteps) endDate = new Date(Math.min(endOfDay(day).getTime(), endDate.getTime()));
          else {
            startDate = new Date(Math.max(day.getTime(), base.startDate.getTime()));
            endDate = endOfDay(day);
          }
        }
      }
      if (after) {
        const next = nextDay(after.day);
        // The user asked for another day, so looking past the original range is fine.
        if (isSteps || next > endDate) endDate = new Date(Math.max(endDate.getTime(), plannerScheduleWindow(next).endDate.getTime()));
        if (!isSteps) startDate = next;
      }
      if (startDate > endDate) endDate = endOfDay(startDate);
      const key = isSteps ? draft.id : `${startDate.getTime()}-${endDate.getTime()}`;
      const group = groups.get(key) ?? { startDate, endDate, drafts: [], isSteps };
      group.drafts.push(draft);
      groups.set(key, group);
    }

    // Tightest deadline first, so roomier drafts work around them.
    for (const group of [...groups.values()].sort((a, b) => a.endDate.getTime() - b.endDate.getTime())) {
      if (group.isSteps) {
        for (const draft of group.drafts) await placeSteps(draft, group);
        continue;
      }
      await place(group.drafts.map((draft) => draftToTask(draft)), group);
      // The scheduler can only offer today's earlier hours late in the day; try again from tomorrow.
      const tomorrow = nextDay(new Date(Math.max(group.startDate.getTime(), base.startDate.getTime())));
      await place(group.drafts.filter((draft) => !slots.has(draft.id)).map((draft) => draftToTask(draft)), { startDate: tomorrow, endDate: group.endDate });
    }
    return slots;
  }, []);

  const suggestsTimes = canAutoSchedule();

  // Suggest a time for every draft that has none, after edits settle. Only the newest search may write its result.
  const slotSearchKey = suggestsTimes
    ? state.drafts
        .filter(draftNeedsSlot)
        .map((draft) => [
          draft.id, draft.estimatedMinutes, draft.category, draft.priority, draft.when?.date, draft.when?.by, draft.startOn,
          ...(spreadsSteps(draft) ? draftSteps(draft).map((step) => [step.key, step.minutes, step.slot ?? needsSlot(step)].join()) : ['block']),
        ].join('|'))
        .join('\n')
    : '';
  useEffect(() => {
    if (!slotSearchKey) return;
    let stale = false;
    const timer = window.setTimeout(() => {
      const { drafts } = stateRef.current;
      const waiting = drafts.filter(draftNeedsSlot);
      findSlots(waiting, drafts)
        .catch((error) => {
          logger.warn('Could not suggest times for drafts', error);
          return new Map<string, Date>();
        })
        .then((slots) => {
          if (stale) return;
          const ids = new Set(waiting.map((draft) => draft.id));
          change((prev) => ({
            ...prev,
            drafts: prev.drafts.map((draft) => {
              if (!ids.has(draft.id) || !draftNeedsSlot(draft)) return draft;
              if (spreadsSteps(draft)) return applyStepSlots(draft, slots);
              const slot = slots.get(draft.id);
              return slot ? { ...draft, slot: slot.toISOString() } : { ...draft, slotMissing: true };
            }),
          }));
        });
    }, PLANNER_THOUGHTS_CONFIG.slotDelayMs);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [change, findSlots, slotSearchKey]);

  /**
   * A time the user picked may overlap another task, never a calendar event: those tasks get the next free time.
   * `eventTitle` is what was in the way, when something was.
   */
  const keepOffCalendar = useCallback(async (toSave: Task[]): Promise<{ tasks: Task[]; eventTitle?: string }> => {
    const starts = toSave.flatMap((task) => (task.scheduledDate ? [new Date(task.scheduledDate)] : []));
    if (starts.length === 0) return { tasks: toSave };
    const first = new Date(Math.min(...starts.map((start) => start.getTime())));
    const { endDate: until } = plannerScheduleWindow(new Date(Math.max(...starts.map((start) => start.getTime()))));
    const events = await calendarRef.current(first, until);
    const ids = new Set(toSave.map((task) => task.id));
    const moves = movesOffCalendarEvents({
      tasks: [...tasksRef.current.filter((task) => !ids.has(task.id)), ...toSave],
      events,
      now: new Date(),
      until,
      windowFor: categoryWindows(hoursSettings),
      canMove: (task) => ids.has(task.id),
    });
    const movedTo = new Map(moves.map(({ task, to }) => [task.id, to.toISOString()]));
    return {
      tasks: toSave.map((task) => ({ ...task, scheduledDate: movedTo.get(task.id) ?? task.scheduledDate })),
      eventTitle: moves[0]?.eventTitle,
    };
  }, [hoursSettings]);

  /** Create tasks for drafts at the times shown on them. */
  const commitDrafts = useCallback(async (accepted: PlannerDraft[]) => {
    if (accepted.length === 0) return;
    const ids = new Set(accepted.map((draft) => draft.id));
    const remaining = stateRef.current.drafts.filter((draft) => !ids.has(draft.id));
    change((prev) => ({ ...prev, drafts: prev.drafts.filter((draft) => !ids.has(draft.id)) }));

    const autoSchedule = canAutoSchedule();
    const now = new Date();
    // A suggested time that passed or was taken since it was shown is looked up again; a picked time always stands.
    const isGone = (booking: DraftBooking) => new Date(booking.slot) <= now || isTaken(booking);
    let toCommit = accepted.map((draft) => {
      if (spreadsSteps(draft)) return dropStepSlots(draft, isGone);
      return draft.slot && !draft.slotPinned && draftBookings(draft).some(isGone) ? clearSlot(draft) : draft;
    });
    if (autoSchedule) {
      const suggests = (draft: PlannerDraft) => (spreadsSteps(draft) ? draftSteps(draft).some((step) => !step.slotPinned && !step.noSlot) : !draft.slotPinned && !draft.noSlot);
      if (toCommit.some(suggests)) countUsage();
      const waiting = toCommit.filter(draftNeedsSlot);
      if (waiting.length > 0) {
        const found = await findSlots(waiting, [...toCommit, ...remaining]);
        toCommit = toCommit.map((draft) => {
          if (!draftNeedsSlot(draft)) return draft;
          if (spreadsSteps(draft)) return applyStepSlots(draft, found);
          const slot = found.get(draft.id);
          return slot ? { ...draft, slot: slot.toISOString() } : draft;
        });
      }
    }

    const { replies } = PLANNER_UI_TEXT;
    const newTasks: Task[] = [];
    let inbox = 0;
    // With no step booked, separate tasks would only crowd the Inbox, so the project stays in one piece.
    const isSplit = (draft: PlannerDraft) => spreadsSteps(draft) && draftBookings(draft).length > 0;
    const planned = toCommit.map((draft) => (isSplit(draft)
      ? stepTasks(draft, user?.id)
      : [{ ...draftToTask(draft, user?.id), scheduledDate: spreadsSteps(draft) ? null : draft.slot ?? null }]));
    const { tasks: clear, eventTitle } = await keepOffCalendar(planned.flat());
    for (const [index, draft] of toCommit.entries()) {
      const draftTasks = clear.splice(0, planned[index].length);
      if (isSplit(draft)) {
        const steps = draftTasks;
        await addTaskSeries(steps, MINI_PROJECT_TEXT.created(draft.title, steps.length));
        newTasks.push(...steps);
        inbox += draftSteps(draft).filter((step) => step.noSlot).length;
      } else {
        const [task] = draftTasks;
        await addTask(task);
        newTasks.push(task);
        if (draft.noSlot) inbox += 1;
      }
    }
    lastTaskIdRef.current = newTasks[newTasks.length - 1].id;

    const booked = newTasks.filter((task) => task.scheduledDate).map((task) => new Date(task.scheduledDate as string)).sort((a, b) => a.getTime() - b.getTime());
    const unplaced = newTasks.length - booked.length - inbox;
    const project = toCommit.length === 1 ? newTasks[0].miniProject : undefined;
    if (newTasks.length === 1) {
      const [slot] = booked;
      say(message('planner', slot ? replies.scheduledOne(newTasks[0].title, formatPlannedWhen(slot)) : replies.addedToInbox(newTasks[0].title), newTasks[0].id));
    } else {
      say(message('planner', [
        project
          ? replies.projectBooked(project.title, booked.length, dayLabel(booked[0]), dayLabel(booked[booked.length - 1]))
          : booked.length > 0 ? replies.scheduledMany(booked.length) : '',
        unplaced > 0 ? replies.unplaced(unplaced) : '',
        inbox > 0 ? replies.sentToInbox(inbox) : '',
      ].filter(Boolean).join(' '), project ? newTasks[0].id : undefined));
    }
    if (eventTitle) say(message('planner', replies.movedOffEvent(eventTitle)));
    if (!autoSchedule && unplaced > 0) say(message('planner', replies.aiUnavailable));
  }, [addTask, addTaskSeries, canAutoSchedule, change, countUsage, findSlots, isTaken, keepOffCalendar, say, user?.id]);

  const scheduleInbox = useCallback(() => run(async () => {
    const { replies } = PLANNER_UI_TEXT;
    if (unscheduledCount === 0) {
      say(message('planner', replies.inboxEmpty));
      return;
    }
    if (!canAutoSchedule()) {
      say(message('planner', replies.aiUnavailable));
      return;
    }
    countUsage();
    const result = await scheduleAllTasks({ period: 'twoWeeks', onlyWithoutDueDate: true, forceCategoryHours: true });
    say(message('planner', [
      result.scheduled.length > 0 ? replies.scheduledMany(result.scheduled.length) : '',
      result.exceedsLimit.length > 0 ? replies.unplaced(result.exceedsLimit.length) : '',
    ].filter(Boolean).join(' ') || replies.inboxEmpty));
  }), [canAutoSchedule, countUsage, run, say, scheduleAllTasks, unscheduledCount]);

  const rescheduleCount = useCallback((range: PlannerRescheduleRange) => {
    const today = startOfDay(new Date());
    const planned =
      range === 'day'
        ? getScheduledTasksForDay(today)
        : range === 'week'
          ? getScheduledTasksForWeek(startOfPlannerWeek(today))
          : getScheduledTasksForMonth(today);
    return planned.length;
  }, [getScheduledTasksForDay, getScheduledTasksForMonth, getScheduledTasksForWeek]);

  const reschedule = useCallback((range: PlannerRescheduleRange) => run(async () => {
    const { replies } = PLANNER_UI_TEXT;
    if (!hasFeature('aiScheduler')) {
      say(message('planner', replies.aiUnavailable));
      return;
    }
    const today = startOfDay(new Date());
    const count = rescheduleCount(range);
    if (count === 0) {
      say(message('planner', replies.nothingToReschedule(range)));
      return;
    }
    const result: ScheduleResult =
      range === 'day' ? await rescheduleDay(today) : range === 'week' ? await rescheduleWeek(startOfPlannerWeek(today)) : await rescheduleMonth(today);
    say(message('planner', [
      replies.rescheduled(result.scheduled.length || count, range),
      result.exceedsLimit.length > 0 ? replies.unplaced(result.exceedsLimit.length) : '',
    ].filter(Boolean).join(' ')));
  }), [hasFeature, rescheduleCount, rescheduleDay, rescheduleMonth, rescheduleWeek, run, say]);

  const planDayReset = useCallback(async (energy: DayEnergy): Promise<DayResetPlan> => {
    const now = new Date();
    const all = tasksRef.current;
    // In someone else's workspace, only the user's own tasks move (same rule as rollover).
    const isShared = getActiveWorkspace()?.isOwner === false;
    const candidates = dayResetCandidates(all, now).filter(
      (task) => !isShared || task.createdBy === user?.id || Boolean(user?.id && task.assignedTo?.includes(user.id)),
    );
    const canPlace = canAutoSchedule();
    const split = splitDay(candidates, all, energy, aiSettings.maxHoursPerDay, now, canPlace);
    const slots = new Map<string, Date>();
    const moving = [...split.place, ...split.later];
    const usedScheduler = moving.length > 0 && canPlace;
    if (usedScheduler) {
      const options = { forceCategoryHours: true, ignoreTaskIds: new Set(moving.map((task) => task.id)) };
      const findSlots = async (group: Task[], range: { startDate: Date; endDate: Date }) => {
        if (group.length === 0) return;
        const result = await generateSchedulePlan(group.map((task) => ({ ...task, scheduledDate: null })), range, options);
        result.scheduled.forEach(({ task, scheduledDate }) => {
          if (scheduledDate > now) slots.set(task.id, scheduledDate);
        });
      };
      const window = plannerScheduleWindow(now);
      await findSlots(split.place, { startDate: window.startDate, endDate: endOfDay(now) });
      const tomorrow = new Date(window.startDate);
      tomorrow.setDate(tomorrow.getDate() + 1);
      await findSlots(moving.filter((task) => !slots.has(task.id)), { startDate: tomorrow, endDate: window.endDate });
    }

    const plan: DayResetPlan = {
      energy,
      today: split.keep.map((task) => ({ task, to: new Date(task.scheduledDate as string) })),
      later: [],
      inbox: [],
      usedScheduler,
    };
    for (const task of moving) {
      const to = slots.get(task.id) ?? null;
      const group = !to ? plan.inbox : to <= endOfDay(now) ? plan.today : plan.later;
      group.push({ task, to });
    }
    const byTime = (a: { to: Date | null }, b: { to: Date | null }) => (a.to?.getTime() ?? 0) - (b.to?.getTime() ?? 0);
    plan.today.sort(byTime);
    plan.later.sort(byTime);
    return plan;
  }, [aiSettings.maxHoursPerDay, canAutoSchedule, generateSchedulePlan, user?.id]);

  /** Save new times, skipping tasks finished or deleted since the preview. */
  const saveTimes = useCallback(async (changes: { task: Task; scheduledDate: string | null }[]) => {
    for (const { task, scheduledDate } of changes) {
      const current = tasksRef.current.find((item) => item.id === task.id);
      if (!current || !isOpenTask(current) || current.scheduledDate === scheduledDate) continue;
      await updateTask(task.id, { scheduledDate });
    }
  }, [updateTask]);

  const applyDayReset = useCallback(async (plan: DayResetPlan) => {
    if (plan.usedScheduler) countUsage();
    await saveTimes([...plan.today, ...plan.later, ...plan.inbox].map(({ task, to }) => ({
      task,
      // Kept tasks hold their stored value, so an unchanged time is not saved again.
      scheduledDate: to && task.scheduledDate && to.getTime() === new Date(task.scheduledDate).getTime()
        ? task.scheduledDate
        : to?.toISOString() ?? null,
    })));
  }, [countUsage, saveTimes]);

  const undoDayReset = useCallback((plan: DayResetPlan) => saveTimes(
    [...plan.today, ...plan.later, ...plan.inbox].map(({ task }) => ({ task, scheduledDate: task.scheduledDate })),
  ), [saveTimes]);

  /** Run a command on an existing task. Returns false when the message should be handled another way. */
  const runCommand = useCallback(async (command: PlannerCommand, fallsBackToRange: boolean, resolved?: Task): Promise<boolean> => {
    const { replies } = PLANNER_UI_TEXT;
    const reply = (text: string, taskId?: string) => say(message('planner', text, taskId));

    if (command.kind === 'createTags') {
      const fresh = command.tags.filter((tag) => !availableTags.includes(tag));
      for (const tag of fresh) await addAvailableTag(tag);
      reply(fresh.length > 0 ? replies.tagsCreated(fresh) : replies.tagsExist(command.tags));
      return true;
    }

    const lookup = resolved
      ? ({ kind: 'found', task: resolved } as const)
      : findTaskByReference(tasksRef.current, command.ref, lastTaskIdRef.current);
    const reportsFinished = command.kind === 'done' && command.reported;
    if (lookup.kind === 'missing' && !reportsFinished && (fallsBackToRange || DRAFT_FALLBACK_KINDS.has(command.kind))) return false;
    if (lookup.kind !== 'found') {
      if (lookup.kind === 'ambiguous') reply(replies.ambiguous(lookup.options.map((task) => task.title)));
      else reply(lastTaskIdRef.current || command.ref ? replies.taskNotFound(command.ref) : replies.noTaskInFocus);
      return true;
    }
    const task = lookup.task;
    lastTaskIdRef.current = task.id;

    if (command.kind === 'find') {
      const when = task.scheduledDate ? formatPlannedWhen(new Date(task.scheduledDate)) : null;
      const assignees = task.assignedTo
        .map((id) => teamMembers.find((member) => member.id === id)?.name)
        .filter((name): name is string => Boolean(name));
      reply(replies.found({
        title: task.title,
        when,
        details: [
          getCategoryFromTags(task.tags) ?? '',
          task.estimatedTime ? PLANNER_UI_TEXT.chat.estimate(task.estimatedTime) : '',
          task.priority,
          task.status === 'done' ? 'done' : '',
          task.subtasks.length > 0 ? `${task.subtasks.filter((item) => item.completed).length}/${task.subtasks.length} subtasks` : '',
          assignees.length > 0 ? assignees.join(', ') : '',
        ].filter(Boolean),
      }), task.id);
      return true;
    }

    if (command.kind === 'pomodoro') {
      if (!hasFeature('pomodoroTimer')) return reply(replies.pomodoroUnavailable), true;
      if (task.status === 'done') return reply(replies.pomodoroDone(task.title), task.id), true;
      const minutes = task.estimatedTime && task.estimatedTime > 0 ? task.estimatedTime : POMODORO_WORK_DURATION / SECONDS_PER_MINUTE;
      startTimer(task.id, { durationMinutes: minutes });
      reply(replies.pomodoroStarted(task.title, minutes), task.id);
      return true;
    }

    if (command.kind === 'duplicate') {
      if (!canCreateTask) return reply(replies.noPermission), true;
      const now = new Date().toISOString();
      const copy: Task = {
        ...task,
        id: generateId(),
        status: 'todo',
        completedAt: null,
        actualTime: null,
        scheduledDate: null,
        createdAt: now,
        updatedAt: now,
        calendar_event_id: null,
        recurrence: RECURRENCE_NONE_CONFIG,
        subtasks: task.subtasks.map((item): Subtask => ({ ...item, id: generateId(), completed: false, createdAt: now })),
      };
      let slot: Date | undefined;
      if (canAutoSchedule()) {
        countUsage();
        const plan = await generateSchedulePlan([copy], plannerScheduleWindow(new Date()), { forceCategoryHours: true });
        slot = plan.scheduled[0]?.scheduledDate;
      }
      await addTask({ ...copy, scheduledDate: slot ? slot.toISOString() : null });
      lastTaskIdRef.current = copy.id;
      reply(replies.duplicated(task.title, slot ? formatPlannedWhen(slot) : null), copy.id);
      return true;
    }

    if (command.kind === 'assign') {
      if (!canAssignTask) return reply(replies.noPermission), true;
      const isSelf = PLANNER_CHAT_CONFIG.selfPattern.test(command.member);
      const member = isSelf ? null : findTeamMember(teamMembers, command.member);
      const memberId = isSelf ? user?.id : member?.id;
      const name = isSelf ? user?.name ?? command.member : member?.name ?? command.member;
      if (!memberId) return reply(teamMembers.length === 0 && !isSelf ? replies.noTeam : replies.memberNotFound(command.member)), true;
      if (task.assignedTo.includes(memberId)) return reply(replies.alreadyAssigned(task.title, name), task.id), true;
      await updateTask(task.id, { assignedTo: [...task.assignedTo, memberId] });
      reply(replies.assigned(task.title, name), task.id);
      return true;
    }

    if (!canEditTask) return reply(replies.noPermission), true;

    switch (command.kind) {
      case 'subtasks': {
        const now = new Date().toISOString();
        const added = command.items.map((title): Subtask => ({ id: generateId(), title, completed: false, createdAt: now }));
        await updateTask(task.id, { subtasks: [...task.subtasks, ...added] });
        reply(replies.subtasksAdded(added.length, task.title), task.id);
        return true;
      }
      case 'breakDown': {
        const existing = new Set(task.subtasks.map((item) => item.title.trim().toLowerCase()));
        const steps = breakDownSteps(task.title, task.description ?? '').filter((step) => !existing.has(step.toLowerCase()));
        if (steps.length === 0) return reply(replies.alreadyBrokenDown(task.title), task.id), true;
        const now = new Date().toISOString();
        const added = steps.map((title): Subtask => ({ id: generateId(), title, completed: false, createdAt: now }));
        await updateTask(task.id, { subtasks: [...task.subtasks, ...added] });
        reply(replies.brokenDown(steps, task.title), task.id);
        return true;
      }
      case 'tags': {
        const tags = command.tags.map(normalizeTag);
        for (const tag of tags.filter((item) => !availableTags.includes(item))) await addAvailableTag(tag);
        await updateTask(task.id, { tags: [...new Set([...task.tags, ...tags])] });
        reply(replies.tagsAdded(tags, task.title), task.id);
        return true;
      }
      case 'notes': {
        const existing = task.description ?? '';
        const isHtml = /<\/?[a-z][^>]*>/i.test(existing);
        const addition = isHtml ? `<p>${escapeHtml(command.text)}</p>` : command.text;
        const description = !existing ? addition : isHtml ? `${existing}${addition}` : `${existing}\n${addition}`;
        await updateTask(task.id, { description });
        reply(replies.notesAdded(task.title), task.id);
        return true;
      }
      case 'unschedule':
        await updateTask(task.id, { scheduledDate: null });
        reply(replies.unscheduled(task.title), task.id);
        return true;
      case 'rename':
        await updateTask(task.id, { title: command.title });
        reply(replies.renamed(task.title, command.title), task.id);
        return true;
      case 'duration':
        await updateTask(task.id, { estimatedTime: command.minutes });
        reply(replies.durationSet(task.title, PLANNER_UI_TEXT.chat.estimate(command.minutes)), task.id);
        return true;
      case 'priority':
        await updateTask(task.id, { priority: command.priority });
        reply(replies.prioritySet(task.title, command.priority), task.id);
        return true;
      case 'done':
        if (task.status === 'done') return reply(replies.alreadyDone(task.title), task.id), true;
        await updateTask(task.id, { status: 'done', completedAt: new Date().toISOString() });
        reply(replies.completed(task.title), task.id);
        return true;
      case 'move': {
        const now = new Date();
        const when = command.at ?? parsePlannerWhen(command.when, now);
        if (!when) return false;
        let start = when.date;
        const outsideHours = Boolean(command.suggested) && when.hasTime && !fitsForcedCategoryHours(task, when.date, hoursSettings);
        if (!when.hasTime || outsideHours) {
          // Only a day: let the scheduler pick a slot inside category hours, daily limits, and calendar events.
          const plan = canAutoSchedule()
            ? await generateSchedulePlan([{ ...task, scheduledDate: null }], { startDate: when.date, endDate: endOfDay(when.date) }, { forceCategoryHours: true })
            : null;
          const picked = plan?.scheduled[0]?.scheduledDate;
          if (!picked) return reply(replies.noSlotThatDay(task.title, dayLabel(when.date)), task.id), true;
          countUsage();
          start = picked;
        }
        const { tasks: [clear], eventTitle } = await keepOffCalendar([{ ...task, scheduledDate: start.toISOString() }]);
        start = new Date(clear.scheduledDate as string);
        await updateTask(task.id, { scheduledDate: clear.scheduledDate });
        const clash = tasksRef.current.find((other) => {
          if (other.id === task.id || other.status === 'done' || !other.scheduledDate) return false;
          const otherStart = new Date(other.scheduledDate);
          return otherStart.getTime() < taskEnd(task, start) && start.getTime() < taskEnd(other, otherStart);
        });
        reply([replies.moved(task.title, formatPlannedWhen(start)), eventTitle ? replies.movedOffEvent(eventTitle) : '', clash ? replies.overlaps(clash.title) : ''].filter(Boolean).join(' '), task.id);
        return true;
      }
      default:
        return false;
    }
  }, [addAvailableTag, addTask, availableTags, canAssignTask, canAutoSchedule, canCreateTask, canEditTask, countUsage, generateSchedulePlan, hasFeature, hoursSettings, keepOffCalendar, say, startTimer, teamMembers, updateTask, user?.id, user?.name]);

  /** Show new drafts and line up what to check about them. */
  const addDrafts = useCallback((drafts: PlannerDraft[], questions: PlannerQuestion[], lead = '') => {
    const placed = drafts.map((draft) => {
      const pinned = pinStatedTime(draft);
      if (!pinned.when?.hasTime || pinned.slotPinned) return pinned;
      // A time the enhanced AI proposed is only a suggestion, and only when it fits category hours.
      const { date } = pinned.when;
      const start = new Date(date);
      const suggestion: PlannerDraft = { ...pinned, when: undefined, slot: date };
      const fits = start > new Date() && fitsForcedCategoryHours(draftToTask(suggestion), start, hoursSettings) && !isTaken({ ...suggestion, slot: date, minutes: suggestion.estimatedMinutes }, stateRef.current.drafts);
      return fits ? suggestion : { ...pinned, when: { date, hasTime: false, suggested: true } };
    });
    change((prev) => ({
      ...prev,
      drafts: [...prev.drafts, ...placed],
      questions: [...prev.questions, ...questions],
      questionTotal: prev.questionTotal + questions.length,
      questionLead: prev.questions.length > 0 ? prev.questionLead : lead,
    }));
  }, [change, hoursSettings, isTaken]);

  /** Drafts that repeat an open task are dropped; the planner points to the existing task instead. */
  const withoutExisting = useCallback((drafts: PlannerDraft[]): PlannerDraft[] => {
    // Listed by project too, so a project already spread over the calendar isn't added again.
    const open = new Map(tasksRef.current.filter(isOpenTask).flatMap((task) =>
      [task.miniProject?.title, task.title].flatMap((title) => (title ? [[taskTitleKey(title), task] as const] : []))));
    return drafts.filter((draft) => {
      const existing = open.get(taskTitleKey(draft.title));
      if (!existing) return true;
      say(message('planner', PLANNER_UI_TEXT.replies.alreadyOnList(draft.title), existing.id));
      return false;
    });
  }, [say]);

  const updateDraft = useCallback((id: string, patch: Partial<PlannerDraft>) => {
    lastDraftIdRef.current = id;
    change((prev) => ({ ...prev, drafts: prev.drafts.map((draft) => (draft.id === id ? patchDraft(draft, patch) : draft)) }));
  }, [change]);

  const tryAnotherDay = useCallback((id: string, stepKey?: string) => run(async () => {
    const { drafts } = stateRef.current;
    const draft = drafts.find((item) => item.id === id);
    if (!draft) return;
    const step = stepKey ? draftSteps(draft).find((item) => item.key === stepKey) : undefined;
    if (step) {
      const open = { ...draft, ...changeStep(draft, step.key, { slot: undefined, slotPinned: false, slotMissing: false, noSlot: false }) };
      const day = step.slot ? new Date(step.slot) : new Date();
      updateDraft(id, applyStepSlots(open, await findSlots([open], drafts.filter((item) => item.id !== id), { day, stepKey: step.key })));
      return;
    }
    const after = draft.slot ? new Date(draft.slot) : new Date();
    const slot = (await findSlots([draft], drafts.filter((item) => item.id !== id), { day: after })).get(id);
    updateDraft(id, slot ? { slot: slot.toISOString(), slotPinned: false, slotMissing: false, noSlot: false } : { slot: undefined, slotPinned: false, slotMissing: true });
  }), [findSlots, run, updateDraft]);

  /** Change a draft that was named in the chat ("make the report urgent"). Returns false when it isn't about a draft. */
  const runDraftCommand = useCallback((command: PlannerCommand): boolean => {
    if (command.kind === 'createTags') return false;
    const { drafts } = stateRef.current;
    const lookup = findTaskByReference(drafts.map((draft) => draftToTask(draft)), command.ref, lastDraftIdRef.current);
    const { replies } = PLANNER_UI_TEXT;
    if (lookup.kind !== 'found') return false;
    const draft = drafts.find((item) => item.id === lookup.task.id) as PlannerDraft;
    const apply = (patch: Partial<PlannerDraft>, text: string) => {
      updateDraft(draft.id, patch);
      say(message('planner', text));
      return true;
    };
    switch (command.kind) {
      case 'priority':
        return apply({ priority: command.priority }, replies.draftPriority(draft.title, command.priority));
      case 'rename':
        return apply({ title: command.title }, replies.renamed(draft.title, command.title));
      case 'duration':
        return apply({ estimatedMinutes: command.minutes }, replies.draftDuration(draft.title, PLANNER_UI_TEXT.chat.estimate(command.minutes)));
      case 'notes':
        return apply({ notes: [draft.notes, command.text].filter(Boolean).join(' ') }, replies.notesAdded(draft.title));
      case 'unschedule':
        return apply({ slot: undefined, slotPinned: false, noSlot: true }, replies.draftInbox(draft.title));
      case 'subtasks':
      case 'breakDown': {
        const added = command.kind === 'subtasks' ? command.items : breakDownSteps(draft.title, draft.notes);
        const subtasks = cleanSteps([...(draft.subtasks ?? []), ...added], draft.title);
        return apply(
          { subtasks, stepsSuggested: false, estimatedMinutes: estimateWithSubtasks(draft.estimatedMinutes, subtasks.length) },
          replies.draftSteps(draft.title, subtasks.length),
        );
      }
      case 'move': {
        const when = parsePlannerWhen(command.when, new Date());
        if (!when) return false;
        const date = when.date.toISOString();
        if (spreadsSteps(draft)) {
          const [first] = draftSteps(draft);
          return when.hasTime
            ? apply(changeStep(draft, first.key, { slot: date, slotPinned: true, slotMissing: false, noSlot: false }), replies.projectStarts(draft.title, formatPlannedWhen(when.date)))
            : apply(startStepsOn(draft, date), replies.projectStarts(draft.title, dayLabel(when.date)));
        }
        return when.hasTime
          ? apply({ slot: date, slotPinned: true, slotMissing: false, noSlot: false }, replies.draftTime(draft.title, formatPlannedWhen(when.date)))
          : apply({ when: { date, hasTime: false }, slot: undefined, slotPinned: false, slotMissing: false, noSlot: false }, replies.draftDay(draft.title, dayLabel(when.date)));
      }
      default:
        return false;
    }
  }, [say, updateDraft]);

  /** With the enhanced planner on, let it rewrite a draft from the user's answer. Null means use the on-device rules. */
  const refineDraft = useCallback(async (draft: PlannerDraft, asked: string, answer: string): Promise<PlannerDraft | null> => {
    const now = new Date();
    try {
      const result = await requestEnhancedPlanner({
        mode: 'chat',
        text: PLANNER_ENHANCED_CONFIG.refineRequest(answer, draft.title, draft.subtasks ?? []),
        now: now.toISOString(),
        localNow: formatPlannedWhen(now),
        categoryHours: describeCategoryHours(hoursSettings),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        history: [{ role: 'planner', text: asked }],
        tasks: [],
      });
      return result.drafts.length === 1 ? toPlannerDraft(result.drafts[0]) : null;
    } catch (error) {
      logger.warn('Enhanced planner unavailable, using on-device planner', error);
      return null;
    }
  }, [hoursSettings]);

  /** Drop the current question, and close the round when it was the last one. */
  const nextQuestion = useCallback((lead = '') => {
    change((prev) => ({ ...prev, questions: prev.questions.slice(1), questionLead: lead }));
    if (stateRef.current.questions.length === 0) say(message('planner', PLANNER_UI_TEXT.questions.done));
  }, [change, say]);

  const answerQuestion = useCallback((answer: string, label?: string) => run(async () => {
    const question = stateRef.current.questions[0];
    const draft = question && stateRef.current.drafts.find((item) => item.id === question.draftId);
    if (!question || !draft || !answer.trim()) return;
    const asked = questionText(question, draft);
    lastDraftIdRef.current = draft.id;
    say(message('planner', asked), message('user', label ?? answer.trim()));

    const isTyped = label === undefined;
    if (isTyped && question.kind !== 'deadline' && aiSettings.enhancedPlannerEnabled) {
      const refined = await refineDraft(draft, asked, answer);
      if (refined) {
        const { id: _id, when, ...fields } = refined;
        updateDraft(draft.id, {
          ...fields,
          subtasks: refined.subtasks,
          notes: refined.notes ?? draft.notes,
          question: undefined,
          stepsSuggested: false,
          stepPlans: undefined,
          ...(when && !when.hasTime ? { when } : {}),
        });
        const reply = PLANNER_UI_TEXT.questions.clarified(refined.title);
        say(message('planner', reply));
        nextQuestion(reply);
        return;
      }
    }

    const outcome = applyAnswer(question, draft, answer);
    say(message('planner', outcome.reply));
    if (outcome.kind === 'again') {
      change((prev) => ({ ...prev, questionLead: outcome.reply }));
      return;
    }
    if (outcome.kind === 'drop') {
      // Removing the draft also removes its questions.
      change((prev) => ({
        ...prev,
        questions: prev.questions.slice(1),
        questionLead: outcome.reply,
        drafts: prev.drafts.filter((item) => item.id !== draft.id),
      }));
      if (stateRef.current.questions.length === 0 && stateRef.current.drafts.length > 0) say(message('planner', PLANNER_UI_TEXT.questions.done));
      return;
    }
    updateDraft(draft.id, outcome.patch);
    nextQuestion(outcome.reply);
  }), [aiSettings.enhancedPlannerEnabled, change, nextQuestion, refineDraft, run, say, updateDraft]);

  const skipQuestion = useCallback(() => nextQuestion(), [nextQuestion]);

  const skipAllQuestions = useCallback(() => {
    change((prev) => ({ ...prev, questions: [] }));
    say(message('planner', PLANNER_UI_TEXT.questions.stopped));
  }, [change, say]);

  /**
   * Opt-in: let the server's AI read the message with the open tasks and recent chat for context.
   * Returns false when it is unavailable so the on-device planner can answer instead.
   */
  const runEnhanced = useCallback(async (mode: 'chat' | 'brainDump', text: string): Promise<boolean> => {
    const { maxTasksSent, maxHistorySent, maxSubtasksSent } = PLANNER_ENHANCED_CONFIG;
    setBusy(true);
    try {
      const openTasks = tasksRef.current.filter(isOpenTask).slice(0, maxTasksSent);
      const result = await requestEnhancedPlanner({
        mode,
        text,
        now: new Date().toISOString(),
        localNow: formatPlannedWhen(new Date()),
        categoryHours: describeCategoryHours(hoursSettings),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        history: mode === 'chat'
          ? stateRef.current.messages.slice(-maxHistorySent).map(({ role, text: body }) => ({ role, text: body }))
          : [],
        tasks: openTasks.map((task) => ({
          id: task.id,
          title: task.title,
          status: task.status,
          priority: task.priority,
          scheduledDate: task.scheduledDate,
          dueDate: task.dueDate,
          when: formatTaskWhen(task),
          estimatedMinutes: task.estimatedTime,
          tags: task.tags,
          subtasks: task.subtasks.slice(0, maxSubtasksSent).map((item) => item.title),
        })),
      });

      const drafts = withoutExisting(result.drafts.map(toPlannerDraft).filter((draft): draft is PlannerDraft => draft !== null));
      const edits = mode === 'chat' ? result.edits : [];
      if (result.reply && (drafts.length > 0 || result.question || edits.length === 0)) {
        const listed = (result.tasks ?? []).filter((id) => tasksRef.current.some((task) => task.id === id));
        say(message('planner', result.reply, undefined, listed));
      } else if (!result.reply && drafts.length === 0 && edits.length === 0 && !result.question) {
        say(message('planner', PLANNER_UI_TEXT.replies.nothingFound));
      }
      for (const edit of edits) {
        const task = tasksRef.current.find((item) => item.id === edit.taskId);
        const command = task ? editToCommand(edit, task) : null;
        if (task && command) await runCommand(command, false, task);
      }
      if (drafts.length > 0) {
        // In chat the AI asks its own question, so the on-device ones would only pile on.
        addDrafts(drafts, mode === 'chat' ? [] : questionsFor(drafts), result.reply);
      }
      if (result.question) say(message('planner', result.question));
      return true;
    } catch (error) {
      logger.warn('Enhanced planner unavailable, using on-device planner', error);
      return false;
    } finally {
      setBusy(false);
    }
  }, [addDrafts, hoursSettings, runCommand, say, withoutExisting]);

  /** Thoughts only ever become drafts; they never run commands or edit existing tasks. */
  const sortThoughts = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const { brainDumpPreviewChars } = PLANNER_CHAT_CONFIG;
    say(message('user', trimmed.length > brainDumpPreviewChars ? `${trimmed.slice(0, brainDumpPreviewChars).trimEnd()}…` : trimmed));

    const sortOnDevice = () => {
      const known = [...tasksRef.current.filter(isOpenTask), ...stateRef.current.drafts].flatMap((item) =>
        'miniProject' in item && item.miniProject ? [item.title, item.miniProject.title] : [item.title]);
      const { drafts, setAside, skippedDuplicates } = parseBrainDump(trimmed, known);
      const projects = drafts.filter((draft) => draft.subtasks?.length).length;
      const summary = PLANNER_UI_TEXT.replies.thoughtsSorted({
        tasks: drafts.length - projects,
        projects,
        setAside: setAside.length,
        duplicates: skippedDuplicates,
      });
      say(message('planner', summary));
      if (setAside.length > 0) {
        change((prev) => ({
          ...prev,
          setAside: [...new Set([...prev.setAside, ...setAside])].slice(-PLANNER_THOUGHTS_CONFIG.maxSetAside),
        }));
      }
      addDrafts(drafts, questionsFor(drafts), summary);
    };

    if (!aiSettings.enhancedPlannerEnabled) {
      sortOnDevice();
      return;
    }
    void runEnhanced('brainDump', trimmed).then((handled) => {
      if (handled) return;
      say(message('planner', PLANNER_UI_TEXT.replies.enhancedUnavailable));
      sortOnDevice();
    });
  }, [addDrafts, aiSettings.enhancedPlannerEnabled, change, runEnhanced, say]);

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const { replies } = PLANNER_UI_TEXT;
    const isAsking = stateRef.current.questions.length > 0;

    if (!isAsking && looksLikeThoughtDump(trimmed)) {
      sortThoughts(trimmed);
      return;
    }
    if (isAsking && PLANNER_PROJECT_CONFIG.cancelPattern.test(trimmed)) {
      say(message('user', trimmed));
      skipAllQuestions();
      return;
    }

    const request = stripAssistantRequest(trimmed);
    const intent = detectPlannerIntent(request);
    const command = intent.kind === 'scheduleInbox' ? null : parsePlannerCommand(request);
    const isDayReset = canEditTask && PLANNER_CHAT_CONFIG.dayResetPattern.test(trimmed);

    if (isAsking && !isDayReset && intent.kind === 'drafts') {
      // A command on a known task or draft still works mid-question; anything else is the answer.
      const known = [...stateRef.current.drafts.map((draft) => draftToTask(draft)), ...tasksRef.current];
      const isCommand = command && command.kind !== 'createTags' && findTaskByReference(known, command.ref, null).kind === 'found';
      const asking = stateRef.current.questions[0];
      const askedDraft = stateRef.current.drafts.find((draft) => draft.id === asking.draftId);
      if (!isCommand && !(askedDraft && isSeparateThought(asking, askedDraft, trimmed))) {
        await answerQuestion(trimmed);
        return;
      }
    }

    say(message('user', trimmed));
    if (isDayReset) {
      say(message('planner', replies.dayReset));
      window.dispatchEvent(new CustomEvent(DAY_RESET_OPEN_EVENT));
      return;
    }
    if (command && stateRef.current.drafts.length > 0 && runDraftCommand(command)) return;

    if (aiSettings.enhancedPlannerEnabled && intent.kind !== 'scheduleInbox' && intent.kind !== 'reschedule') {
      if (await runEnhanced('chat', trimmed)) return;
      say(message('planner', replies.enhancedUnavailable));
    }

    if (!command && PLANNER_CHAT_CONFIG.conversationalPattern.test(trimmed)) {
      say(message('planner', replies.smallTalk));
      return;
    }
    if (command) {
      // Stays true if the command throws, so a failed edit isn't also turned into drafts.
      let handled = true;
      await run(async () => {
        handled = await runCommand(command, intent.kind === 'reschedule');
      });
      if (handled) return;
    }
    if (intent.kind === 'question') {
      const now = new Date();
      say(message('planner', plannerSummary(tasksRef.current, now), undefined, plannerTodayTaskIds(tasksRef.current, now)));
      return;
    }
    if (intent.kind === 'scheduleInbox') {
      await scheduleInbox();
      return;
    }
    if (intent.kind === 'reschedule') {
      await reschedule(intent.range);
      return;
    }

    const parsed = command?.kind === 'breakDown'
      ? { drafts: parsePlannerDrafts(command.ref), skipped: 0 }
      : parseChatDrafts(request);
    const parsedCount = parsed.drafts.length;
    const drafts = withoutExisting(parsed.drafts).map((draft) =>
      command?.kind === 'breakDown' && !draft.subtasks?.length
        ? { ...draft, subtasks: breakDownSteps(draft.title), stepsSuggested: true }
        : draft,
    );
    if (drafts.length === 0) {
      if (parsedCount > 0) return;
      say(message('planner', parsed.skipped > 0 ? replies.contextOnly : replies.nothingFound));
      return;
    }
    const summary = [
      replies.drafted(drafts.length, drafts.filter((draft) => draft.subtasks?.length).length),
      parsed.skipped > 0 ? replies.skippedContext(parsed.skipped) : '',
    ].filter(Boolean).join(' ');
    say(message('planner', summary));
    addDrafts(drafts, questionsFor(drafts), summary);
  }, [addDrafts, aiSettings.enhancedPlannerEnabled, answerQuestion, canEditTask, reschedule, run, runCommand, runDraftCommand, runEnhanced, say, scheduleInbox, skipAllQuestions, sortThoughts, withoutExisting]);

  const setThoughtText = useCallback((thoughtText: string) => change((prev) => ({ ...prev, thoughtText })), [change]);

  const dismissThought = useCallback((thought: string) => {
    change((prev) => ({ ...prev, setAside: prev.setAside.filter((item) => item !== thought) }));
  }, [change]);

  const makeTaskFromThought = useCallback((thought: string) => {
    dismissThought(thought);
    const title = thought.replace(/[.!?]+$/, '');
    const draft: PlannerDraft = { id: generateId(), title, priority: DEFAULT_TASK_PRIORITY, category: null, estimatedMinutes: 0 };
    draft.estimatedMinutes = estimateDraftMinutes(draft);
    addDrafts([draft], [{ draftId: draft.id, kind: 'topic' }]);
  }, [addDrafts, dismissThought]);

  const acceptDraft = useCallback((id: string) => run(async () => {
    const draft = stateRef.current.drafts.find((item) => item.id === id);
    if (draft) await commitDrafts([draft]);
  }), [commitDrafts, run]);

  const acceptAll = useCallback(() => run(() => commitDrafts(stateRef.current.drafts)), [commitDrafts, run]);

  const skipDraft = useCallback((id: string) => {
    change((prev) => ({ ...prev, drafts: prev.drafts.filter((draft) => draft.id !== id) }));
  }, [change]);

  const skipAll = useCallback(() => {
    change((prev) => ({ ...prev, drafts: [] }));
  }, [change]);

  const clear = useCallback(() => change((prev) => ({ ...EMPTY_CHAT, thoughtText: prev.thoughtText })), [change]);

  const value = useMemo<PlannerChatValue>(() => ({
    messages: state.messages,
    drafts: state.drafts,
    busy,
    send,
    sortThoughts,
    thoughtText: state.thoughtText,
    setThoughtText,
    setAside: state.setAside,
    makeTaskFromThought,
    dismissThought,
    question: state.questions[0] ?? null,
    questionIndex: state.questionTotal - state.questions.length + 1,
    questionTotal: state.questionTotal,
    questionLead: state.questionLead,
    answerQuestion,
    skipQuestion,
    skipAllQuestions,
    updateDraft,
    tryAnotherDay,
    suggestsTimes,
    acceptDraft,
    skipDraft,
    acceptAll,
    skipAll,
    scheduleInbox,
    reschedule,
    rescheduleCount,
    planDayReset,
    applyDayReset,
    undoDayReset,
    clear,
  }), [state, busy, send, sortThoughts, setThoughtText, makeTaskFromThought, dismissThought, answerQuestion, skipQuestion, skipAllQuestions, updateDraft, tryAnotherDay, suggestsTimes, acceptDraft, skipDraft, acceptAll, skipAll, scheduleInbox, reschedule, rescheduleCount, planDayReset, applyDayReset, undoDayReset, clear]);

  return <PlannerChatContext.Provider value={value}>{children}</PlannerChatContext.Provider>;
}

export function usePlannerChat(): PlannerChatValue {
  const value = useContext(PlannerChatContext);
  if (!value) throw new Error('usePlannerChat must be used inside PlannerChatProvider');
  return value;
}
