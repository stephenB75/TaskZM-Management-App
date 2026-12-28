import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { usePlannerChat } from '../contexts/PlannerChatContext';
import { useAI } from '../contexts/AIContext';
import { DAY_ENERGY_LEVELS, dayCapacityMinutes, missesDeadline, type DayEnergy, type DayResetItem, type DayResetPlan } from '../lib/day-reset';
import { DAY_RESET_OPEN_EVENT, PLANNER_UI_TEXT } from '../lib/navigation-constants';
import { formatAnalyticsDurationLabel } from '../lib/analytics-utils';
import { formatPlannedWhen } from '../lib/planner-chat';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../lib/native-haptics';
import { logger } from '../lib/logger';

const TEXT = PLANNER_UI_TEXT.dayReset;

function ResetGroup({ label, items }: { label: string; items: DayResetItem[] }) {
  if (items.length === 0) return null;
  const now = new Date();
  return (
    <section>
      <h3 className="planner-eyebrow">{label}</h3>
      <ul className="planner-reset-list">
        {items.map(({ task, to }) => (
          <li key={task.id}>
            <strong>{task.title}</strong>
            {to ? <small>{formatPlannedWhen(to)}</small> : null}
            {to && missesDeadline(task, to, now) ? <small className="planner-reset-note">{TEXT.afterDueDate}</small> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Asks how much energy is left, previews what stays and what moves, and changes nothing until confirmed. */
export function ResetDayDialog() {
  const { planDayReset, applyDayReset, undoDayReset } = usePlannerChat();
  const { settings } = useAI();
  const [open, setOpen] = useState(false);
  const [energy, setEnergy] = useState<DayEnergy | null>(null);
  const [plan, setPlan] = useState<DayResetPlan | null>(null);
  const [step, setStep] = useState<'choose' | 'saving' | 'done'>('choose');
  const [failed, setFailed] = useState(false);
  /** Only the newest choice may show its plan. */
  const requestRef = useRef(0);

  useEffect(() => {
    const show = () => {
      requestRef.current += 1;
      setEnergy(null);
      setPlan(null);
      setStep('choose');
      setFailed(false);
      setOpen(true);
    };
    window.addEventListener(DAY_RESET_OPEN_EVENT, show);
    return () => window.removeEventListener(DAY_RESET_OPEN_EVENT, show);
  }, []);

  const choose = useCallback(async (level: DayEnergy) => {
    void triggerSelectionHaptic();
    const request = ++requestRef.current;
    setEnergy(level);
    setPlan(null);
    setFailed(false);
    try {
      const next = await planDayReset(level);
      if (request === requestRef.current) setPlan(next);
    } catch (error) {
      logger.error('Could not plan the day reset', error);
      if (request === requestRef.current) setFailed(true);
    }
  }, [planDayReset]);

  const save = async (work: () => Promise<void>, next: 'done' | 'closed') => {
    setStep('saving');
    setFailed(false);
    try {
      await work();
      if (next === 'closed') setOpen(false);
      else setStep('done');
    } catch (error) {
      logger.error('Day reset failed', error);
      setFailed(true);
      setStep(next === 'closed' ? 'done' : 'choose');
    }
  };

  const isEmpty = plan !== null && plan.today.length + plan.later.length + plan.inbox.length === 0;
  const done = step === 'done';

  return (
    <Dialog open={open} onOpenChange={(next) => step !== 'saving' && setOpen(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{done ? TEXT.doneTitle : TEXT.title}</DialogTitle>
          <DialogDescription>{done ? TEXT.doneBody : TEXT.description}</DialogDescription>
        </DialogHeader>

        {done ? null : (
          <div className="planner-reset-levels" role="group" aria-label={TEXT.title}>
            {DAY_ENERGY_LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                aria-pressed={energy === level}
                disabled={step === 'saving'}
                onClick={() => void choose(level)}
              >
                <strong>{TEXT.levels[level]}</strong>
                <small>{TEXT.capacity(formatAnalyticsDurationLabel(dayCapacityMinutes(level, settings.maxHoursPerDay)))}</small>
              </button>
            ))}
          </div>
        )}

        <div className="planner-reset-preview" aria-live="polite">
          {failed ? <p>{TEXT.failed}</p> : null}
          {energy && !plan && !failed ? <p>{TEXT.planning}</p> : null}
          {isEmpty ? <p>{TEXT.nothing}</p> : null}
          {plan ? (
            <>
              <ResetGroup label={TEXT.today} items={plan.today} />
              <ResetGroup label={TEXT.later} items={plan.later} />
              <ResetGroup label={TEXT.inbox} items={plan.inbox} />
            </>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          {done && plan ? (
            <button type="button" className="planner-pill" onClick={() => void save(() => undoDayReset(plan), 'closed')}>
              {TEXT.undo}
            </button>
          ) : (
            <button type="button" className="planner-pill" disabled={step === 'saving'} onClick={() => setOpen(false)}>
              {TEXT.cancel}
            </button>
          )}
          {done ? (
            <button type="button" className="planner-pill planner-pill--dark" onClick={() => setOpen(false)}>
              {TEXT.close}
            </button>
          ) : (
            <button
              type="button"
              className="planner-pill planner-pill--dark"
              disabled={!plan || isEmpty || step === 'saving'}
              onClick={() => {
                if (!plan) return;
                void triggerSuccessHaptic();
                void save(() => applyDayReset(plan), 'done');
              }}
            >
              {step === 'saving' ? TEXT.saving : TEXT.confirm}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
