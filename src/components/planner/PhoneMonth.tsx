import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '../Icon';
import { SwipeToComplete } from '../SwipeToComplete';
import { AgendaEventRow } from './AgendaEventRow';
import { PlannerTaskRow } from './PlannerTaskRow';
import { TaskPictureBadge, TaskPriorityFlag } from './TaskPicture';
import { MonthSummary, monthTrayGroups } from './MonthPlanTray';
import { useTasks } from '../../contexts/TaskContext';
import { usePlanTaskOnDay } from '../../hooks/usePlanTaskOnDay';
import { useTaskColor } from '../../hooks/useTaskColor';
import { PLANNER_TIMELINE_GROUP_LIMIT } from '../../lib/business-constants';
import { calendarEventColorStyle } from '../../lib/calendar-event-color';
import { getTaskMinutes } from '../../lib/daily-hours-utils';
import { dayAgenda, type HomeAgendaItem } from '../../lib/home-task-groups';
import { PLANNER_LAYOUT } from '../../lib/layout-constants';
import { triggerSelectionHaptic } from '../../lib/native-haptics';
import { PLANNER_UI_TEXT } from '../../lib/navigation-constants';
import { formatPlannedWhen } from '../../lib/planner-chat';
import { formatTimeAMPM, getDateString } from '../../lib/utils';
import type { CalendarEvent } from '../../hooks/useCalendarEvents';
import type { Task } from '../../types';

const TEXT = PLANNER_UI_TEXT.monthPlan;

/** What the calendar around the month holds, so the picked day survives switching to the week and back. */
export interface PhoneMonthControls {
  /** `YYYY-MM-DD` */
  selectedKey: string;
  onSelectDay: (key: string) => void;
  onShift: (direction: 1 | -1) => void;
}

interface PhoneMonthDay {
  date: Date;
  tasks: Task[];
  isToday: boolean;
  isCurrentMonth: boolean;
}

/** Soft tile with the task's picture, or a check once it is done. */
function TaskTile({ task }: { task: Task }) {
  const color = useTaskColor(task);
  const done = task.status === 'done';
  return (
    <span className="phone-month-tile" data-kind="task" data-done={done ? 'true' : undefined} style={{ '--planner-bar': color } as React.CSSProperties}>
      {done ? <Icon name="check-mark" size={PLANNER_LAYOUT.taskFlagPx} weight="bold" /> : <TaskPictureBadge task={task} />}
    </span>
  );
}

function DayCell({
  day,
  items,
  isSelected,
  maxMinutes,
  onSelect,
}: {
  day: PhoneMonthDay;
  items: HomeAgendaItem[];
  isSelected: boolean;
  maxMinutes: number;
  onSelect: () => void;
}) {
  const limit = PLANNER_LAYOUT.phoneMonthTiles;
  // The count takes the last tile's place.
  const shown = items.length > limit ? items.slice(0, limit - 1) : items;
  const booked = day.tasks.reduce((sum, task) => (task.status === 'done' ? sum : sum + getTaskMinutes(task)), 0);
  const isFull = booked >= maxMinutes;
  const label = [
    day.date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
    PLANNER_UI_TEXT.calendar.taskCount(items.length),
    ...(isFull ? [TEXT.full] : []),
  ].join(', ');
  return (
    <button
      type="button"
      className="phone-month-day"
      aria-label={label}
      aria-pressed={isSelected}
      aria-current={day.isToday ? 'date' : undefined}
      data-outside={day.isCurrentMonth ? undefined : 'true'}
      onClick={onSelect}
    >
      <span className="phone-month-number">{day.date.getDate()}</span>
      <span className="phone-month-tiles">
        {shown.map((item) =>
          item.kind === 'task' ? (
            <TaskTile key={item.key} task={item.task} />
          ) : (
            <span key={item.key} className="phone-month-tile" data-kind="event" style={calendarEventColorStyle(item.event.calendarColor)}>
              <Icon name="calendar" size={PLANNER_LAYOUT.taskFlagPx} weight="fill" />
            </span>
          ),
        )}
        {items.length > shown.length ? <span className="phone-month-tile">+{items.length - shown.length}</span> : null}
      </span>
      <span className="planner-month-load" data-full={isFull ? 'true' : undefined}>
        <i style={{ width: `${Math.min(booked / maxMinutes, 1) * 100}%` }} />
      </span>
    </button>
  );
}

/** A task still waiting for a day: tap it to open it, or the plus to put it on the picked day. */
function WaitingTask({ task, dayLabel, onOpen, onPlan }: { task: Task; dayLabel: string; onOpen: () => void; onPlan?: () => void }) {
  const color = useTaskColor(task);
  return (
    <div className="planner-tray-task phone-month-waiting" style={{ '--planner-bar': color } as React.CSSProperties}>
      <button type="button" className="phone-month-waiting-open" onClick={onOpen}>
        <TaskPictureBadge task={task} />
        <span className="min-w-0 flex-1">
          <strong>{task.title}</strong>
          <small>{PLANNER_UI_TEXT.chat.estimate(getTaskMinutes(task))}</small>
        </span>
        <TaskPriorityFlag task={task} />
      </button>
      {onPlan ? (
        <button type="button" className="phone-month-plan" aria-label={TEXT.planOn(task.title, dayLabel)} onClick={onPlan}>
          <Icon name="plus" size={PLANNER_LAYOUT.iconSmPx} weight="bold" />
        </button>
      ) : null}
    </div>
  );
}

/** The month on an upright phone: a picture for everything on a day, and the picked day in full underneath. */
export function PhoneMonth({
  days,
  weekDays,
  eventsByDate,
  monthName,
  monthTasks,
  unplaced,
  stillOpen,
  maxMinutes,
  controls,
  onOpenTask,
  onAddTask,
  canPlan,
}: {
  days: PhoneMonthDay[];
  weekDays: string[];
  eventsByDate: Record<string, CalendarEvent[]>;
  monthName: string;
  monthTasks: Task[];
  unplaced: Task[];
  stillOpen: Task[];
  maxMinutes: number;
  controls: PhoneMonthControls;
  onOpenTask: (task: Task) => void;
  onAddTask?: (dateString: string) => void;
  canPlan: boolean;
}) {
  const { selectedKey, onSelectDay, onShift } = controls;
  const { updateTask } = useTasks();
  const planTask = usePlanTaskOnDay();
  const [notice, setNotice] = useState<{ text: string; undo?: () => void } | null>(null);
  useEffect(() => setNotice(null), [selectedKey]);
  const headingRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const todayKey = getDateString(new Date());
  const cells = days.map((day) => {
    const key = getDateString(day.date);
    return { day, key, items: dayAgenda(day.tasks, eventsByDate[key] ?? [], day.date) };
  });
  const selected = cells.find((cell) => cell.key === selectedKey) ?? cells[0];
  const dayLabel = selected.day.date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  const isPast = selected.key < todayKey;
  const groups = monthTrayGroups(unplaced, stillOpen);

  const plan = async (task: Task) => {
    const previous = task.scheduledDate;
    const slot = await planTask(task, selected.day.date, eventsByDate[selected.key] ?? []);
    setNotice(
      slot
        ? {
            text: TEXT.planned(task.title, formatPlannedWhen(slot)),
            undo: () => {
              void updateTask(task.id, { scheduledDate: previous });
              setNotice(null);
            },
          }
        : { text: TEXT.noRoom(task.title) },
    );
  };

  const endSwipe = (event: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < PLANNER_LAYOUT.monthSwipePx || Math.abs(dx) < Math.abs(dy) * 2) return;
    void triggerSelectionHaptic();
    onShift(dx < 0 ? 1 : -1);
  };

  return (
    <div className="phone-month" data-month-calendar="true" data-tour="month-calendar-view">
      <div
        className="phone-month-grid"
        onTouchStart={(event) => {
          touchStart.current = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
        }}
        onTouchEnd={endSwipe}
      >
        {weekDays.map((name) => (
          <span key={name} className="phone-month-weekday" aria-hidden>{name}</span>
        ))}
        {cells.map(({ day, key, items }) => (
          <DayCell
            key={key}
            day={day}
            items={items}
            isSelected={key === selected.key}
            maxMinutes={maxMinutes}
            onSelect={() => {
              void triggerSelectionHaptic();
              onSelectDay(key);
              // On short screens the day's list can start below the fold.
              requestAnimationFrame(() => headingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
            }}
          />
        ))}
      </div>

      <div className="planner-agenda-heading phone-month-heading" ref={headingRef}>
        <div>
          <span className="planner-eyebrow">{PLANNER_UI_TEXT.calendar.agendaEyebrow(selected.key === todayKey)}</span>
          <h3 className="planner-title" style={{ fontSize: PLANNER_LAYOUT.agendaTitleFontPx }}>{dayLabel}</h3>
        </div>
        {onAddTask ? (
          <button type="button" className="planner-pill" aria-label={TEXT.addOn(dayLabel)} onClick={() => onAddTask(selected.key)}>
            <Icon name="plus" size={PLANNER_LAYOUT.iconXsPx} weight="bold" />
            {TEXT.add}
          </button>
        ) : null}
      </div>
      {selected.items.length === 0 ? (
        <p className="phone-month-empty">{isPast ? TEXT.nothingWasPlanned : TEXT.dayIsFree}</p>
      ) : (
        <div className="planner-agenda-list">
          {selected.items.map((item) =>
            item.kind === 'task' ? (
              <SwipeToComplete key={item.key} task={item.task}>
                <PlannerTaskRow
                  task={item.task}
                  meta={item.task.scheduledDate ? formatTimeAMPM(item.task.scheduledDate) ?? '' : ''}
                  onOpen={() => onOpenTask(item.task)}
                />
              </SwipeToComplete>
            ) : (
              <AgendaEventRow key={item.key} event={item.event} />
            ),
          )}
        </div>
      )}

      <section className="phone-month-tray" aria-label={TEXT.label}>
        <MonthSummary monthName={monthName} monthTasks={monthTasks} />
        {groups.length > 0 && canPlan ? (
          <p className="planner-tray-hint">{isPast ? TEXT.pickDayHint : TEXT.tapHint(dayLabel)}</p>
        ) : null}
        {groups.map((group) => (
          <div key={group.key}>
            <h3 className="planner-eyebrow">{`${group.label} · ${group.tasks.length}`}</h3>
            {group.tasks.slice(0, PLANNER_TIMELINE_GROUP_LIMIT).map((task) => (
              <WaitingTask
                key={task.id}
                task={task}
                dayLabel={dayLabel}
                onOpen={() => onOpenTask(task)}
                onPlan={canPlan && !isPast ? () => void plan(task) : undefined}
              />
            ))}
          </div>
        ))}
      </section>
      <div className="phone-month-notice" role="status" data-open={notice ? 'true' : undefined}>
        {notice ? (
          <>
            <span>{notice.text}</span>
            {notice.undo ? <button type="button" onClick={notice.undo}>{PLANNER_UI_TEXT.dayReset.undo}</button> : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
