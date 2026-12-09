/**
 * One log of every Prelims question answered anywhere in the app (quiz, mock hall, cumulative rounds,
 * drills), so the review can see where marks are lost: by topic, subject, question type, skill and time.
 * quiz-weak and quiz-history stay as they were; this log only adds the per-question detail they lack.
 */
import { MARKING, type Confidence, type Question } from '@/content/quiz';
import { topic } from '@/content/syllabus';
import { load, save } from '@/data/kv';

import { dayNo } from './time';

export type AttemptSrc = 'quiz' | 'mock' | 'round' | 'drill';
export interface Attempt {
  d: number; // day number
  src: AttemptSrc;
  qid: string;
  p: 'GS' | 'CSAT';
  t: string[]; // topic IDs
  ty: QType;
  res: 'right' | 'wrong' | 'blank';
  cf: Confidence | null;
  cut: number; // options struck out before answering
  secs?: number; // time on the question
}
export const ATTEMPTS_KEY = 'q-attempts';
export const MAX_ATTEMPTS = 6000;
export const getAttempts = () => load<Attempt[]>(ATTEMPTS_KEY, []);

/** Prelims question formats, as UPSC sets them. CSAT items are typed by skill. */
export type QType = 'statements' | 'howmany' | 'match' | 'direct' | 'data' | 'comprehension' | 'reasoning' | 'numeracy';
export const QTYPE_LABEL: Record<QType, string> = {
  statements: 'Statement-based',
  howmany: '“How many” statements',
  match: 'Match the pairs',
  direct: 'Direct question',
  data: 'Data interpretation',
  comprehension: 'Comprehension',
  reasoning: 'Reasoning',
  numeracy: 'Numeracy',
};

export function qType(q: Pick<Question, 'p' | 'st' | 'tail' | 'tbl' | 'q' | 't'>): QType {
  if (q.p === 'CSAT') {
    if (q.tbl) return 'data';
    const title = (topic(q.t[0])?.title ?? '').toLowerCase() + ' ' + q.q.toLowerCase();
    if (/passage|comprehension/.test(title)) return 'comprehension';
    if (/syllog|reason|code|logic|conclusion|statement/.test(title)) return 'reasoning';
    return 'numeracy';
  }
  const tail = (q.tail ?? '').toLowerCase();
  if (/how many/.test(tail) || /how many/.test(q.q.toLowerCase())) return 'howmany';
  if (/match|pair/.test(q.q.toLowerCase()) || q.tbl) return 'match';
  if (q.st?.length) return 'statements';
  return 'direct';
}

export function logAttempts(rows: Omit<Attempt, 'd'>[], today = dayNo()) {
  if (!rows.length) return;
  const log = getAttempts();
  save(ATTEMPTS_KEY, [...log, ...rows.map((r) => ({ ...r, d: today }))].slice(-MAX_ATTEMPTS));
}

/** Build attempt rows from a finished quiz-style set. */
export function attemptsOf(
  qs: Question[],
  ans: Record<string, { pick: number | null; conf: Confidence | null; struck: number[] } | undefined>,
  src: AttemptSrc,
  secs: Record<string, number> = {},
): Omit<Attempt, 'd'>[] {
  return qs.map((q) => {
    const a = ans[q.id];
    const res = !a || a.pick == null ? 'blank' : a.pick === q.a ? 'right' : 'wrong';
    return { src, qid: q.id, p: q.p, t: q.t, ty: qType(q), res, cf: a?.pick != null ? (a.conf ?? null) : null, cut: a?.struck.length ?? 0, ...(secs[q.id] != null ? { secs: Math.round(secs[q.id]) } : {}) };
  });
}

/** Net marks of one attempt under the real scheme. */
export const netOf = (a: Pick<Attempt, 'p' | 'res'>) => (a.res === 'right' ? MARKING[a.p].r : a.res === 'wrong' ? -MARKING[a.p].w : 0);
export const paceOf = (a: Pick<Attempt, 'p'>) => MARKING[a.p].pace;
