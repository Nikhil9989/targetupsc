/**
 * Accountability partner: every Sunday one person you chose gets a short, plain report of your week.
 * People keep promises they have made to someone else far better than ones made only to themselves
 * (social accountability, the audience effect). The report is factual and has no score to game.
 * Sent from your own phone (WhatsApp or SMS, one tap), so nothing leaves without you.
 */
import { debtWeek, fmtMin } from './debt';
import { getFocus, getWakeLog, unlocksInWeek, urgeStats } from './focus';
import { getProfile } from './profile';
import { COMMIT_KEY, mondayOf, weekStats, type Commit } from './progress';
import { dayPlan, today as todayOf } from './schedule';
import { DAY, dayNo, dkey, fmt, IST, isoDay, istDate, now } from './time';
import { load, save } from '@/data/kv';

export const SENT_KEY = 'partner-sent';
/** Monday's day number to when the report for that week was sent. */
export const getSent = () => load<Record<string, number>>(SENT_KEY, {});
export const markSent = (mon: number, ms = now()) => save(SENT_KEY, { ...getSent(), [mon]: ms });

/** The week a report is for: this week from Sunday 17:00, otherwise last week (until it's sent). */
export function reportWeek(ms = now()) {
  const d = istDate(ms);
  const sundayEvening = d.getUTCDay() === 0 && d.getUTCHours() >= 17;
  return sundayEvening ? mondayOf(ms) : mondayOf(ms) - 7;
}
/** Show the "send your week" card: a partner is set, it's Sunday evening or Monday, and it isn't sent yet. */
export function reportDue(ms = now()) {
  const p = getFocus().partner;
  if (!p?.phone.trim()) return false;
  const d = istDate(ms).getUTCDay();
  const mon = reportWeek(ms);
  return (d === 0 || d === 1) && !getSent()[mon] && dayNo(ms) - mon <= 8;
}

const dayStr = (dn: number) => fmt(dn * DAY + 6 * 3600e3, { day: 'numeric', month: 'short' });

export function blocksInWeek(mon: number) {
  let done = 0;
  let total = 0;
  for (let dn = mon; dn < mon + 7 && dn <= dayNo(); dn++) {
    const mid = dn * DAY - IST + 12 * 3600e3;
    const plan = dayPlan(todayOf(mid), getProfile(), isoDay(mid));
    total += plan.length;
    done += load<number[]>('hub-plan-' + dkey(mid), []).filter((i) => i < plan.length).length;
  }
  return { done, total };
}

export function weekReport(mon: number, ms = now()) {
  const name = getProfile().name || 'I';
  const w = weekStats(12, ms).find((x) => x.mon === mon);
  const b = blocksInWeek(mon);
  const unl = unlocksInWeek(mon);
  const urges = urgeStats(mon);
  const wakes = Object.entries(getWakeLog()).filter(([k]) => {
    const [y, m, d] = k.split('-').map(Number);
    const dn = Math.floor(Date.UTC(y, m - 1, d) / DAY);
    return dn >= mon && dn < mon + 7;
  }).length;
  const debt = debtWeek(Math.min(ms, (mon + 7) * DAY - IST - 1));
  const commit = load<Commit | null>(COMMIT_KEY, null);
  const next = commit && commit.week === mon + 7 ? commit.focus : null;
  const lines = [
    `${name}'s UPSC week, ${dayStr(mon)} to ${dayStr(mon + 6)}`,
    `Study days: ${w?.days ?? 0} of 7`,
    `Blocks done: ${b.done} of ${b.total}${b.total ? ` (${Math.round((b.done / b.total) * 100)}%)` : ''}`,
    w?.themes ? `Themes closed: ${w.themes}` : null,
    w?.quiz != null ? `Quiz accuracy: ${w.quiz}%` : null,
    `Study debt left: ${debt.left ? fmtMin(debt.left) : 'none'}`,
    `Emergency unlocks: ${unl.length}${unl.length ? ` (${unl.map((u) => u.reason).join('; ')})` : ''}`,
    `Locked apps tried: ${urges.week} (last week ${urges.last})`,
    getFocus().wake ? `Up with the wake alarm: ${wakes} of 7 days` : null,
    next ? `Next week's focus: ${next}` : null,
    '',
    'Ask me about it. Sent from UPSC Prepare.',
  ];
  return lines.filter((l) => l != null).join('\n');
}

const digits = (phone: string) => phone.replace(/[^\d+]/g, '');
/** WhatsApp needs the country code; a 10-digit Indian number gets +91. */
export function waNumber(phone: string) {
  const d = digits(phone).replace(/^\+/, '');
  return d.length === 10 ? '91' + d : d.replace(/^0+/, '');
}
export const whatsappUrl = (phone: string, text: string) => `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;
export const smsUrl = (phone: string, text: string) => `sms:${digits(phone)}?body=${encodeURIComponent(text)}`;
