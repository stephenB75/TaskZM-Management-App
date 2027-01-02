import React from 'react';
import { usePlannerChat } from '../../contexts/PlannerChatContext';
import { PLANNER_UI_TEXT } from '../../lib/navigation-constants';
import { questionReplies, questionText } from '../../lib/planner-questions';
import { triggerSelectionHaptic } from '../../lib/native-haptics';

const TEXT = PLANNER_UI_TEXT.questions;

/** One question at a time about the sorted thoughts, with one-tap answers. Typing in the message box answers it too. */
export function PlannerQuestionCard() {
  const { question, questionIndex, questionTotal, questionLead, busy, drafts, answerQuestion, skipQuestion, skipAllQuestions } = usePlannerChat();
  const draft = question ? drafts.find((item) => item.id === question.draftId) : undefined;
  if (!question || !draft) return null;

  return (
    <section className="planner-question" aria-live="polite">
      {questionLead ? <p className="planner-question-lead">{questionLead}</p> : null}
      <span className="planner-eyebrow">{TEXT.eyebrow(questionIndex, questionTotal)}</span>
      <p>{questionText(question, draft)}</p>
      {/* On phones this card covers the steps it asks about. */}
      {question.kind === 'steps' ? (
        <ol>
          {draft.subtasks?.map((step) => <li key={step}>{step}</li>)}
        </ol>
      ) : null}
      <div className="planner-suggestions">
        {questionReplies(question).map(({ label, value }) => (
          <button
            key={value}
            type="button"
            className="planner-pill"
            disabled={busy}
            onClick={() => {
              void triggerSelectionHaptic();
              void answerQuestion(value, label);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="planner-question-skip">
        <button type="button" className="planner-link" onClick={() => skipQuestion()} disabled={busy}>{TEXT.skip}</button>
        {questionTotal - questionIndex > 0 ? (
          <button type="button" className="planner-link" onClick={skipAllQuestions} disabled={busy}>{TEXT.skipAll}</button>
        ) : null}
      </div>
    </section>
  );
}
