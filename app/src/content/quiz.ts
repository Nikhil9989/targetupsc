/**
 * Question bank and the Prelims marking scheme. 14 real GS PYQs (2013–2020, checked against published keys)
 * and app-written CSAT items, from the quiz prototype. More PYQs go into practice/quiz.json.
 */
import data from './practice/quiz.json';
import { prelimsQuestions } from './pyq';

export interface Question {
  id: string;
  src: string; // year, or 'Practice'
  p: 'GS' | 'CSAT';
  t: string[];
  q: string;
  st?: string[];
  tbl?: { h: string[]; r: (string | number)[][] };
  tail?: string;
  roman?: number;
  /** PYQ bank: who supplied the answer (UPSC's key, or Claude until a key is applied). */
  by?: 'official' | 'claude';
  o: string[];
  a: number;
  x: string;
}

export const MARKING = data.MK as Record<'GS' | 'CSAT', { r: number; w: number; pace: number; full: string }>;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 90);
/** Hand-made questions first, then the full PYQ bank (scripts/pyq), without repeats. */
export const BANK: Question[] = (() => {
  const own = data.QB as unknown as Question[];
  const seen = new Set(own.map((q) => q.src + '|' + norm(q.q)));
  return [...own, ...prelimsQuestions().filter((q) => !seen.has(q.src + '|' + norm(q.q)))];
})();
const ANCHOR_SETS: Record<string, string[]> = { [data.ANCHOR.id]: data.ANCHOR.ids };

export const isPyq = (q: Question) => /^\d{4}$/.test(q.src);
export const years = () => [...new Set(BANK.filter(isPyq).map((q) => q.src))].sort().reverse();

/** Today's set: the anchor's hand-picked questions, else those on its topics, topped up with PYQs. */
export function themeSet(anchorId: string, topics: string[], n = 7): Question[] {
  const ids = ANCHOR_SETS[anchorId];
  if (ids) return ids.map((id) => BANK.find((q) => q.id === id)!).filter(Boolean);
  const on = BANK.filter((q) => q.t.some((t) => topics.includes(t)));
  const rest = BANK.filter((q) => !on.includes(q) && isPyq(q));
  return [...on, ...rest].slice(0, n);
}

export type Confidence = 'sure' | 'half' | 'guess';
export interface Answer {
  pick: number | null;
  conf: Confidence | null;
  struck: number[];
}

export function score(qs: Question[], ans: Record<string, Answer>) {
  let marks = 0,
    right = 0,
    wrong = 0,
    blank = 0,
    lost = 0;
  const byConf: Record<Confidence, { n: number; ok: number }> = { sure: { n: 0, ok: 0 }, half: { n: 0, ok: 0 }, guess: { n: 0, ok: 0 } };
  let elimHelped = 0;
  for (const q of qs) {
    const a = ans[q.id];
    const mk = MARKING[q.p];
    if (!a || a.pick == null) {
      blank++;
      continue;
    }
    const ok = a.pick === q.a;
    if (ok) {
      right++;
      marks += mk.r;
    } else {
      wrong++;
      marks -= mk.w;
      lost += mk.w;
    }
    if (a.conf) {
      byConf[a.conf].n++;
      if (ok) byConf[a.conf].ok++;
    }
    if (ok && a.struck.length >= 2) elimHelped++;
  }
  const max = qs.reduce((s, q) => s + MARKING[q.p].r, 0);
  return { marks: +marks.toFixed(2), max, right, wrong, blank, lost: +lost.toFixed(2), byConf, elimHelped };
}

const LETTERS = ['a', 'b', 'c', 'd'];
/** A missed question as a revision card (same id as the prototypes: pyq-<id>). */
export function questionCard(x: Question, sj: string) {
  const st = (x.st ?? []).map((s, k) => `${x.roman ? ['I', 'II', 'III', 'IV'][k] : k + 1}. ${s}`);
  // "Which of the following…" with nothing listed can't be recalled without its options, so the card carries them.
  const opts = !st.length && !x.tbl && /\bfollowing\b/i.test(x.q) && !/\(1\)/.test(x.q) ? x.o.map((o, k) => `(${LETTERS[k]}) ${o}`) : [];
  return { id: 'pyq-' + x.id, q: [x.q, ...st, x.tail ?? '', ...opts].filter(Boolean).join('\n'), a: `(${LETTERS[x.a]}) ${x.o[x.a]}. ${x.x}`.trim(), src: 'quiz' as const, topics: x.t, sj };
}
