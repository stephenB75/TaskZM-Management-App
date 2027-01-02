/**
 * Steps of a drafted mini project, each with its own length and time. A draft either books as one block
 * (`draft.slot`) or spreads its steps across days (`draft.stepPlans`, keyed by step title). Pure logic.
 */

import { PLANNER_STEPS_CONFIG } from './ai-config';
import { endOfSlot } from './mini-project';
import { cleanSteps, taskTitleKey } from './planner-analysis';
import { draftToTask, type PlannerDraft, type StepPlan } from './planner-chat';
import { generateId } from './utils';
import type { Task } from '../types';

export interface DraftStep extends StepPlan {
  key: string;
  title: string;
  minutes: number;
}

/** A time a draft holds: the whole draft, or one of its steps. */
export interface DraftBooking {
  id: string;
  title: string;
  slot: string;
  slotPinned?: boolean;
  minutes: number;
}

/** True when each step gets its own time instead of one block for the whole project. */
export function spreadsSteps(draft: PlannerDraft): boolean {
  if ((draft.subtasks?.length ?? 0) < 2 || draft.noSlot || draft.slotPinned) return false;
  return draft.spread ?? (draft.estimatedMinutes >= PLANNER_STEPS_CONFIG.minMinutesToSpread && !PLANNER_STEPS_CONFIG.oneSittingPattern.test(draft.title));
}

/** The project's total split evenly, in round numbers. */
function evenStepMinutes(draft: PlannerDraft): number {
  const { minStepMinutes, stepRoundingMinutes } = PLANNER_STEPS_CONFIG;
  const share = draft.estimatedMinutes / Math.max(draft.subtasks?.length ?? 0, 1);
  return Math.max(minStepMinutes, Math.round(share / stepRoundingMinutes) * stepRoundingMinutes);
}

export function draftSteps(draft: PlannerDraft): DraftStep[] {
  const shared = evenStepMinutes(draft);
  return (draft.subtasks ?? []).map((title) => {
    const key = taskTitleKey(title);
    const plan = draft.stepPlans?.[key];
    return { ...plan, minutes: plan?.minutes ?? shared, key, title };
  });
}

function totalMinutes(steps: DraftStep[]): number {
  return steps.reduce((sum, step) => sum + step.minutes, 0);
}

export function draftMinutes(draft: PlannerDraft): number {
  return spreadsSteps(draft) ? totalMinutes(draftSteps(draft)) : draft.estimatedMinutes;
}

export function needsSlot(item: Pick<StepPlan, 'slot' | 'slotMissing' | 'noSlot'>): boolean {
  return !item.slot && !item.slotMissing && !item.noSlot;
}

/** Is a time still to be found for this draft, or for any of its steps? */
export function draftNeedsSlot(draft: PlannerDraft): boolean {
  return spreadsSteps(draft) ? draftSteps(draft).some(needsSlot) : needsSlot(draft);
}

export function stepBookingId(draft: PlannerDraft, key: string): string {
  return `${draft.id}:${key}`;
}

/** Times the draft holds now. */
export function draftBookings(draft: PlannerDraft): DraftBooking[] {
  if (!spreadsSteps(draft)) {
    return draft.slot
      ? [{ id: draft.id, title: draft.title, slot: draft.slot, slotPinned: draft.slotPinned, minutes: draft.estimatedMinutes }]
      : [];
  }
  return draftSteps(draft).flatMap((step) =>
    step.slot ? [{ id: stepBookingId(draft, step.key), title: step.title, slot: step.slot, slotPinned: step.slotPinned, minutes: step.minutes }] : []);
}

/** A held time as a task the scheduler can read. */
export function bookingTask(draft: PlannerDraft, booking: Pick<DraftBooking, 'id' | 'title' | 'minutes'> & { slot?: string }): Task {
  return {
    ...draftToTask(draft),
    id: booking.id,
    title: booking.title,
    estimatedTime: booking.minutes,
    scheduledDate: booking.slot ?? null,
    dueDate: null,
    subtasks: [],
  };
}

/** Back to "no time yet", keeping the length and whether it goes to the Inbox. Picked times stay. */
function withoutSlot<T extends StepPlan>(step: T): T {
  if (step.slotPinned) return step;
  const { slot: _slot, slotMissing: _missing, ...rest } = step;
  return rest as T;
}

/** Steps happen in order: once one has to be placed again, the unpicked ones after it are too. */
function settleOrder(steps: DraftStep[]): DraftStep[] {
  let replan = false;
  let earliest = 0;
  return steps.map((step) => {
    if (step.noSlot) return step;
    const next = step.slot && !step.slotPinned && (replan || new Date(step.slot).getTime() < earliest) ? withoutSlot(step) : step;
    if (needsSlot(next)) replan = true;
    if (next.slot) earliest = Math.max(earliest, endOfSlot(next.slot, next.minutes).getTime());
    return next;
  });
}

function planPatch(steps: DraftStep[]): Partial<PlannerDraft> {
  return {
    subtasks: steps.map((step) => step.title),
    stepPlans: Object.fromEntries(steps.map(({ key, title: _title, ...plan }) => [key, plan])),
    estimatedMinutes: totalMinutes(steps),
    spread: true,
  };
}

/** Change one step's time or length. Later steps move along when they would no longer come after it. */
export function changeStep(draft: PlannerDraft, key: string, patch: Partial<StepPlan>): Partial<PlannerDraft> {
  const steps = draftSteps(draft).map((step) => {
    if (step.key !== key) return step;
    const next = { ...step, ...patch };
    return next.minutes !== step.minutes ? withoutSlot(next) : next;
  });
  return planPatch(settleOrder(steps));
}

export function renameStep(draft: PlannerDraft, key: string, title: string): Partial<PlannerDraft> {
  const steps = draftSteps(draft);
  const titles = cleanSteps(steps.map((step) => (step.key === key ? title : step.title)), draft.title);
  // A name that repeats another step merges the two.
  if (titles.length !== steps.length) return { subtasks: titles, stepsSuggested: false };
  return { ...planPatch(steps.map((step, index) => ({ ...step, title: titles[index], key: taskTitleKey(titles[index]) }))), stepsSuggested: false };
}

/** Keep each remaining step's length and time when steps are added or removed; new steps get an average length. */
export function carrySteps(before: PlannerDraft, titles: string[]): Partial<PlannerDraft> {
  const known = new Map(draftSteps(before).map((step) => [step.key, step]));
  const minutes = evenStepMinutes(before);
  return planPatch(settleOrder(titles.map((title) => {
    const key = taskTitleKey(title);
    return { minutes, ...known.get(key), key, title };
  })));
}

/** Forget suggested times so they are looked up again. `resplit` also shares the total out evenly again. */
export function clearStepSlots(draft: PlannerDraft, resplit = false): PlannerDraft {
  if (!draft.stepPlans) return draft;
  const stepPlans = Object.fromEntries(Object.entries(draft.stepPlans).map(([key, plan]) => {
    const cleared = withoutSlot(plan);
    return [key, resplit ? { ...cleared, minutes: undefined } : cleared];
  }));
  return { ...draft, stepPlans };
}

/** Drop times that no longer work, and those of the steps after them. */
export function dropStepSlots(draft: PlannerDraft, isGone: (booking: DraftBooking) => boolean): PlannerDraft {
  const gone = new Set(draftBookings(draft).filter((booking) => !booking.slotPinned && isGone(booking)).map(({ id }) => id));
  if (gone.size === 0) return draft;
  const steps = draftSteps(draft).map((step) => (gone.has(stepBookingId(draft, step.key)) ? withoutSlot(step) : step));
  return { ...draft, ...planPatch(settleOrder(steps)) };
}

/** Write found times onto the steps that were waiting; the rest are marked as having no open time. */
export function applyStepSlots(draft: PlannerDraft, slots: Map<string, Date>): PlannerDraft {
  const steps = draftSteps(draft).map((step) => {
    if (!needsSlot(step)) return step;
    const slot = slots.get(stepBookingId(draft, step.key));
    return slot ? { ...step, slot: slot.toISOString() } : { ...step, slotMissing: true };
  });
  return { ...draft, ...planPatch(steps) };
}

/** One task per step, linked as a mini project. */
export function stepTasks(draft: PlannerDraft, createdBy?: string | null): Task[] {
  const steps = draftSteps(draft);
  const base = draftToTask(draft, createdBy);
  return steps.map((step, index) => ({
    ...base,
    id: generateId(),
    title: step.title,
    estimatedTime: step.minutes,
    scheduledDate: step.slot ?? null,
    subtasks: [],
    miniProject: { id: draft.id, title: draft.title, step: index + 1, steps: steps.length },
  }));
}

/** Start the whole project on or after a day: every step is placed again, keeping its length. */
export function startStepsOn(draft: PlannerDraft, date: string): Partial<PlannerDraft> {
  const steps = draftSteps(draft).map((step) => (step.noSlot ? step : withoutSlot({ ...step, slotPinned: false })));
  return { ...planPatch(steps), startOn: date };
}
