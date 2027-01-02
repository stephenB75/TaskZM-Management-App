import React, { useCallback, useEffect, useId, useRef } from 'react';
import { Icon } from '../Icon';
import { usePlannerChat } from '../../contexts/PlannerChatContext';
import { PLANNER_UI_TEXT } from '../../lib/navigation-constants';
import { PLANNER_LAYOUT } from '../../lib/layout-constants';
import { triggerSelectionHaptic } from '../../lib/native-haptics';
import { useDictation } from './useDictation';

const TEXT = PLANNER_UI_TEXT.thoughts;

interface ThoughtDumpProps {
  showMic: boolean;
  autoFocus?: boolean;
  onSorted: () => void;
  /** Shown as "Back to chat" when the dump opens over the message box. */
  onClose?: () => void;
}

/** "Clear Your Mind" in the app: a place to unload raw thoughts. Styled as a notepad, apart from the message box, so it doesn't read as a task field. */
export function ThoughtDump({ showMic, autoFocus = false, onSorted, onClose }: ThoughtDumpProps) {
  const { thoughtText, setThoughtText, sortThoughts, busy } = usePlannerChat();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const latestText = useRef(thoughtText);
  latestText.current = thoughtText;
  const hintId = useId();

  const append = useCallback((spoken: string) => {
    const existing = latestText.current.trimEnd();
    setThoughtText(existing ? `${existing}\n${spoken}` : spoken);
  }, [setThoughtText]);
  const dictation = useDictation(append);

  useEffect(() => {
    if (autoFocus) textRef.current?.focus();
  }, [autoFocus]);

  const sort = () => {
    if (!thoughtText.trim() || busy) return;
    void triggerSelectionHaptic();
    const text = thoughtText;
    setThoughtText('');
    sortThoughts(text);
    onSorted();
  };

  return (
    <section className="planner-dump" aria-label={TEXT.title}>
      <header>
        <Icon name="brain" size={PLANNER_LAYOUT.iconPx} />
        <h3>{TEXT.title}</h3>
        {onClose ? (
          <button type="button" className="planner-link" onClick={onClose}>
            {TEXT.close}
          </button>
        ) : null}
      </header>
      <p id={hintId}>{TEXT.hint}</p>
      <textarea
        ref={textRef}
        value={thoughtText}
        onChange={(event) => setThoughtText(event.target.value)}
        placeholder={TEXT.placeholder}
        aria-label={TEXT.title}
        aria-describedby={hintId}
      />
      <p className="planner-dump-promise">{TEXT.promise}</p>
      <div className="planner-dump-actions">
        <button type="button" className="planner-pill planner-pill--dark" onClick={sort} disabled={!thoughtText.trim() || busy}>
          {TEXT.sort}
        </button>
        {showMic ? (
          <button
            type="button"
            className="planner-icon-btn planner-mic"
            data-listening={dictation.listening ? 'true' : undefined}
            aria-label={dictation.listening ? PLANNER_UI_TEXT.chat.voiceStop : PLANNER_UI_TEXT.chat.voiceStart}
            aria-pressed={dictation.listening}
            onClick={dictation.listening ? dictation.stop : dictation.start}
          >
            <Icon name="microphone" size={PLANNER_LAYOUT.iconPx} />
          </button>
        ) : null}
      </div>
    </section>
  );
}
