import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '../Icon';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { usePlannerChat } from '../../contexts/PlannerChatContext';
import { useTasks } from '../../contexts/TaskContext';
import { useAI } from '../../contexts/AIContext';
import { useSheetItem } from '../../hooks/useSheetItem';
import { useMobileLayout } from '../../hooks/useMobileLayout';
import { getPlatform } from '../../lib/platform';
import { getDateString } from '../../lib/utils';
import { TaskDialog } from '../TaskDialog';
import type { Task } from '../../types';
import {
  PLANNER_COMPOSER_FOCUS_EVENT,
  PLANNER_UI_TEXT,
  type PlannerRescheduleRange,
} from '../../lib/navigation-constants';
import { PLANNER_LAYOUT } from '../../lib/layout-constants';
import { formatTaskWhen } from '../../lib/planner-chat';
import { triggerSelectionHaptic } from '../../lib/native-haptics';
import { PlannerDraftCard, draftCardId } from './PlannerDraftCard';
import { PlannerPriorityPill } from './PlannerPriorityPill';
import { PlannerQuestionCard } from './PlannerQuestionCard';
import { ThoughtDump } from './ThoughtDump';
import { useDictation } from './useDictation';

const TEXT = PLANNER_UI_TEXT.chat;
const THOUGHTS = PLANNER_UI_TEXT.thoughts;
const RANGES: PlannerRescheduleRange[] = ['day', 'week', 'month'];

function PlannerReplyTasks({ taskIds, tasks, onOpen }: { taskIds: string[]; tasks: Task[]; onOpen: (task: Task) => void }) {
  const now = new Date();
  const listed = taskIds.flatMap((id) => tasks.filter((task) => task.id === id));
  if (listed.length === 0) return null;
  return (
    <ul className="planner-reply-tasks">
      {listed.map((task) => {
        const when = formatTaskWhen(task, now);
        const meta = [when, task.estimatedTime ? TEXT.estimate(task.estimatedTime) : null].filter(Boolean).join(' · ');
        return (
          <li key={task.id}>
            <button
              type="button"
              data-done={task.status === 'done' ? 'true' : undefined}
              onClick={() => {
                void triggerSelectionHaptic();
                onOpen(task);
              }}
            >
              <span className="planner-reply-task-title">{task.title}</span>
              {meta ? <span className="planner-reply-task-meta">{meta}</span> : null}
              <PlannerPriorityPill priority={task.priority} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function PlannerChat({ className }: { className?: string }) {
  const {
    messages,
    drafts,
    busy,
    send,
    setAside,
    makeTaskFromThought,
    dismissThought,
    question,
    thoughtText,
    acceptAll,
    skipAll,
    reschedule,
    clear,
  } = usePlannerChat();
  const { tasks } = useTasks();
  const { settings: aiSettings } = useAI();
  const editor = useSheetItem<Task>();
  const [input, setInput] = useState('');
  const [dumpOpen, setDumpOpen] = useState(() => thoughtText.trim().length > 0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const latestReplyRef = useRef<HTMLDivElement>(null);

  const appendDictation = useCallback((text: string) => {
    setInput((prev) => (prev ? `${prev}\n${text}` : text));
  }, []);
  const dictation = useDictation(appendDictation);
  // Phone and tablet keyboards already have a dictation key.
  const isMobileLayout = useMobileLayout();
  const showMic = dictation.supported && !isMobileLayout && !getPlatform().isNative;

  // Bring what matters into view: the card being asked about, else the planner's latest message. Stay put while the
  // user accepts or skips drafts one by one.
  const draftCountRef = useRef(drafts.length);
  const askedDraftId = question?.draftId;
  const questionKind = question?.kind;
  const hasDrafts = drafts.length > 0;
  useEffect(() => {
    const isReviewing = drafts.length < draftCountRef.current;
    draftCountRef.current = drafts.length;
    if (isReviewing || dumpOpen || (messages.length === 0 && !hasDrafts)) return;
    const asked = askedDraftId ? document.getElementById(draftCardId(askedDraftId)) : null;
    const target = asked ?? (hasDrafts ? latestReplyRef.current : endRef.current);
    target?.scrollIntoView({ block: target === endRef.current ? 'end' : 'start' });
  }, [messages.length, drafts.length, hasDrafts, askedDraftId, questionKind, dumpOpen]);

  useEffect(() => {
    const focus = () => inputRef.current?.focus();
    window.addEventListener(PLANNER_COMPOSER_FOCUS_EVENT, focus);
    return () => window.removeEventListener(PLANNER_COMPOSER_FOCUS_EVENT, focus);
  }, []);

  const submit = useCallback(async (text: string) => {
    if (!text.trim() || busy) return;
    void triggerSelectionHaptic();
    setInput('');
    await send(text);
  }, [busy, send]);

  const placeholder = question ? TEXT.answerPlaceholder : TEXT.composerPlaceholder;
  const fitComposer = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const style = getComputedStyle(el);
    const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const maxHeight = parseFloat(style.lineHeight) * PLANNER_LAYOUT.composerMaxRows + padding;
    // Wrapped lines (and a wrapping placeholder) never show up as newlines, so measure the rendered height.
    const showsPlaceholder = el.value === '';
    if (showsPlaceholder) el.value = el.placeholder;
    el.style.height = 'auto';
    const contentHeight = el.scrollHeight;
    if (showsPlaceholder) el.value = '';
    el.style.height = `${Math.min(contentHeight, maxHeight)}px`;
    el.style.overflowY = contentHeight > maxHeight ? 'auto' : 'hidden';
  }, []);

  useLayoutEffect(fitComposer, [input, fitComposer, dumpOpen, placeholder]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fitComposer();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fitComposer, dumpOpen]);

  const isEmpty = messages.length === 0 && !hasDrafts;
  // An empty chat leads with the thought dump; afterwards it opens in place of the message box.
  const dumpInComposer = dumpOpen && !isEmpty;


  return (
    <section className={`planner-panel ${className ?? ''}`} aria-label={TEXT.title} data-tour="planner-chat">
      <header className="planner-header">
        <div className="min-w-0">
          <span className="planner-eyebrow">{TEXT.eyebrow}</span>
          <h2 className="planner-title">{TEXT.title}</h2>
        </div>
        <div className="flex items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="planner-pill" disabled={busy}>
                <Icon name="refresh" size={PLANNER_LAYOUT.iconSmPx} />
                {TEXT.reschedule}
                <Icon name="chevron-down" size={PLANNER_LAYOUT.iconXsPx} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {RANGES.map((range) => (
                <DropdownMenuItem key={range} onSelect={() => void reschedule(range)}>
                  <span className="flex flex-col">
                    <span className="font-semibold">{TEXT.rescheduleOptions[range].label}</span>
                    <span className="text-xs text-muted-foreground">{TEXT.rescheduleOptions[range].hint}</span>
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {!isEmpty ? (
            <button type="button" className="planner-icon-btn" aria-label={TEXT.clear} onClick={clear} disabled={busy}>
              <Icon name="trash" size={PLANNER_LAYOUT.iconMdPx} />
            </button>
          ) : null}
        </div>
      </header>

      <div className="planner-scroll">
        <div className="planner-chat-body">
          {isEmpty ? (
            <div className="flex flex-col gap-4">
              <ThoughtDump showMic={showMic} onSorted={() => setDumpOpen(false)} />
              <span className="planner-eyebrow">{TEXT.askTitle}</span>
              <div className="planner-suggestions">
                {TEXT.suggestions.map((suggestion) => (
                  <button key={suggestion} type="button" className="planner-pill" onClick={() => void submit(suggestion)}>
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {messages.map((item, index) =>
            item.role === 'user' ? (
              <div key={item.id} className="planner-bubble">
                {item.text}
              </div>
            ) : (
              <div key={item.id} ref={index === messages.length - 1 ? latestReplyRef : undefined} className="planner-reply">
                <span className="planner-name">
                  <Icon name="ai" size={PLANNER_LAYOUT.iconXsPx} />
                  {TEXT.plannerName}
                </span>
                {item.text.split(/\n\s*\n/).map((paragraph, paragraphIndex) => (
                  <p key={paragraphIndex} className="m-0 whitespace-pre-line">{paragraph.trim()}</p>
                ))}
                {item.taskIds ? <PlannerReplyTasks taskIds={item.taskIds} tasks={tasks} onOpen={editor.show} /> : null}
                {item.taskId && tasks.some((task) => task.id === item.taskId) ? (
                  <button
                    type="button"
                    className="planner-pill planner-reply-action"
                    onClick={() => {
                      const task = tasks.find((candidate) => candidate.id === item.taskId);
                      if (!task) return;
                      void triggerSelectionHaptic();
                      editor.show(task);
                    }}
                  >
                    <Icon name="external-link" size={PLANNER_LAYOUT.iconSmPx} />
                    {TEXT.openTask}
                  </button>
                ) : null}
              </div>
            ),
          )}

          {setAside.length > 0 ? (
            <section className="planner-aside" aria-label={THOUGHTS.setAsideTitle}>
              <span className="planner-eyebrow">{THOUGHTS.setAsideTitle}</span>
              <p>{THOUGHTS.setAsideHint}</p>
              <ul>
                {setAside.map((thought) => (
                  <li key={thought}>
                    <span>{thought}</span>
                    <button type="button" className="planner-link" onClick={() => makeTaskFromThought(thought)}>
                      {THOUGHTS.makeTask}
                    </button>
                    <button type="button" className="planner-icon-btn planner-icon-btn--sm" aria-label={`${THOUGHTS.dismiss}: ${thought}`} onClick={() => dismissThought(thought)}>
                      <Icon name="x" size={PLANNER_LAYOUT.iconXsPx} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {drafts.length > 0 ? (
            <section className="planner-drafts" aria-label={TEXT.draftsTitle}>
              <div className="planner-drafts-head">
                <div className="min-w-0">
                  <span className="planner-eyebrow">{TEXT.draftsTitle}</span>
                  <p>{TEXT.draftsHint}</p>
                </div>
                {drafts.length > 1 ? (
                  <div className="flex gap-1">
                    <button type="button" className="planner-pill" onClick={skipAll} disabled={busy}>
                      {TEXT.skipAll}
                    </button>
                    <button type="button" className="planner-pill planner-pill--dark" onClick={() => void acceptAll()} disabled={busy}>
                      {TEXT.acceptAll}
                    </button>
                  </div>
                ) : null}
              </div>
              {drafts.map((draft) => (
                <PlannerDraftCard key={draft.id} draft={draft} isAskedAbout={question?.draftId === draft.id} />
              ))}
            </section>
          ) : null}

          {busy ? (
            <div className="planner-reply" aria-live="polite">
              <span className="planner-name">
                <Icon name="ai" size={PLANNER_LAYOUT.iconXsPx} />
                {TEXT.plannerName}
              </span>
              <span className="planner-typing" aria-label={TEXT.thinking}>
                <i />
                <i />
                <i />
              </span>
            </div>
          ) : null}
          <div ref={endRef} />
        </div>
      </div>

      {!dumpInComposer ? <PlannerQuestionCard /> : null}
      {dumpInComposer ? (
        <div className="planner-dump-dock">
          <ThoughtDump showMic={showMic} autoFocus onSorted={() => setDumpOpen(false)} onClose={() => setDumpOpen(false)} />
        </div>
      ) : (
      <form
        className="planner-composer"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(input);
        }}
      >
        {!isEmpty ? (
          <button type="button" className="planner-dump-open" onClick={() => setDumpOpen(true)}>
            <Icon name="brain" size={PLANNER_LAYOUT.iconSmPx} />
            {THOUGHTS.open}
          </button>
        ) : null}
        <div className="planner-composer-row">
          <textarea
            ref={inputRef}
            rows={PLANNER_LAYOUT.composerMinRows}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void submit(input);
              }
            }}
            placeholder={placeholder}
            aria-label={placeholder}
            enterKeyHint="send"
          />
          {showMic ? (
            <button
              type="button"
              className="planner-icon-btn planner-mic"
              data-listening={dictation.listening ? 'true' : undefined}
              aria-label={dictation.listening ? TEXT.voiceStop : TEXT.voiceStart}
              aria-pressed={dictation.listening}
              onClick={dictation.listening ? dictation.stop : dictation.start}
            >
              <Icon name="microphone" size={PLANNER_LAYOUT.iconPx} />
            </button>
          ) : null}
          <button type="submit" className="planner-send" aria-label={TEXT.send} disabled={!input.trim() || busy}>
            <Icon name="paper-plane-tilt" size={PLANNER_LAYOUT.iconPx} weight="fill" />
          </button>
        </div>
        <div className="planner-footer">{aiSettings.enhancedPlannerEnabled ? TEXT.footerEnhanced : TEXT.footer}</div>
      </form>
      )}
      {editor.item ? (
        <TaskDialog open={editor.open} task={editor.item} onClose={editor.close} initialDate={getDateString(new Date())} />
      ) : null}
    </section>
  );
}
