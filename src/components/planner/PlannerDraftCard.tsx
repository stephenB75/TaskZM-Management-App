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
import { MILLISECONDS_PER_MINUTE } from '../../lib/business-constants';
import { PLANNER_LAYOUT } from '../../lib/layout-constants';
import { triggerSelectionHaptic } from '../../lib/native-haptics';
import { PLANNER_UI_TEXT } from '../../lib/navigation-constants';
import { breakDownSteps, cleanSteps, estimateWithSubtasks } from '../../lib/planner-analysis';
import { endOfDay, formatPlannedWhen, plannerCategoryColor, type PlannerCategory, type PlannerDraft } from '../../lib/planner-chat';
import { asSingleTask } from '../../lib/planner-questions';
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

/** When it is booked and when it is due, edited together. */
function TimeChip({ draft }: { draft: PlannerDraft }) {
  const { updateDraft, tryAnotherDay, suggestsTimes, busy } = usePlannerChat();
  const [open, setOpen] = useState(false);
  const slot = draft.slot ? new Date(draft.slot) : null;
  const isSearching = suggestsTimes && !slot && !draft.slotMissing && !draft.noSlot;
  const label = slot
    ? draft.slotPinned ? formatPlannedWhen(slot) : TEXT.suggestedTime(formatPlannedWhen(slot))
    : draft.noSlot
      ? TEXT.inboxOnly
      : isSearching
        ? TEXT.findingTime
        : draft.slotMissing ? TEXT.noTime : TEXT.pickTime;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="planner-chip planner-chip--time" data-missing={!slot && !draft.noSlot && !isSearching ? 'true' : undefined}>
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
              updateDraft(draft.id, { slot: picked.toISOString(), slotPinned: true, slotMissing: false, noSlot: false });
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
              if (slot) void tryAnotherDay(draft.id);
              else updateDraft(draft.id, { slot: undefined, slotPinned: false, slotMissing: false, noSlot: false });
            }}
          >
            {slot ? TEXT.anotherDay : TEXT.findTime}
          </button>
        ) : null}
        {!draft.noSlot ? (
          <button
            type="button"
            className="planner-pill"
            onClick={() => {
              setOpen(false);
              updateDraft(draft.id, { slot: undefined, slotPinned: false, slotMissing: false, noSlot: true });
            }}
          >
            {TEXT.leaveInInbox}
          </button>
        ) : null}
        <DueField draft={draft} />
      </PopoverContent>
    </Popover>
  );
}

function dueDate(draft: PlannerDraft): Date | null {
  return draft.when && !draft.when.hasTime ? new Date(draft.when.date) : null;
}

/** What the picked time runs into: another booking, or its own due date. */
function timeWarning(draft: PlannerDraft, others: Array<{ id: string; title: string; start: number; minutes: number }>): string | null {
  if (!draft.slot) return null;
  const start = new Date(draft.slot).getTime();
  const end = start + draft.estimatedMinutes * MILLISECONDS_PER_MINUTE;
  const clash = others.find((other) => other.id !== draft.id && other.start < end && start < other.start + other.minutes * MILLISECONDS_PER_MINUTE);
  if (clash) return TEXT.overlaps(clash.title);
  return draft.when && !draft.when.hasTime && start > endOfDay(new Date(draft.when.date)).getTime() ? TEXT.afterDue : null;
}

/** DOM id of a draft's card, so the chat can scroll to the one it asks about. */
export function draftCardId(id: string): string {
  return `planner-draft-${id}`;
}

/** One sorted thought: a task or a mini project, with every detail editable before it is saved. */
export function PlannerDraftCard({ draft, isAskedAbout }: { draft: PlannerDraft; isAskedAbout: boolean }) {
  const { drafts, updateDraft, acceptDraft, skipDraft, busy } = usePlannerChat();
  const { tasks } = useTasks();
  const steps = draft.subtasks ?? [];
  const isProject = steps.length > 0;
  const update = (patch: Partial<PlannerDraft>) => updateDraft(draft.id, patch);
  const setSteps = (next: string[]) => {
    const subtasks = cleanSteps(next, draft.title);
    update(
      subtasks.length === 0
        ? asSingleTask(draft)
        : { subtasks, stepsSuggested: false, estimatedMinutes: subtasks.length > steps.length ? estimateWithSubtasks(draft.estimatedMinutes, subtasks.length) : draft.estimatedMinutes },
    );
  };
  const warning = timeWarning(draft, [
    ...tasks.flatMap((task) =>
      task.scheduledDate && task.status !== 'done'
        ? [{ id: task.id, title: task.title, start: new Date(task.scheduledDate).getTime(), minutes: task.estimatedTime ?? 0 }]
        : []),
    ...drafts.flatMap((item) => (item.slot ? [{ id: item.id, title: item.title, start: new Date(item.slot).getTime(), minutes: item.estimatedMinutes }] : [])),
  ]);
  const due = dueDate(draft);
  const estimates = [...new Set([...PLANNER_THOUGHTS_CONFIG.estimateOptions, draft.estimatedMinutes])].sort((a, b) => a - b);

  return (
    <article id={draftCardId(draft.id)} className="planner-draft" data-asked={isAskedAbout ? 'true' : undefined} aria-label={draft.title}>
      <span className="planner-draft-kind" data-project={isProject ? 'true' : undefined}>
        <Icon name={isProject ? 'list-checks' : 'check-circle'} size={PLANNER_LAYOUT.iconSmPx} />
        {isProject ? TEXT.project : TEXT.task}
      </span>
      <InlineText className="planner-draft-title" value={draft.title} label={TEXT.editTitle} onSave={(title) => update({ title })} />
      <div className="planner-chips">
        <TimeChip draft={draft} />
        {due ? (
          <span className="planner-draft-due">
            {CHAT.dueOn(due.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }))}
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
          value={String(draft.estimatedMinutes)}
          options={estimates.map((minutes) => ({ value: String(minutes), label: CHAT.estimate(minutes) }))}
          onChange={(value) => update({ estimatedMinutes: Number(value) })}
        >
          {CHAT.estimate(draft.estimatedMinutes)}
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
        <ol className="planner-draft-steps" aria-label={TEXT.steps}>
          {steps.map((step, index) => (
            <li key={step}>
              <InlineText value={step} label={TEXT.step(index + 1)} onSave={(value) => setSteps(steps.map((item) => (item === step ? value : item)))} />
              <button
                type="button"
                className="planner-icon-btn planner-icon-btn--sm"
                aria-label={TEXT.removeStep(step)}
                onClick={() => setSteps(steps.filter((item) => item !== step))}
              >
                <Icon name="x" size={PLANNER_LAYOUT.iconXsPx} />
              </button>
            </li>
          ))}
          <li>
            <InlineText value="" label={TEXT.newStep} placeholder={TEXT.newStep} clearOnSave onSave={(value) => setSteps([...steps, value])} />
          </li>
        </ol>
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
