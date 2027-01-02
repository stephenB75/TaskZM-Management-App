import React, { useEffect, useMemo, useRef, useState } from 'react';
import { calendarEventColorStyle } from '../../lib/calendar-event-color';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { Icon } from '../Icon';
import { useTasks } from '../../contexts/TaskContext';
import { useTaskColor } from '../../hooks/useTaskColor';
import { useToggleTaskDone } from '../../hooks/useToggleTaskDone';
import { useSheetItem } from '../../hooks/useSheetItem';
import { useCalendarEvents, type CalendarEvent } from '../../hooks/useCalendarEvents';
import { useUpNext } from '../../hooks/useUpNext';
import { useMobileLayout } from '../../hooks/useMobileLayout';
import { homeAgendaOn, isAllDayCalendarEvent, type HomeAgendaItem } from '../../lib/home-task-groups';
import { PLANNER_UI_TEXT } from '../../lib/navigation-constants';
import { PLANNER_LAYOUT } from '../../lib/layout-constants';
import {
  DAYS_IN_WEEK,
  MILLISECONDS_PER_MINUTE,
  MINUTES_PER_HOUR,
  PLANNER_GRID_END_HOUR,
  PLANNER_GRID_MIN_BLOCK_MINUTES,
  PLANNER_GRID_START_HOUR,
  STORAGE_KEY_PHONE_CALENDAR_MODE,
} from '../../lib/business-constants';
import { formatHourLabel, formatShortClockTime, formatTimeAMPM, getDateString, parseCalendarEventTime } from '../../lib/utils';
import { titleWithProject } from '../../lib/mini-project';
import { startOfPlannerWeek } from '../../lib/planner-chat';
import { revealTaskAboveDialog } from '../../lib/reveal-editing-task';
import { triggerSelectionHaptic } from '../../lib/native-haptics';
import { TaskDialog } from '../TaskDialog';
import { MonthCalendarView } from '../MonthCalendarView';
import { SwipeToComplete } from '../SwipeToComplete';
import { AgendaEventRow, EventMark, eventTimeLabel, eventTimeRange } from './AgendaEventRow';
import { PlannerTaskRow } from './PlannerTaskRow';
import { TaskPictureArt, TaskPictureBadge, TaskPriorityFlag } from './TaskPicture';
import { PlannerPriorityPill } from './PlannerPriorityPill';
import type { Task } from '../../types';

const TEXT = PLANNER_UI_TEXT.calendar;
type CalendarMode = 'week' | 'month';

function savedPhoneMode(): CalendarMode {
  try {
    return localStorage.getItem(STORAGE_KEY_PHONE_CALENDAR_MODE) === 'month' ? 'month' : 'week';
  } catch {
    return 'week';
  }
}

function addDays(date: Date, amount: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function weekOf(anchor: Date): Date[] {
  const start = startOfPlannerWeek(anchor);
  return Array.from({ length: DAYS_IN_WEEK }, (_, index) => addDays(start, index));
}

function minutesIntoDay(date: Date): number {
  return date.getHours() * MINUTES_PER_HOUR + date.getMinutes();
}

function taskStart(task: Task): Date | null {
  if (!task.scheduledDate) return null;
  const start = new Date(task.scheduledDate);
  return Number.isNaN(start.getTime()) ? null : start;
}

function taskMeta(task: Task): string {
  return task.scheduledDate ? formatTimeAMPM(task.scheduledDate) ?? '' : '';
}

function CalendarHeader({
  mode,
  anchor,
  onShift,
  onToday,
  onPickMode,
}: {
  mode: CalendarMode;
  anchor: Date;
  /** Shows the Week and Month switch. */
  onPickMode?: (mode: CalendarMode) => void;
  onShift: (direction: 1 | -1) => void;
  onToday: () => void;
}) {
  return (
    <header className="planner-header planner-calendar-header">
      <div className="min-w-0">
        {mode === 'month' && onPickMode ? null : (
          <span className="planner-eyebrow">{mode === 'week' ? TEXT.eyebrowWeek : TEXT.eyebrowMonth}</span>
        )}
        <h2 className="planner-title">{anchor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
      </div>
      <div className="flex flex-none items-center gap-1">
        <button type="button" className="planner-icon-btn" aria-label={TEXT.previous} onClick={() => onShift(-1)}>
          <Icon name="chevron-left" size={PLANNER_LAYOUT.iconPx} />
        </button>
        <button type="button" className="planner-pill" onClick={onToday}>
          {TEXT.today}
        </button>
        <button type="button" className="planner-icon-btn" aria-label={TEXT.next} onClick={() => onShift(1)}>
          <Icon name="chevron-right" size={PLANNER_LAYOUT.iconPx} />
        </button>
      </div>
      {onPickMode ? (
        <div className="planner-segment planner-calendar-modes" role="group" aria-label={TEXT.viewLabel}>
          {(['week', 'month'] as const).map((option) => (
            <button
              key={option}
              type="button"
              className="planner-pill"
              data-active={option === mode ? 'true' : undefined}
              aria-pressed={option === mode}
              onClick={() => onPickMode(option)}
            >
              {option === 'week' ? TEXT.week : TEXT.month}
            </button>
          ))}
        </div>
      ) : null}
    </header>
  );
}

function MobileWeek({
  anchor,
  homeKey,
  pickedKey,
  onPick,
  onOpenTask,
}: {
  anchor: Date;
  /** Day shown until the user picks one. */
  homeKey: string;
  pickedKey: string | null;
  onPick: (key: string) => void;
  onOpenTask: (task: Task) => void;
}) {
  const { tasks } = useTasks();
  const days = useMemo(() => weekOf(anchor), [anchor]);
  const todayKey = getDateString(new Date());
  const tomorrowKey = getDateString(addDays(new Date(), 1));
  const dayKeys = days.map(getDateString);
  const selectedKey = [pickedKey, homeKey, todayKey].find((key) => key !== null && dayKeys.includes(key)) ?? dayKeys[0];

  const weekEnd = useMemo(() => {
    const end = addDays(days[days.length - 1], 1);
    end.setMilliseconds(-1);
    return end;
  }, [days]);
  const { events } = useCalendarEvents(days[0], weekEnd);
  const selected = days.find((day) => getDateString(day) === selectedKey) ?? days[0];
  const agenda: HomeAgendaItem[] = homeAgendaOn(tasks, events, selected);

  return (
    <>
      <div className="planner-daystrip" role="tablist">
        {days.map((day) => {
          const key = getDateString(day);
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={key === selectedKey}
              data-active={key === selectedKey ? 'true' : undefined}
              data-has-items={homeAgendaOn(tasks, events, day).length > 0 ? 'true' : undefined}
              onClick={() => {
                void triggerSelectionHaptic();
                onPick(key);
              }}
            >
              <span>{day.toLocaleDateString(undefined, { weekday: 'short' })}</span>
              <strong>{day.getDate()}</strong>
              <i aria-hidden />
            </button>
          );
        })}
      </div>
      <div className="planner-scroll">
        <div className="planner-agenda-heading">
          <div>
            <span className="planner-eyebrow">{TEXT.agendaEyebrow(selectedKey === todayKey, selectedKey === tomorrowKey)}</span>
            <h3 className="planner-title" style={{ fontSize: PLANNER_LAYOUT.agendaTitleFontPx }}>
              {selected.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
            </h3>
          </div>
          <b>{TEXT.taskCount(agenda.length)}</b>
        </div>
        {agenda.length === 0 ? (
          <div className="planner-empty">
            <Icon name="calendar-blank" size={PLANNER_LAYOUT.emptyIconPx} />
            <strong>{TEXT.emptyTitle}</strong>
            <span>{TEXT.emptyHint}</span>
          </div>
        ) : (
          <div className="planner-agenda-list">
            {agenda.map((item) =>
              item.kind === 'task' ? (
                <div key={item.key} id={`home-task-${item.task.id}`}>
                  <SwipeToComplete task={item.task}>
                    <PlannerTaskRow task={item.task} meta={taskMeta(item.task)} onOpen={() => onOpenTask(item.task)} />
                  </SwipeToComplete>
                </div>
              ) : (
                <AgendaEventRow key={item.key} event={item.event} />
              ),
            )}
          </div>
        )}
      </div>
    </>
  );
}

interface PositionedBlock {
  key: string;
  top: number;
  height: number;
  lane: number;
  lanes: number;
  task?: Task;
  event?: CalendarEvent;
}

/** Stack overlapping blocks side by side so none hide each other. */
function layoutBlocks(blocks: Omit<PositionedBlock, 'lane' | 'lanes'>[]): PositionedBlock[] {
  const sorted = [...blocks].sort((a, b) => a.top - b.top);
  const result: PositionedBlock[] = [];
  let cluster: PositionedBlock[] = [];
  let clusterEnd = -Infinity;
  const flush = () => {
    const lanes = cluster.reduce((max, block) => Math.max(max, block.lane + 1), 1);
    cluster.forEach((block) => result.push({ ...block, lanes }));
    cluster = [];
  };
  for (const block of sorted) {
    if (block.top >= clusterEnd) {
      flush();
      clusterEnd = -Infinity;
    }
    const used = new Set(cluster.filter((other) => other.top + other.height > block.top).map((other) => other.lane));
    let lane = 0;
    while (used.has(lane)) lane += 1;
    cluster.push({ ...block, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, block.top + block.height);
  }
  flush();
  return result;
}

function blockFrame(block: PositionedBlock, reservedPx: number = PLANNER_LAYOUT.blockTitleReservedPx): React.CSSProperties {
  const width = `calc((100% - ${PLANNER_LAYOUT.blockInsetPx * 2}px) / ${block.lanes})`;
  const titleLines = Math.floor((block.height - reservedPx) / PLANNER_LAYOUT.blockTitleLinePx);
  return {
    top: block.top,
    height: block.height,
    left: `calc(${PLANNER_LAYOUT.blockInsetPx}px + ${width} * ${block.lane})`,
    width,
    ['--planner-title-lines' as string]: Math.min(Math.max(titleLines, 1), PLANNER_LAYOUT.blockTitleMaxLines),
    // Centers the single line of a short block.
    ['--planner-compact-pad' as string]: `${Math.max((block.height - 2 - PLANNER_LAYOUT.blockTitleLinePx) / 2, 0)}px`,
  };
}

const isCompactBlock = (block: PositionedBlock) => block.height < PLANNER_LAYOUT.blockCompactMaxPx;
const hasDetailLine = (block: PositionedBlock) => block.height >= PLANNER_LAYOUT.blockDetailMinPx;

/** Soft card in the task's own color: a picture and the time on top, the title across the full width, a tick circle. */
function WeekTaskBlock({ block, onOpen }: { block: PositionedBlock; onOpen: () => void }) {
  const task = block.task as Task;
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  const { done, canToggle, toggle } = useToggleTaskDone(task);
  const color = useTaskColor(task);
  const compact = block.height < PLANNER_LAYOUT.taskCompactMaxPx;
  const detailed = block.height >= PLANNER_LAYOUT.taskDetailMinPx;
  const stepsDone = task.subtasks?.filter((subtask) => subtask.completed).length ?? 0;
  const steps = task.subtasks?.length ?? 0;
  return (
    <div
      ref={setNodeRef}
      className="planner-block"
      data-kind="task"
      data-task-id={task.id}
      data-done={done ? 'true' : undefined}
      data-dragging={isDragging ? 'true' : undefined}
      data-compact={compact ? 'true' : undefined}
      title={titleWithProject(task)}
      style={{
        ...blockFrame(block, detailed ? PLANNER_LAYOUT.taskTitleReservedWithDetailPx : PLANNER_LAYOUT.taskTitleReservedPx),
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        ['--planner-bar' as string]: color,
      }}
    >
      {block.height >= PLANNER_LAYOUT.taskArtMinPx ? <TaskPictureArt task={task} /> : null}
      <button type="button" className="planner-block-open" onClick={onOpen} {...listeners} {...attributes}>
        {compact ? (
          <>
            <TaskPictureBadge task={task} />
            <span className="planner-block-line">
              <strong>{task.title}</strong>
              <small>{taskMeta(task)}</small>
            </span>
            <TaskPriorityFlag task={task} />
          </>
        ) : (
          <>
            <span className="planner-block-head">
              <TaskPictureBadge task={task} />
              <small>{block.lanes > 1 && task.scheduledDate ? formatShortClockTime(new Date(task.scheduledDate)) : taskMeta(task)}</small>
              {detailed ? null : <TaskPriorityFlag task={task} />}
            </span>
            <strong>{task.title}</strong>
            {detailed ? (
              <span className="planner-block-foot">
                <PlannerPriorityPill priority={task.priority} />
                {steps > 0 ? <small>{PLANNER_UI_TEXT.calendar.steps(stepsDone, steps)}</small> : null}
              </span>
            ) : null}
          </>
        )}
      </button>
      <button
        type="button"
        className="planner-block-check"
        data-done={done ? 'true' : undefined}
        aria-label={done ? PLANNER_UI_TEXT.timeline.markOpen(task.title) : PLANNER_UI_TEXT.timeline.markDone(task.title)}
        aria-pressed={done}
        disabled={!canToggle}
        onClick={toggle}
      >
        <Icon name="check-mark" size={PLANNER_LAYOUT.taskFlagPx} weight="bold" />
      </button>
    </div>
  );
}

/** Solid block in the calendar's own color. Read-only, so it has no tick circle. */
function WeekEventBlock({ block }: { block: PositionedBlock }) {
  const event = block.event as CalendarEvent;
  return (
    <div
      className="planner-block"
      data-kind="event"
      data-compact={isCompactBlock(block) ? 'true' : undefined}
      title={[event.title, eventTimeRange(event), event.location].filter(Boolean).join(' · ')}
      style={{ ...calendarEventColorStyle(event.calendarColor), ...blockFrame(block) }}
    >
      <EventMark size={PLANNER_LAYOUT.iconSmPx} />
      <div className="planner-block-text">
        <strong>{event.title}</strong>
        <small>{isCompactBlock(block) ? eventTimeLabel(event) : eventTimeRange(event)}</small>
        {event.location && hasDetailLine(block) ? <small>{event.location}</small> : null}
      </div>
    </div>
  );
}

function WeekDayColumn({
  day,
  startHour,
  hours,
  blocks,
  isToday,
  onOpenTask,
}: {
  day: Date;
  startHour: number;
  hours: number;
  blocks: PositionedBlock[];
  isToday: boolean;
  onOpenTask: (task: Task) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: getDateString(day) });
  const pxPerMinute = PLANNER_LAYOUT.hourHeightPx / MINUTES_PER_HOUR;
  const now = new Date();
  const nowTop = (minutesIntoDay(now) - startHour * MINUTES_PER_HOUR) * pxPerMinute;
  return (
    <div
      ref={setNodeRef}
      className="planner-week-col"
      data-today={isToday ? 'true' : undefined}
      data-over={isOver ? 'true' : undefined}
      style={{ height: hours * PLANNER_LAYOUT.hourHeightPx }}
    >
      {blocks.map((block) =>
        block.task ? (
          <WeekTaskBlock key={block.key} block={block} onOpen={() => onOpenTask(block.task as Task)} />
        ) : (
          <WeekEventBlock key={block.key} block={block} />
        ),
      )}
      {isToday && nowTop >= 0 && nowTop <= hours * PLANNER_LAYOUT.hourHeightPx ? (
        <div className="planner-now-line" style={{ top: nowTop }} aria-hidden />
      ) : null}
    </div>
  );
}

function DesktopWeek({ anchor, onOpenTask }: { anchor: Date; onOpenTask: (task: Task) => void }) {
  const { tasks } = useTasks();
  const scrollRef = useRef<HTMLDivElement>(null);
  const days = useMemo(() => weekOf(anchor), [anchor]);
  const weekEnd = useMemo(() => {
    const end = addDays(days[days.length - 1], 1);
    end.setMilliseconds(-1);
    return end;
  }, [days]);
  const { events } = useCalendarEvents(days[0], weekEnd);
  const todayKey = getDateString(new Date());

  const perDay = useMemo(
    () =>
      days.map((day) => {
        const agenda = homeAgendaOn(tasks, events, day);
        const allDay = agenda.filter(
          (item): item is Extract<HomeAgendaItem, { kind: 'event' }> => item.kind === 'event' && isAllDayCalendarEvent(item.event),
        );
        const timed = agenda.filter((item) => !(item.kind === 'event' && isAllDayCalendarEvent(item.event)));
        return { day, allDay, timed };
      }),
    [days, tasks, events],
  );

  const { startHour, endHour } = useMemo(() => {
    let start = PLANNER_GRID_START_HOUR;
    let end = PLANNER_GRID_END_HOUR;
    perDay.forEach(({ timed }) =>
      timed.forEach((item) => {
        const at = item.kind === 'task' ? taskStart(item.task) : parseCalendarEventTime(item.event.start);
        if (!at) return;
        start = Math.min(start, at.getHours());
        end = Math.max(end, at.getHours() + 1);
      }),
    );
    return { startHour: start, endHour: end };
  }, [perDay]);
  const hours = endHour - startHour;
  const pxPerMinute = PLANNER_LAYOUT.hourHeightPx / MINUTES_PER_HOUR;

  const blocksFor = (timed: HomeAgendaItem[]): PositionedBlock[] =>
    layoutBlocks(
      timed.flatMap((item): Omit<PositionedBlock, 'lane' | 'lanes'>[] => {
        if (item.kind === 'task') {
          const start = taskStart(item.task);
          if (!start) return [];
          const minutes = Math.max(item.task.estimatedTime ?? 0, PLANNER_GRID_MIN_BLOCK_MINUTES);
          return [{
            key: item.key,
            top: (minutesIntoDay(start) - startHour * MINUTES_PER_HOUR) * pxPerMinute,
            height: minutes * pxPerMinute,
            task: item.task,
          }];
        }
        const start = parseCalendarEventTime(item.event.start);
        const end = parseCalendarEventTime(item.event.end || item.event.start);
        const minutes = Math.max(
          (end.getTime() - start.getTime()) / MILLISECONDS_PER_MINUTE,
          PLANNER_GRID_MIN_BLOCK_MINUTES,
        );
        return [{
          key: item.key,
          top: (minutesIntoDay(start) - startHour * MINUTES_PER_HOUR) * pxPerMinute,
          height: minutes * pxPerMinute,
          event: item.event,
        }];
      }),
    );

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const now = new Date();
    el.scrollTop = Math.max(0, (now.getHours() - startHour - 1) * PLANNER_LAYOUT.hourHeightPx);
  }, [startHour]);

  useEffect(() => {
    const el = scrollRef.current;
    const todayHead = el?.querySelector<HTMLElement>('.planner-week-head > [data-today="true"]');
    if (!el || !todayHead) return;
    const overflow = todayHead.getBoundingClientRect().right - el.getBoundingClientRect().right + el.scrollLeft;
    el.scrollLeft = Math.max(0, overflow);
  }, [todayKey, days]);

  const columns = `${PLANNER_LAYOUT.timeGutterPx}px repeat(${DAYS_IN_WEEK}, minmax(${PLANNER_LAYOUT.dayColumnMinPx}px, 1fr))`;
  const hasAllDay = perDay.some(({ allDay }) => allDay.length > 0);

  return (
    <div ref={scrollRef} className="planner-scroll" style={{ overflowX: 'auto' }}>
      <div
        className="planner-week"
        style={{ gridTemplateColumns: columns, ['--planner-hour' as string]: `${PLANNER_LAYOUT.hourHeightPx}px` }}
      >
        <div className="planner-week-head">
          <div aria-hidden />
          {days.map((day) => (
            <div key={getDateString(day)} data-today={getDateString(day) === todayKey ? 'true' : undefined}>
              <span>{day.toLocaleDateString(undefined, { weekday: 'short' })}</span>
              <strong>{day.getDate()}</strong>
            </div>
          ))}
        </div>
        {hasAllDay ? (
          <>
            <div aria-hidden style={{ minHeight: PLANNER_LAYOUT.allDayRowMinPx, borderBottom: '1px solid var(--border)' }} />
            {perDay.map(({ day, allDay }) => (
              <div key={`allday-${getDateString(day)}`} className="planner-week-allday">
                {allDay.map((item) => (
                  <span key={item.key} title={item.event.title} style={calendarEventColorStyle(item.event.calendarColor)}>
                    {item.event.title}
                  </span>
                ))}
              </div>
            ))}
          </>
        ) : null}
        <div className="planner-week-gutter" style={{ height: hours * PLANNER_LAYOUT.hourHeightPx }} aria-hidden>
          {Array.from({ length: hours }, (_, index) => {
            const label = new Date();
            label.setHours(startHour + index, 0, 0, 0);
            return (
              <span key={index} style={{ top: index * PLANNER_LAYOUT.hourHeightPx }}>
                {index === 0 ? '' : formatHourLabel(label)}
              </span>
            );
          })}
        </div>
        {perDay.map(({ day, timed }) => (
          <WeekDayColumn
            key={getDateString(day)}
            day={day}
            startHour={startHour}
            hours={hours}
            blocks={blocksFor(timed)}
            isToday={getDateString(day) === todayKey}
            onOpenTask={onOpenTask}
          />
        ))}
      </div>
    </div>
  );
}

export function PlannerCalendar({
  className,
  mode: fixedMode = 'week',
  canSwitchMode = false,
  besideTimeline = false,
}: {
  className?: string;
  mode?: CalendarMode;
  /** Upright phones have one Calendar tab, so the user switches between week and month inside it. */
  canSwitchMode?: boolean;
  /** Two-pane layout: open on the day after the timeline's day, so the panes do not repeat each other. */
  besideTimeline?: boolean;
}) {
  const { tasks } = useTasks();
  const { now, dayKey } = useUpNext(tasks);
  const isMobile = useMobileLayout();
  const [phoneMode, setPhoneMode] = useState(savedPhoneMode);
  const phoneMonth = canSwitchMode && phoneMode === 'month';
  const mode = phoneMonth ? 'month' : fixedMode;
  const editor = useSheetItem<Task>();
  const homeKey = besideTimeline ? getDateString(addDays(new Date(`${dayKey}T00:00:00`), 1)) : getDateString(now);
  const homeDay = useMemo(() => new Date(`${homeKey}T00:00:00`), [homeKey]);
  // Null until the user browses, so the calendar keeps following its home day.
  const [browsedAnchor, setBrowsedAnchor] = useState<Date | null>(null);
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  // On phones the month is browsed on its own, so browsing it must not move the week beside the timeline.
  const [browsedMonth, setBrowsedMonth] = useState<Date | null>(null);
  const ownMonth = isMobile && mode === 'month';
  const anchor = (ownMonth ? browsedMonth : null) ?? browsedAnchor ?? homeDay;
  const browseTo = ownMonth ? setBrowsedMonth : setBrowsedAnchor;

  // When the timeline moves to another day the calendar moves with it. Folding the device is not a move, so a picked day stays.
  const followed = useRef({ besideTimeline, homeKey });
  useEffect(() => {
    const previous = followed.current;
    followed.current = { besideTimeline, homeKey };
    if (besideTimeline && previous.besideTimeline && previous.homeKey !== homeKey) {
      setBrowsedAnchor(null);
      setPickedKey(null);
    }
  }, [besideTimeline, homeKey]);

  const shift = (direction: 1 | -1) =>
    browseTo(
      mode === 'month'
        ? new Date(anchor.getFullYear(), anchor.getMonth() + direction, 1)
        : addDays(anchor, direction * DAYS_IN_WEEK),
    );

  // The month opens on the picked day, then the home day or today, then its first day.
  const firstOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const monthDayKey =
    [pickedKey, homeKey, getDateString(now)].find((key) => {
      const day = key ? new Date(`${key}T00:00:00`) : null;
      return day?.getFullYear() === anchor.getFullYear() && day.getMonth() === anchor.getMonth();
    }) ?? getDateString(firstOfMonth);

  const pickMode = (next: CalendarMode) => {
    if (next === mode) return;
    void triggerSelectionHaptic();
    if (next === 'month') {
      // Same day as the week was showing, so the switch does not lose the user's place.
      setBrowsedMonth(pickedKey && weekOf(anchor).some((day) => getDateString(day) === pickedKey) ? new Date(`${pickedKey}T00:00:00`) : anchor);
    } else if (monthDayKey !== homeKey || browsedAnchor) {
      setBrowsedAnchor(new Date(`${monthDayKey}T00:00:00`));
      setPickedKey(monthDayKey);
    }
    setPhoneMode(next);
    try {
      localStorage.setItem(STORAGE_KEY_PHONE_CALENDAR_MODE, next);
    } catch {
      // Private browsing: the choice lasts until the app closes.
    }
  };

  const openTask = (task: Task) => {
    editor.show(task);
    revealTaskAboveDialog(task.id);
  };

  return (
    <section className={`planner-panel ${className ?? ''}`} aria-label={mode === 'month' ? TEXT.month : TEXT.week} id="home-week" data-tour="week-board">
      <CalendarHeader
        mode={mode}
        anchor={anchor}
        onPickMode={canSwitchMode ? pickMode : undefined}
        onShift={shift}
        onToday={() => {
          const today = new Date();
          browseTo(today);
          if (!ownMonth || phoneMonth) setPickedKey(getDateString(today));
        }}
      />
      {mode === 'month' ? (
        <div className="planner-scroll">
          <MonthCalendarView
            mobileMode={isMobile}
            date={anchor}
            hideHeader
            // Held here so an open task survives turning the phone, which swaps the month for the week.
            onOpenTask={isMobile ? editor.show : undefined}
            phone={
              phoneMonth
                ? {
                    selectedKey: monthDayKey,
                    onSelectDay: (key) => {
                      setBrowsedMonth(new Date(`${key}T00:00:00`));
                      setPickedKey(key);
                    },
                    onShift: shift,
                  }
                : undefined
            }
          />
        </div>
      ) : isMobile ? (
        <MobileWeek
          anchor={anchor}
          homeKey={homeKey}
          pickedKey={pickedKey}
          onPick={(key) => {
            // Hold this week too, so the picked day stays in view if the home day changes.
            setBrowsedAnchor(anchor);
            setPickedKey(key);
          }}
          onOpenTask={openTask}
        />
      ) : (
        <DesktopWeek anchor={anchor} onOpenTask={openTask} />
      )}
      {editor.item ? (
        <TaskDialog open={editor.open} task={editor.item} onClose={editor.close} initialDate={getDateString(new Date())} />
      ) : null}
    </section>
  );
}
