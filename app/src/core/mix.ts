/**
 * Dynamic subject composition: the week's plan leans toward what the review shows is weak.
 * Fixed for the whole week (Monday to Sunday) from everything logged before Monday, so the plan
 * never shifts under you mid-week (fresh-start effect, predictability), and changes only by small steps.
 *
 *  - Optionals: up to 15 of the 150 daily Optional minutes move to the weaker one (until the lock-in).
 *  - Depth slot: Tuesday, Thursday and Saturday repair the weakest topics; other days keep the depth queue.
 *  - Evening rounds: two repair questions from the weak topics join each daily round.
 */
import { AW_KEY, reviewed, type AwRecord } from '@/content/answers';
import { load } from '@/data/kv';

import { getAttempts, type Attempt } from './attempts';
import { getOutlines, mainsReview, prelimsReview, weakTopics } from './gaps';
import { getProfile, type Profile } from './profile';
import type { Block, Today } from './schedule';
import { dayNo, dayNoOfIso, isoDay } from './time';

export const OPT_DAILY = 150;
export const MAX_SHIFT = 15;
export const REPAIR_DAYS = [2, 4, 6]; // Tue, Thu, Sat

export interface Mix {
  week: number; // Monday's day number
  /** Optional minutes per day, or null when only one Optional is being prepared. */
  opt: { PSIR: number; Statistics: number } | null;
  optWhy: string | null;
  repair: string[];
  /** Strength of each Optional, 0 to 1, when there is evidence. */
  strength: { PSIR: number | null; Statistics: number | null };
}

export const mondayOfDay = (dn: number) => dn - ((new Date(dn * 86400000).getUTCDay() + 6) % 7);

function optStrength(prefix: 'PSIR' | 'STAT', kind: 'psir' | 'stat', A: Attempt[], H: AwRecord[]): number | null {
  const q = A.filter((a) => a.t.some((t) => t.startsWith(prefix)));
  const w = H.filter((x) => x.t === kind);
  const parts: number[] = [];
  if (q.length >= 3) parts.push(q.filter((a) => a.res === 'right').length / q.length);
  if (w.length >= 1) parts.push(Math.min(1, w.slice(-6).reduce((s, x) => s + x.s10, 0) / w.slice(-6).length / 7));
  return parts.length ? parts.reduce((s, v) => s + v, 0) / parts.length : null;
}

/** Recomputed only when a log changes (stored values keep their identity until saved). */
let memo: { k: unknown[]; v: Mix } | null = null;

export function weeklyMix(dn = dayNo(), profile: Profile = getProfile()): Mix {
  const week = mondayOfDay(dn);
  const A = getAttempts();
  const raw = load<unknown[]>(AW_KEY, []);
  const O = getOutlines();
  const both = profile.optionals.length > 1 && !profile.chosenOptional;
  const key = [week, A, raw, O, both];
  if (memo && memo.k.every((x, i) => x === key[i])) return memo.v;
  const before = A.filter((a) => a.d < week);
  const H = reviewed(raw).filter((x) => x.day < week);
  const pre = prelimsReview(week - 1, before);
  const mains = mainsReview(week - 1, H, O.filter((o) => o.d < week));
  const strength = { PSIR: optStrength('PSIR', 'psir', before, H), Statistics: optStrength('STAT', 'stat', before, H) };
  let opt: Mix['opt'] = null;
  let optWhy: string | null = null;
  if (both) {
    let shift = 0;
    if (strength.PSIR != null && strength.Statistics != null) {
      const diff = strength.PSIR - strength.Statistics; // positive: PSIR stronger, so Statistics gets more
      shift = Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, Math.round((diff * 60) / 5) * 5));
    }
    opt = { PSIR: OPT_DAILY / 2 - shift, Statistics: OPT_DAILY / 2 + shift };
    if (shift) optWhy = `${shift > 0 ? 'Statistics' : 'PSIR'} is scoring lower, so it gets ${Math.abs(shift)} more minutes a day this week.`;
  }
  const v: Mix = { week, opt, optWhy, repair: weakTopics(pre, mains, 3), strength };
  memo = { k: key, v };
  return v;
}

/** Today's repair topic for the depth slot, or null on a normal depth day. */
export function repairTopic(dn = dayNo(), mix = weeklyMix(dn)): string | null {
  const wd = new Date(dn * 86400000).getUTCDay();
  const k = REPAIR_DAYS.indexOf(wd);
  if (k < 0 || !mix.repair.length) return null;
  return mix.repair[k % mix.repair.length];
}

/** Applied to each block of the day plan: Optional minutes and the repair label. */
export function mixBlock(t: Today, iso = isoDay(), profile: Profile = getProfile()) {
  const dn = dayNoOfIso(iso);
  const mix = weeklyMix(dn, profile);
  const repairing = t.kind === 'anchor' && repairTopic(dn, mix) === t.depthTopic;
  const locked = iso > profile.lockIn && !!profile.chosenOptional;
  const d = mix.opt && !locked ? mix.opt.PSIR - OPT_DAILY / 2 : 0;
  const move = (s: string, m: number) => {
    const [h, mi] = s.split(':').map(Number);
    const x = h * 60 + mi + m;
    return `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
  };
  return (b: Block): Block => {
    if (b.kind === 'psir' && d) return { ...b, end: move(b.end, d), detail: `Optional, ${OPT_DAILY / 2 + d} minutes${d > 0 ? ' · more this week' : ''}` };
    if (b.kind === 'stat' && d) return { ...b, start: move(b.start, d), detail: `Optional, ${OPT_DAILY / 2 - d} minutes${d < 0 ? ' · more this week' : ''}` };
    if ((b.act === 'depth' || b.act === 'topic') && repairing) return { ...b, what: b.what.replace(/^Depth: /, 'Repair: '), detail: 'Weak spot from your review · one topic, no switching' };
    return b;
  };
}
