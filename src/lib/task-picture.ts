/** Picks a small picture for a task from the words in its title, so tasks can be found without reading each one. */

import { getCategoryFromTags } from './ai-config';
import type { Task } from '../types';

/** First match wins, so the more specific words come first. Words match from their start ("email" matches "emails"). */
const PICTURE_WORDS: [icon: string, words: string[]][] = [
  ['first-aid', ['dentist', 'doctor', 'dr', 'clinic', 'hospital', 'checkup', 'therapy', 'therapist', 'vet', 'vaccine']],
  ['pill', ['pill', 'medicine', 'medication', 'prescription', 'pharmacy', 'vitamin', 'refill']],
  ['credit-card', ['pay', 'payment', 'payroll', 'bill', 'invoice', 'subscription', 'card', 'rent', 'mortgage', 'refund']],
  ['bank', ['bank', 'tax', 'budget', 'insurance', 'loan', 'finance', 'account']],
  ['phone', ['call', 'phone', 'ring', 'voicemail']],
  ['trash', ['shred', 'trash', 'garbage', 'recycle', 'recycling', 'dispose', 'declutter', 'throw']],
  ['envelope', ['mail', 'email', 'e-mail', 'letter', 'reply', 'inbox', 'newsletter', 'post office']],
  ['shopping-cart', ['buy', 'shop', 'grocery', 'groceries', 'store', 'order', 'purchase', 'shopping']],
  ['package', ['package', 'parcel', 'ship', 'return', 'deliver', 'delivery', 'pack', 'unpack']],
  ['cooking-pot', ['cook', 'dinner', 'lunch', 'breakfast', 'meal', 'recipe', 'bake']],
  ['t-shirt', ['laundry', 'clothes', 'iron', 'wardrobe', 'closet', 'fold']],
  ['sparkle', ['clean', 'tidy', 'vacuum', 'mop', 'dust', 'wash', 'dishes', 'organize', 'organise']],
  ['leaf', ['plant', 'garden', 'lawn', 'mow', 'yard', 'weed']],
  ['dog', ['dog', 'cat', 'pet', 'puppy', 'kitten']],
  ['barbell', ['gym', 'workout', 'exercise', 'running', 'jog', 'yoga', 'stretch', 'swim', 'go for a walk']],
  ['car', ['car', 'drive', 'gas', 'tire', 'mechanic', 'pickup', 'pick up', 'parking']],
  ['airplane', ['flight', 'trip', 'travel', 'hotel', 'passport', 'vacation', 'airport']],
  ['gift', ['gift', 'birthday', 'present for', 'party', 'anniversary', 'wedding']],
  ['graduation-cap', ['study', 'homework', 'class', 'course', 'exam', 'school', 'lesson', 'learn']],
  ['book-open', ['read', 'books', 'library', 'chapter']],
  ['presentation', ['slide', 'presentation', 'deck', 'pitch', 'demo']],
  ['user-three', ['meet', 'meeting', 'interview', 'team', '1:1', 'sync']],
  ['code', ['code', 'deploy', 'bug', 'website', 'app', 'github', 'launch']],
  ['paint-brush', ['design', 'paint', 'draw', 'logo', 'art', 'craft']],
  ['wrench', ['fix', 'repair', 'install', 'assemble', 'replace', 'setup', 'set up']],
  ['pencil', ['write', 'draft', 'edit', 'blog', 'essay', 'journal']],
  ['file-text', ['form', 'document', 'contract', 'report', 'application', 'paperwork', 'file', 'sign', 'review', 'update']],
  ['search', ['research', 'find', 'look', 'compare', 'check']],
  ['lightbulb', ['plan', 'planning', 'idea', 'brainstorm', 'think', 'decide']],
  ['house', ['home', 'house', 'apartment', 'room', 'kitchen', 'bathroom', 'garage']],
  ['bed', ['sleep', 'nap', 'rest', 'bed']],
];

const CATEGORY_PICTURES = { work: 'briefcase', personal: 'heart', projects: 'target' } as const;
const DEFAULT_PICTURE = 'star-four';

const escapeWord = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Allows the usual endings, so "clean" finds "cleaning" but "car" does not find "career". */
const PICTURE_PATTERNS = PICTURE_WORDS.map(
  ([icon, words]) => [icon, new RegExp(`(?:^|[^a-z0-9])(?:${words.map(escapeWord).join('|')})(?:s|es|ed|ing)?(?![a-z0-9])`, 'i')] as const,
);

const cache = new Map<string, string | null>();

function pictureFromTitle(title: string): string | null {
  const known = cache.get(title);
  if (known !== undefined) return known;
  // The word that comes first says most about the task: "Call the bank" is a call.
  let best: { icon: string; at: number } | null = null;
  for (const [icon, pattern] of PICTURE_PATTERNS) {
    const at = title.search(pattern);
    if (at >= 0 && (!best || at < best.at)) best = { icon, at };
  }
  const icon = best?.icon ?? null;
  cache.set(title, icon);
  return icon;
}

export function taskPicture(task: Pick<Task, 'title' | 'tags'>): string {
  const category = getCategoryFromTags(task.tags);
  return pictureFromTitle(task.title ?? '') ?? (category ? CATEGORY_PICTURES[category] : DEFAULT_PICTURE);
}
