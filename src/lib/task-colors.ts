/**
 * Every task gets its own color, kept away from the colors of the user's calendar events.
 * A task keeps its color between visits. It only changes when a calendar with a similar color shows up.
 */

import { TASK_COLORS, TASK_COLOR_CONFIG, COLOR_CALENDAR_EVENT_DEFAULT_HEX } from './color-theme';
import { normalizeCalendarColor } from './calendar-event-color';
import { getSeriesBaseId } from './utils';
import type { Task } from '../types';

interface Store {
  /** Task (or recurring series) id to color. */
  tasks: Record<string, string>;
  /** Calendar event colors seen so far, newest last. */
  events: string[];
}

let store: Store | null = null;
let version = 0;
const listeners = new Set<() => void>();

function readStore(): Store {
  if (store) return store;
  let saved: Partial<Store> | null = null;
  try {
    saved = JSON.parse(localStorage.getItem(TASK_COLOR_CONFIG.storageKey) ?? 'null') as Partial<Store> | null;
  } catch {
    /* unreadable or unavailable: start fresh */
  }
  store = {
    tasks: saved?.tasks && typeof saved.tasks === 'object' ? saved.tasks : {},
    events: Array.isArray(saved?.events) ? saved.events : [],
  };
  return store;
}

function saveStore(current: Store) {
  const entries = Object.entries(current.tasks);
  if (entries.length > TASK_COLOR_CONFIG.maxRemembered) {
    current.tasks = Object.fromEntries(entries.slice(-TASK_COLOR_CONFIG.maxRemembered));
  }
  try {
    localStorage.setItem(TASK_COLOR_CONFIG.storageKey, JSON.stringify(current));
  } catch {
    /* storage full or unavailable: colors still hold for this session */
  }
}

type Lab = [number, number, number];
const labCache = new Map<string, Lab>();

/** #RRGGBB in OKLab, where distance follows how different two colors look. */
function toLab(hex: string): Lab {
  const cached = labCache.get(hex);
  if (cached) return cached;
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lab: Lab = [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
  labCache.set(hex, lab);
  return lab;
}

/** Lightness counts for less, so a dark and a light green still read as the same color. */
function colorDistance(a: string, b: string): number {
  const [l1, a1, b1] = toLab(a);
  const [l2, a2, b2] = toLab(b);
  return Math.hypot((l1 - l2) * TASK_COLOR_CONFIG.lightnessWeight, a1 - a2, b1 - b2);
}

function nearest(color: string, others: readonly string[]): number {
  return others.reduce((min, other) => Math.min(min, colorDistance(color, other)), Infinity);
}

/** True when both are clearly colored and share a hue, such as a dark green and a bright one. */
function sameHue(a: string, b: string): boolean {
  const [, a1, b1] = toLab(a);
  const [, a2, b2] = toLab(b);
  if (Math.min(Math.hypot(a1, b1), Math.hypot(a2, b2)) < TASK_COLOR_CONFIG.minHueChroma) return false;
  const turn = Math.abs(Math.atan2(b1, a1) - Math.atan2(b2, a2));
  return (Math.min(turn, 2 * Math.PI - turn) * 180) / Math.PI < TASK_COLOR_CONFIG.minEventHueDegrees;
}

/** Colors unlike any calendar event. With many calendars, the ones furthest from them. */
export function availableTaskColors(eventColors: readonly string[]): string[] {
  const sharesHue = (color: string) => eventColors.some((eventColor) => sameHue(color, eventColor));
  const clear = TASK_COLORS.filter(
    (color) => nearest(color, eventColors) >= TASK_COLOR_CONFIG.minEventDistance && !sharesHue(color),
  );
  if (clear.length >= TASK_COLOR_CONFIG.minChoices) return clear;
  return [...TASK_COLORS]
    .sort((a, b) => Number(sharesHue(a)) - Number(sharesHue(b)) || nearest(b, eventColors) - nearest(a, eventColors))
    .slice(0, TASK_COLOR_CONFIG.minChoices);
}

/** Least used color first, then the one that looks least like those already in use. */
function pickColor(choices: readonly string[], inUse: readonly string[]): string {
  const uses = (color: string) => inUse.filter((used) => used === color).length;
  const fewest = Math.min(...choices.map(uses));
  const open = choices.filter((color) => uses(color) === fewest);
  const others = inUse.filter((used) => !open.includes(used));
  return open.reduce((best, color) => (nearest(color, others) > nearest(best, others) ? color : best));
}

const colorKey = (task: Task): string => getSeriesBaseId(task.id) ?? task.id;

let memo: { tasks: Task[]; version: number; colors: Record<string, string> } | null = null;

/** Colors for a task list, by `colorKey`. Same list and calendars give the same object. */
function colorsFor(tasks: Task[]): Record<string, string> {
  if (memo && memo.tasks === tasks && memo.version === version) return memo.colors;
  const current = readStore();
  const choices = availableTaskColors(current.events);
  const colors: Record<string, string> = {};
  const needColor: string[] = [];
  const inUse: string[] = [];

  // Oldest first, so another device works out much the same colors.
  const ordered = [...tasks].sort(
    (a, b) => String(a.createdAt ?? '').localeCompare(String(b.createdAt ?? '')) || a.id.localeCompare(b.id),
  );
  const seen = new Set<string>();
  // Finished tasks go last: they must not take a color away from an open one.
  for (const task of [...ordered.filter((t) => t.status !== 'done'), ...ordered.filter((t) => t.status === 'done')]) {
    const key = colorKey(task);
    if (seen.has(key)) continue;
    seen.add(key);
    const saved = current.tasks[key];
    if (saved && choices.includes(saved)) {
      colors[key] = saved;
      if (task.status !== 'done') inUse.push(saved);
    } else {
      needColor.push(key);
    }
  }
  for (const key of needColor) {
    colors[key] = pickColor(choices, inUse);
    inUse.push(colors[key]);
    delete current.tasks[key];
    current.tasks[key] = colors[key];
  }
  if (needColor.length > 0) saveStore(current);
  memo = { tasks, version, colors };
  return colors;
}

export function taskColor(task: Task, tasks: Task[]): string {
  return colorsFor(tasks)[colorKey(task)] ?? TASK_COLORS[0];
}

/** Remember the colors calendar events use, so tasks stay clear of them. */
export function noteCalendarEventColors(calendarColors: (string | undefined)[]) {
  const current = readStore();
  const fresh = [...new Set(calendarColors.map((color) => normalizeCalendarColor(color) ?? COLOR_CALENDAR_EVENT_DEFAULT_HEX))]
    .filter((color) => !current.events.includes(color));
  if (fresh.length === 0) return;
  current.events = [...current.events, ...fresh].slice(-TASK_COLOR_CONFIG.maxEventColors);
  saveStore(current);
  version += 1;
  listeners.forEach((listener) => listener());
}

export function subscribeTaskColors(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getTaskColorsVersion = () => version;
