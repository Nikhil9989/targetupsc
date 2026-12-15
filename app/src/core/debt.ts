/**
 * Study debt: planned block minutes that were skipped this week become a debt that stays visible until it's
 * paid back, best on Sunday, in a focus session that locks the phone while it runs.
 *  - Loss aversion: minutes already planned and lost sting more than a goal missed.
 *  - Zeigarnik effect: an open debt keeps itself in mind until it's closed.
 *  - Fresh start: each Monday starts at zero; what was left shows once in the Sunday review.
 * Light and rest days owe nothing: they were chosen, not skipped.
 */
import { dayMode, startSession } from './focus';
import { getProfile, planStartIso } from './profile';
import { mondayOf } from './progress';
import { dayPlan, today as todayOf } from './schedule';
import { DAY, dayNo, dayNoOfIso, dkey, hm, IST, isoDay, now } from './time';
import { load, save } from '@/data/kv';

export const DEBT_SINCE = 'debt-since';
export const REPAYS_KEY = 'debt-repays';
export interface Repay {
  start: number;
  end: number;
  m: number;
}

/** Debt only counts from the day the feature arrived, never backwards. */
export function debtSince(ms = now()) {
  const s = load<number | null>(DEBT_SINCE, null);
  if (s != null) return s;
  save(DEBT_SINCE, dayNo(ms));
  return dayNo(ms);
}

const mins = (a: string, b: string) => (hm(b) - hm(a) + 24 * 60) % (24 * 60);

/** Skipped minutes on one past day. */
export function owedOn(dn: number) {
  const mid = dn * DAY - IST + 12 * 3600e3;
  if (dayMode(mid) !== 'full') return 0;
  const plan = dayPlan(todayOf(mid), getProfile(), isoDay(mid));
  const done = load<number[]>('hub-plan-' + dkey(mid), []);
  return plan.reduce((a, b, i) => a + (done.includes(i) ? 0 : mins(b.start, b.end)), 0);
}

export const getRepays = () => load<Repay[]>(REPAYS_KEY, []);

/** This week's debt so far: past days only, today is still being played. */
export function debtWeek(ms = now()) {
  const mon = mondayOf(ms);
  const from = Math.max(mon, debtSince(ms), dayNoOfIso(planStartIso(getProfile(), ms)));
  const today = dayNo(ms);
  let owed = 0;
  const days: { dn: number; owed: number }[] = [];
  for (let dn = from; dn < today; dn++) {
    const o = owedOn(dn);
    owed += o;
    days.push({ dn, owed: o });
  }
  const repays = getRepays().filter((r) => dayNo(r.start) >= mon && dayNo(r.start) < mon + 7);
  const paid = repays.filter((r) => r.end <= ms).reduce((a, r) => a + r.m, 0);
  const paying = repays.find((r) => r.start <= ms && ms < r.end) ?? null;
  return { owed, paid, left: Math.max(0, owed - paid), days, paying };
}

/** Pay back some minutes now: a focus session that locks the phone, credited when it ends. */
export function repay(m: number, ms = now()) {
  save(REPAYS_KEY, [...getRepays(), { start: ms, end: ms + m * 60000, m }]);
  startSession(m, 'Paying back study debt', ms);
}

export const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);
