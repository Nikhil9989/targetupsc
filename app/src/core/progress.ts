/**
 * The Sunday review's numbers, all from what the app already stores: study days, closed themes,
 * quiz and mock scores, reviewed answers, the revision log and the deck. Weeks run Monday to Sunday (IST).
 */
import { getDeck, isLeech } from '@/core/deck';
import { getDays } from '@/core/days';
import { planStartIso } from '@/core/profile';
import { DAY, dayNo, istDate, now } from '@/core/time';
import { reviewed } from '@/content/answers';
import { load } from '@/data/kv';

/** Day number of this week's Monday. */
export const mondayOf = (ms = now()) => dayNo(ms) - ((istDate(ms).getUTCDay() + 6) % 7);
export const DAYS_PER_ROUND = 12 * 7;

export interface WeekStats {
  mon: number; // day number of Monday
  days: number;
  themes: number;
  quiz: number | null; // % of marks, quiz + mocks
  ans: number | null; // average /10
  ansN: number;
  ret: number | null; // % recalled
  revN: number;
}

const avg = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);

export function weekStats(weeks = 8, ms = now()): WeekStats[] {
  const days = getDays();
  const closed = load<Record<string, number>>('themes-closed', {});
  const quiz = load<{ at: number; marks: number; max: number }[]>('quiz-history', []);
  const mocks = load<{ d: number; paper: string; net: number; max: number }[]>('mock-history', []).filter((m) => m.paper !== 'MAINS');
  const aw = reviewed(load<unknown[]>('aw-hist', []));
  const rev = load<[number, 0 | 1][]>('rev-log', []);
  const m0 = mondayOf(ms);
  // no empty weeks from before the plan began: the chart starts at the setup week
  const first = mondayOf(Date.parse(planStartIso() + 'T00:00:00+05:30'));
  const n = Math.max(1, Math.min(weeks, Math.floor((m0 - first) / 7) + 1));
  return Array.from({ length: n }, (_, i) => {
    const mon = m0 - (n - 1 - i) * 7;
    const inW = (d: number) => d >= mon && d < mon + 7;
    const counted = Object.entries(days).filter(([k, v]) => (v === 'full' || v === 'light') && inW(dayNoOfKey(k))).length;
    const q = [...quiz.filter((x) => inW(dayNo(x.at))).map((x) => (x.max ? Math.max(0, x.marks) / x.max : 0)), ...mocks.filter((x) => inW(x.d)).map((x) => (x.max ? Math.max(0, x.net) / x.max : 0))];
    const a = aw.filter((x) => inW(x.day));
    const r = rev.filter(([d]) => inW(d));
    const qa = avg(q);
    const ra = avg(r.map(([, ok]) => ok));
    return { mon, days: counted, themes: Object.values(closed).filter(inW).length, quiz: qa == null ? null : Math.round(qa * 100), ans: avg(a.map((x) => x.s10)), ansN: a.length, ret: ra == null ? null : Math.round(ra * 100), revN: r.length };
  });
}

/** 'Y-M-D' (unpadded, IST) back to a day number. */
export function dayNoOfKey(k: string) {
  const [y, m, d] = k.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / DAY);
}

export function deckHealth(today = dayNo()) {
  const deck = getDeck();
  return { size: deck.length, leeches: deck.filter(isLeech).length, dueTomorrow: deck.filter((c) => !c.sus && (c.due ?? 0) <= today + 1).length };
}

/** PSIR vs Statistics: quiz accuracy on their topics, answer scores, Sunday interest ratings. */
export function optionalEvidence() {
  const weak = load<Record<string, { n: number; miss: number }>>('quiz-weak', {});
  const aw = reviewed(load<unknown[]>('aw-hist', []));
  const interest = load<Record<string, { psir?: number; stat?: number }>>('opt-interest', {});
  const side = (prefix: string, kind: 'psir' | 'stat') => {
    const q = Object.entries(weak).filter(([id]) => id.startsWith(prefix));
    const n = q.reduce((s, [, v]) => s + v.n, 0);
    const ok = q.reduce((s, [, v]) => s + v.n - v.miss, 0);
    const ans = aw.filter((x) => x.t === kind).slice(-4);
    const ints = Object.values(interest)
      .map((v) => v[kind])
      .filter((v): v is number => v != null);
    return { quiz: n ? Math.round((ok / n) * 100) : null, quizN: n, ans: avg(ans.map((x) => x.s10)), ansN: ans.length, interest: avg(ints.slice(-4)) };
  };
  return { psir: side('PSIR', 'psir'), stat: side('STAT', 'stat') };
}

export const OBSTACLES: [string, string, string][] = [
  ['Phone', 'I reach for my phone before noon', 'I put it in another room until lunch'],
  ['Sleep', 'it is 11 pm', 'lights out, notes can wait'],
  ['Health', 'I feel unwell', 'I do revision cards only and rest'],
  ['Family', 'a family event takes the day', 'I do the 45-minute revision block first'],
  ['Low mood', 'I don’t feel like starting', 'I do just the first 10 minutes'],
  ['Plan too big', 'a block runs long', 'I stop at the bell and park the rest'],
  ['Nothing', 'the week goes to plan', 'I write one extra answer on Saturday'],
];

export interface Commit {
  week: number; // Monday's day number of the committed week
  days: number[]; // Mon..Sun 1/0
  focus: string;
  ifThen: [string, string];
  signed: number;
}
export const COMMIT_KEY = 'review-commit';
