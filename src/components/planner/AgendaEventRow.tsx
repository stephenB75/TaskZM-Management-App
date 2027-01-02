import React from 'react';
import { Icon } from '../Icon';
import { calendarEventColorStyle } from '../../lib/calendar-event-color';
import { isAllDayCalendarEvent } from '../../lib/home-task-groups';
import { PLANNER_LAYOUT } from '../../lib/layout-constants';
import { MOBILE_HOME_UI_TEXT } from '../../lib/navigation-constants';
import { formatTimeAMPM, parseCalendarEventTime } from '../../lib/utils';
import type { CalendarEvent } from '../../hooks/useCalendarEvents';

export function eventTimeLabel(event: CalendarEvent): string {
  if (isAllDayCalendarEvent(event)) return MOBILE_HOME_UI_TEXT.allDay;
  return formatTimeAMPM(parseCalendarEventTime(event.start).toISOString()) ?? '';
}

export function eventTimeRange(event: CalendarEvent): string {
  const start = eventTimeLabel(event);
  if (isAllDayCalendarEvent(event) || !event.end) return start;
  const end = formatTimeAMPM(parseCalendarEventTime(event.end).toISOString()) ?? '';
  return end && end !== start ? `${start} – ${end}` : start;
}

export function EventMark({ size }: { size: number }) {
  return (
    <span className="planner-event-mark" role="img" aria-label={MOBILE_HOME_UI_TEXT.calendarTag}>
      <Icon name="calendar" size={size} weight="fill" />
    </span>
  );
}

/** Solid block in the calendar's own color: events are fixed, while tasks are light cards you can tick off. */
export function AgendaEventRow({ event }: { event: CalendarEvent }) {
  return (
    <div className="planner-agenda-event" style={calendarEventColorStyle(event.calendarColor)}>
      <EventMark size={PLANNER_LAYOUT.iconPx} />
      <div className="min-w-0">
        <small>{eventTimeRange(event)}</small>
        <strong>{event.title}</strong>
        {event.location ? (
          <span className="planner-agenda-event-place">
            <Icon name="map-pin" size={PLANNER_LAYOUT.iconXsPx} weight="fill" />
            {event.location}
          </span>
        ) : null}
      </div>
    </div>
  );
}
