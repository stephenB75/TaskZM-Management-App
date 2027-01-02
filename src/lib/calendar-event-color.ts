import type { CSSProperties } from 'react';
import { COLOR_CALENDAR_EVENT_ACCENT, COLOR_CALENDAR_EVENT_INK_DARK, COLOR_CALENDAR_EVENT_INK_LIGHT } from './color-theme';

const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/**
 * Provider calendar colors arrive as #RGB, #RRGGBB, or Apple's #RRGGBBAA. Returns #RRGGBB, or
 * undefined when the value isn't a usable hex color.
 */
export function normalizeCalendarColor(calendarColor?: string | null): string | undefined {
  const match = calendarColor?.trim().match(HEX_PATTERN);
  if (!match) return undefined;
  const hex = match[1];
  if (hex.length === 3) return `#${hex.split('').map((c) => c + c).join('')}`.toUpperCase();
  return `#${hex.slice(0, 6)}`.toUpperCase();
}

/** Accent for an imported event: the color the user gave it in their calendar, else the app's event blue. */
export function getCalendarEventAccent(calendarColor?: string | null): string {
  return normalizeCalendarColor(calendarColor) ?? COLOR_CALENDAR_EVENT_ACCENT;
}

/** WCAG relative luminance of a #RRGGBB color. */
function relativeLuminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const [darker, lighter] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => x - y);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Text color that reads best on a solid block of `hex`, since people pick anything from navy to yellow. */
export function calendarEventInk(hex: string): string {
  return contrastRatio(hex, COLOR_CALENDAR_EVENT_INK_LIGHT) >= contrastRatio(hex, COLOR_CALENDAR_EVENT_INK_DARK)
    ? COLOR_CALENDAR_EVENT_INK_LIGHT
    : COLOR_CALENDAR_EVENT_INK_DARK;
}

/** Inline style feeding `--event-color` and its text color `--event-ink` to CSS-styled event blocks/chips (see globals.css). */
export function calendarEventColorStyle(calendarColor?: string | null): CSSProperties {
  const hex = normalizeCalendarColor(calendarColor);
  return hex ? ({ '--event-color': hex, '--event-ink': calendarEventInk(hex) } as CSSProperties) : {};
}
