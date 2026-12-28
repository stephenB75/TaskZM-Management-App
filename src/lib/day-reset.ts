/**
 * "Reset my day": decides which open tasks still fit today for the energy the user has,
 * and which should wait. Pure logic; the scheduler finds the actual times.
 */

import { DAY_RESET_CONFIG, PRIORITY_WEIGHTS } from './ai-config';
import { MILLISECONDS_PER_MINUTE, MINUTES_PER_HOUR } from './business-constants';
import { getTaskMinutes } from './daily-hours-utils';
import { isUnfinishedTask } from './home-task-groups';
import { isSameCalendarDay, startOfDay } from './notification-task-filters';
import { isDateInRecurrence } from './recurrence';
import type { Task } from '../types';

export type DayEnergy = keyof typeof DAY_RESET_CONFIG.capacityShare;

export const DAY_ENERGY_LEVELS: DayEnergy[] = ['low', 'some', 'plenty'];

export interface DayResetSplit {
  /** Already planned for later today and still fits: keeps its time. */
  keep: Task[];
  /** Late, but fits today: needs a new time today. */
  place: Task[];
  /** Waits for another day. */
  later: Task[];
}

export interface DayResetItem {
  task: Task;
  /** New time, or null when the task goes to the Inbox. */
  to: Date | null;
}

export interface DayResetPlan {
  energy: DayEnergy;
  today: DayResetItem[];
  later: DayResetItem[];
  inbox: DayResetItem[];
  /** True when the scheduler picked times, which counts as one auto-scheduler run. */
  usedScheduler: boolean;
}

/** Minutes of tasks to aim for today, as a share of the user's daily work limit. */
export function dayCapacityMinutes(energy: DayEnergy, maxHoursPerDay: number): number {
  return Math.round(maxHoursPerDay * MINUTES_PER_HOUR * DAY_RESET_CONFIG.capacityShare[energy]);
}

const isRecurring = (task: Task) => Boolean(task.recurrence && task.recurrence.type !== 'none');

const isDueOn = (task: Task, day: Date) => Boolean(task.dueDate) && isSameCalendarDay(new Date(task.dueDate as string), day);

function isHappeningNow(task: Task, now: Date): boolean {
  if (!task.scheduledDate) return false;
  const start = new Date(task.scheduledDate).getTime();
  return start <= now.getTime() && now.getTime() < start + getTaskMinutes(task) * MILLISECONDS_PER_MINUTE;
}

/** Open one-off tasks that are late or planned for the rest of today. Recurring and calendar-event tasks stay put. */
export function dayResetCandidates(tasks: Task[], now: Date): Task[] {
  return tasks.filter((task) => {
    if (task.status === 'done' || isRecurring(task) || task.calendar_event_id) return false;
    if (isUnfinishedTask(task, now)) return true;
    return Boolean(task.scheduledDate) && isSameCalendarDay(new Date(task.scheduledDate as string), now);
  });
}

/** Time already spoken for today by tasks a reset never moves. */
function fixedMinutesToday(tasks: Task[], now: Date): number {
  const minuteOfDay = (date: Date) => date.getHours() * MINUTES_PER_HOUR + date.getMinutes();
  return tasks
    .filter((task) => task.status !== 'done' && task.scheduledDate && (isRecurring(task) || task.calendar_event_id))
    .filter((task) => isDateInRecurrence(task, startOfDay(now)))
    .filter((task) => minuteOfDay(new Date(task.scheduledDate as string)) >= minuteOfDay(now))
    .reduce((total, task) => total + getTaskMinutes(task), 0);
}

/** What matters most today first: under way, due today, priority, nearest deadline, then shortest. */
function compareForToday(now: Date) {
  const rank = (task: Task) =>
    isHappeningNow(task, now) || task.status === 'in-progress' ? 2 : isDueOn(task, now) ? 1 : 0;
  const due = (task: Task) => (task.dueDate ? new Date(task.dueDate).getTime() : Number.POSITIVE_INFINITY);
  return (a: Task, b: Task): number => {
    if (rank(a) !== rank(b)) return rank(b) - rank(a);
    if (a.priority !== b.priority) return PRIORITY_WEIGHTS[b.priority] - PRIORITY_WEIGHTS[a.priority];
    if (due(a) !== due(b)) return due(a) < due(b) ? -1 : 1;
    return getTaskMinutes(a) - getTaskMinutes(b);
  };
}

/** Still has a usable time today, so it can stay without being scheduled again. */
function holdsTimeToday(task: Task, now: Date): boolean {
  if (!task.scheduledDate) return false;
  return new Date(task.scheduledDate).getTime() >= now.getTime() || isHappeningNow(task, now);
}

/**
 * Choose what stays today. When late tasks can't be given a new time (`canPlace` false), only tasks that
 * already hold a time today compete for it, so the day isn't left empty.
 */
export function splitDay(
  candidates: Task[],
  allTasks: Task[],
  energy: DayEnergy,
  maxHoursPerDay: number,
  now: Date,
  canPlace: boolean,
): DayResetSplit {
  const eligible = canPlace ? candidates : candidates.filter((task) => holdsTimeToday(task, now));
  let remaining = dayCapacityMinutes(energy, maxHoursPerDay) - fixedMinutesToday(allTasks, now);
  const today = new Set<string>();
  for (const task of [...eligible].sort(compareForToday(now))) {
    const minutes = getTaskMinutes(task);
    if (!isHappeningNow(task, now) && minutes > remaining) continue;
    today.add(task.id);
    remaining -= minutes;
  }
  // Nothing fits: still leave one small thing, unless fixed tasks already fill the day.
  if (today.size === 0 && eligible.length > 0 && remaining > 0) {
    const smallest = eligible.reduce((best, task) => (getTaskMinutes(task) < getTaskMinutes(best) ? task : best));
    today.add(smallest.id);
  }

  const split: DayResetSplit = { keep: [], place: [], later: [] };
  for (const task of candidates) {
    if (!today.has(task.id)) split.later.push(task);
    else if (holdsTimeToday(task, now)) split.keep.push(task);
    else split.place.push(task);
  }
  return split;
}

/** A deadline that is still ahead but would be missed by the new time. */
export function missesDeadline(task: Task, to: Date, now: Date): boolean {
  if (!task.dueDate) return false;
  const due = startOfDay(new Date(task.dueDate)).getTime();
  return due >= startOfDay(now).getTime() && startOfDay(to).getTime() > due;
}
