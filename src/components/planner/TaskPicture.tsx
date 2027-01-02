import React from 'react';
import { Icon } from '../Icon';
import { PLANNER_LAYOUT } from '../../lib/layout-constants';
import { TASK_PRIORITY_FLAG_LABEL } from '../../lib/navigation-constants';
import { taskPicture } from '../../lib/task-picture';
import { plannerPriorityColor } from './PlannerPriorityPill';
import type { Task } from '../../types';

/** Small badge in the task's color with a picture of what it is about. Decorative: the title says the same. */
export function TaskPictureBadge({ task }: { task: Task }) {
  return (
    <span className="task-picture" aria-hidden>
      <Icon name={taskPicture(task)} size={PLANNER_LAYOUT.iconXsPx} weight="fill" />
    </span>
  );
}

/** The same picture, large and faint, in the corner of a roomy card. */
export function TaskPictureArt({ task }: { task: Task }) {
  return (
    <span className="task-picture-art" aria-hidden>
      <Icon name={taskPicture(task)} size={PLANNER_LAYOUT.taskArtPx} weight="duotone" />
    </span>
  );
}

/** Flag for urgent and high tasks, where there is no room for the priority label. */
export function TaskPriorityFlag({ task }: { task: Task }) {
  if (task.status === 'done' || (task.priority !== 'urgent' && task.priority !== 'high')) return null;
  const label = TASK_PRIORITY_FLAG_LABEL[task.priority];
  return (
    <span className="task-flag" role="img" aria-label={label} title={label} style={{ color: plannerPriorityColor(task.priority) }}>
      <Icon name="flag" size={PLANNER_LAYOUT.taskFlagPx} weight="fill" />
    </span>
  );
}
