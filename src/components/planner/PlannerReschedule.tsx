import React, { useEffect, useId, useState } from 'react';
import { Icon } from '../Icon';
import { usePlannerChat } from '../../contexts/PlannerChatContext';
import { useTasks } from '../../contexts/TaskContext';
import { usePermissions } from '../../hooks/usePermissions';
import { dayResetCandidates } from '../../lib/day-reset';
import { PLANNER_LAYOUT } from '../../lib/layout-constants';
import { triggerSelectionHaptic } from '../../lib/native-haptics';
import { DAY_RESET_OPEN_EVENT, PLANNER_UI_TEXT, type PlannerRescheduleRange } from '../../lib/navigation-constants';

const TEXT = PLANNER_UI_TEXT.reschedule;
const RANGES: PlannerRescheduleRange[] = ['day', 'week', 'month'];

/**
 * Moves what is already planned, in its own accent colour so it stands apart from sorting new thoughts.
 * Picking a range only shows how many tasks would move; nothing moves until the button is pressed.
 */
export function PlannerReschedule({ startOpen, moment }: {
  startOpen: boolean;
  /** Where the chat is. When it moves on, the block goes back to how it started, to make room. */
  moment: string;
}) {
  const { reschedule, rescheduleCount, busy } = usePlannerChat();
  const { tasks } = useTasks();
  const { canEditTask } = usePermissions();
  const [range, setRange] = useState<PlannerRescheduleRange>('day');
  const [open, setOpen] = useState(startOpen);
  const bodyId = useId();

  useEffect(() => setOpen(startOpen), [startOpen, moment]);

  const count = rescheduleCount(range);
  const canReset = canEditTask && dayResetCandidates(tasks, new Date()).length > 0;

  return (
    <section className="planner-reschedule" aria-label={TEXT.title}>
      <button
        type="button"
        className="planner-reschedule-head"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((shown) => !shown)}
      >
        <span className="planner-reschedule-icon">
          <Icon name="refresh" size={PLANNER_LAYOUT.iconPx} />
        </span>
        <span className="min-w-0 flex-1">
          <strong>{TEXT.title}</strong>
          <small>{TEXT.hint}</small>
        </span>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={PLANNER_LAYOUT.iconSmPx} />
      </button>
      {open ? (
        <div id={bodyId} className="planner-reschedule-body">
          <div className="planner-reschedule-ranges" role="group" aria-label={TEXT.rangeLabel}>
            {RANGES.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={range === option}
                onClick={() => {
                  void triggerSelectionHaptic();
                  setRange(option);
                }}
              >
                {TEXT.ranges[option]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="planner-reschedule-go"
            disabled={busy || count === 0}
            onClick={() => {
              void triggerSelectionHaptic();
              setOpen(false);
              void reschedule(range);
            }}
          >
            {count === 0 ? TEXT.nothing[range] : TEXT.move(count)}
          </button>
          {canReset ? (
            <p>
              {TEXT.behind}{' '}
              <button type="button" onClick={() => window.dispatchEvent(new CustomEvent(DAY_RESET_OPEN_EVENT))}>
                {TEXT.resetDay}
              </button>
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
