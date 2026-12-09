/**
 * Mock test series: the dated schedule to Mains 2028, exam-hall analysis (booklet vs OMR sheet),
 * cutoffs and the rank-band model. Ported from prototype/screens/mock-series.html.
 */
import data from '@/content/practice/mock.json';
import { BANK, MARKING, type Confidence, type Question } from '@/content/quiz';
import { dayNo, dayNoOfIso } from '@/core/time';

export type MockKind = 'pre' | 'dry' | 'opt' | 'mains' | 'exam' | 'lock';
export interface MockDay {
  d: string;
  k: MockKind;
  n: string;
  x: string;
  ph: string;
}
export const SCHEDULE = (data.SCH as MockDay[]).slice().sort((a, b) => (a.d < b.d ? -1 : 1));
export const KIND_LABEL: Record<MockKind, string> = { pre: 'Prelims', dry: 'Live dry run', opt: 'Optional', mains: 'Mains', exam: 'Exam', lock: 'Milestone' };
export const CUT = data.CUT as { y: number[]; pre: number[]; mains: number[]; fin: number[] };
export const MAINS_QS = data.MQ as string[];
/** Mains sample paper: Q1-10 are 10 marks / 150 words / 7 min, Q11-20 are 15 marks / 250 words / 11 min. */
export const mainsMeta = (i: number) => (i < 10 ? { marks: 10, words: 150, min: 7 } : { marks: 15, words: 250, min: 11 });

/** First dates kept for the Practice chooser. */
export const MOCK_DATES: [string, string][] = SCHEDULE.filter((m) => m.k !== 'lock').map((m) => [m.d, m.n]);

export function nextMock(today = dayNo()): MockDay | undefined {
  return SCHEDULE.find((m) => m.k !== 'lock' && dayNoOfIso(m.d) >= today);
}

export type PaperId = 'GS' | 'CSAT';
export const PAPERS: Record<PaperId, { name: string; ids: string[]; real: string; full: string }> = {
  GS: { name: 'GS Paper I', ids: ['p17-iod', 'p20-omt', 'p13-range', 'pr-break', 'p15-cyc', 'p17-teesta', 'p17-chandi', 'p17-med', 'p17-nico', 'p17-pre', 'p20-art17', 'p15-salt', 'p20-m1', 'p14-evo'], real: '9:30 AM', full: '100 questions in 2 hours' },
  CSAT: { name: 'CSAT, Paper II', ids: ['c-rain1', 'c-rain2', 'c-rc', 'c-pl', 'c-work', 'c-syl', 'c-code', 'c-dice'], real: '2:30 PM', full: '80 questions in 2 hours' },
};
export const paperQuestions = (p: PaperId): Question[] => PAPERS[p].ids.map((id) => BANK.find((q) => q.id === id)).filter((q): q is Question => !!q);
/** Seconds for a short paper at the real pace (GS 72 s, CSAT 90 s a question). */
export const paperSeconds = (p: PaperId) => paperQuestions(p).length * MARKING[p].pace;

/* ---------- rank band ---------- */
const RANK_PRE = data.RANK_PRE as [number, number][];
const RANK_MAINS = data.RANK_MAINS as [number, number][];
function rankAt(cv: [number, number][], s: number) {
  for (let i = 0; i < cv.length - 1; i++) {
    const [s1, r1] = cv[i];
    const [s2, r2] = cv[i + 1];
    if (s <= s1 && s >= s2) {
      const t = (s1 - s) / (s1 - s2);
      return Math.exp(Math.log(r1) + t * (Math.log(r2) - Math.log(r1)));
    }
  }
  return s > cv[0][0] ? cv[0][1] : cv[cv.length - 1][1];
}
export function roundRank(r: number) {
  if (r < 100) return Math.max(1, Math.round(r / 5) * 5);
  if (r < 1000) return Math.round(r / 50) * 50;
  if (r < 10000) return Math.round(r / 500) * 500;
  return Math.round(r / 5000) * 5000;
}
/** Prelims rank band: the score read 8 marks either side, since one mock can differ from the real paper that much. */
export const preRankBand = (scaled: number) => [roundRank(rankAt(RANK_PRE, scaled + 8)), roundRank(rankAt(RANK_PRE, scaled - 8))] as const;
export const mainsRankBand = (total: number) => [roundRank(rankAt(RANK_MAINS, total + 30)), roundRank(rankAt(RANK_MAINS, total - 30))] as const;
export const CLEAR_PRELIMS = 14500;

/* ---------- exam hall ---------- */
export interface Booklet {
  tick: number; // -1 = none
  cut: number[];
  cf: Confidence | null;
  time: number; // seconds spent
}
export interface Hall {
  paper: PaperId;
  qs: Question[];
  dur: number;
  book: Booklet[];
  omr: number[][]; // bubbles shaded per question (cannot be erased)
  omrAt: (number | null)[]; // seconds from start when shaded
  used: number;
}
export type Result = 'right' | 'wrong' | 'skip' | 'multi';
export interface Row {
  q: Question;
  i: number;
  res: Result;
  cf: Confidence | null;
  xfer: 'lost' | 'diff' | 'multi' | null;
  net: number;
}

export function newHall(paper: PaperId): Hall {
  const qs = paperQuestions(paper);
  return { paper, qs, dur: paperSeconds(paper), book: qs.map(() => ({ tick: -1, cut: [], cf: null, time: 0 })), omr: qs.map(() => []), omrAt: qs.map(() => null), used: 0 };
}

export function analyse(h: Hall) {
  const m = MARKING[h.paper];
  const rows: Row[] = h.qs.map((q, i) => {
    const b = h.book[i];
    const f = h.omr[i];
    const res: Result = !f.length ? 'skip' : f.length > 1 ? 'multi' : f[0] === q.a ? 'right' : 'wrong';
    const cf = f.length ? (b.cf ?? 'sure') : null;
    const xfer = b.tick >= 0 && !f.length ? 'lost' : b.tick >= 0 && f.length === 1 && f[0] !== b.tick ? 'diff' : f.length > 1 ? 'multi' : null;
    return { q, i, res, cf, xfer, net: res === 'right' ? m.r : res === 'skip' ? 0 : -m.w };
  });
  const net = rows.reduce((s, r) => s + r.net, 0);
  const max = rows.length * m.r;
  const lost = rows.filter((r) => r.res === 'wrong' || r.res === 'multi').length * m.w;
  const B: Record<Confidence, { n: number; r: number; w: number; net: number }> = { sure: { n: 0, r: 0, w: 0, net: 0 }, half: { n: 0, r: 0, w: 0, net: 0 }, guess: { n: 0, r: 0, w: 0, net: 0 } };
  for (const r of rows) {
    if (!r.cf) continue;
    const b = B[r.cf];
    b.n++;
    if (r.res === 'right') b.r++;
    else b.w++;
    b.net += r.net;
  }
  const bookNet = rows.reduce((s, r) => s + (h.book[r.i].tick < 0 ? 0 : h.book[r.i].tick === r.q.a ? m.r : -m.w), 0);
  const noGuess = rows.reduce((s, r) => s + (r.cf === 'guess' ? 0 : r.net), 0);
  const miss = rows.filter((r) => r.res !== 'right' || r.cf === 'guess');
  const late = h.omrAt.filter((t) => t != null && t > h.dur * (1 - 600 / 7200)).length;
  return { rows, net, max, lost, B, bookNet, noGuess, miss, late, scaled: max ? (net / max) * 200 : 0 };
}
export type Analysis = ReturnType<typeof analyse>;

const sgn = (v: number) => (v > 0 ? '+' : '') + v.toFixed(2);
export function verdict(R: Analysis) {
  const B = R.B;
  const parts: string[] = [];
  if (B.half.n) parts.push(B.half.net >= 0 ? `50:50 guesses earned ${sgn(B.half.net)}. Keep taking them.` : `50:50 guesses lost ${B.half.net.toFixed(2)}. Check your cuts before trusting them.`);
  if (B.guess.n) parts.push(B.guess.net > 0 ? `Blind guesses got lucky (${sgn(B.guess.net)}); they are now cards, because luck does not repeat.` : `Blind guesses cost ${B.guess.net.toFixed(2)}. Leave a question blank unless you can cut two.`);
  if (B.sure.w) parts.push(`${B.sure.w} “sure” answer${B.sure.w > 1 ? 's were' : ' was'} wrong: these are the facts to fix first.`);
  return parts.join(' ') || 'Tag how sure you are in the booklet to see where guessing helps.';
}

/** Fixes suggested from this paper, carried to the next mock's checklist. */
export function suggestFixes(R: Analysis) {
  const fx: string[] = [];
  const slips = R.rows.filter((r) => r.xfer).length;
  if (slips || R.late > R.rows.length / 3) fx.push('Shade the OMR every ten questions');
  if (R.B.guess.net < 0) fx.push('No blind guesses: cut two options first');
  if (R.B.sure.w) fx.push('Revise the “sure but wrong” facts before the next mock');
  return fx;
}
