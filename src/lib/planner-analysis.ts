/**
 * Planner analysis: tidy a drafted task's title, split sentences that mention several tasks,
 * and break bigger tasks into subtasks. Rule-based and on device; patterns and step templates
 * live in PLANNER_ANALYSIS_CONFIG.
 */

import { PLANNER_ANALYSIS_CONFIG, PLANNER_PROJECT_CONFIG } from './ai-config';
import { parsePlannerWhen, splitList } from './planner-commands';

const CONFIG = PLANNER_ANALYSIS_CONFIG;

export interface SubtaskSuggestion {
  steps: string[];
  minutesPerStep: number;
}

/** Separate tasks mentioned in one line ("redo the site, also call mom"). */
export function splitClauses(line: string): string[] {
  return line
    .split(CONFIG.clauseSeparator)
    .flatMap((piece) => piece.split(CONFIG.statementSeparator))
    .flatMap(splitActionList)
    .map((piece) => piece.trim())
    .filter(Boolean);
}

/** Does this text open with a verb that starts a to-do, once filler like "I need to" is gone? */
export function startsWithAction(text: string): boolean {
  return CONFIG.actionVerbPattern.test(stripFiller(text));
}

/**
 * "call mom, pick up dry cleaning and book flights" → three pieces. Splits only where another action starts, so
 * "buy milk, eggs and bread" and "review and edit the deck" stay whole.
 */
function splitActionList(text: string): string[] {
  if (!startsWithAction(extractEmbeddedAction(text))) return [text];
  const pieces: string[] = [];
  let start = 0;
  for (const match of text.matchAll(CONFIG.actionSeparator)) {
    const index = match.index ?? 0;
    const current = text.slice(start, index).trim();
    const rest = text.slice(index + match[0].length);
    const nextIsPhrase = rest.trim().split(/\s+/).length > 1;
    if (stripFiller(current).split(/\s+/).length < 2 || !nextIsPhrase || !startsWithAction(rest)) continue;
    pieces.push(current);
    start = index + match[0].length;
  }
  pieces.push(text.slice(start));
  return pieces;
}

/**
 * The to-do behind a thought that only states a problem or a date ("passport expires in March" → "renew passport
 * by March"). Null when the thought implies nothing to do.
 */
export function impliedAction(text: string): string | null {
  const trimmed = normalizeShorthand(text).trim().replace(/[.!?]+$/, '');
  if (startsWithAction(trimmed)) return null;
  const notYet = trimmed.match(CONFIG.notYetPattern);
  const verb = notYet ? CONFIG.pastVerbs[notYet[1].toLowerCase()] : undefined;
  if (notYet && verb) return `${verb} ${notYet[2]}`;
  for (const { pattern, action } of CONFIG.impliedActions) {
    const match = trimmed.match(pattern);
    if (!match) continue;
    const base = action.replace('$1', match[1]);
    // Only the date is kept from the rest of the sentence; the whole thought is saved as a note.
    const whenText = match[2]?.split(/,|\s+(?:and|but|so)\s+/i)[0].trim() ?? '';
    return whenText && parsePlannerWhen(whenText, new Date()) ? `${base} by ${whenText.replace(/^(?:by|on|in)\s+/i, '')}` : base;
  }
  return null;
}

/** A loose topic ("the car", "mom birthday") that doesn't say what to do about it. */
export function isVagueTopic(title: string): boolean {
  if (startsWithAction(title) || suggestSubtasks(title)) return false;
  if (CONFIG.everydaySteps.some(({ pattern }) => pattern.test(title)) && title.trim().split(/\s+/).length > 1) return false;
  return title.trim().split(/\s+/).length <= CONFIG.maxTopicWords;
}

/** Lower shouted text and expand texting shorthand so the rest of the parser (dates, verbs) sees full words. */
export function normalizeShorthand(text: string): string {
  const base = isShouting(text) ? text.toLowerCase() : text;
  return CONFIG.shorthand.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), base);
}

/** Even spacing and punctuation: no space before commas, one space after, no doubled marks. */
function tidyPunctuation(text: string): string {
  return text
    .replace(/\s+([,;:.!?])/g, '$1')
    .replace(/([,;:])(?=[A-Za-z])/g, '$1 ')
    .replace(/([!?.,])\1+/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Shouted input ("CALL MOM") is lowered before cleanup. */
function isShouting(text: string): boolean {
  const letters = text.replace(/[^A-Za-z]/g, '');
  return letters.length > 3 && letters === letters.toUpperCase();
}

/** A lone "i" becomes "I" and the first letter is capitalized. */
function toSentenceCase(text: string): string {
  const base = text.replace(/\bi\b/g, 'I');
  return base.charAt(0).toUpperCase() + base.slice(1);
}

/** "Calling mom" → "call mom"; leaves titles that already start with a command alone. */
function toImperative(text: string): string {
  const match = text.match(/^([A-Za-z]+)\b/);
  const verb = match ? CONFIG.imperativeVerbs[match[1].toLowerCase()] : undefined;
  return verb ? verb + text.slice(match![1].length) : text;
}

/** Remove filler from both ends until nothing changes. */
function stripFiller(text: string): string {
  let next = text.trim();
  for (let previous = ''; previous !== next; ) {
    previous = next;
    next = next.replace(CONFIG.fillerPrefix, '').replace(/[\s,;:.!?-]+$/, '').replace(CONFIG.fillerSuffix, '').trim();
  }
  return next;
}

/** Drop filler ("I need to", "don't forget to"), expand shorthand, use a command verb, and fix casing and punctuation. */
export function improveTitle(title: string): string {
  const next = stripFiller(tidyPunctuation(normalizeShorthand(title.trim())));
  if (!next) return title.trim();
  return toSentenceCase(CONFIG.nounActions[next.toLowerCase()] ?? toImperative(next));
}

/** A full sentence for a task description: cleaned like a title, ending with a period. */
export function toSentence(text: string): string {
  const cleaned = improveTitle(text);
  return /[.!?]$/.test(cleaned) ? cleaned : `${cleaned}.`;
}

/**
 * Long, run-on items keep a short title and move the reason or detail into the description:
 * "Email Sam about the invoice because the total is wrong again" → "Email Sam about the invoice".
 */
export function splitTitleDetail(text: string): { title: string; detail: string | null } {
  const words = text.trim().split(/\s+/);
  if (words.length <= CONFIG.maxTitleWords) return { title: text, detail: null };
  const match = text.match(CONFIG.detailClausePattern);
  if (!match || match.index === undefined || match.index === 0) return { title: text, detail: null };
  return { title: text.slice(0, match.index), detail: toSentence(text) };
}

/** Clean subtask titles, dropping blanks, repeats, and any step that just restates the task. */
export function cleanSteps(steps: string[], taskTitle: string): string[] {
  const seen = new Set([taskTitleKey(taskTitle)]);
  const out: string[] = [];
  for (const step of steps) {
    const cleaned = improveTitle(step);
    const key = taskTitleKey(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

/** Keep only the action when a sentence opens with context: "I'm so behind but I need to finish the report" → "finish the report". */
export function extractEmbeddedAction(text: string): string {
  const match = text.match(CONFIG.embeddedActionPattern);
  if (!match || match.index === undefined || match.index === 0) return text;
  const action = text.slice(match.index + match[0].length).trim();
  return action ? action : text;
}

/**
 * Read a pasted sentence as the action it asks for: drop leading chatter ("ok so…") and turn a request
 * addressed to the reader ("Could you send the deck by Friday?") into the task ("Send the deck by Friday").
 */
export function toActionWording(text: string): string {
  if (isPleasantry(text)) return text.trim();
  const base = text.replace(CONFIG.leadingChatterPattern, '').trim();
  for (const [pattern, replacement] of CONFIG.requestRewrites) {
    if (pattern.test(base)) return base.replace(pattern, replacement).replace(/\?+\s*$/, '').trim();
  }
  return base;
}

/** Greetings, thanks and sign-offs from pasted emails or notes. */
export function isPleasantry(text: string): boolean {
  const trimmed = text.trim();
  return CONFIG.greetingPattern.test(trimmed) || CONFIG.pleasantryPattern.test(trimmed);
}

/** A sign-off on its own line ("Best,", "Thanks!"); what follows it is the signature. */
export function isSignOff(text: string): boolean {
  return CONFIG.signOffPattern.test(text.trim());
}

const COMMAND_VERBS = new Set(Object.values(CONFIG.imperativeVerbs));

/** True for a statement of fact or someone else's view ("The client wants blue"), which is context rather than a task. */
export function isFactSentence(text: string): boolean {
  const trimmed = text.trim();
  if (CONFIG.actionCuePattern.test(trimmed)) return false;
  const firstWord = trimmed.match(/^[A-Za-z]+/)?.[0].toLowerCase() ?? '';
  if (COMMAND_VERBS.has(firstWord)) return false;
  return CONFIG.factSentencePattern.test(trimmed);
}

/** True when a brain-dump sentence reads like a note or feeling rather than something to do. */
export function isNoteSentence(text: string): boolean {
  const trimmed = text.trim();
  if (CONFIG.actionCuePattern.test(trimmed)) return false;
  return CONFIG.noteSentencePattern.test(trimmed) || /\?\s*$/.test(trimmed);
}

/** Case- and punctuation-insensitive key, so "Call mom." and "call Mom" count as the same task. */
export function taskTitleKey(title: string): string {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** A title followed by its own steps ("Plan party: invite guests, order cake"). */
export function splitInlineSteps(line: string): { title: string; steps: string[] } | null {
  const match = line.match(CONFIG.inlineStepsPattern);
  if (!match) return null;
  const steps = splitList(match[2]).map(improveTitle);
  if (steps.length < CONFIG.minInlineSteps) return null;
  return { title: match[1].trim(), steps: steps.slice(0, CONFIG.maxSubtasks) };
}

/** Typical steps for a recognizable bigger task, or null when it reads like a single action. */
export function suggestSubtasks(text: string): SubtaskSuggestion | null {
  const template = CONFIG.templates.find((candidate) => candidate.pattern.test(text));
  if (!template) return null;
  return { steps: template.steps.slice(0, CONFIG.maxSubtasks), minutesPerStep: template.minutesPerStep };
}

/** Steps for a task the user asked to break down. Always returns some, starting with an easy one. */
export function breakDownSteps(title: string, details = ''): string[] {
  const everyday = CONFIG.everydaySteps.find((candidate) => candidate.pattern.test(title));
  const known = suggestSubtasks(title)?.steps ?? everyday?.steps ?? suggestSubtasks(details)?.steps;
  return [...(known ?? CONFIG.smallSteps)];
}

/**
 * Steps for an item only when it needs them: quick actions, follow-ups on work already underway, and items
 * the user sized as a single sitting stay one task. With `allowGeneral`, a project that fits no template
 * still gets the general project steps.
 */
export function suggestSubtasksIfNeeded(
  title: string,
  source: string,
  options: { explicitMinutes?: number | null; allowGeneral?: boolean } = {},
): SubtaskSuggestion | null {
  if (CONFIG.quickActionPattern.test(title)) return null;
  if (options.explicitMinutes != null && options.explicitMinutes < CONFIG.minMinutesForSteps) return null;
  if (CONFIG.narrowScopePattern.test(title) && !CONFIG.broadScopePattern.test(source)) return null;
  const template = suggestSubtasks(title);
  if (template || !options.allowGeneral) return template;
  const isProject =
    CONFIG.multiStepPattern.test(title) ||
    (PLANNER_PROJECT_CONFIG.projectPattern.test(title) &&
      startsWithAction(title) &&
      title.trim().split(/\s+/).length >= PLANNER_PROJECT_CONFIG.minTitleWords);
  return isProject
    ? { steps: PLANNER_PROJECT_CONFIG.generalSteps.slice(0, CONFIG.maxSubtasks), minutesPerStep: PLANNER_PROJECT_CONFIG.minutesPerStep }
    : null;
}

/** An estimate that leaves time for every subtask. */
export function estimateWithSubtasks(
  baseMinutes: number,
  subtaskCount: number,
  minutesPerStep: number = CONFIG.minutesPerStepFloor,
): number {
  return Math.max(baseMinutes, subtaskCount * minutesPerStep);
}
