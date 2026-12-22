/**
 * The three daily reminders, worked out for the next days. Pure: src/data/notify.ts hands them to the phone.
 *
 * Built on how habits form, not on nagging:
 *  - Morning plan, at the plan's first block: an implementation intention ("at 06:00, revision, then the
 *    monsoon") names the time, the first small step and today's theme. Starting is the hard part.
 *  - Evening quiz, at the quiz block: a tiny ask (five questions) is easy to say yes to, and retrieval in the
 *    evening is the cheapest revision there is. Skipped on a day the quiz is already done.
 *  - Lights out, eight hours before the wake time (21:30 for a 05:30 wake): framed as part of the work, since
 *    sleep is when the day's learning settles, and it names tomorrow's theme to look forward to.
 * No streak threats or guilt: a missed day gets no extra message.
 */
import type { Profile } from './profile';
import { nextStep } from './book-plan';
import { dayPlan, shortTitle, today as todayOf } from './schedule';
import { DAY, dayNo, fromMinutes, hm, IST, isoDay, now } from './time';

export type ReminderKind = 'morning' | 'quiz' | 'lights';
export interface ReminderPrefs {
  /** The person has decided (granted or declined); until then the hub offers it once. */
  decided: boolean;
  on: Record<ReminderKind, boolean>;
}
export const REMINDERS_KEY = 'reminders';
export const DEFAULT_PREFS: ReminderPrefs = { decided: false, on: { morning: true, quiz: true, lights: true } };

export interface Reminder {
  id: string; // kind + day, e.g. quiz-20432
  kind: ReminderKind;
  at: number; // ms, absolute
  title: string;
  body: string;
  url: string; // where a tap opens
}

/** Sleep the lights-out reminder leaves before the wake time. */
export const SLEEP_MIN = 8 * 60;
/** How many days ahead to schedule; the app refreshes the set each time it opens or goes to the background. */
export const DAYS_AHEAD = 10;

const startOfDay = (dn: number) => dn * DAY - IST; // IST midnight of day dn, as absolute ms
const atMinute = (dn: number, minutes: number) => startOfDay(dn) + minutes * 60000;

export function reminderTimes(profile: Profile) {
  const plan = dayPlan(todayOf(), profile);
  const quiz = plan.find((b) => b.act === 'quiz');
  const lights = (hm(profile.wake) - SLEEP_MIN + 24 * 60) % (24 * 60);
  return { morning: hm(plan[0].start), quiz: hm((quiz ?? plan[plan.length - 1]).start), lights };
}

export function upcoming(profile: Profile, prefs: ReminderPrefs, opts: { from?: number; quizDoneToday?: boolean; days?: number } = {}): Reminder[] {
  const from = opts.from ?? now();
  const first = dayNo(from);
  const out: Reminder[] = [];
  const times = reminderTimes(profile);
  const step = nextStep();
  // Only today and tomorrow can name the unit: further out it may be finished by then.
  const studyOn = (dn: number, t: ReturnType<typeof todayOf>) => (t.kind === 'sweep' ? 'the Sunday gap sweep' : !step ? t.anchor.title : dn <= first + 1 ? shortTitle(step.unit.title) : 'your next book unit');
  for (let dn = first; dn < first + (opts.days ?? DAYS_AHEAD); dn++) {
    const ms = startOfDay(dn) + 12 * 3600000; // midday of that day, to read its plan
    const t = todayOf(ms);
    const plan = dayPlan(t, profile, isoDay(ms));
    const theme = studyOn(dn, t);
    const tomorrow = todayOf(ms + DAY);
    const nextTheme = studyOn(dn + 1, tomorrow);
    const second = plan[2] ?? plan[1];
    if (prefs.on.morning)
      out.push({
        id: `morning-${dn}`,
        kind: 'morning',
        at: atMinute(dn, times.morning),
        title: `${plan[0].start} · ${plan[0].what} first`,
        body: `${plan[0].detail}, ${minutes(plan[0])} minutes. Then ${theme}${second && (second.act === 'learn' || second.act === 'book') ? ` at ${second.start}` : ''}.`,
        url: '/revise',
      });
    if (prefs.on.quiz && !(dn === first && opts.quizDoneToday))
      out.push({
        id: `quiz-${dn}`,
        kind: 'quiz',
        at: atMinute(dn, times.quiz),
        title: 'Five questions, about five minutes',
        body: `A quick quiz on what you met today${t.kind === 'anchor' && dn <= first + 1 ? ` (${theme})` : ''}. Pulling it back out is what makes it stay.`,
        url: '/quiz',
      });
    if (prefs.on.lights)
      out.push({
        id: `lights-${dn}`,
        kind: 'lights',
        at: times.lights > times.morning ? atMinute(dn, times.lights) : atMinute(dn + 1, times.lights), // a late wake puts lights out after midnight
        title: `${fromMinutes(times.lights)} · Lights out`,
        body: `Sleep is when today settles into memory. Tomorrow starts at ${fromMinutes(times.morning)} with ${nextTheme}.`,
        url: '/',
      });
  }
  return out.filter((r) => r.at > from).sort((a, b) => a.at - b.at);
}

function minutes(b: { start: string; end: string }) {
  return hm(b.end) - hm(b.start);
}
