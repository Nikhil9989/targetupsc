/** Prelims practice in one subject: past questions he hasn't tried yet come first, then the ones he got wrong. */
import { prelimsQuestions } from '@/content/pyq';
import { subjectOf } from '@/content/pyq-subjects';
import type { Question } from '@/content/quiz';

import { getAttempts } from './attempts';

export const SUBJECT_SET = 10;

export const subjectBank = (id: string): Question[] => prelimsQuestions().filter((q) => subjectOf(q.t[0])?.id === id);

/** How many of a subject's past questions have been tried in any quiz. */
export function triedIn(id: string): { tried: number; of: number } {
  const seen = new Set(getAttempts().map((a) => a.qid));
  const bank = subjectBank(id);
  return { tried: bank.filter((q) => seen.has(q.id)).length, of: bank.length };
}

export function subjectSet(id: string, n = SUBJECT_SET, rnd = Math.random): Question[] {
  const last = new Map(getAttempts().map((a) => [a.qid, a.res]));
  const rank = (q: Question) => (!last.has(q.id) ? 0 : last.get(q.id) === 'right' ? 2 : 1);
  return subjectBank(id)
    .map((q) => ({ q, k: rank(q) + rnd() }))
    .sort((a, b) => a.k - b.k)
    .slice(0, n)
    .map((x) => x.q);
}
