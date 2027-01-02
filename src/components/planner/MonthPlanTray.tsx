import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import { useTaskColor } from '../../hooks/useTaskColor';
import { PLANNER_TIMELINE_GROUP_LIMIT } from '../../lib/business-constants';
import { getTaskMinutes } from '../../lib/daily-hours-utils';
import { PLANNER_UI_TEXT } from '../../lib/navigation-constants';
import { TaskPictureBadge, TaskPriorityFlag } from './TaskPicture';
import type { Task } from '../../types';

const TEXT = PLANNER_UI_TEXT.monthPlan;

function TrayTask({ task, onOpen }: { task: Task; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });
  const color = useTaskColor(task);
  return (
    <button
      ref={setNodeRef}
      type="button"
      className="planner-tray-task"
      data-task-id={task.id}
      data-dragging={isDragging ? 'true' : undefined}
      style={{ '--planner-bar': color } as React.CSSProperties}
      title={task.title}
      onClick={onOpen}
      {...listeners}
      {...attributes}
    >
      <TaskPictureBadge task={task} />
      <span className="min-w-0 flex-1">
        <strong>{task.title}</strong>
        <small>{PLANNER_UI_TEXT.chat.estimate(getTaskMinutes(task))}</small>
      </span>
      <TaskPriorityFlag task={task} />
    </button>
  );
}

export function monthTrayGroups(unplaced: Task[], stillOpen: Task[]) {
  return [
    { key: 'unplaced', label: TEXT.unplaced, tasks: unplaced },
    { key: 'open', label: TEXT.stillOpen, tasks: stillOpen },
  ].filter((group) => group.tasks.length > 0);
}

/** How the month is going: tasks done and time still planned. */
export function MonthSummary({ monthName, monthTasks }: { monthName: string; monthTasks: Task[] }) {
  const done = monthTasks.filter((task) => task.status === 'done').length;
  const minutesLeft = monthTasks.reduce((sum, task) => (task.status === 'done' ? sum : sum + getTaskMinutes(task)), 0);
  return (
    <div className="planner-tray-summary">
      <span className="planner-eyebrow">{monthName}</span>
      <strong>{monthTasks.length > 0 ? TEXT.done(done, monthTasks.length) : TEXT.nothingYet}</strong>
      {monthTasks.length > 0 ? (
        <>
          <span className="planner-tray-progress" aria-hidden>
            <i style={{ width: `${(done / monthTasks.length) * 100}%` }} />
          </span>
          <small>{minutesLeft > 0 ? TEXT.left(PLANNER_UI_TEXT.chat.estimate(minutesLeft)) : TEXT.allDone}</small>
        </>
      ) : null}
    </div>
  );
}

/** Beside the month on desktop: how the month is going, and the tasks still waiting for a day, ready to drag in. */
export function MonthPlanTray({
  monthName,
  monthTasks,
  unplaced,
  stillOpen,
  onOpenTask,
}: {
  monthName: string;
  monthTasks: Task[];
  unplaced: Task[];
  stillOpen: Task[];
  onOpenTask: (task: Task) => void;
}) {
  const groups = monthTrayGroups(unplaced, stillOpen);

  return (
    <aside className="planner-tray" aria-label={TEXT.label}>
      <MonthSummary monthName={monthName} monthTasks={monthTasks} />
      {groups.length === 0 ? (
        <p className="planner-tray-hint">{TEXT.allPlaced}</p>
      ) : (
        <>
          <p className="planner-tray-hint">{TEXT.dragHint}</p>
          {groups.map((group) => (
            <section key={group.key}>
              <h3 className="planner-eyebrow">{`${group.label} · ${group.tasks.length}`}</h3>
              {group.tasks.slice(0, PLANNER_TIMELINE_GROUP_LIMIT).map((task) => (
                <TrayTask key={task.id} task={task} onOpen={() => onOpenTask(task)} />
              ))}
            </section>
          ))}
        </>
      )}
    </aside>
  );
}
