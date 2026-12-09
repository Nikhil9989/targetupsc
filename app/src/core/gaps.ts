/**
 * The Prelims and Mains review: where marks are being lost, and what to do about it.
 * Reads the per-question log (q-attempts), reviewed answers (aw-hist) and round outlines (outline-log).
 * A gap is shown only when it is clearly below your own average, never against other people.
 */
import { AW_KEY, KINDS, QUESTIONS, RUBRIC, reviewed, type AwRecord, type Kind } from '@/content/answers';
import { SECTIONS, paperShort, topic } from '@/content/syllabus';
import { load } from '@/data/kv';

import { getAttempts, netOf, paceOf, QTYPE_LABEL, type Attempt, type QType } from './attempts';
import { dayNo } from './time';

export const WINDOW_DAYS = 120;
/** A topic needs this many answers before it can be called a gap; fewer is an "early signal". */
export const MIN_N = 3;
export const CLEAR_N = 6;

export type Fix =
  | { k: 'drill'; label: string; topics?: string[]; ty?: QType }
  | { k: 'tutor'; topic: string }
  | { k: 'topic'; id: string }
  | { k: 'answer'; q: string; focus: { t: Kind; i: number } }
  | { k: 'tip'; text: string };

export interface Gap {
  id: string;
  area: 'pre' | 'mains';
  dim: 'topic' | 'subject' | 'type' | 'skill' | 'time' | 'kind' | 'row';
  label: string;
  /** One line of evidence, e.g. "5 of 8 wrong · 6.7 marks left". */
  why: string;
  n: number;
  /** Your score on this (0 to 1) and your overall score, for the bar. */
  score: number;
  base: number;
  early: boolean;
  priority: number;
  fixes: Fix[];
}

/* ---------- shared ---------- */
interface OutlineRec {
  d: number;
  qid: string;
  t: Kind;
  topics: string[];
  cov: number; // share of key points covered, 0 to 1
}
export const OUTLINE_KEY = 'outline-log';
export const getOutlines = () => load<OutlineRec[]>(OUTLINE_KEY, []);
export type { OutlineRec };

/** "GS1.GEO.04" → "GS1.GEO" and a short label "GS I · Physical geography". */
export const sectionOf = (id: string) => id.split('.').slice(0, 2).join('.');
export function sectionLabel(sec: string) {
  const [paper, code] = sec.split('.');
  const h = SECTIONS.find((s) => s.paper === paper && s.code === code)?.heading ?? code;
  return `${paperShort(paper)} · ${h.split(/[:,;]/)[0]}`;
}
const topicLabel = (id: string) => topic(id)?.title.split(':')[0] ?? id;
const smooth = (ok: number, n: number, base: number, k = 3) => (ok + k * base) / (n + k);
const r1 = (v: number) => Math.round(v * 10) / 10;

/* ---------- Prelims ---------- */
export interface PrelimsReview {
  n: number;
  acc: number; // share right
  net: number; // net marks
  left: number; // marks left on the table (blank and wrong)
  perTen: number; // marks left per 10 questions
  bySubject: { key: string; label: string; n: number; acc: number }[];
  byType: { key: QType; label: string; n: number; acc: number }[];
  skills: { elim: { n: number; wrong: number } | null; sureWrong: { n: number; wrong: number } | null; guessNet: number | null; negLost: number; pace: number | null };
  gaps: Gap[];
}

export function prelimsReview(today = dayNo(), log: Attempt[] = getAttempts(), before?: number): PrelimsReview {
  const A = log.filter((a) => a.d > today - WINDOW_DAYS && (before == null || a.d < before));
  const n = A.length;
  const ok = A.filter((a) => a.res === 'right').length;
  const acc = n ? ok / n : 0;
  const full = (a: Attempt) => (a.p === 'CSAT' ? 2.5 : 2);
  const net = A.reduce((s, a) => s + netOf(a), 0);
  const left = A.reduce((s, a) => s + full(a) - netOf(a), 0);
  const group = <K extends string>(key: (a: Attempt) => K[]) => {
    const m = new Map<K, Attempt[]>();
    for (const a of A) for (const k of new Set(key(a))) m.set(k, [...(m.get(k) ?? []), a]);
    return m;
  };
  const stat = (xs: Attempt[]) => ({ n: xs.length, ok: xs.filter((a) => a.res === 'right').length, left: xs.reduce((s, a) => s + full(a) - netOf(a), 0) });

  const gaps: Gap[] = [];
  const consider = (g: Omit<Gap, 'priority' | 'early' | 'score' | 'base' | 'why'> & { ok: number; left: number }) => {
    const sm = smooth(g.ok, g.n, acc);
    if (g.n < 2 || sm >= acc - 0.05 || g.ok / g.n >= 0.75) return;
    const { ok: _ok, left: l, ...rest } = g;
    gaps.push({ ...rest, score: g.ok / g.n, base: acc, early: g.n < MIN_N, why: `${g.n - g.ok} of ${g.n} missed · ${r1(l)} marks left`, priority: (acc - sm) * Math.sqrt(g.n) + l / 50 });
  };

  const bySec = group((a) => a.t.map(sectionOf));
  for (const [key, xs] of bySec) {
    const s = stat(xs);
    const worst = [...group((a) => a.t.filter((t) => sectionOf(t) === key))].sort((x, y) => stat(y[1]).left - stat(x[1]).left)[0]?.[0];
    consider({ id: 'sec:' + key, area: 'pre', dim: 'subject', label: sectionLabel(key), n: s.n, ok: s.ok, left: s.left, fixes: [{ k: 'drill', label: 'Drill 10', topics: [...new Set(xs.flatMap((a) => a.t).filter((t) => sectionOf(t) === key))] }, ...(worst ? [{ k: 'tutor' as const, topic: worst }] : [])] });
  }
  for (const [key, xs] of group((a) => a.t)) {
    const s = stat(xs);
    consider({ id: 'topic:' + key, area: 'pre', dim: 'topic', label: topicLabel(key), n: s.n, ok: s.ok, left: s.left, fixes: [{ k: 'drill', label: 'Drill', topics: [key] }, { k: 'tutor', topic: key }, { k: 'topic', id: key }] });
  }
  const byTy = group((a) => [a.ty]);
  for (const [key, xs] of byTy) {
    const s = stat(xs);
    consider({ id: 'type:' + key, area: 'pre', dim: 'type', label: QTYPE_LABEL[key], n: s.n, ok: s.ok, left: s.left, fixes: [{ k: 'drill', label: 'Drill this type', ty: key }, { k: 'tip', text: TYPE_TIP[key] }] });
  }

  // skills: elimination, calibration, negatives, time
  const answered = A.filter((a) => a.res !== 'blank');
  const noCut = answered.filter((a) => a.cut < 2 && a.cf !== 'sure');
  const elim = noCut.length ? { n: noCut.length, wrong: noCut.filter((a) => a.res === 'wrong').length } : null;
  if (elim && elim.n >= 4 && elim.wrong / elim.n > 0.35)
    gaps.push({ id: 'skill:elim', area: 'pre', dim: 'skill', label: 'Elimination', why: `${elim.wrong} of ${elim.n} unsure answers wrong without striking two options first`, n: elim.n, score: 1 - elim.wrong / elim.n, base: acc, early: elim.n < CLEAR_N, priority: (elim.wrong / elim.n) * Math.sqrt(elim.n), fixes: [{ k: 'drill', label: 'Drill: strike two first' }, { k: 'tip', text: 'On a 50:50, long-press to strike two options before you pick. If you can’t strike two, leave it blank.' }] });
  const sure = answered.filter((a) => a.cf === 'sure');
  const sureWrong = sure.length ? { n: sure.length, wrong: sure.filter((a) => a.res === 'wrong').length } : null;
  if (sureWrong && sureWrong.n >= 4 && sureWrong.wrong / sureWrong.n > 0.15)
    gaps.push({ id: 'skill:calib', area: 'pre', dim: 'skill', label: 'Sure but wrong', why: `${sureWrong.wrong} of ${sureWrong.n} “sure” answers were wrong: facts you think you know`, n: sureWrong.n, score: 1 - sureWrong.wrong / sureWrong.n, base: acc, early: sureWrong.n < CLEAR_N, priority: (sureWrong.wrong / sureWrong.n) * 2 * Math.sqrt(sureWrong.n), fixes: [{ k: 'drill', label: 'Drill those topics', topics: [...new Set(sure.filter((a) => a.res === 'wrong').flatMap((a) => a.t))] }, { k: 'tip', text: 'Every “sure but wrong” is already a card. Clear those cards before the next mock.' }] });
  const guesses = answered.filter((a) => a.cf === 'guess');
  const guessNet = guesses.length ? guesses.reduce((s, a) => s + netOf(a), 0) : null;
  if (guessNet != null && guesses.length >= 3 && guessNet < 0)
    gaps.push({ id: 'skill:guess', area: 'pre', dim: 'skill', label: 'Blind guessing', why: `${guesses.length} blind guesses cost ${r1(-guessNet)} marks`, n: guesses.length, score: guesses.filter((a) => a.res === 'right').length / guesses.length, base: acc, early: guesses.length < CLEAR_N, priority: -guessNet / 2, fixes: [{ k: 'tip', text: 'A blind guess loses marks on average. Guess only after striking two options.' }] });
  const negLost = A.filter((a) => a.res === 'wrong').reduce((s, a) => s - netOf(a), 0);
  const timed = A.filter((a) => a.secs != null);
  const pace = timed.length >= 5 ? timed.reduce((s, a) => s + a.secs! / paceOf(a), 0) / timed.length : null;
  if (pace != null && pace > 1.25) {
    const slowTy = [...group((a) => (a.secs != null ? [a.ty] : []))].map(([k, xs]) => [k, xs.reduce((s, a) => s + a.secs! / paceOf(a), 0) / xs.length] as const).sort((x, y) => y[1] - x[1])[0];
    gaps.push({ id: 'time', area: 'pre', dim: 'time', label: 'Pace', why: `${Math.round(pace * 100)}% of exam pace on average${slowTy ? `; slowest on ${QTYPE_LABEL[slowTy[0]].toLowerCase()}` : ''}`, n: timed.length, score: Math.min(1, 1 / pace), base: 1, early: timed.length < 10, priority: (pace - 1) * 3, fixes: [{ k: 'drill', label: 'Timed drill', ...(slowTy ? { ty: slowTy[0] } : {}) }, { k: 'tip', text: 'Exam pace is 72 seconds a GS question. Mark and move on at 90 seconds; come back at the end.' }] });
  }

  const bySubject = [...bySec].map(([key, xs]) => ({ key, label: sectionLabel(key), n: xs.length, acc: stat(xs).ok / xs.length })).sort((a, b) => a.acc - b.acc);
  const byType = [...byTy].map(([key, xs]) => ({ key, label: QTYPE_LABEL[key], n: xs.length, acc: stat(xs).ok / xs.length })).sort((a, b) => a.acc - b.acc);
  return { n, acc, net: r1(net), left: r1(left), perTen: n ? r1((left / n) * 10) : 0, bySubject, byType, skills: { elim, sureWrong, guessNet: guessNet == null ? null : r1(guessNet), negLost: r1(negLost), pace }, gaps: dedupe(gaps) };
}

/** A topic gap hides its section gap when they are the same evidence. Top of the list = fix first. */
function dedupe(gaps: Gap[]) {
  const sorted = gaps.sort((a, b) => Number(a.early) - Number(b.early) || b.priority - a.priority);
  const out: Gap[] = [];
  for (const g of sorted) {
    if (g.dim === 'subject') {
      const kids = sorted.filter((x) => x.dim === 'topic' && x.id.startsWith('topic:' + g.id.slice(4) + '.'));
      if (kids.length === 1 && kids[0].n === g.n) continue;
    }
    out.push(g);
  }
  return out;
}

export const TYPE_TIP: Record<QType, string> = {
  statements: 'Judge each statement alone first: true, false or unsure. Then use the options to eliminate.',
  howmany: '“How many” questions allow no elimination by options. Be sure of every statement, or leave it.',
  match: 'Start with the pair you are surest of; it usually cuts two options at once.',
  direct: 'Read the last line of the question first, so you know what you are looking for.',
  data: 'Read the table headings and units before the question. Round numbers to estimate.',
  comprehension: 'Answer from the passage only. Extreme words (always, only, never) are usually wrong.',
  reasoning: 'Draw it: a Venn diagram for syllogisms, a line for orders and ranks.',
  numeracy: 'Write the formula before the numbers. Check the answer against the options early.',
};

/* ---------- Mains ---------- */
/** Rubric rows are the same six skills across GS, Ethics, Essay and PSIR. */
export const FAMILY = ['Doing what is asked', 'Opening', 'Structure and coverage', 'Examples and data', 'Conclusion and way forward', 'Word limit and time'];
const FAMILY_KINDS: Kind[] = ['gs', 'eth', 'essay', 'psir'];

export interface MainsReview {
  n: number;
  avg: number | null; // /10
  byKind: { k: Kind; label: string; n: number; avg: number }[];
  rows: { i: number; label: string; n: number; share: number }[]; // family rows, share of full marks
  outlines: { n: number; cov: number | null };
  gaps: Gap[];
}

export function mainsReview(today = dayNo(), aw: AwRecord[] = reviewed(load<unknown[]>(AW_KEY, [])), outl: OutlineRec[] = getOutlines(), before?: number): MainsReview {
  const H = aw.filter((x) => x.day > today - WINDOW_DAYS && (before == null || x.day < before));
  const O = outl.filter((x) => x.d > today - WINDOW_DAYS && (before == null || x.d < before));
  const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const avg = H.length ? mean(H.map((x) => x.s10)) : null;
  const base = H.length ? mean(H.flatMap((x) => x.r)) / 2 : 0.5;
  const gaps: Gap[] = [];
  const pickQ = (t: Kind) => {
    const done = new Map(H.filter((x) => x.t === t).map((x) => [x.id, x.s10]));
    return QUESTIONS.filter((q) => q.t === t).sort((a, b) => (done.get(a.id) ?? -1) - (done.get(b.id) ?? -1))[0]?.id ?? QUESTIONS[0].id;
  };

  // per kind and row
  for (const k of Object.keys(RUBRIC) as Kind[]) {
    const xs = H.filter((x) => x.t === k);
    if (!xs.length) continue;
    RUBRIC[k].forEach(([name], i) => {
      const share = mean(xs.map((x) => x.r[i] ?? 0)) / 2;
      if (xs.length < 2 || share >= Math.min(0.6, base - 0.05)) return;
      gaps.push({ id: `row:${k}:${i}`, area: 'mains', dim: 'row', label: `${KINDS[k].n}: ${name}`, why: `${Math.round(share * 100)}% of full marks over ${xs.length} answers`, n: xs.length, score: share, base, early: xs.length < MIN_N, priority: (base - share + 0.2) * Math.sqrt(xs.length), fixes: [{ k: 'answer', q: pickQ(k), focus: { t: k, i } }, { k: 'tip', text: RUBRIC[k][i][1] }] });
    });
  }
  // a skill weak across answer types beats the same skill in one
  const fam = FAMILY.map((label, i) => {
    const xs = H.filter((x) => FAMILY_KINDS.includes(x.t));
    return { i, label, n: xs.length, share: xs.length ? mean(xs.map((x) => x.r[i] ?? 0)) / 2 : 0 };
  });
  for (const f of fam) {
    const kinds = new Set(H.filter((x) => FAMILY_KINDS.includes(x.t)).map((x) => x.t));
    if (kinds.size < 2 || f.n < MIN_N || f.share >= Math.min(0.6, base - 0.05)) continue;
    const worstKind = [...kinds].sort((a, b) => mean(H.filter((x) => x.t === a).map((x) => x.r[f.i])) - mean(H.filter((x) => x.t === b).map((x) => x.r[f.i])))[0];
    for (const g of gaps) if (g.id.endsWith(':' + f.i) && g.dim === 'row') g.priority -= 1; // folded into the family gap
    gaps.push({ id: 'fam:' + f.i, area: 'mains', dim: 'skill', label: f.label, why: `${Math.round(f.share * 100)}% of full marks across ${kinds.size} answer types`, n: f.n, score: f.share, base, early: f.n < CLEAR_N, priority: (base - f.share + 0.3) * Math.sqrt(f.n), fixes: [{ k: 'answer', q: pickQ(worstKind), focus: { t: worstKind, i: f.i } }, { k: 'tip', text: RUBRIC.gs[f.i][1] }] });
  }
  // per answer type
  const byKind = (Object.keys(KINDS) as Kind[]).map((k) => ({ k, label: KINDS[k].n, xs: H.filter((x) => x.t === k) })).filter((x) => x.xs.length).map(({ k, label, xs }) => ({ k, label, n: xs.length, avg: r1(mean(xs.map((x) => x.s10))) }));
  for (const b of byKind) {
    if (avg == null || b.n < 2 || b.avg >= avg - 0.8) continue;
    gaps.push({ id: 'kind:' + b.k, area: 'mains', dim: 'kind', label: `${b.label} answers`, why: `${b.avg}/10 against your ${r1(avg)} average`, n: b.n, score: b.avg / 10, base: avg / 10, early: b.n < MIN_N, priority: (avg - b.avg) / 2, fixes: [{ k: 'answer', q: pickQ(b.k), focus: { t: b.k, i: weakestRow(H.filter((x) => x.t === b.k)) } }] });
  }
  // topics, from reviewed answers and round outlines
  const topicScores = new Map<string, number[]>();
  for (const x of H) for (const t of QUESTIONS.find((q) => q.id === x.id)?.topics ?? []) topicScores.set(t, [...(topicScores.get(t) ?? []), x.s10 / 7]);
  for (const o of O) for (const t of o.topics) topicScores.set(t, [...(topicScores.get(t) ?? []), o.cov]);
  const tBase = mean([...topicScores.values()].flat());
  for (const [t, v] of topicScores) {
    const m = mean(v);
    if (v.length < 2 || m >= Math.min(0.6, tBase - 0.05)) continue;
    const q = QUESTIONS.find((x) => x.topics?.includes(t));
    gaps.push({ id: 'mtopic:' + t, area: 'mains', dim: 'topic', label: topicLabel(t), why: `${Math.round(m * 100)}% of the key points over ${v.length} answers and outlines`, n: v.length, score: m, base: tBase, early: v.length < MIN_N, priority: (tBase - m + 0.1) * Math.sqrt(v.length), fixes: [{ k: 'tutor', topic: t }, ...(q ? [{ k: 'answer' as const, q: q.id, focus: { t: q.t, i: 2 } }] : [{ k: 'topic' as const, id: t }])] });
  }
  const sorted = gaps.sort((a, b) => Number(a.early) - Number(b.early) || b.priority - a.priority);
  return { n: H.length, avg: avg == null ? null : r1(avg), byKind, rows: fam, outlines: { n: O.length, cov: O.length ? mean(O.map((o) => o.cov)) : null }, gaps: sorted };
}

function weakestRow(xs: AwRecord[]) {
  let best = 0;
  let lo = Infinity;
  for (let i = 0; i < 6; i++) {
    const v = xs.reduce((s, x) => s + (x.r[i] ?? 0), 0);
    if (v < lo) {
      lo = v;
      best = i;
    }
  }
  return best;
}

/** The topic IDs behind the clear gaps, weakest first: Prelims and Mains together. */
export function weakTopics(pre: PrelimsReview, mains: MainsReview, n = 3): string[] {
  const out: string[] = [];
  const all = [...pre.gaps, ...mains.gaps].filter((g) => !g.early).sort((a, b) => b.priority - a.priority);
  for (const g of all) {
    const id = g.id.startsWith('topic:') ? g.id.slice(6) : g.id.startsWith('mtopic:') ? g.id.slice(7) : null;
    if (id && !out.includes(id)) out.push(id);
    if (out.length >= n) break;
  }
  return out;
}
