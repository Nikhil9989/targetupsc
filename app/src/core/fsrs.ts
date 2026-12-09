/**
 * One spaced-repetition scheduler for every screen that touches the deck.
 * A line-for-line TypeScript port of prototype/shared/fsrs.js (FSRS-6, default weights, whole days,
 * desired retention 90%), checked against the same ts-fsrs goldens in scripts/fsrs_golden.json.
 * One change from the prototype: the longest gap between reviews is capped (MAX_GAP_DEFAULT, 30 days,
 * Nikhil's choice in Settings), so every concept comes back at least monthly and is fresh on exam day.
 * Buttons: Again = 1, Good = 3, Easy = 4. Old SM-2 cards (iv, ef) convert on first touch.
 */
const cl = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export const W = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629,
  1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
];
export const RETAIN = 0.9;
/** FSRS's own ceiling; the goldens are computed with it. */
export const FSRS_MAX = 540;
export const MAX_GAP_DEFAULT = 30;
export const MAX_GAP_KEY = 'deck-max-gap';
export const MAX_GAP_CHOICES = [7, 14, 30, 60] as const;
let maxGap: number = MAX_GAP_DEFAULT;
/** Set once at start-up from Settings (MAX_GAP_KEY), and again when Nikhil changes it. */
export const setMaxGap = (days: number) => void (maxGap = cl(Math.round(days) || MAX_GAP_DEFAULT, 1, FSRS_MAX));
export const getMaxGap = () => maxGap;
const DECAY = -W[20];
const FACTOR = Math.pow(0.9, 1 / DECAY) - 1;

const recall = (t: number, s: number) => Math.pow(1 + (FACTOR * t) / s, DECAY);
export const gap = (s: number, max = maxGap) => cl(Math.round((s / FACTOR) * (Math.pow(RETAIN, 1 / DECAY) - 1)), 1, max);
const d0 = (g: number) => W[4] - Math.exp((g - 1) * W[5]) + 1;
const nextD = (d: number, g: number) => {
  const n = d + (-W[6] * (g - 3) * (10 - d)) / 9;
  return cl(W[7] * d0(4) + (1 - W[7]) * n, 1, 10);
};
/** Button index (0 Again, 1 Good, 2 Easy) to FSRS grade. */
const grade = (r: Rating) => (r === 0 ? 1 : r === 1 ? 3 : 4);

export type Rating = 0 | 1 | 2;
export interface Memory {
  s: number;
  d: number;
}

/** Scheduling fields on a card. Any other fields (q, a, sj, src, topic…) ride along untouched. */
export interface Sched {
  s?: number;
  d?: number;
  last?: number;
  iv?: number;
  due?: number;
  reps?: number;
  lapses?: number;
  seen?: boolean;
  ef?: number;
}

/** Memory state after one answer: g grade 1-4, t days since the last review. */
export function step(m: Memory | null, t: number, g: number): Memory {
  if (!m) return { s: W[g - 1], d: cl(d0(g), 1, 10) };
  const { s, d } = m;
  const r = recall(t, s);
  let n: number;
  if (t === 0) {
    const inc = Math.pow(s, -W[19]) * Math.exp(W[17] * (g - 3 + W[18]));
    n = s * (g >= 2 ? Math.max(inc, 1) : inc);
  } else if (g === 1) {
    const f = W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]);
    n = Math.min(s / Math.exp(W[17] * W[18]), f);
  } else {
    n =
      s *
      (1 +
        Math.exp(W[8]) *
          (11 - d) *
          Math.pow(s, -W[9]) *
          (Math.exp((1 - r) * W[10]) - 1) *
          (g === 2 ? W[15] : 1) *
          (g === 4 ? W[16] : 1));
  }
  return { s: cl(n, 0.001, 36500), d: nextD(d, g) };
}

/** An SM-2 card (interval iv, ease ef) gets the FSRS state that predicts 90% recall at its current gap. */
export function migrate<C extends Sched>(c: C): C & Sched {
  if ((c.s ?? 0) > 0 || !((c.iv ?? 0) > 0 || (c.reps ?? 0) > 0 || (c.lapses ?? 0) > 0)) return c;
  const s = Math.max(c.iv || 1, 1);
  const ef = c.ef || 2.5;
  c.s = s;
  c.d = +cl(
    11 - (ef - 1) / (Math.exp(W[8]) * Math.pow(s, -W[9]) * (Math.exp((1 - RETAIN) * W[10]) - 1)),
    1,
    10,
  ).toFixed(3);
  c.last = (c.due != null ? c.due : 0) - (c.iv || 0);
  c.seen = true;
  delete c.ef;
  return c;
}

/** What one answer does to a card. Returns only the scheduling fields; merge them into the card. */
export function next(c: Sched, r: Rating, today: number): Required<Omit<Sched, 'ef'>> {
  migrate(c);
  const g = grade(r);
  const m = (c.s ?? 0) > 0 ? { s: c.s!, d: c.d! } : null;
  const n = step(m, m ? Math.max(0, today - (c.last != null ? c.last : today)) : 0, g);
  const iv = g === 1 ? 0 : gap(n.s);
  return {
    s: +n.s.toFixed(4),
    d: +n.d.toFixed(3),
    last: today,
    iv,
    due: today + iv,
    reps: g === 1 ? 0 : (c.reps || 0) + 1,
    lapses: (c.lapses || 0) + (g === 1 && c.seen ? 1 : 0),
    seen: true,
  };
}

/** Chance of recalling the card today, or null for a new card. */
export const chance = (c: Sched, today: number) =>
  (c.s ?? 0) > 0 ? recall(Math.max(0, today - (c.last != null ? c.last : today)), c.s!) : null;

/** Days until the card returns for each button, for the button labels. */
export function preview(c: Sched, today: number): [number, number, number] {
  const copy = { ...c };
  return [0, 1, 2].map((r) => next({ ...copy }, r as Rating, today).iv) as [number, number, number];
}
