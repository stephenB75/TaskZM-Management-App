/**
 * Expand calendar RRULE series into occurrences for a date range (browser).
 * Apple Calendar fetch returns unexpanded masters to avoid Supabase edge 546 limits;
 * expansion runs here on the client.
 */

import { TIMING_CONSTANTS } from './timing-constants';
import {
  addCalendarDays,
  addCalendarMonths,
  addCalendarYears,
  getWallClockInTimeZone,
  resolveValidIanaTimeZone,
  wallClockPartsToUtcDate,
  type WallClockParts,
} from './calendar-timezone-utils';
import { parseCalendarEventTime } from './utils';

const MS_PER_DAY = TIMING_CONSTANTS.timeConversions.daysToMs;
const DAYS_PER_WEEK = TIMING_CONSTANTS.calendar.daysPerWeek;
const MAX_RECURRENCE_ITERATIONS = TIMING_CONSTANTS.calendar.maxRecurrenceInterval;
const MAX_EXPANDED_EVENTS = TIMING_CONSTANTS.calendar.maxOccurrences;
const EXCLUDED_START_TOLERANCE_MS = 60 * TIMING_CONSTANTS.timeConversions.minutesToMs;
const DEFAULT_EVENT_DURATION_MS =
  TIMING_CONSTANTS.calendar.defaultEventDurationMinutes *
  TIMING_CONSTANTS.timeConversions.minutesToMs;

/** iCalendar BYDAY token → JS getUTCDay() (0 = Sunday). */
const ICAL_DAY_TO_JS: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
};

function parseByDayTokens(byDay: string | undefined): number[] {
  if (!byDay) return [];
  return byDay
    .split(',')
    .map((part) => part.trim().replace(/^[-+]?\d+/, ''))
    .map((token) => ICAL_DAY_TO_JS[token])
    .filter((day): day is number => day !== undefined);
}

function getWallClockDayOfWeek(parts: WallClockParts): number {
  return new Date(Date.UTC(parts.year, parts.monthIndex, parts.day)).getUTCDay();
}

function daysBetweenWallClock(a: WallClockParts, b: WallClockParts): number {
  const aMs = Date.UTC(a.year, a.monthIndex, a.day);
  const bMs = Date.UTC(b.year, b.monthIndex, b.day);
  return Math.round((bMs - aMs) / MS_PER_DAY);
}

/** Advance to the next weekly occurrence, honoring BYDAY and INTERVAL when present. */
function advanceWeeklyWallClock(
  wall: WallClockParts,
  baseWall: WallClockParts,
  interval: number,
  byDayRaw: string | undefined,
): WallClockParts {
  const targetDays = parseByDayTokens(byDayRaw);
  if (targetDays.length === 0) {
    return addCalendarDays(wall, DAYS_PER_WEEK * interval);
  }

  let candidate = addCalendarDays(wall, 1);
  for (let guard = 0; guard < 400; guard++) {
    const dow = getWallClockDayOfWeek(candidate);
    if (!targetDays.includes(dow)) {
      candidate = addCalendarDays(candidate, 1);
      continue;
    }

    const weeksFromBase = Math.floor(daysBetweenWallClock(baseWall, candidate) / DAYS_PER_WEEK);
    if (weeksFromBase >= 0 && weeksFromBase % interval === 0) {
      return candidate;
    }

    candidate = addCalendarDays(candidate, 1);
  }

  return addCalendarDays(wall, DAYS_PER_WEEK * interval);
}

/** Original starts the series must skip, stored in the rule as EXDATE=20260105T140000Z,... */
function parseExcludedStarts(exDate: string | undefined): number[] {
  return (exDate ?? '')
    .split(',')
    .map((stamp) => stamp.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/))
    .filter((match): match is RegExpMatchArray => match !== null)
    .map(([, y, mo, d, h, mi, s]) => Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
}

export interface ExpandableCalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  location?: string;
  provider: 'google' | 'apple' | 'outlook';
  calendarColor?: string;
  rrule?: string;
  recurrenceBaseId?: string;
  isRecurring?: boolean;
  recurrenceAnchorStart?: string;
  recurrenceAnchorEnd?: string;
}

function ensureEventEndIso(start: string, end: string | null | undefined): string {
  if (end) return end;
  const startDate = parseCalendarEventTime(start);
  if (Number.isNaN(startDate.getTime())) return start;
  return new Date(startDate.getTime() + DEFAULT_EVENT_DURATION_MS).toISOString();
}

function eventOverlapsRange(
  startIso: string,
  endIso: string | null | undefined,
  rangeStart: Date,
  rangeEnd: Date,
): boolean {
  const eventStart = parseCalendarEventTime(startIso);
  if (Number.isNaN(eventStart.getTime())) return false;
  let eventEnd = endIso ? parseCalendarEventTime(endIso) : eventStart;
  if (Number.isNaN(eventEnd.getTime())) eventEnd = eventStart;
  if (eventEnd.getTime() < eventStart.getTime()) eventEnd = eventStart;
  return eventStart <= rangeEnd && eventEnd >= rangeStart;
}

function generateOccurrencesFromMaster(
  master: ExpandableCalendarEvent,
  rangeStart: Date,
  rangeEnd: Date,
  timeZone: string,
): ExpandableCalendarEvent[] {
  if (!master.rrule) {
    if (eventOverlapsRange(master.start, master.end, rangeStart, rangeEnd)) {
      return [master];
    }
    return [];
  }

  const validTz = resolveValidIanaTimeZone(timeZone);
  const parts: Record<string, string> = {};
  master.rrule.split(';').forEach((part) => {
    const [key, value] = part.split('=');
    if (key && value) parts[key] = value;
  });

  const freq = parts['FREQ'];
  const interval = parseInt(parts['INTERVAL'] || '1', 10);
  const count = parts['COUNT'] ? parseInt(parts['COUNT'], 10) : undefined;
  const until = parts['UNTIL'];
  const byMonthDay = parts['BYMONTHDAY'] ? parseInt(parts['BYMONTHDAY'], 10) : undefined;
  const byDay = parts['BYDAY'];
  const excludedStarts = parseExcludedStarts(parts['EXDATE']);
  // Series repeat daily at most, so an hour of slack only absorbs daylight saving differences.
  const isExcluded = (instant: Date) =>
    excludedStarts.some((start) => Math.abs(start - instant.getTime()) <= EXCLUDED_START_TOLERANCE_MS);

  const anchorStart = master.recurrenceAnchorStart ?? master.start;
  const anchorEnd = master.recurrenceAnchorEnd ?? master.end;
  const baseStart = parseCalendarEventTime(anchorStart);
  const baseEnd = parseCalendarEventTime(ensureEventEndIso(anchorStart, anchorEnd));
  const duration = baseEnd.getTime() - baseStart.getTime();

  let untilDate = rangeEnd;
  if (until && until.length >= 8) {
    const year = parseInt(until.substring(0, 4), 10);
    const month = parseInt(until.substring(4, 6), 10) - 1;
    const day = parseInt(until.substring(6, 8), 10);
    let hour = 23;
    let minute = 59;
    let second = 59;
    if (until.length >= 15) {
      hour = parseInt(until.substring(9, 11), 10);
      minute = parseInt(until.substring(11, 13), 10);
      second = parseInt(until.substring(13, 15), 10);
    }
    untilDate = wallClockPartsToUtcDate({ year, monthIndex: month, day, hour, minute, second }, validTz);
  }

  const rangeDays = Math.ceil((rangeEnd.getTime() - rangeStart.getTime()) / MS_PER_DAY);
  const rangeBasedMax = Math.min(
    MAX_RECURRENCE_ITERATIONS,
    Math.max(rangeDays + DAYS_PER_WEEK, DAYS_PER_WEEK * 4),
  );
  const maxIterations = count ? Math.min(count, rangeBasedMax) : rangeBasedMax;

  const occurrences: ExpandableCalendarEvent[] = [];
  let wall = getWallClockInTimeZone(baseStart, validTz);
  let currentInstant = wallClockPartsToUtcDate(wall, validTz);
  let iterations = 0;

  const baseWall = getWallClockInTimeZone(baseStart, validTz);

  if (currentInstant < rangeStart) {
    if (freq === 'DAILY') {
      const daysDiff = Math.floor((rangeStart.getTime() - currentInstant.getTime()) / MS_PER_DAY);
      wall = addCalendarDays(wall, Math.floor(daysDiff / interval) * interval);
    } else if (freq === 'WEEKLY') {
      let skipGuard = 0;
      while (wallClockPartsToUtcDate(wall, validTz) < rangeStart && skipGuard < maxIterations) {
        wall = advanceWeeklyWallClock(wall, baseWall, interval, byDay);
        skipGuard++;
      }
    } else {
      let skipGuard = 0;
      while (wallClockPartsToUtcDate(wall, validTz) < rangeStart && skipGuard < maxIterations) {
        if (freq === 'MONTHLY') {
          wall = addCalendarMonths(wall, interval, byMonthDay);
        } else if (freq === 'YEARLY') {
          wall = addCalendarYears(wall, interval, byMonthDay);
        } else {
          break;
        }
        skipGuard++;
      }
    }
    currentInstant = wallClockPartsToUtcDate(wall, validTz);
  }

  const baseId = master.recurrenceBaseId ?? master.id;

  while (currentInstant <= untilDate && currentInstant <= rangeEnd && iterations < maxIterations) {
    if (occurrences.length >= MAX_EXPANDED_EVENTS) break;

    if (currentInstant >= rangeStart && currentInstant <= rangeEnd && !isExcluded(currentInstant)) {
      const endInstant = new Date(currentInstant.getTime() + duration);
      const stamp = currentInstant.toISOString().replace(/[-:TZ.]/g, '').substring(0, 14);
      occurrences.push({
        ...master,
        id: `${master.id}_${stamp}`,
        start: currentInstant.toISOString(),
        end: endInstant.toISOString(),
        recurrenceBaseId: baseId,
        isRecurring: true,
        recurrenceAnchorStart: baseStart.toISOString(),
        recurrenceAnchorEnd: baseEnd.toISOString(),
        rrule: master.rrule,
      });
    }

    switch (freq) {
      case 'DAILY':
        wall = addCalendarDays(wall, interval);
        break;
      case 'WEEKLY':
        wall = advanceWeeklyWallClock(wall, baseWall, interval, byDay);
        break;
      case 'MONTHLY':
        wall = addCalendarMonths(wall, interval, byMonthDay);
        break;
      case 'YEARLY':
        wall = addCalendarYears(wall, interval, byMonthDay);
        break;
      default:
        iterations = maxIterations;
        break;
    }

    currentInstant = wallClockPartsToUtcDate(wall, validTz);
    iterations++;
  }

  return occurrences;
}

/**
 * Expand RRULE masters and filter plain events to the requested range.
 * Events already expanded by the server (no rrule) pass through when overlapping.
 */
export function expandCalendarEventsForRange<T extends ExpandableCalendarEvent>(
  events: T[],
  rangeStartIso: string,
  rangeEndIso: string,
  timeZone: string,
): T[] {
  const rangeStart = new Date(rangeStartIso);
  const rangeEnd = new Date(rangeEndIso);
  if (Number.isNaN(rangeStart.getTime()) || Number.isNaN(rangeEnd.getTime())) {
    return events;
  }

  const result: T[] = [];
  const processedMasters = new Set<string>();

  for (const event of events) {
    if (result.length >= MAX_EXPANDED_EVENTS) break;

    if (event.rrule) {
      const masterKey = event.recurrenceBaseId ?? event.id;
      if (processedMasters.has(masterKey)) continue;
      processedMasters.add(masterKey);

      const anchorStart = event.recurrenceAnchorStart ?? event.start;
      const anchorEnd = event.recurrenceAnchorEnd ?? event.end;
      const master: ExpandableCalendarEvent = {
        ...event,
        recurrenceAnchorStart: anchorStart,
        recurrenceAnchorEnd: anchorEnd,
      };
      const occurrences = generateOccurrencesFromMaster(master, rangeStart, rangeEnd, timeZone);
      const remaining = MAX_EXPANDED_EVENTS - result.length;
      result.push(...(occurrences.slice(0, remaining) as T[]));
      continue;
    }

    if (eventOverlapsRange(event.start, event.end, rangeStart, rangeEnd)) {
      result.push(event);
    }
  }

  result.sort(
    (a, b) => parseCalendarEventTime(a.start).getTime() - parseCalendarEventTime(b.start).getTime(),
  );
  return result;
}
