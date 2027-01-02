import React from 'react';
import { Icon } from '../Icon';
import { useTasks } from '../../contexts/TaskContext';
import { ICON_SIZE_SM } from '../../lib/layout-constants';
import { miniProjectSteps } from '../../lib/mini-project';
import { MINI_PROJECT_TEXT } from '../../lib/navigation-constants';
import { formatTaskWhen } from '../../lib/planner-chat';
import { cn } from '../../lib/utils';
import type { Task } from '../../types';

/** The whole mini project a step belongs to, so opening one step shows how the rest is going. */
export function MiniProjectSteps({ task }: { task: Task }) {
  const { tasks } = useTasks();
  const steps = miniProjectSteps(tasks, task);
  if (!task.miniProject || steps.length === 0) return null;
  const done = steps.filter((step) => step.status === 'done').length;

  return (
    <section className="flex flex-col gap-1.5 rounded-xl border border-border p-3 text-sm" aria-label={task.miniProject.title}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 font-semibold text-foreground">{task.miniProject.title}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{MINI_PROJECT_TEXT.progress(done, steps.length)}</span>
      </div>
      <ol className="m-0 flex list-none flex-col gap-1 p-0">
        {steps.map((step) => {
          const isDone = step.status === 'done';
          return (
            <li key={step.id} className="flex items-start gap-2" aria-current={step.id === task.id ? 'step' : undefined}>
              <Icon name={isDone ? 'check-circle' : 'circle'} size={ICON_SIZE_SM} className="mt-0.5 shrink-0 text-muted-foreground" />
              <span className={cn('min-w-0 flex-1', step.id === task.id && 'font-semibold', isDone && 'text-muted-foreground line-through')}>{step.title}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {isDone ? MINI_PROJECT_TEXT.done : step.scheduledDate ? formatTaskWhen(step) : MINI_PROJECT_TEXT.noTime}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
