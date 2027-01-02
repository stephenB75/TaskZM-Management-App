import React from 'react';
import { Icon } from '../Icon';
import { usePomodoro } from '../../contexts/PomodoroContext';
import { TaskCardInlinePomodoro } from '../TaskCardInlinePomodoro';
import { useTaskColor } from '../../hooks/useTaskColor';
import { useToggleTaskDone } from '../../hooks/useToggleTaskDone';
import { getCategoryFromTags } from '../../lib/ai-config';
import { PLANNER_LAYOUT } from '../../lib/layout-constants';
import { PLANNER_UI_TEXT } from '../../lib/navigation-constants';
import { miniProjectLabel } from '../../lib/mini-project';
import { plannerCategoryColor } from '../../lib/planner-chat';
import { TaskPictureArt } from './TaskPicture';
import { PlannerPriorityPill } from './PlannerPriorityPill';
import { triggerSelectionHaptic } from '../../lib/native-haptics';
import type { Task } from '../../types';

interface PlannerTaskRowProps {
  task: Task;
  meta: string;
  onOpen: () => void;
}

/** Timeline-style task row: completion check, when, title, then priority tag and category · duration. */
export function PlannerTaskRow({ task, meta, onOpen }: PlannerTaskRowProps) {
  const { done, canToggle, toggle } = useToggleTaskDone(task);
  const color = useTaskColor(task);
  const { getTimerState } = usePomodoro();
  const timer = getTimerState(task.id);
  const focusActive = !done && (timer.isRunning || timer.isPaused);
  const category = getCategoryFromTags(task.tags);
  const details = [
    category,
    task.estimatedTime ? PLANNER_UI_TEXT.chat.estimate(task.estimatedTime) : '',
  ].filter(Boolean);

  return (
    <div
      className="planner-tl-item"
      data-done={done ? 'true' : undefined}
      style={{ '--planner-bar': color } as React.CSSProperties}
    >
      <button
        type="button"
        className="planner-check"
        data-done={done ? 'true' : undefined}
        aria-label={done ? PLANNER_UI_TEXT.timeline.markOpen(task.title) : PLANNER_UI_TEXT.timeline.markDone(task.title)}
        aria-pressed={done}
        disabled={!canToggle}
        onClick={toggle}
      >
        <Icon name="check" size={PLANNER_LAYOUT.iconXsPx} weight="bold" />
      </button>
      <TaskPictureArt task={task} />
      <div className="min-w-0">
        <button
          type="button"
          className="planner-tl-body"
          onClick={() => {
            void triggerSelectionHaptic();
            onOpen();
          }}
        >
          {meta ? <small>{meta}</small> : null}
          <strong>{task.title}</strong>
          {task.miniProject ? <small>{miniProjectLabel(task)}</small> : null}
          <span className="planner-tl-tags">
            <PlannerPriorityPill priority={task.priority} />
            {details.length > 0 ? (
              <>
                <span className="planner-dot" style={{ background: plannerCategoryColor(category) }} />
                {details.join(' · ')}
              </>
            ) : null}
          </span>
        </button>
        {focusActive ? (
          <TaskCardInlinePomodoro
            timerId={task.id}
            durationMinutes={task.estimatedTime}
            variant="footer"
            isMobile
            className="planner-tl-focus"
          />
        ) : null}
      </div>
    </div>
  );
}
