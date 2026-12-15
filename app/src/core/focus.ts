/**
 * Focus lock: the phone stays closed to everything but this app, calls and the apps you allow while there is
 * study to do, and at night. Pure logic; src/data/focus-native.ts hands the result to the Android service.
 *
 * Built on commitment devices, not willpower:
 *  - Earned unlock (Premack principle): during a study block the phone opens when the block is ticked done,
 *    or when its time is up. Breaks between blocks are free.
 *  - Evening round: from the quiz block until the day's round is done (or lights-out), the phone stays locked.
 *  - Bedtime (sleep consolidation): from eight hours before waking until the wake time.
 *  - Precommitment (Ulysses contract): while a lock is on, nothing that loosens it can be changed.
 *  - A pressure valve with friction: an emergency unlock asks for a reason and a one-minute wait (a cooling-off
 *    period outlasts most urges), opens the phone for 15 minutes and is logged for the weekly review.
 *  - Self-compassion, not all-or-nothing: on a light day the study locks turn off and bedtime stays; the wait
 *    is shorter. A rest day keeps only bedtime.
 */
import { getDays } from './days';
import { getProfile, type Profile } from './profile';
import { doneRound, windowOf } from './rounds';
import { dayPlan, today as todayOf, type Block } from './schedule';
import { DAY, dayNo, dkey, hm, IST, isoDay, now } from './time';
import { load, save } from '@/data/kv';

export const FOCUS_KEY = 'focus-lock';
export const UNLOCKS_KEY = 'focus-unlocks';
export const UNLOCK_UNTIL_KEY = 'focus-unlock-until';
export const SESSION_KEY = 'focus-session';

export interface FocusContact {
  name: string;
  phone: string;
}
export interface FocusPrefs {
  /** Switched on (after setup). */
  on: boolean;
  blocks: boolean;
  round: boolean;
  bedtime: boolean;
  /** Packages that stay open during a lock, with their names for display. */
  allow: string[];
  names: Record<string, string>;
  contacts: FocusContact[];
}
export const DEFAULT_FOCUS: FocusPrefs = { on: false, blocks: true, round: true, bedtime: true, allow: [], names: {}, contacts: [] };
export const getFocus = (): FocusPrefs => ({ ...DEFAULT_FOCUS, ...load<Partial<FocusPrefs>>(FOCUS_KEY, {}) });

export interface Unlock {
  at: number;
  reason: string;
  mins: number;
  /** The lock it opened. */
  label: string;
}
export const getUnlocks = () => load<Unlock[]>(UNLOCKS_KEY, []);
export interface Session {
  start: number;
  end: number;
  label: string;
}

/** Minutes an emergency unlock opens the phone for. */
export const UNLOCK_MIN = 15;
/** Seconds to wait before it opens: a full day, and a light or rest day. */
export const WAIT_S = { full: 60, soft: 20 };
/** Sleep before the wake time. Matches the lights-out reminder. */
export const SLEEP_MIN = 8 * 60;

export type LockKind = 'block' | 'round' | 'bed' | 'session';
export interface LockWindow {
  id: string;
  kind: LockKind;
  start: number;
  end: number;
  label: string;
  detail: string;
  /** For study blocks: index in the day's plan, so the hub can tick it. */
  block?: number;
  day?: string;
}

const startOfDay = (dn: number) => dn * DAY - IST;

/** Light or rest, from the light-day screen or the study-days log. */
export function dayMode(ms = now()): 'full' | 'light' | 'rest' {
  const k = dkey(ms);
  const logged = getDays()[k];
  const light = load<{ on?: boolean; rest?: boolean } | null>('light-' + k, null);
  if (logged === 'rest' || light?.rest) return 'rest';
  if (logged === 'light' || light?.on) return 'light';
  return 'full';
}

const clock = (ms: number) => {
  const d = new Date(ms + IST);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
};

/**
 * Every lock window from yesterday evening to the given number of days ahead. Done blocks and a finished
 * evening round are left out: that's the earned unlock. Future days are pushed too, so the phone keeps
 * locking even if the app isn't opened for a while.
 */
export function lockWindows(ms = now(), opts: { days?: number; profile?: Profile; prefs?: FocusPrefs } = {}): LockWindow[] {
  const profile = opts.profile ?? getProfile();
  const prefs = opts.prefs ?? getFocus();
  const out: LockWindow[] = [];
  const first = dayNo(ms);
  const wake = hm(profile.wake);
  for (let dn = first - 1; dn < first + (opts.days ?? 3); dn++) {
    const mid = startOfDay(dn) + 12 * 3600e3;
    const k = dkey(mid);
    const mode = dayMode(mid);
    const plan = dayPlan(todayOf(mid), profile, isoDay(mid));
    const done = load<number[]>('hub-plan-' + k, []);
    // a block's minute of the day; the plan can run past midnight
    const abs = (t: string) => {
      let m = hm(t);
      if (m < wake) m += 24 * 60;
      return startOfDay(dn) + m * 60000;
    };
    const wakeNext = startOfDay(dn + 1) + wake * 60000;
    const bedStart = wakeNext - SLEEP_MIN * 60000;
    if (mode === 'full') {
      plan.forEach((b: Block, i) => {
        if (done.includes(i)) return;
        if (b.act === 'quiz') {
          if (!prefs.round) return;
          const roundDone = !!doneRound(windowOf('daily', dn).key) || load<number>('hub-qday-' + k, 0) >= 5;
          if (roundDone) return;
          const end = Math.max(abs(b.end), bedStart);
          out.push({ id: `round-${k}`, kind: 'round', start: abs(b.start), end, label: 'Evening round', detail: 'Five questions, three cards, one outline. The phone opens when it’s done.', block: i, day: k });
          return;
        }
        if (!prefs.blocks) return;
        out.push({ id: `b-${k}-${i}`, kind: 'block', start: abs(b.start), end: abs(b.end), label: b.what, detail: `${b.start} to ${b.end}. ${b.detail}`, block: i, day: k });
      });
    }
    if (prefs.bedtime) out.push({ id: `bed-${k}`, kind: 'bed', start: bedStart, end: wakeNext, label: 'Bedtime', detail: `Until ${profile.wake}. Calls and alarms still come through.` });
  }
  const s = load<Session | null>(SESSION_KEY, null);
  if (s && s.end > ms) out.push({ id: `session-${s.start}`, kind: 'session', start: s.start, end: s.end, label: s.label, detail: `Until ${clock(s.end)}. You started this one.` });
  return out.filter((w) => w.end > ms && w.end > w.start).sort((a, b) => a.start - b.start);
}

const RANK: Record<LockKind, number> = { session: 0, block: 1, round: 2, bed: 3 };

export const unlockedUntil = () => load<number>(UNLOCK_UNTIL_KEY, 0);

/** The lock in force now, if any (null while an emergency unlock runs). */
export function activeLock(ms = now(), windows = lockWindows(ms)): LockWindow | null {
  if (!getFocus().on || unlockedUntil() > ms) return null;
  // a session you started yourself wins, then the most specific window (a block over bedtime)
  const act = windows.filter((w) => w.start <= ms && ms < w.end);
  return act.sort((a, b) => RANK[a.kind] - RANK[b.kind])[0] ?? null;
}
export const nextLock = (ms = now(), windows = lockWindows(ms)) => windows.find((w) => w.start > ms) ?? null;

/**
 * What the Android service gets. The service uses the first window that covers the moment, so windows are
 * ordered most specific first: a session you started, then study blocks, the evening round, bedtime.
 */
export function policy(ms = now()) {
  const prefs = getFocus();
  const windows = lockWindows(ms, { prefs }).sort((a, b) => RANK[a.kind] - RANK[b.kind] || a.start - b.start);
  return {
    on: prefs.on,
    windows: windows.map(({ id, start, end, label, detail }) => ({ id, start, end, label, detail })),
    allow: prefs.allow,
    contacts: prefs.contacts.filter((c) => c.phone.trim()),
    unlockUntil: unlockedUntil(),
  };
}

/** Seconds an emergency unlock makes you wait today. */
export const waitSeconds = (ms = now()) => (dayMode(ms) === 'full' ? WAIT_S.full : WAIT_S.soft);

export function emergencyUnlock(reason: string, label: string, ms = now()) {
  save(UNLOCK_UNTIL_KEY, ms + UNLOCK_MIN * 60000);
  save(UNLOCKS_KEY, [...getUnlocks(), { at: ms, reason: reason.trim(), mins: UNLOCK_MIN, label }]);
}
/** Back to the lock before the 15 minutes are up. */
export const relock = () => save(UNLOCK_UNTIL_KEY, 0);

export function startSession(minutes: number, label = 'Focus session', ms = now()) {
  save(SESSION_KEY, { start: ms, end: ms + minutes * 60000, label });
}

/** Emergency unlocks in the week starting on the given Monday (day number). */
export const unlocksInWeek = (monday: number, list = getUnlocks()) => list.filter((u) => dayNo(u.at) >= monday && dayNo(u.at) < monday + 7);

/**
 * Changes that loosen the lock wait until no lock is on: switching it off, turning a lock type off, adding an
 * app to the allowlist. Tightening is always allowed.
 */
export function loosens(prev: FocusPrefs, next: FocusPrefs) {
  return (
    (prev.on && !next.on) ||
    (prev.blocks && !next.blocks) ||
    (prev.round && !next.round) ||
    (prev.bedtime && !next.bedtime) ||
    next.allow.some((p) => !prev.allow.includes(p))
  );
}
