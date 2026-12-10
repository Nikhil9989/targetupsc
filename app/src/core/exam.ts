/**
 * The CSE 2028 cycle. Official dates are marked; the rest are estimates from the last three cycles
 * (see docs/exam-cycle.md). Replace when UPSC issues the 2028 calendar (expected mid/late May 2027).
 */
import { at } from './time';

export type Mark = 'm' | 'd' | 'x';
export interface Milestone {
  id: string;
  phase?: string;
  t: number;
  date?: string; // label for estimates
  name: string;
  note: string;
  official?: boolean;
  /** A date of your own plan, not UPSC's. */
  mine?: boolean;
  done?: boolean;
  mark?: Mark;
}

export const MILESTONES: Milestone[] = [
  { id: 'lock', phase: 'Groundwork', t: at(2026, 12, 9), name: 'Target locked: CSE 2028, one attempt', note: 'Decision made. Everything below follows from it', mine: true, done: true },
  { id: 'start', t: at(2026, 12, 9), name: 'Preparation starts', note: 'Day 1 of the plan', mine: true },
  { id: 'cal', phase: 'Groundwork', t: at(2027, 5, 20), date: 'Mid May 2027', name: 'UPSC releases the 2028 calendar', note: 'Turns the estimates below into official dates', mark: 'm' },
  { id: 'p27', t: at(2027, 5, 23, 9, 30), name: 'CSE 2027 Prelims: your dry run', note: 'Solve both papers at home, timed: GS I at 9:30 AM, CSAT at 2:30 PM', official: true, mark: 'd' },
  { id: 'not', phase: 'Applying', t: at(2028, 1, 12), date: 'About 12 Jan 2028', name: 'CSE 2028 notification', note: 'Vacancies, rules and syllabus published; applications open', mark: 'm' },
  { id: 'lockin', t: at(2028, 1, 25), date: '25 Jan 2028', name: 'Lock in your Optional', note: 'PSIR or Statistics, decided on mock scores', mine: true },
  { id: 'app', t: at(2028, 2, 1, 18), date: 'About 1 Feb 2028', name: 'Last date to apply', note: 'Online form on upsc.gov.in. Apply early, not on the last day', mark: 'm' },
  { id: 'pre', phase: 'Prelims', t: at(2028, 5, 21, 9, 30), date: 'About 21 May 2028', name: 'Prelims', note: 'GS Paper I and CSAT, one day', mark: 'x' },
  { id: 'pres', t: at(2028, 6, 12), date: 'Mid Jun 2028', name: 'Prelims result', note: 'Then the Detailed Application Form (DAF-I) for Mains' },
  { id: 'mains', phase: 'Mains', t: at(2028, 8, 18, 9), date: 'About 18 Aug 2028', name: 'Mains begins', note: '9 papers over 5 exam days, spread across about 10 days', mark: 'x' },
  { id: 'mres', t: at(2028, 11, 8), date: 'Early Nov 2028', name: 'Mains result', note: 'Shortlisted candidates fill DAF-II' },
  { id: 'pt', phase: 'Interview and result', t: at(2028, 12, 4), date: 'Dec 2028 to Feb 2029', name: 'Personality Test (interview)', note: 'At UPSC, Dholpur House, New Delhi. Each candidate gets one date' },
  { id: 'final', t: at(2029, 3, 5, 12), date: 'Early Mar 2029', name: 'Final result', note: 'Merit list, then service allocation and training' },
];

export const GOALS = {
  pre: { title: 'Prelims 2028', sub: 'About Sunday, 21 May 2028' },
  mains: { title: 'Mains 2028', sub: 'About Friday, 18 August 2028' },
  final: { title: 'Final result, CSE 2028', sub: 'About early March 2029' },
} as const;
export type Goal = keyof typeof GOALS;

export const milestone = (id: string) => MILESTONES.find((m) => m.id === id)!;
export const PRELIMS = milestone('pre').t;
/** The milestones with your own plan dates: target locked and day 1 on the day setup finished, your lock-in date. */
export function milestones(startIso: string, lockIn = '2028-01-25'): Milestone[] {
  const [y, m, d] = startIso.split('-').map(Number);
  const [ly, lm, ld] = lockIn.split('-').map(Number);
  return MILESTONES.map((x) =>
    x.id === 'lock' || x.id === 'start' ? { ...x, t: at(y, m, d) } : x.id === 'lockin' ? { ...x, t: at(ly, lm, ld), date: undefined } : x,
  );
}

/** Date column of a milestone: day and month when the date is known to the day, else month; then the year. */
export function dateCols(x: Milestone, f: (ms: number, o: Intl.DateTimeFormatOptions) => string): [string, string] {
  const exactDay = x.official || x.mine || /\b\d{1,2} [A-Z][a-z]{2}/.test(x.date ?? '');
  const head = exactDay ? f(x.t, { day: 'numeric', month: 'short' }) : f(x.t, { month: 'short' });
  return [(x.official || x.mine ? '' : '~') + head, f(x.t, { year: 'numeric' })];
}
