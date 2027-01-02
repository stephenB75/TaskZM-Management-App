/**
 * Planner questions: after sorting thoughts into drafts, the planner checks a few details with the user
 * (what a loose topic means, whether guessed steps fit, when a project is due). Pure logic; one question at a time.
 */

import { PLANNER_PROJECT_CONFIG, PLANNER_THOUGHTS_CONFIG } from './ai-config';
import { PLANNER_UI_TEXT } from './navigation-constants';
import { cleanSteps, estimateWithSubtasks, isVagueTopic, startsWithAction, taskTitleKey, toSentence } from './planner-analysis';
import { buildDraft, estimateDraftMinutes, parseChatDrafts, projectKind, type PlannerDraft } from './planner-chat';
import { parsePlannerWhen, splitList } from './planner-commands';

const TEXT = PLANNER_UI_TEXT.questions;

export interface PlannerQuestion {
  draftId: string;
  /** topic: what to do about it. steps: do the guessed steps fit. deadline: when is it due. ask: the enhanced planner's own question. */
  kind: 'topic' | 'steps' | 'deadline' | 'ask';
}

export interface QuestionReply {
  label: string;
  value: string;
}

/** Changes an answer makes. `drop` means the thought turned out not to be a task. */
export type QuestionOutcome =
  | { kind: 'update'; patch: Partial<PlannerDraft>; reply: string }
  | { kind: 'drop'; reply: string }
  | { kind: 'again'; reply: string };

/** The few questions worth asking about new drafts: unclear thoughts first, then each project's steps and deadline. */
export function questionsFor(drafts: PlannerDraft[]): PlannerQuestion[] {
  const topics: PlannerQuestion[] = [];
  const steps: PlannerQuestion[] = [];
  const deadlines: PlannerQuestion[] = [];
  for (const draft of drafts) {
    if (draft.question) topics.push({ draftId: draft.id, kind: 'ask' });
    else if (!draft.subtasks?.length && !draft.when && isVagueTopic(draft.title)) topics.push({ draftId: draft.id, kind: 'topic' });
    else if (draft.stepsSuggested && draft.subtasks?.length) steps.push({ draftId: draft.id, kind: 'steps' });
    if (draft.subtasks?.length && !draft.when && !draft.slotPinned) deadlines.push({ draftId: draft.id, kind: 'deadline' });
  }
  const chosen = new Set([...topics, ...steps, ...deadlines].slice(0, PLANNER_THOUGHTS_CONFIG.maxQuestions));
  // Keep both questions about one project next to each other.
  return drafts.length === 0
    ? []
    : [
        ...topics.filter((question) => chosen.has(question)),
        ...drafts.flatMap((draft) => [...steps, ...deadlines].filter((question) => question.draftId === draft.id && chosen.has(question))),
      ];
}

export function questionText(question: PlannerQuestion, draft: PlannerDraft): string {
  switch (question.kind) {
    case 'topic':
      return TEXT.topic(draft.title);
    case 'steps':
      return TEXT.steps(draft.title, projectKind(draft.title));
    case 'deadline':
      return TEXT.deadline(draft.title);
    default:
      return draft.question ?? TEXT.topic(draft.title);
  }
}

/** One-tap answers, for when typing is too much. */
export function questionReplies(question: PlannerQuestion): readonly QuestionReply[] {
  return question.kind === 'ask' ? [] : TEXT.replies[question.kind];
}

function withSteps(draft: PlannerDraft, steps: string[]): Partial<PlannerDraft> {
  return {
    subtasks: steps,
    stepsSuggested: false,
    estimatedMinutes: estimateWithSubtasks(draft.estimatedMinutes, steps.length),
  };
}

/** Turn a mini project back into one plain task, sized as a single task. */
export function asSingleTask(draft: PlannerDraft): Partial<PlannerDraft> {
  return {
    subtasks: undefined,
    stepPlans: undefined,
    spread: undefined,
    stepsSuggested: false,
    estimatedMinutes: estimateDraftMinutes({ ...draft, subtasks: undefined }),
  };
}

function addNote(draft: PlannerDraft, text: string): string {
  return [draft.notes, toSentence(text)].filter(Boolean).join(' ');
}

function answerTopic(draft: PlannerDraft, answer: string): QuestionOutcome {
  if (answer === TEXT.values.notTask) return { kind: 'drop', reply: TEXT.dropped(draft.title) };
  if (answer === TEXT.values.keep || PLANNER_PROJECT_CONFIG.skipPattern.test(answer)) {
    return { kind: 'update', patch: {}, reply: TEXT.kept(draft.title) };
  }
  const { drafts } = parseChatDrafts(answer);
  if (drafts.length > 1) {
    const title = TEXT.sortOut(draft.title);
    const steps = cleanSteps(drafts.map((item) => item.title), title);
    return { kind: 'update', patch: { title, ...withSteps(draft, steps) }, reply: TEXT.becameProject(title, steps.length) };
  }
  const built = drafts[0] ?? buildDraft(answer, undefined, true);
  if (!built || !startsWithAction(built.title)) {
    return { kind: 'update', patch: { notes: addNote(draft, answer) }, reply: TEXT.noted(draft.title) };
  }
  const mentionsTopic = taskTitleKey(built.title).includes(taskTitleKey(draft.title));
  const { id: _id, ...fields } = built;
  return {
    kind: 'update',
    patch: {
      ...fields,
      category: built.category ?? draft.category,
      when: built.when ?? draft.when,
      notes: [draft.notes, mentionsTopic ? '' : TEXT.about(draft.title), built.notes].filter(Boolean).join(' ') || undefined,
    },
    reply: TEXT.clarified(built.title),
  };
}

function answerSteps(draft: PlannerDraft, answer: string): QuestionOutcome {
  const project = PLANNER_PROJECT_CONFIG;
  const current = draft.subtasks ?? [];
  if (project.singleTaskPattern.test(answer)) {
    return { kind: 'update', patch: asSingleTask(draft), reply: TEXT.singleTask(draft.title) };
  }
  if (project.confirmPattern.test(answer) || project.suggestPattern.test(answer) || project.skipPattern.test(answer)) {
    return { kind: 'update', patch: { stepsSuggested: false }, reply: TEXT.stepsKept(current.length) };
  }
  if (project.removeStepPattern.test(answer)) {
    const unwanted = splitList(answer.replace(project.removeStepPattern, '')).map(taskTitleKey);
    const left = current.filter((step) => !unwanted.some((key) => taskTitleKey(step).includes(key)));
    if (left.length === current.length) return { kind: 'again', reply: TEXT.stepsAgain };
    return { kind: 'update', patch: { subtasks: left, stepsSuggested: false }, reply: TEXT.stepsSet(left.length) };
  }
  const isAddition = project.addStepPattern.test(answer);
  const listed = cleanSteps(splitList(answer.replace(project.addStepPattern, '')), draft.title);
  if (listed.length === 0) return { kind: 'again', reply: TEXT.stepsAgain };
  if (!isAddition && listed.length > 1) {
    return { kind: 'update', patch: withSteps(draft, listed), reply: TEXT.stepsSet(listed.length) };
  }
  // One remark that isn't an action ("the design is already done") is context, not a step.
  if (!isAddition && !startsWithAction(listed[0])) {
    return { kind: 'update', patch: { notes: addNote(draft, answer), stepsSuggested: false }, reply: TEXT.noted(draft.title) };
  }
  const steps = cleanSteps([...current, ...listed], draft.title);
  return { kind: 'update', patch: withSteps(draft, steps), reply: TEXT.stepsSet(steps.length) };
}

function answerDeadline(answer: string): QuestionOutcome {
  if (PLANNER_PROJECT_CONFIG.skipPattern.test(answer)) return { kind: 'update', patch: {}, reply: TEXT.noDeadline };
  const when = parsePlannerWhen(answer, new Date());
  if (!when) return { kind: 'again', reply: TEXT.deadlineAgain };
  return {
    kind: 'update',
    patch: { when: { date: when.date.toISOString(), hasTime: false, by: true } },
    reply: TEXT.deadlineSet(when.date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })),
  };
}

/** A new goal typed while a question is open ("plan the product launch" when asked about the car) is not an answer. */
export function isSeparateThought(question: PlannerQuestion, draft: PlannerDraft, text: string): boolean {
  if (question.kind !== 'topic') return false;
  const { drafts } = parseChatDrafts(text);
  return drafts.length === 1 && Boolean(drafts[0].stepsSuggested) && !taskTitleKey(drafts[0].title).includes(taskTitleKey(draft.title));
}

/** What the user's answer changes, worked out on device. */
export function applyAnswer(question: PlannerQuestion, draft: PlannerDraft, answer: string): QuestionOutcome {
  const trimmed = answer.trim();
  switch (question.kind) {
    case 'topic':
      return answerTopic(draft, trimmed);
    case 'steps':
      return answerSteps(draft, trimmed);
    case 'deadline':
      return answerDeadline(trimmed);
    default: {
      const when = parsePlannerWhen(trimmed, new Date());
      return {
        kind: 'update',
        patch: {
          question: undefined,
          notes: addNote(draft, trimmed),
          ...(when && !draft.when ? { when: { date: when.date.toISOString(), hasTime: false, by: true } } : {}),
        },
        reply: TEXT.noted(draft.title),
      };
    }
  }
}
