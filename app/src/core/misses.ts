/**
 * A question missed outside a finished quiz (Past papers, a book unit's own questions) joins the revision deck the
 * moment it is missed, as the same card Quiz, mocks and rounds would make, so one question never becomes two cards.
 */
import { questionCard, type Question } from '@/content/quiz';

import { addCard, deckPaperOfTopic } from './deck';

export type MissAdded = 'new' | 'had';
export const MISS_NOTE: Record<MissAdded, string> = { new: 'Added to your revision deck.', had: 'Already in your revision deck.' };

export const addMiss = (q: Question, sj: string): MissAdded => (addCard({ ...questionCard(q, sj), paper: deckPaperOfTopic(q.t[0]) }) ? 'new' : 'had');
