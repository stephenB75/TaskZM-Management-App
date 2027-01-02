import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import { logger } from './logger';
import type { Task, TaskPriority, TaskStatus, RecurrenceConfig } from '../types';
import { MILLISECONDS_PER_MINUTE, MILLISECONDS_PER_HOUR, MILLISECONDS_PER_DAY, MINUTES_PER_HOUR, HOURS_PER_DAY, DAYS_IN_WEEK, PERCENTAGE_MULTIPLIER, SECONDS_PER_MINUTE, SECONDS_PER_HOUR, RECURRENCE_OCCURRENCE_ID_SUFFIX_SUBTASKS, RECURRENCE_OCCURRENCE_ID_SUFFIX_COMPLETED, RECURRENCE_NONE_CONFIG, RECURRENCE_SERIES_OCCURRENCE_SEPARATOR, STORAGE_KEY_TIME_FORMAT, STORAGE_KEY_WEEK_START } from './business-constants';
import { isDateInRecurrence } from './recurrence';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Date utilities
export function formatDate(dateStr: string | null): string {
  if (!dateStr) return 'No date';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export type TimeFormatPreference = '12h' | '24h';

/** Settings → Date, Time & Theme clock preference; defaults to 12h. */
export function getTimeFormat(): TimeFormatPreference {
  try {
    return localStorage.getItem(STORAGE_KEY_TIME_FORMAT) === '24h' ? '24h' : '12h';
  } catch {
    return '12h';
  }
}

/** Clock time for display, honoring the user's 12h/24h setting. */
export function formatClockTime(date: Date): string {
  if (isNaN(date.getTime())) return '';
  const use24h = getTimeFormat() === '24h';
  return date.toLocaleTimeString('en-US', {
    hour: use24h ? '2-digit' : 'numeric',
    minute: '2-digit',
    hourCycle: use24h ? 'h23' : 'h12',
  });
}

export function getClockHourCycle(): 'h12' | 'h23' {
  return getTimeFormat() === '24h' ? 'h23' : 'h12';
}

/** Hour-only label (e.g. calendar gutter): "9 AM" or "09:00". */
export function formatHourLabel(date: Date): string {
  if (getTimeFormat() === '24h') {
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  }
  return date.toLocaleTimeString('en-US', { hour: 'numeric' });
}

export function formatTime(dateStr: string): string {
  return formatClockTime(parseChronologicalTimeSource(dateStr));
}

export function formatTimeAMPM(dateStr: string | null): string | null {
  if (!dateStr) return null;
  const date = parseChronologicalTimeSource(dateStr);
  if (isNaN(date.getTime())) return null;
  return formatClockTime(date);
}

/** Returns time part (e.g. "11:00") and period ("AM" | "PM") for styling AM/PM separately. */
export function getTimeAndPeriod(dateStr: string | null): { timePart: string; period: 'AM' | 'PM' } | null {
  if (!dateStr) return null;
  const date = parseChronologicalTimeSource(dateStr);
  if (isNaN(date.getTime())) return null;
  const hours = date.getHours();
  const period: 'AM' | 'PM' = hours < 12 ? 'AM' : 'PM';
  const hour12 = hours % 12 || 12;
  const minutes = date.getMinutes();
  const timePart = `${hour12}:${minutes.toString().padStart(2, '0')}`;
  return { timePart, period };
}

/** Like getTimeAndPeriod, but for display: 24h users get "14:05" with no period. */
export function getDisplayTimeAndPeriod(
  dateStr: string | null,
): { timePart: string; period: 'AM' | 'PM' | null } | null {
  if (getTimeFormat() === '12h') return getTimeAndPeriod(dateStr);
  if (!dateStr) return null;
  const date = parseChronologicalTimeSource(dateStr);
  if (isNaN(date.getTime())) return null;
  return { timePart: formatClockTime(date), period: null };
}

export function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / MILLISECONDS_PER_MINUTE);
  const diffHours = Math.floor(diffMs / MILLISECONDS_PER_HOUR);
  const diffDays = Math.floor(diffMs / MILLISECONDS_PER_DAY);

  if (diffMins < 1) return 'Just now';
  if (diffMins < MINUTES_PER_HOUR) return `${diffMins}m ago`;
  if (diffHours < HOURS_PER_DAY) return `${diffHours}h ago`;
  if (diffDays < DAYS_IN_WEEK) return `${diffDays}d ago`;
  return formatDate(dateStr);
}

export function getWeekDates(startDate?: Date): Date[] {
  const start = startDate || new Date();
  const dates: Date[] = [];
  
  for (let i = 0; i < DAYS_IN_WEEK; i++) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    dates.push(date);
  }
  
  return dates;
}

export function isSameDay(date1: Date, date2: Date): boolean {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}

/**
 * Get date string in YYYY-MM-DD format using LOCAL timezone
 * This ensures tasks are assigned to the correct day based on user's local time,
 * not UTC (which can cause tasks to appear on wrong day in some timezones)
 */
export function getDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** True when an ISO datetime string includes Z or a numeric UTC offset. */
export function hasExplicitTimezoneInIso(iso: string): boolean {
  const s = iso.trim();
  if (/Z$/i.test(s)) return true;
  // +00:00, -04:00, +0000, or fractional seconds before offset
  if (/[+-]\d{2}:\d{2}(?::\d{2})?$/i.test(s)) return true;
  if (/[+-]\d{4}$/i.test(s)) return true;
  return false;
}

/**
 * Parse calendar event start/end string to a Date for correct local-time display and sorting.
 * - Date-only (YYYY-MM-DD): local midnight.
 * - ISO with Z or offset: parsed as-is (correct UTC/local).
 * - ISO datetime without Z or offset: treated as UTC so kanban/week view shows correct local time.
 */
export function parseCalendarEventTime(isoString: string | number | null | undefined): Date {
  if (isoString == null || isoString === '') return new Date(Number.NaN);
  if (typeof isoString === 'number') return new Date(isoString);
  let s = String(isoString).trim();
  // Postgres / Supabase timestamptz may use a space separator instead of T
  if (/^\d{4}-\d{2}-\d{2} \d/.test(s)) {
    s = s.replace(' ', 'T');
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    if (!Number.isNaN(y) && !Number.isNaN(m) && !Number.isNaN(d)) {
      return new Date(y, m - 1, d);
    }
  }
  // Naive ISO datetimes from APIs/DB are UTC instants; appending Z ensures correct local conversion
  if (/^\d{4}-\d{2}-\d{2}T\d/.test(s) && !hasExplicitTimezoneInIso(s)) {
    return new Date(s + 'Z');
  }
  return new Date(s);
}

/** Normalize calendar fetch bounds: start at local midnight, end at local end-of-day (inclusive). */
export function toCalendarQueryRangeIso(
  startDate: Date | string,
  endDate: Date | string,
): { startIso: string; endIso: string } {
  if (typeof startDate === 'string' && typeof endDate === 'string') {
    return { startIso: startDate, endIso: endDate };
  }

  const start =
    typeof startDate === 'string'
      ? new Date(startDate)
      : new Date(startDate.getTime());
  if (typeof startDate !== 'string') {
    start.setHours(0, 0, 0, 0);
  }

  const end =
    typeof endDate === 'string'
      ? new Date(endDate)
      : new Date(endDate.getTime());
  if (typeof endDate !== 'string') {
    end.setHours(23, 59, 59, 999);
  }

  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

/** Parse a task or calendar ISO timestamp for display/sort (shared rules with parseCalendarEventTime). */
export function parseChronologicalTimeSource(timeSource: string | number | Date | null | undefined): Date {
  if (timeSource == null || timeSource === '') return new Date(Number.NaN);
  if (typeof timeSource === 'number') return new Date(timeSource);
  if (typeof timeSource === 'string') {
    const trimmed = timeSource.trim();
    if (/^\d{4}-\d{2}-\d{2}(T|$)/.test(trimmed)) {
      return parseCalendarEventTime(trimmed);
    }
    return new Date(trimmed);
  }
  return new Date(timeSource.getTime());
}

/**
 * Parse task scheduledDate for scheduling, conflict detection, and display.
 * Uses the same timezone rules as calendar events (naive ISO from DB = UTC instant).
 */
export function parseTaskScheduledDate(value: string | Date | null | undefined): Date {
  return parseChronologicalTimeSource(value);
}

/** Local calendar day key (YYYY-MM-DD) for a task scheduledDate. */
export function getTaskScheduledDateKey(value: string | Date | null | undefined): string | null {
  const parsed = parseTaskScheduledDate(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return getDateString(parsed);
}

/**
 * Parse YYYY-MM-DD string as local midnight (not UTC).
 * Use this when comparing to "today" or column dates so tasks appear on the correct day in all timezones.
 */
export function dateStringToLocalDate(dateString: string): Date {
  const s = (dateString || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    if (!Number.isNaN(y) && !Number.isNaN(m) && !Number.isNaN(d)) {
      return new Date(y, m - 1, d);
    }
  }
  const fallback = new Date(dateString);
  return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
}

/** True when a date string carries an explicit time-of-day (not local midnight). */
export function hasExplicitTimeOfDay(timeSource: Date | string): boolean {
  const src = typeof timeSource === 'string' ? new Date(timeSource) : new Date(timeSource.getTime());
  if (Number.isNaN(src.getTime())) return false;
  return src.getHours() !== 0 || src.getMinutes() !== 0 || src.getSeconds() !== 0 || src.getMilliseconds() !== 0;
}

/** Time source for chronological sort: scheduledDate, or dueDate only when it has a time-of-day. */
export function getTaskTimeSourceForSort(task: Pick<Task, 'scheduledDate' | 'dueDate'>): string | null {
  if (task.scheduledDate) return task.scheduledDate;
  if (task.dueDate && hasExplicitTimeOfDay(task.dueDate)) return task.dueDate;
  return null;
}

/**
 * Map a time source onto a reference calendar day (local midnight + time-of-day).
 * Use when sorting tasks and calendar events together within one day; recurring tasks
 * keep a base scheduledDate on another day but should order by their assigned time-of-day.
 */
export function getSortTimestampOnDay(referenceDay: Date, timeSource: Date | string): number {
  const ref = new Date(referenceDay);
  ref.setHours(0, 0, 0, 0);
  const src = parseChronologicalTimeSource(timeSource);
  if (Number.isNaN(src.getTime())) return Number.MAX_SAFE_INTEGER;
  ref.setHours(src.getHours(), src.getMinutes(), src.getSeconds(), src.getMilliseconds());
  return ref.getTime();
}

/** Minutes since local midnight on referenceDay (for compact comparisons). */
export function getSortMinutesOnDay(referenceDay: Date, timeSource: Date | string): number {
  const sortTime = getSortTimestampOnDay(referenceDay, timeSource);
  if (sortTime === Number.MAX_SAFE_INTEGER) return Number.MAX_SAFE_INTEGER;
  const ref = new Date(referenceDay);
  ref.setHours(0, 0, 0, 0);
  return Math.round((sortTime - ref.getTime()) / MILLISECONDS_PER_MINUTE);
}

/** Chronological sort key for a task on a given display day (scheduledDate, else timed dueDate). */
export function getTaskSortTimeOnDay(referenceDay: Date, task: Pick<Task, 'scheduledDate' | 'dueDate'>): number {
  const source = getTaskTimeSourceForSort(task);
  if (!source) return Number.MAX_SAFE_INTEGER;
  return getSortTimestampOnDay(referenceDay, source);
}

/** Chronological sort key for a calendar event on a given display day. */
export function getCalendarEventSortTimeOnDay(referenceDay: Date, eventStartIso: string | number): number {
  const start = String(eventStartIso ?? '').trim();
  if (!start) return Number.MAX_SAFE_INTEGER;
  return getSortTimestampOnDay(referenceDay, parseCalendarEventTime(start));
}

/** Compare two tasks by assigned time-of-day on a reference day (earliest first; no time last). */
export function compareTasksByScheduledTimeOnDay(a: Task, b: Task, referenceDay: Date): number {
  const timeA = getTaskSortTimeOnDay(referenceDay, a);
  const timeB = getTaskSortTimeOnDay(referenceDay, b);
  if (timeA !== timeB) return timeA - timeB;
  return (a.id || '').localeCompare(b.id || '');
}

/** Stable chronological compare for mixed tasks and calendar events on one day (earliest first). */
export function compareChronologicalItemsOnDay(
  aSortTime: number,
  bSortTime: number,
  aId?: string,
  bId?: string,
): number {
  if (aSortTime !== bSortTime) return aSortTime - bSortTime;
  if (aId && bId) return aId.localeCompare(bId);
  return 0;
}

/** Build tasks + calendar events for one kanban column, sorted by assigned local time-of-day. */
export function buildSortedKanbanDayItems<T extends { id: string; start: string }>(
  referenceDay: Date,
  tasks: Task[],
  events: T[],
): Array<
  | { type: 'task'; task: Task; sortTime: number; itemId: string }
  | { type: 'event'; event: T; sortTime: number; itemId: string }
> {
  const items: Array<
    | { type: 'task'; task: Task; sortTime: number; itemId: string }
    | { type: 'event'; event: T; sortTime: number; itemId: string }
  > = [];

  for (const task of tasks) {
    items.push({
      type: 'task',
      task,
      sortTime: getTaskSortTimeOnDay(referenceDay, task),
      itemId: task.id,
    });
  }

  for (const event of events) {
    if (!event?.id || event.start == null || event.start === '') continue;
    items.push({
      type: 'event',
      event,
      sortTime: getCalendarEventSortTimeOnDay(referenceDay, event.start),
      itemId: event.id,
    });
  }

  items.sort((a, b) =>
    compareChronologicalItemsOnDay(Number(a.sortTime), Number(b.sortTime), a.itemId, b.itemId),
  );
  return items;
}

/**
 * Calculate total tracked time across all occurrences in a recurring task series
 * Includes both completed occurrences and active occurrences
 * @param baseTaskId - The base recurring task ID (without date suffix)
 * @param allTasks - All tasks to search through
 * @returns Total minutes tracked across all occurrences
 */
export function calculateRecurringTaskSeriesTotalTime(baseTaskId: string, allTasks: Array<{ id: string; actualTime?: number | null }>): number {
  // Find all tasks that belong to this recurring series:
  // 1. Base task (may hold time for legacy or first occurrence)
  // 2. Per-occurrence records: baseId + _subtasks_ + date (subtasks + actualTime per occurrence)
  // 3. Legacy active occurrences: baseId__date (kanban/today)
  // 4. Completed occurrences: baseId + _completed_ + date
  const seriesTasks = allTasks.filter(t => {
    if (t.id === baseTaskId) return true;
    if (t.id.startsWith(`${baseTaskId}${RECURRENCE_OCCURRENCE_ID_SUFFIX_SUBTASKS}`)) return true;
    if (t.id.startsWith(`${baseTaskId}${RECURRENCE_SERIES_OCCURRENCE_SEPARATOR}`)) return true;
    if (t.id.startsWith(`${baseTaskId}${RECURRENCE_OCCURRENCE_ID_SUFFIX_COMPLETED}`)) return true;
    return false;
  });
  
  // Sum up all actualTime values
  return seriesTasks.reduce((total, task) => {
    const time = task.actualTime || 0;
    return total + time;
  }, 0);
}

const SERIES_OCCURRENCE_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * If taskId is a series occurrence id (baseId__YYYY-MM-DD), return the baseId; otherwise null.
 * Used to find all tasks in a series and for "Edit series" / series time total.
 */
export function getSeriesBaseId(taskId: string): string | null {
  if (!taskId || !taskId.includes(RECURRENCE_SERIES_OCCURRENCE_SEPARATOR)) return null;
  const parts = taskId.split(RECURRENCE_SERIES_OCCURRENCE_SEPARATOR);
  if (parts.length !== 2) return null;
  const datePart = parts[1];
  if (!SERIES_OCCURRENCE_DATE_REGEX.test(datePart)) return null;
  return parts[0] || null;
}

/**
 * True when the task is a recurring series "base" (holds recurrence pattern, not an occurrence).
 * Such a task has recurrence.type !== 'none' and an id that does not contain the series occurrence separator.
 */
export function isSeriesBaseTask(task: { id?: string; recurrence?: { type?: string } }): boolean {
  if (!task?.id || !task.recurrence || task.recurrence.type === 'none') return false;
  return !task.id.includes(RECURRENCE_SERIES_OCCURRENCE_SEPARATOR);
}

/**
 * Normalize an occurrence id suffix (date part after __) to YYYY-MM-DD for comparison.
 * Handles both "YYYY-MM-DD" and ISO datetime "YYYY-MM-DDTHH:mm:ss..." from APIs.
 */
function occurrenceSuffixToDateString(suffix: string): string | null {
  const trimmed = (suffix || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return null;
  return getDateString(d);
}

/**
 * For a series occurrence task id (baseId__suffix), return the normalized YYYY-MM-DD.
 * Returns null if taskId is not a series occurrence id. Handles API-style suffixes (ISO datetime).
 */
export function getOccurrenceDateString(taskId: string): string | null {
  if (!taskId || !taskId.includes(RECURRENCE_SERIES_OCCURRENCE_SEPARATOR)) return null;
  const parts = taskId.split(RECURRENCE_SERIES_OCCURRENCE_SEPARATOR);
  if (parts.length !== 2) return null;
  return occurrenceSuffixToDateString(parts[1]);
}

/**
 * Series key for dedupe: (baseId, dateStr). Null for non-series tasks.
 * Used so we show at most one task per (baseId, date) per day.
 */
export function getSeriesKeyForTask(
  task: { id?: string; recurrence?: { type?: string } },
  dateString: string
): { baseId: string; dateStr: string } | null {
  if (!task?.id) return null;
  let baseId = getSeriesBaseId(task.id);
  if (baseId !== null) {
    const dateStr = getOccurrenceDateString(task.id);
    if (dateStr) return { baseId, dateStr };
    const fallback = task.id.split(RECURRENCE_SERIES_OCCURRENCE_SEPARATOR)[1];
    if (fallback) {
      const normalized = occurrenceSuffixToDateString(fallback);
      if (normalized) return { baseId, dateStr: normalized };
    }
    return { baseId, dateStr: dateString };
  }
  // Occurrence with non-strict id (e.g. baseId__2025-02-26T00:00:00Z from API) – getSeriesBaseId returns null; still group with base for dedupe
  if (task.id.includes(RECURRENCE_SERIES_OCCURRENCE_SEPARATOR)) {
    const parts = task.id.split(RECURRENCE_SERIES_OCCURRENCE_SEPARATOR);
    if (parts.length === 2 && parts[0]) {
      const baseIdFromSplit = parts[0];
      const dateStrFromSuffix = getOccurrenceDateString(task.id);
      if (dateStrFromSuffix) return { baseId: baseIdFromSplit, dateStr: dateStrFromSuffix };
    }
  }
  if (isSeriesBaseTask(task)) return { baseId: task.id, dateStr: dateString };
  return null;
}

/**
 * Dedupe tasks so at most one task per (baseId, date) is shown. Prefer occurrence over base; then by updatedAt desc.
 * Call with the already-filtered list for the day (dateString is that day).
 */
export function dedupeTasksForDay(tasks: Task[], dateString: string): Task[] {
  if (!Array.isArray(tasks)) return [];
  const keyToTasks = new Map<string, Task[]>();
  for (const task of tasks) {
    const key = getSeriesKeyForTask(task, dateString);
    if (!key) {
      const id = task.id ?? `no-id-${Math.random()}`;
      keyToTasks.set(id, [task]);
      continue;
    }
    const groupKey = `${key.baseId}\0${key.dateStr}`;
    const list = keyToTasks.get(groupKey) ?? [];
    list.push(task);
    keyToTasks.set(groupKey, list);
  }
  const result: Task[] = [];
  for (const list of keyToTasks.values()) {
    if (list.length === 1) {
      result.push(list[0]);
      continue;
    }
    list.sort((a, b) => {
      const aOcc = (a.id ?? '').includes(RECURRENCE_SERIES_OCCURRENCE_SEPARATOR) ? 1 : 0;
      const bOcc = (b.id ?? '').includes(RECURRENCE_SERIES_OCCURRENCE_SEPARATOR) ? 1 : 0;
      if (aOcc !== bOcc) return bOcc - aOcc;
      const aUp = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const bUp = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      return bUp - aUp;
    });
    result.push(list[0]);
  }
  return result;
}

/**
 * Tasks scheduled on a calendar day (YYYY-MM-DD local), matching week/kanban day columns.
 * Includes recurring, series occurrences, and completed occurrences; sorted by time-of-day.
 */
export function getTasksForDayView(tasks: Task[], dateString: string): Task[] {
  if (!Array.isArray(tasks)) return [];

  try {
    const checkDate = dateStringToLocalDate(dateString);
    if (isNaN(checkDate.getTime())) return [];

    const sorted = tasks
      .filter((task) => {
        if (!task || typeof task !== 'object') return false;
        if (task.id.includes(RECURRENCE_OCCURRENCE_ID_SUFFIX_SUBTASKS)) return false;
        if (isSeriesBaseTask(task) && hasSeriesOccurrenceForDate(tasks, task.id, dateString)) return false;
        if (!task.id.includes(RECURRENCE_SERIES_OCCURRENCE_SEPARATOR) && hasSeriesOccurrenceForDate(tasks, task.id, dateString)) {
          return false;
        }
        if (task.id.includes(RECURRENCE_OCCURRENCE_ID_SUFFIX_COMPLETED)) {
          const suffix = RECURRENCE_OCCURRENCE_ID_SUFFIX_COMPLETED;
          const datePart = task.id.split(suffix)[1];
          return datePart === dateString;
        }
        if (task.recurrence && task.recurrence.type !== 'none' && !task.scheduledDate) return false;

        try {
          if (!isDateInRecurrence(task, checkDate)) return false;
          if (task.recurrence && task.recurrence.type !== 'none') {
            const completedOccurrenceId = `${task.id}${RECURRENCE_OCCURRENCE_ID_SUFFIX_COMPLETED}${dateString}`;
            if (tasks.some((t) => t.id === completedOccurrenceId)) return false;
          }
          return true;
        } catch (error) {
          logger.error('Error checking date in recurrence:', error, task);
          return false;
        }
      })
      .sort((a, b) => {
        try {
          return compareTasksByScheduledTimeOnDay(a, b, checkDate);
        } catch (error) {
          logger.error('Error sorting tasks for day view:', error, a, b);
          return 0;
        }
      });

    return dedupeTasksForDay(sorted, dateString);
  } catch (error) {
    logger.error('Error in getTasksForDayView:', error);
    return [];
  }
}

/**
 * True when there is a series occurrence task (baseId__dateStr) for the given date.
 * Used so day views show the occurrence and hide the base to avoid duplicates.
 * Matches exact id (baseId__YYYY-MM-DD) and also occurrence ids whose date part
 * normalizes to dateString (e.g. from API as baseId__YYYY-MM-DDTHH:mm:ssZ).
 */
export function hasSeriesOccurrenceForDate(
  tasks: Array<{ id: string }>,
  baseId: string,
  dateString: string
): boolean {
  const prefix = `${baseId}${RECURRENCE_SERIES_OCCURRENCE_SEPARATOR}`;
  return tasks.some((t) => {
    if (!t.id || !t.id.startsWith(prefix)) return false;
    const suffix = t.id.slice(prefix.length);
    const normalized = occurrenceSuffixToDateString(suffix);
    return normalized === dateString;
  });
}

export function isOverdue(dueDate: string | null): boolean {
  if (!dueDate) return false;
  const due = new Date(dueDate);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return due < now;
}

// Task utilities
export function getPriorityColor(priority: TaskPriority): string {
  const colors = {
    low: 'text-gray-600 bg-gray-50 border-gray-200 dark:text-gray-400 dark:bg-muted dark:border-border',
    medium: 'text-blue-600 bg-blue-50 border-blue-200 dark:text-blue-400 dark:bg-blue-950/30 dark:border-blue-800',
    high: 'text-orange-600 bg-orange-50 border-orange-200 dark:text-orange-400 dark:bg-orange-950/30 dark:border-orange-800',
    urgent: 'text-red-600 bg-red-50 border-red-200 dark:text-red-400 dark:bg-red-950/30 dark:border-red-800',
  };
  return colors[priority];
}

export function getStatusColor(status: TaskStatus): string {
  const colors = {
    'todo': 'text-gray-600 bg-gray-50 border-gray-200 dark:text-gray-400 dark:bg-muted dark:border-border',
    'in-progress': 'text-blue-600 bg-blue-50 border-blue-200 dark:text-blue-400 dark:bg-blue-950/30 dark:border-blue-800',
    'done': 'text-green-600 bg-green-50 border-green-200 dark:text-green-400 dark:bg-green-950/30 dark:border-green-800',
    'on-hold': 'text-yellow-600 bg-yellow-50 border-yellow-200 dark:text-yellow-400 dark:bg-yellow-950/30 dark:border-yellow-800',
  };
  return colors[status];
}

export function calculateProgress(task: Task): number {
  if (!task.subtasks || task.subtasks.length === 0) {
    return task.status === 'done' ? PERCENTAGE_MULTIPLIER : 0;
  }
  
  const completed = task.subtasks.filter(st => st.completed).length;
  return Math.round((completed / task.subtasks.length) * PERCENTAGE_MULTIPLIER);
}

export function generateId(): string {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Time utilities
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / SECONDS_PER_HOUR);
  const minutes = Math.floor((seconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const secs = seconds % SECONDS_PER_MINUTE;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  }
  return `${secs}s`;
}

export function parseDuration(durationStr: string): number {
  const hoursMatch = durationStr.match(/(\d+)h/);
  const minutesMatch = durationStr.match(/(\d+)m/);
  const secondsMatch = durationStr.match(/(\d+)s/);

  const hours = hoursMatch ? parseInt(hoursMatch[1]) : 0;
  const minutes = minutesMatch ? parseInt(minutesMatch[1]) : 0;
  const seconds = secondsMatch ? parseInt(secondsMatch[1]) : 0;

  return hours * SECONDS_PER_HOUR + minutes * SECONDS_PER_MINUTE + seconds;
}

// Filter and search utilities
export function filterTasks(tasks: Task[], filters: {
  status?: TaskStatus[];
  priority?: TaskPriority[];
  projects?: string[];
  searchQuery?: string;
}): Task[] {
  return tasks.filter(task => {
    if (filters.status && !filters.status.includes(task.status)) {
      return false;
    }
    
    if (filters.priority && !filters.priority.includes(task.priority)) {
      return false;
    }
    
    if (filters.projects && !filters.projects.includes(task.projectId)) {
      return false;
    }
    
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase();
      return (
        (task.title?.toLowerCase().includes(query) || false) ||
        (task.description?.toLowerCase().includes(query) || false) ||
        (task.tags && task.tags.some(tag => tag.toLowerCase().includes(query)))
      );
    }
    
    return true;
  });
}

export function sortTasks(tasks: Task[], sortBy: 'dueDate' | 'priority' | 'createdAt' | 'title', order: 'asc' | 'desc' = 'asc'): Task[] {
  if (!Array.isArray(tasks)) return [];
  const sorted = [...tasks].sort((a, b) => {
    let comparison = 0;
    
    switch (sortBy) {
      case 'dueDate':
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        comparison = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
        break;
      case 'priority':
        const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
        comparison = priorityOrder[b.priority] - priorityOrder[a.priority];
        break;
      case 'createdAt':
        comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        break;
      case 'title':
        comparison = a.title.localeCompare(b.title);
        break;
    }
    
    return order === 'asc' ? comparison : -comparison;
  });
  
  return sorted;
}

// Export utilities
export function exportToCSV(tasks: Task[]): string {
  const headers = ['Title', 'Description', 'Status', 'Priority', 'Due Date', 'Project', 'Tags'];
  const rows = tasks.map(task => [
    task.title,
    task.description,
    task.status,
    task.priority,
    task.dueDate || '',
    task.projectId,
    (task.tags || []).join('; ')
  ]);
  
  const csv = [headers, ...rows]
    .map(row => row.map(cell => `"${cell}"`).join(','))
    .join('\n');
  
  return csv;
}

export function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Local storage utilities
// Get the current user ID from localStorage (set on signin/signup)
function getCurrentUserId(): string | null {
  try {
    return localStorage.getItem('taskzm_current_user_id');
  } catch {
    return null;
  }
}

// Set the current user ID in localStorage
function setCurrentUserId(userId: string): void {
  try {
    localStorage.setItem('taskzm_current_user_id', userId);
  } catch (error) {
    logger.error('Failed to set current user ID:', error);
  }
}

// Clear all user data from localStorage
export function clearUserLocalStorage(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (
        key === 'tasks' ||
        key === 'projects' ||
        key === 'folders' ||
        key === 'availableTags' ||
        key === 'hoursSettings' ||
        key === 'rolloverSettings' ||
        key === 'pending_task_deletes' ||
        key === 'pending_task_saves' ||
        key === 'ai-settings' ||
        key.startsWith('taskzm_') ||
        key.startsWith('subscription_') ||
        key.startsWith('calendar_') ||
        key.startsWith('last_sync_timestamp_') ||
        key.startsWith('last_etag_')
      )) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => {
      try {
        localStorage.removeItem(key);
      } catch (e) {
        logger.warn(`Failed to remove localStorage key: ${key}`, e);
      }
    });
    logger.debug(`Cleared ${keysToRemove.length} localStorage keys`);
  } catch (error) {
    logger.error('Error clearing localStorage:', error);
  }
}

/**
 * Get week start setting from localStorage
 * @returns 'sunday' | 'monday' - defaults to 'sunday'
 */
export function getWeekStart(): 'sunday' | 'monday' {
  const stored = localStorage.getItem(STORAGE_KEY_WEEK_START);
  return (stored === 'sunday' || stored === 'monday') ? stored : 'sunday';
}

/** 0 when weeks start on Sunday, 1 when on Monday (matches Date#getDay). */
export function getWeekStartDayIndex(): number {
  return getWeekStart() === 'monday' ? 1 : 0;
}

/** Days between `date` and the first day of its week (0–6), honoring the week-start setting. */
export function daysSinceWeekStart(date: Date): number {
  return (date.getDay() - getWeekStartDayIndex() + DAYS_IN_WEEK) % DAYS_IN_WEEK;
}

/** Rotate Sunday-first weekday labels to the user's week start. */
export function rotateWeekdayLabels<T>(sundayFirst: readonly T[]): T[] {
  const offset = getWeekStartDayIndex();
  return [...sundayFirst.slice(offset), ...sundayFirst.slice(0, offset)];
}

export function getFromLocalStorage<T>(key: string, defaultValue: T, userId?: string | null): T {
  try {
    // If userId is provided, check if it matches the stored user
    if (userId) {
      const storedUserId = getCurrentUserId();
      if (storedUserId && storedUserId !== userId) {
        // Different user - don't return old data
        logger.debug(`User mismatch: stored=${storedUserId}, current=${userId}, skipping localStorage for key: ${key}`);
        return defaultValue;
      }
    }
    
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch {
    return defaultValue;
  }
}

let localStorageFrozen = false;

/** Ignore saves until the page reloads: the open workspace just changed underneath them. */
export function freezeLocalStorage(): void {
  localStorageFrozen = true;
}

export function saveToLocalStorage<T>(key: string, value: T, userId?: string | null): void {
  if (localStorageFrozen) return;
  try {
    // If userId is provided, store it to track which user's data this is
    if (userId) {
      setCurrentUserId(userId);
    }
    
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    logger.error('Failed to save to localStorage:', error);
  }
}

// Task dependency utilities
export function isTaskBlocked(task: Task, allTasks: Task[]): boolean {
  if (!task.dependencies || task.dependencies.length === 0) return false;
  
  return task.dependencies.some(depId => {
    const depTask = allTasks.find(t => t.id === depId);
    return depTask && depTask.status !== 'done';
  });
}

export function getIncompleteDependencies(task: Task, allTasks: Task[]): Task[] {
  if (!task.dependencies) return [];
  return task.dependencies
    .map(depId => allTasks.find(t => t.id === depId))
    .filter(t => t && t.status !== 'done') as Task[];
}

export function getCompleteDependencies(task: Task, allTasks: Task[]): Task[] {
  if (!task.dependencies) return [];
  return task.dependencies
    .map(depId => allTasks.find(t => t.id === depId))
    .filter(t => t && t.status === 'done') as Task[];
}

export function getDependentTasks(taskId: string, allTasks: Task[]): Task[] {
  return allTasks.filter(t => t.dependencies && t.dependencies.includes(taskId));
}

export function hasCircularDependency(
  taskId: string,
  newDepId: string,
  allTasks: Task[]
): boolean {
  const visited = new Set<string>();
  
  function checkCycle(currentId: string): boolean {
    if (currentId === taskId) return true;
    if (visited.has(currentId)) return false;
    
    visited.add(currentId);
    const currentTask = allTasks.find(t => t.id === currentId);
    
    return currentTask?.dependencies?.some(depId => checkCycle(depId)) || false;
  }
  
  return checkCycle(newDepId);
}

export function validateDependencies(
  task: Task,
  newDeps: string[],
  allTasks: Task[]
): { valid: boolean; error?: string } {
  // Check for self-dependency
  if (newDeps.includes(task.id)) {
    return { valid: false, error: 'A task cannot depend on itself' };
  }
  
  // Check for circular dependencies
  for (const depId of newDeps) {
    if (hasCircularDependency(task.id, depId, allTasks)) {
      return { valid: false, error: 'Circular dependency detected' };
    }
  }
  
  return { valid: true };
}

export function calculateDependencyDepth(task: Task, allTasks: Task[]): number {
  if (!task.dependencies || task.dependencies.length === 0) return 0;
  
  const visited = new Set<string>();
  
  function getDepth(currentTask: Task): number {
    if (visited.has(currentTask.id)) return 0;
    visited.add(currentTask.id);
    
    if (!currentTask.dependencies || currentTask.dependencies.length === 0) return 0;
    
    const depthsArray = currentTask.dependencies.map(depId => {
      const depTask = allTasks.find(t => t.id === depId);
      return depTask ? getDepth(depTask) : 0;
    });
    
    return Math.max(...depthsArray) + 1;
  }
  
  return getDepth(task);
}

// Safe initials extraction
export function getInitials(name: string | undefined | null): string {
  if (!name || typeof name !== 'string') return '??';
  
  const parts = name.trim().split(/\s+/).filter(p => p.length > 0);
  
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  
  return parts
    .slice(0, 2)
    .map(p => p.charAt(0))
    .join('')
    .toUpperCase();
}

/**
 * Abbreviate name for display on user/assignee cards: "FirstName L." (first name + first letter of last name + dot).
 * Single-word names are returned as-is (trimmed).
 */
export function getAbbreviatedDisplayName(name: string | undefined | null): string {
  if (!name || typeof name !== 'string') return '';
  const parts = name.trim().split(/\s+/).filter(p => p.length > 0);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  const first = parts[0];
  const lastInitial = parts[parts.length - 1].charAt(0).toUpperCase();
  return `${first} ${lastInitial}.`;
}

// Safe first name extraction
// Sanitize HTML to prevent XSS attacks while preserving formatting
/**
 * Check if a string contains HTML tags
 */
export function hasHTMLTags(text: string): boolean {
  if (!text || typeof text !== 'string') return false;
  // Check for HTML tags (simple regex check)
  const htmlTagPattern = /<[^>]+>/;
  return htmlTagPattern.test(text);
}

export function sanitizeHTML(html: string): string {
  if (!html || typeof window === 'undefined') return html || '';
  
  // If it's not HTML, return as-is
  if (!hasHTMLTags(html)) {
    return html;
  }
  
  try {
    // Create a temporary div to parse HTML
    const div = document.createElement('div');
    div.innerHTML = html;
    
    // Allow only safe formatting tags
    const allowedTags = ['b', 'strong', 'i', 'em', 'u', 's', 'strike', 'mark', 'ul', 'ol', 'li', 'p', 'br', 'span', 'code'];
    const allowedAttributes = ['style', 'class'];
    
    // Remove all non-allowed tags
    const walker = document.createTreeWalker(
      div,
      NodeFilter.SHOW_ELEMENT,
      null
    );
    
    const nodesToRemove: Node[] = [];
    let node;
    
    while (node = walker.nextNode()) {
      const element = node as HTMLElement;
      if (!allowedTags.includes(element.tagName.toLowerCase())) {
        nodesToRemove.push(node);
      } else {
        // Remove non-allowed attributes
        Array.from(element.attributes).forEach(attr => {
          if (!allowedAttributes.includes(attr.name.toLowerCase())) {
            element.removeAttribute(attr.name);
          }
        });
        
        // Sanitize style attribute to only allow safe CSS properties
        if (element.hasAttribute('style')) {
          const style = element.getAttribute('style') || '';
          // Allow background-color, font-size, and other safe properties
          const sanitizedStyle = style
            .split(';')
            .filter(prop => {
              const trimmed = prop.trim().toLowerCase();
              return trimmed.startsWith('background-color:') || 
                     trimmed.startsWith('background:') ||
                     trimmed.startsWith('font-size:') ||
                     trimmed.startsWith('color:');
            })
            .join(';');
          if (sanitizedStyle) {
            element.setAttribute('style', sanitizedStyle);
          } else {
            element.removeAttribute('style');
          }
        }
      }
    }
    
    nodesToRemove.forEach(node => {
      const parent = node.parentNode;
      if (parent) {
        while (node.firstChild) {
          parent.insertBefore(node.firstChild, node);
        }
        parent.removeChild(node);
      }
    });
    
    return div.innerHTML;
  } catch (error) {
    // If sanitization fails, return plain text
    logger.warn('HTML sanitization failed, returning plain text:', error);
    return html.replace(/<[^>]*>/g, ''); // Strip all HTML tags
  }
}

export function getFirstName(name: string | undefined | null): string {
  if (!name || typeof name !== 'string') return 'Unknown';
  
  const parts = name.trim().split(/\s+/).filter(p => p.length > 0);
  
  return parts.length > 0 ? parts[0] : 'Unknown';
}

/**
 * For recurring tasks, return the task with subtasks merged from the occurrence-specific record if it exists.
 * This ensures "2/5 subtasks" on cards reflects only that day's progress, not the whole series.
 */
export function getTaskWithOccurrenceSubtasks(
  task: Task,
  occurrenceDateStr: string | undefined,
  allTasks: Task[]
): Task {
  if (!task?.id || !occurrenceDateStr || !(task.recurrence?.type && task.recurrence.type !== 'none')) {
    return task;
  }
  const occurrenceSubtaskId = `${task.id}${RECURRENCE_OCCURRENCE_ID_SUFFIX_SUBTASKS}${occurrenceDateStr}`;
  const occurrenceTask = allTasks.find((t) => t.id === occurrenceSubtaskId);
  if (!occurrenceTask) {
    return task;
  }
  return {
    ...task,
    subtasks: Array.isArray(occurrenceTask.subtasks) ? occurrenceTask.subtasks : task.subtasks,
    actualTime: occurrenceTask.actualTime ?? task.actualTime,
    scheduledDate: occurrenceTask.scheduledDate ?? task.scheduledDate,
  };
}

/**
 * Safely prepare a task for editing in TaskDialog
 * Ensures all required fields are present and valid
 */
export function prepareTaskForDialog(task: Task | null | undefined): Task | null {
  if (!task) {
    return null;
  }

  try {
    // Validate required fields
    if (!task.id) {
      logger.error('Task missing ID:', task);
      return null;
    }

    // Create a safe copy with all required fields
    const safeTask: Task = {
      ...task,
      // Ensure required fields have values
      id: task.id,
      title: task.title || '',
      description: task.description || '',
      status: task.status || 'todo',
      priority: task.priority || 'medium',
      createdAt: task.createdAt || new Date().toISOString(),
      updatedAt: task.updatedAt || new Date().toISOString(),
      createdBy: task.createdBy || '',
      projectId: task.projectId || 'default',
      // Ensure arrays are always arrays
      tags: Array.isArray(task.tags) ? task.tags : [],
      subtasks: Array.isArray(task.subtasks) ? task.subtasks : [],
      dependencies: Array.isArray(task.dependencies) ? task.dependencies : [],
      assignedTo: Array.isArray(task.assignedTo) ? task.assignedTo : [],
      // Ensure recurrence config is valid
      recurrence: task.recurrence && typeof task.recurrence === 'object'
        ? {
            type: task.recurrence.type || RECURRENCE_NONE_CONFIG.type,
            interval: (typeof task.recurrence.interval === 'number' && task.recurrence.interval > 0) ? task.recurrence.interval : RECURRENCE_NONE_CONFIG.interval,
            daysOfWeek: Array.isArray(task.recurrence.daysOfWeek) ? task.recurrence.daysOfWeek : undefined,
            dayOfMonth: task.recurrence.dayOfMonth,
            endDate: task.recurrence.endDate || null,
          }
        : { ...RECURRENCE_NONE_CONFIG },
      // Optional fields with safe defaults
      notes: task.notes || '',
      dueDate: task.dueDate || null,
      scheduledDate: task.scheduledDate || null,
      completedAt: task.completedAt || null,
      estimatedTime: task.estimatedTime || null,
      actualTime: task.actualTime || null,
      folderId: task.folderId || null,
    };

    return safeTask;
  } catch (error) {
    logger.error('Error preparing task for dialog:', error, task);
    return null;
  }
}

/** "9:00 AM" as "9a", to leave the title more room. 24-hour times stay as they are. */
export function formatShortClockTime(date: Date): string {
  return formatClockTime(date).replace(/(?::00)?\s*([AP])M$/i, (_, half: string) => half.toLowerCase());
}
