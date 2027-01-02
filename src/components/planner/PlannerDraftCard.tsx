import React, { useEffect, useState } from 'react';
import { Icon } from '../Icon';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { usePlannerChat } from '../../contexts/PlannerChatContext';
import { useTasks } from '../../contexts/TaskContext';
import { PLANNER_THOUGHTS_CONFIG } from '../../lib/ai-config';
import { PLANNER_LAYOUT } from '../../lib/layout-constants';
import { endOfSlot } from '../../lib/mini-project';
import { triggerSelectionHaptic } from '../../lib/native-haptics';
import { PLANNER_UI_TEXT } from '../../lib/navigation-constants';
import { breakDownSteps, cleanSteps, estimateWithSubtasks } from '../../lib/planner-analysis';
import { endOfDay, formatPlannedWhen, plannerCategoryColor, type PlannerCategory, type PlannerDraft, type StepPlan } from '../../lib/planner-chat';
import { asSingleTask } from '../../lib/planner-questions';
import {
  changeStep,
  draftBookings,
  draftMinutes,
  draftSteps,
  needsSlot,
  renameStep,
  spreadsSteps,
  stepBookingId,
  type DraftBooking,
} from '../../lib/planner-steps';
import { getDateString } from '../../lib/utils';
import type { TaskPriority } from '../../types';
import { plannerPriorityColor } from './PlannerPriorityPill';

const TEXT = PLANNER_UI_TEXT.draftCard;
const CHAT = PLANNER_UI_TEXT.chat;
const PRIORITIES: TaskPriority[] = ['urgent', 'high', 'medium', 'low'];
const CATEGORIES: PlannerCategory[] = ['work', 'personal', 'projects'];
const NO_CATEGORY = 'none';

interface ChoiceChipProps {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
  children: React.ReactNode;
}

function ChoiceChip({ label, value, options, onChange, children }: ChoiceChipProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="planner-chip" aria-label={`${label}: ${options.find((option) => option.value === value)?.label ?? value}`}>
          {children}
          <Icon name="chevron-down" size={PLANNER_LAYOUT.iconXsPx} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Text that edits in place: saves on blur or Enter, and Escape puts the old text back. The wrapper mirrors the text so the field grows as it wraps. */
function InlineText({ value, label, className, placeholder, clearOnSave = false, onSave }: {
  value: string;
  label: string;
  className?: string;
  placeholder?: string;
  clearOnSave?: boolean;
  onSave: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const save = () => {
    const next = text.trim();
    if (next && next !== value) {
      onSave(next);
      if (clearOnSave) setText('');
    } else setText(value);
  };
  return (
    <span className={`planner-inline ${className ?? ''}`} data-text={`${text || placeholder || ''} `}>
      <textarea
        rows={1}
        value={text}
        aria-label={label}
        placeholder={placeholder}
        onChange={(event) => setText(event.target.value.replace(/\n/g, ' '))}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Enter') {
            event.preventDefault();
            save();
          }
          if (event.key === 'Escape') setText(value);
        }}
      />
    </span>
  );
}

/** Local "YYYY-MM-DDTHH:MM" for a datetime-local field. */
function toLocalInput(date: Date): string {
  return `${getDateString(date)}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function DueField({ draft }: { draft: PlannerDraft }) {
  const { updateDraft } = usePlannerChat();
  const due = dueDate(draft);
  return (
    <>
      <label>
        {TEXT.due}
        <input
          type="date"
          value={due ? getDateString(due) : ''}
          min={getDateString(new Date())}
          onChange={(event) => {
            const picked = new Date(`${event.target.value}T00:00`);
            if (Number.isNaN(picked.getTime())) return;
            updateDraft(draft.id, { when: { date: picked.toISOString(), hasTime: false, by: true } });
          }}
        />
      </label>
      {due ? (
        <button type="button" className="planner-pill" onClick={() => updateDraft(draft.id, { when: undefined })}>
          {TEXT.removeDue}
        </button>
      ) : null}
    </>
  );
}

const NO_SLOT: StepPlan = { slot: undefined, slotPinned: false, slotMissing: false, noSlot: false };

/** A booked time that opens to change it: for a whole draft, or for one step of a mini project. */
function TimeChip({ plan, name, onChange, onAnotherDay, children }: {
  plan: StepPlan;
  /** Said before the time by screen readers, when the chip isn't next to its title. */
  name?: string;
  onChange: (patch: StepPlan) => void;
  onAnotherDay: () => void;
  children?: React.ReactNode;
}) {
  const { suggestsTimes, busy } = usePlannerChat();
  const [open, setOpen] = useState(false);
  const slot = plan.slot ? new Date(plan.slot) : null;
  const isSearching = suggestsTimes && needsSlot(plan);
  const label = slot
    ? plan.slotPinned || name ? formatPlannedWhen(slot) : TEXT.suggestedTime(formatPlannedWhen(slot))
    : plan.noSlot
      ? TEXT.inboxOnly
      : isSearching
        ? TEXT.findingTime
        : plan.slotMissing ? TEXT.noTime : TEXT.pickTime;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="planner-chip planner-chip--time"
          data-missing={!slot && !plan.noSlot && !isSearching ? 'true' : undefined}
          aria-label={name ? TEXT.stepTime(name, label) : undefined}
        >
          <Icon name="clock" size={PLANNER_LAYOUT.iconSmPx} />
          {label}
          <Icon name="chevron-down" size={PLANNER_LAYOUT.iconXsPx} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="planner-time-menu">
        <label>
          {TEXT.timeLabel}
          <input
            type="datetime-local"
            value={slot ? toLocalInput(slot) : ''}
            min={toLocalInput(new Date())}
            onChange={(event) => {
              const picked = new Date(event.target.value);
              if (Number.isNaN(picked.getTime())) return;
              onChange({ ...NO_SLOT, slot: picked.toISOString(), slotPinned: true });
            }}
          />
        </label>
        {suggestsTimes ? (
          <button
            type="button"
            className="planner-pill"
            disabled={busy}
            onClick={() => {
              setOpen(false);
              if (slot) onAnotherDay();
              else onChange(NO_SLOT);
            }}
          >
            {slot ? TEXT.anotherDay : TEXT.findTime}
          </button>
        ) : null}
        {!plan.noSlot ? (
          <button
            type="button"
            className="planner-pill"
            onClick={() => {
              setOpen(false);
              onChange({ ...NO_SLOT, noSlot: true });
            }}
          >
            {TEXT.leaveInInbox}
          </button>
        ) : null}
        {children}
      </PopoverContent>
    </Popover>
  );
}

/** The days a mini project runs over, with its start and due dates. Each step sets its own time below. */
function ProjectDaysChip({ draft }: { draft: PlannerDraft }) {
  const { updateDraft } = usePlannerChat();
  const [open, setOpen] = useState(false);
  const days = draftBookings(draft).map(({ slot }) => new Date(slot)).sort((a, b) => a.getTime() - b.getTime());
  const label = days.length > 0 ? TEXT.spreadOver(formatDay(days[0]), formatDay(days[days.length - 1])) : TEXT.spreadPending;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="planner-chip planner-chip--time">
          <Icon name="calendar" size={PLANNER_LAYOUT.iconSmPx} />
          {label}
          <Icon name="chevron-down" size={PLANNER_LAYOUT.iconXsPx} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="planner-time-menu">
        <label>
          {TEXT.startOn}
          <input
            type="date"
            value={draft.startOn ? getDateString(new Date(draft.startOn)) : ''}
            min={getDateString(new Date())}
            onChange={(event) => {
              const picked = new Date(`${event.target.value}T00:00`);
              updateDraft(draft.id, { startOn: Number.isNaN(picked.getTime()) ? undefined : picked.toISOString() });
            }}
          />
        </label>
        <DueField draft={draft} />
        <button
          type="button"
          className="planner-pill"
          onClick={() => {
            setOpen(false);
            updateDraft(draft.id, { ...NO_SLOT, noSlot: true });
          }}
        >
          {TEXT.leaveInInbox}
        </button>
      </PopoverContent>
    </Popover>
  );
}

function formatDay(date: Date): string {
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function dueDate(draft: PlannerDraft): Date | null {
  return draft.when && !draft.when.hasTime ? new Date(draft.when.date) : null;
}

/** What the picked time runs into: another booking, the step before it, or the due date. */
function timeWarning(draft: PlannerDraft, booking: DraftBooking, others: DraftBooking[]): string | null {
  const start = new Date(booking.slot).getTime();
  const end = endOfSlot(booking.slot, booking.minutes).getTime();
  const clash = others.find((other) => other.id !== booking.id && new Date(other.slot).getTime() < end && start < endOfSlot(other.slot, other.minutes).getTime());
  if (clash) return TEXT.overlaps(clash.title);
  const mine = draftBookings(draft);
  const before = mine.slice(0, mine.findIndex(({ id }) => id === booking.id));
  if (before.some((other) => new Date(other.slot).getTime() > start)) return TEXT.outOfOrder;
  const due = dueDate(draft);
  return due && start > endOfDay(due).getTime() ? TEXT.afterDue : null;
}

/** Lengths to pick from, always including the current one. */
function lengthOptions(current: number): Array<{ value: string; label: string }> {
  return [...new Set([...PLANNER_THOUGHTS_CONFIG.estimateOptions, current])]
    .sort((a, b) => a - b)
    .map((minutes) => ({ value: String(minutes), label: CHAT.estimate(minutes) }));
}

/** DOM id of a draft's card, so the chat can scroll to the one it asks about. */
export function draftCardId(id: string): string {
  return `planner-draft-${id}`;
}

/** One sorted thought: a task or a mini project, with every detail editable before it is saved. */
export function PlannerDraftCard({ draft, isAskedAbout }: { draft: PlannerDraft; isAskedAbout: boolean }) {
  const { drafts, updateDraft, tryAnotherDay, acceptDraft, skipDraft, busy } = usePlannerChat();
  const { tasks } = useTasks();
  const steps = draft.subtasks ?? [];
  const isProject = steps.length > 0;
  const isSpread = spreadsSteps(draft);
  const minutes = draftMinutes(draft);
  const update = (patch: Partial<PlannerDraft>) => updateDraft(draft.id, patch);
  const setSteps = (next: string[]) => {
    const subtasks = cleanSteps(next, draft.title);
    update(
      subtasks.length === 0
        ? asSingleTask(draft)
        : { subtasks, stepsSuggested: false, estimatedMinutes: subtasks.length > steps.length ? estimateWithSubtasks(draft.estimatedMinutes, subtasks.length) : draft.estimatedMinutes },
    );
  };
  const bookings: DraftBooking[] = [
    ...tasks.flatMap((task) =>
      task.scheduledDate && task.status !== 'done'
        ? [{ id: task.id, title: task.title, slot: task.scheduledDate, minutes: task.estimatedTime ?? 0 }]
        : []),
    ...drafts.flatMap(draftBookings),
  ];
  const warnings = new Map(draftBookings(draft).map((booking) => [booking.id, timeWarning(draft, booking, bookings)]));
  const warning = isSpread ? null : warnings.get(draft.id);
  const due = dueDate(draft);

  return (
    <article id={draftCardId(draft.id)} className="planner-draft" data-asked={isAskedAbout ? 'true' : undefined} aria-label={draft.title}>
      <span className="planner-draft-kind" data-project={isProject ? 'true' : undefined}>
        <Icon name={isProject ? 'list-checks' : 'check-circle'} size={PLANNER_LAYOUT.iconSmPx} />
        {isProject ? TEXT.project : TEXT.task}
      </span>
      <InlineText className="planner-draft-title" value={draft.title} label={TEXT.editTitle} onSave={(title) => update({ title })} />
      <div className="planner-chips">
        {isSpread ? (
          <ProjectDaysChip draft={draft} />
        ) : (
          <TimeChip plan={draft} onChange={update} onAnotherDay={() => void tryAnotherDay(draft.id)}>
            <DueField draft={draft} />
          </TimeChip>
        )}
        {due ? (
          <span className="planner-draft-due">
            {CHAT.dueOn(formatDay(due))}
          </span>
        ) : null}
        <ChoiceChip
          label={TEXT.priority}
          value={draft.priority}
          options={PRIORITIES.map((value) => ({ value, label: CHAT.priorityLabels[value] }))}
          onChange={(value) => update({ priority: value as TaskPriority })}
        >
          <span className="planner-dot" style={{ background: plannerPriorityColor(draft.priority) }} />
          {CHAT.priorityLabels[draft.priority]}
        </ChoiceChip>
        <ChoiceChip
          label={TEXT.duration}
          value={String(minutes)}
          options={lengthOptions(minutes)}
          onChange={(value) => update({ estimatedMinutes: Number(value) })}
        >
          {isSpread ? TEXT.totalLength(CHAT.estimate(minutes)) : CHAT.estimate(minutes)}
        </ChoiceChip>
        <ChoiceChip
          label={TEXT.category}
          value={draft.category ?? NO_CATEGORY}
          options={[...CATEGORIES.map((value) => ({ value: value as string, label: CHAT.categoryLabels[value] })), { value: NO_CATEGORY, label: TEXT.noCategory }]}
          onChange={(value) => update({ category: value === NO_CATEGORY ? null : (value as PlannerCategory) })}
        >
          <span className="planner-dot" style={{ background: plannerCategoryColor(draft.category) }} />
          {draft.category ? CHAT.categoryLabels[draft.category] : TEXT.noCategory}
        </ChoiceChip>
      </div>
      {warning ? <p className="planner-draft-warning">{warning}</p> : null}
      {draft.notes ? <InlineText className="planner-draft-note" value={draft.notes} label={TEXT.note} onSave={(notes) => update({ notes })} /> : null}
      {isProject ? (
        <ol className="planner-draft-steps" data-spread={isSpread ? 'true' : undefined} aria-label={TEXT.steps}>
          {draftSteps(draft).map((step, index) => {
            const stepWarning = isSpread ? warnings.get(stepBookingId(draft, step.key)) : null;
            return (
              <li key={step.key}>
                <InlineText value={step.title} label={TEXT.step(index + 1)} onSave={(value) => update(isSpread ? renameStep(draft, step.key, value) : { subtasks: cleanSteps(steps.map((item) => (item === step.title ? value : item)), draft.title), stepsSuggested: false })} />
                <button
                  type="button"
                  className="planner-icon-btn planner-icon-btn--sm"
                  aria-label={TEXT.removeStep(step.title)}
                  onClick={() => setSteps(steps.filter((item) => item !== step.title))}
                >
                  <Icon name="x" size={PLANNER_LAYOUT.iconXsPx} />
                </button>
                {isSpread ? (
                  <div className="planner-chips">
                    <TimeChip
                      plan={step}
                      name={step.title}
                      onChange={(patch) => update(changeStep(draft, step.key, patch))}
                      onAnotherDay={() => void tryAnotherDay(draft.id, step.key)}
                    />
                    <ChoiceChip
                      label={TEXT.stepLength(step.title)}
                      value={String(step.minutes)}
                      options={lengthOptions(step.minutes)}
                      onChange={(value) => update(changeStep(draft, step.key, { minutes: Number(value) }))}
                    >
                      {CHAT.estimate(step.minutes)}
                    </ChoiceChip>
                    {stepWarning ? <p className="planner-draft-warning">{stepWarning}</p> : null}
                  </div>
                ) : null}
              </li>
            );
          })}
          <li>
            <InlineText value="" label={TEXT.newStep} placeholder={TEXT.newStep} clearOnSave onSave={(value) => setSteps([...steps, value])} />
          </li>
        </ol>
      ) : null}
      {steps.length > 1 ? (
        <button
          type="button"
          className="planner-link planner-spread-toggle"
          onClick={() => {
            void triggerSelectionHaptic();
            update({ ...NO_SLOT, spread: !isSpread, estimatedMinutes: minutes });
          }}
        >
          {isSpread ? TEXT.oneBlock : TEXT.spreadSteps}
        </button>
      ) : null}
      <div className="planner-draft-actions">
        <button
          type="button"
          className="planner-link"
          onClick={() => {
            void triggerSelectionHaptic();
            if (isProject) update(asSingleTask(draft));
            else setSteps(breakDownSteps(draft.title, draft.notes));
          }}
        >
          {isProject ? TEXT.makeTask : TEXT.makeProject}
        </button>
        <button type="button" className="planner-pill" onClick={() => skipDraft(draft.id)} disabled={busy}>
          {CHAT.skip}
        </button>
        <button type="button" className="planner-pill planner-pill--dark" onClick={() => void acceptDraft(draft.id)} disabled={busy}>
          {CHAT.accept}
        </button>
      </div>
    </article>
  );
}
