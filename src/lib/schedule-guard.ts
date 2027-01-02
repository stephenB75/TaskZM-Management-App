/**
 * The no-overlap rules for the calendar.
 * - The Auto Scheduler never books a task over another task or a calendar event (`settlePlan`).
 * - A task that ends up on a calendar event moves to the next free time (`movesOffCalendarEvents`).
 * Tasks may overlap each other only where the user put them by hand, so nothing here separates those.
 */

import { AI_SCHEDULING_PREP_BUFFER_MINUTES, TIME_ROUNDING_INTERVAL_MINUTES } from './ai-config';
import {
  AI_SCHEDULER_MAX_END_HOUR,
  DEFAULT_WEEKDAY_WORK_START,
  HOURS_PER_DAY,
  MINUTES_PER_HOUR,
} from './business-constants';
import { forcedCategoryWindow, getTaskCategory, parseTimeToMinutes } from './category-hours-utils';
import { getTaskSchedulingMinutes } from './daily-hours-utils';
import { isDateInRecurrence } from './recurrence';
import { buildCalendarConflictBlocksForDay, type ConflictCalendarEvent } from './time-conflict';
import { dedupeTasksForDay, getDateString, getOccurrenceDateString, parseTaskScheduledDate } from './utils';
import type { HoursSettings, Task } from '../types';

const MINUTES_PER_DAY = HOURS_PER_DAY * MINUTES_PER_HOUR;

/** Minutes from midnight. */
export interface MinuteSpan {
  start: number;
  end: number;
}

/** Hours a task may use on a day, or null when that day is off for it. */
export type WindowFor = (task: Task, day: Date) => MinuteSpan | null;

export const DEFAULT_TASK_WINDOW: MinuteSpan = {
  start: parseTimeToMinutes(DEFAULT_WEEKDAY_WORK_START),
  end: AI_SCHEDULER_MAX_END_HOUR * MINUTES_PER_HOUR,
};

/** Hours for moving a task the user placed: its category's hours when the user wants those respected. */
export const categoryWindows = (hoursSettings: HoursSettings): WindowFor => (task, day) =>
  hoursSettings.respectHours && getTaskCategory(task) ? forcedCategoryWindow(task, day, hoursSettings) : DEFAULT_TASK_WINDOW;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const minuteOfDay = (date: Date) => date.getHours() * MINUTES_PER_HOUR + date.getMinutes();
const atMinute = (day: Date, minute: number) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minute / MINUTES_PER_HOUR), minute % MINUTES_PER_HOUR);
const isRecurring = (task: Task) => Boolean(task.recurrence && task.recurrence.type !== 'none');
const durationOf = (task: Task) => getTaskSchedulingMinutes(task, { useCachedAIAnalysis: true });
const overlaps = (a: MinuteSpan, b: MinuteSpan) => a.start < b.end && b.start < a.end;

/** Open tasks with a time on this day, each on its own time. A moved occurrence replaces its series' usual time. */
function tasksOn(tasks: Task[], day: Date): { task: Task; span: MinuteSpan }[] {
  const shown = tasks.filter((task) => task.scheduledDate && isDateInRecurrence(task, day));
  return dedupeTasksForDay(shown, getDateString(day))
    .filter((task) => task.status !== 'done')
    .flatMap((task) => {
      const at = parseTaskScheduledDate(task.scheduledDate);
      if (Number.isNaN(at.getTime())) return [];
      const start = minuteOfDay(at);
      // Midnight means "this day, no time set".
      return start === 0 ? [] : [{ task, span: { start, end: start + durationOf(task) } }];
    });
}

function eventsOn(events: ConflictCalendarEvent[], day: Date): { title: string; span: MinuteSpan }[] {
  const dayKey = getDateString(day);
  return buildCalendarConflictBlocksForDay(events, day).map((block) => {
    const end = new Date(block.end);
    return {
      title: block.title,
      span: { start: minuteOfDay(new Date(block.start)), end: getDateString(end) === dayKey ? minuteOfDay(end) : MINUTES_PER_DAY },
    };
  });
}

/** Booked time on a day, with `gap` minutes kept after tasks and around events. */
function busyOn(day: Date, tasks: Task[], events: ConflictCalendarEvent[], gap: number): MinuteSpan[] {
  return [
    ...tasksOn(tasks, day).map(({ span }) => ({ start: span.start, end: span.end + gap })),
    ...eventsOn(events, day).map(({ span }) => ({ start: span.start - gap, end: span.end + gap })),
  ];
}

/** First start between `from` and `until` where the whole duration is free. */
function firstGap(busy: MinuteSpan[], minutes: number, from: number, until: number): number | null {
  const roundUp = (minute: number) => Math.ceil(minute / TIME_ROUNDING_INTERVAL_MINUTES) * TIME_ROUNDING_INTERVAL_MINUTES;
  let start = roundUp(from);
  for (const block of [...busy].sort((a, b) => a.start - b.start)) {
    if (start + minutes <= block.start) break;
    if (block.end > start) start = roundUp(block.end);
  }
  return start + minutes <= until ? start : null;
}

export interface SettleContext {
  /** Everything else with a time: saved tasks and times held for drafts. Must not include the planned tasks. */
  others: Task[];
  events: ConflictCalendarEvent[];
  rangeStart: Date;
  rangeEnd: Date;
  now: Date;
  windowFor: WindowFor;
  maxMinutesPerDay: number;
}

type PlanItem = { task: Task; scheduledDate: Date };

/**
 * Last word on a generated plan: keeps every time that is free, gives the rest the nearest free time inside the
 * range, and hands back what does not fit anywhere rather than overlapping it.
 */
export function settlePlan<T extends PlanItem>(plan: T[], context: SettleContext): { placed: T[]; unplaced: T[] } {
  const { others, events, now, windowFor, maxMinutesPerDay } = context;
  const firstDay = startOfDay(context.rangeStart);
  const lastDay = startOfDay(context.rangeEnd);
  const booked = [...others];
  const placed = new Map<T, T>();
  const unplaced: T[] = [];

  const daysFor = (task: Task, day: Date): Date[] => {
    if (!isRecurring(task)) return [day];
    const occurrences: Date[] = [];
    for (let date = day; date <= lastDay; date = addDays(date, 1)) {
      if (isDateInRecurrence(task, date)) occurrences.push(date);
    }
    return occurrences;
  };

  for (const item of [...plan].sort((a, b) => a.scheduledDate.getTime() - b.scheduledDate.getTime())) {
    const { task } = item;
    const minutes = durationOf(task);
    const at = (date: Date): T => ({ ...item, scheduledDate: date, task: { ...task, scheduledDate: date.toISOString() } });
    const day = startOfDay(item.scheduledDate);
    const busy = (on: Date, gap: number) =>
      daysFor(at(on).task, on).flatMap((date) => busyOn(date, booked, events, gap));
    const span = { start: minuteOfDay(item.scheduledDate), end: minuteOfDay(item.scheduledDate) + minutes };

    const find = (gap: number): Date | null => {
      if (!busy(day, gap).some((block) => overlaps(span, block))) return item.scheduledDate;
      const tryDay = (on: Date, from = 0): Date | null => {
        const window = windowFor(task, on);
        if (!window) return null;
        const earliest = Math.max(window.start, from, getDateString(on) === getDateString(now) ? minuteOfDay(now) + 1 : 0);
        const start = firstGap(busy(on, gap), minutes, earliest, window.end);
        return start === null ? null : atMinute(on, start);
      };
      const sameDay = tryDay(day, span.start) ?? tryDay(day);
      // A recurring task is tied to the days of its pattern, so only its time of day can change.
      if (sameDay || isRecurring(task)) return sameDay;
      const hasRoom = (on: Date) =>
        tasksOn(booked, on).reduce((total, { task: other }) => total + durationOf(other), minutes) <= maxMinutesPerDay;
      for (let on = addDays(day, 1); on <= lastDay; on = addDays(on, 1)) {
        const slot = hasRoom(on) ? tryDay(on) : null;
        if (slot) return slot;
      }
      for (let on = firstDay; on < day; on = addDays(on, 1)) {
        const slot = hasRoom(on) ? tryDay(on) : null;
        if (slot) return slot;
      }
      return null;
    };

    // Breathing room between items is a preference; not overlapping is the rule.
    const slot = find(AI_SCHEDULING_PREP_BUFFER_MINUTES) ?? find(0);
    if (!slot) {
      unplaced.push(item);
      continue;
    }
    const settled = at(slot);
    placed.set(item, settled);
    booked.push(settled.task);
  }
  return { placed: plan.flatMap((item) => placed.get(item) ?? []), unplaced };
}

/** The calendar event a task of this length would sit on, if any. */
export function eventAt(start: Date, minutes: number, events: ConflictCalendarEvent[]): { title: string } | null {
  const from = minuteOfDay(start);
  const span = { start: from, end: from + minutes };
  return eventsOn(events, start).find((event) => overlaps(span, event.span)) ?? null;
}

/** The task a task of this length would sit on, if any. */
export function taskAt(start: Date, minutes: number, tasks: Task[], ignoreId?: string | null): Task | null {
  const from = minuteOfDay(start);
  const span = { start: from, end: from + minutes };
  return tasksOn(tasks, start).find((other) => other.task.id !== ignoreId && overlaps(span, other.span))?.task ?? null;
}

interface NextFreeContext {
  tasks: Task[];
  events: ConflictCalendarEvent[];
  until: Date;
  windowFor: WindowFor;
}

/** Next time from `start` on that is clear of every task and event. Same day first, then the following days. */
export function nextFreeStart(task: Task, start: Date, { tasks, events, until, windowFor }: NextFreeContext): Date | null {
  const minutes = durationOf(task);
  const day = startOfDay(start);
  const from = minuteOfDay(start);
  const others = tasks.filter((other) => other.id !== task.id);
  const search = (on: Date, earliest: number, latest: number): Date | null => {
    for (const gap of [AI_SCHEDULING_PREP_BUFFER_MINUTES, 0]) {
      const found = firstGap(busyOn(on, others, events, gap), minutes, earliest, latest);
      if (found !== null) return atMinute(on, found);
    }
    return null;
  };

  const today = windowFor(task, day);
  const insideHours = today && from >= today.start && from + minutes <= today.end;
  const sameDay = insideHours ? search(day, from, today.end) : null;
  if (sameDay) return sameDay;

  // Stay on the day, even outside the usual hours, when the task was already outside them, is one date of a
  // series, or would miss its due date by waiting.
  const isOccurrence = getOccurrenceDateString(task.id) !== null;
  const isDue = Boolean(task.dueDate) && startOfDay(parseTaskScheduledDate(task.dueDate)) <= day;
  if (!insideHours || isOccurrence || isDue) {
    const late = search(day, from, Math.max(DEFAULT_TASK_WINDOW.end, today?.end ?? 0));
    if (late || isOccurrence) return late;
  }

  for (let on = addDays(day, 1); on <= until; on = addDays(on, 1)) {
    const window = windowFor(task, on);
    const slot = window ? search(on, window.start, window.end) : null;
    if (slot) return slot;
  }
  return null;
}

export interface CalendarMove {
  task: Task;
  to: Date;
  eventTitle: string;
}

/** Upcoming tasks that sit on a calendar event, with the next free time for each. */
export function movesOffCalendarEvents({ now, canMove, ...context }: NextFreeContext & { now: Date; canMove: (task: Task) => boolean }): CalendarMove[] {
  let { tasks } = context;
  const upcoming = tasks
    .filter((task) => {
      // Tasks made from a calendar event are that event, and a series' pattern is not a task of its own.
      if (!task.scheduledDate || task.status === 'done' || task.calendar_event_id || isRecurring(task) || !canMove(task)) return false;
      const start = parseTaskScheduledDate(task.scheduledDate);
      // Started tasks stay put.
      return start > now && start <= context.until && minuteOfDay(start) > 0 && isDateInRecurrence(task, start);
    })
    .sort((a, b) => parseTaskScheduledDate(a.scheduledDate).getTime() - parseTaskScheduledDate(b.scheduledDate).getTime());

  const moves: CalendarMove[] = [];
  for (const task of upcoming) {
    const start = parseTaskScheduledDate(task.scheduledDate);
    const event = eventAt(start, durationOf(task), context.events);
    if (!event) continue;
    const to = nextFreeStart(task, start, { ...context, tasks });
    if (!to) continue;
    moves.push({ task, to, eventTitle: event.title });
    tasks = tasks.map((other) => (other.id === task.id ? { ...other, scheduledDate: to.toISOString() } : other));
  }
  return moves;
}
