/**
 * The shared study-days log: which days counted, and how. A light day counts the same as a full one
 * (same green dot); a rest day is logged but not counted. Key format matches the prototypes (Y-M-D, IST, unpadded).
 */
import { DAY, dkey, istDate, now } from '@/core/time';
import { load, save } from '@/data/kv';

export type DayKind = 'full' | 'light' | 'rest';
export const DAYS_KEY = 'study-days';
export const getDays = () => load<Record<string, DayKind>>(DAYS_KEY, {});

export function logDay(kind: DayKind | null, ms = now()) {
  const log = { ...getDays() };
  const k = dkey(ms);
  if (kind) log[k] = kind;
  else delete log[k];
  save(DAYS_KEY, log);
}
/** A full day never gets downgraded by a later light-day tap. */
export function markFull(ms = now()) {
  if (getDays()[dkey(ms)] !== 'full') logDay('full', ms);
}

export function week(ms = now(), log = getDays()) {
  const dow = (istDate(ms).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => {
    const t = ms + (i - dow) * DAY;
    return { ms: t, k: dkey(t), kind: log[dkey(t)] ?? null, today: i === dow, past: i < dow };
  });
}
export const weekCount = (ms = now(), log = getDays()) => week(ms, log).filter((d) => d.kind === 'full' || d.kind === 'light').length;
/** Light or rest days in the six days before today. */
export function recentLight(ms = now(), log = getDays()) {
  let n = 0;
  for (let i = 1; i <= 6; i++) if (['light', 'rest'].includes(log[dkey(ms - i * DAY)] ?? '')) n++;
  return n;
}
export const yesterday = (ms = now(), log = getDays()) => log[dkey(ms - DAY)] ?? null;
