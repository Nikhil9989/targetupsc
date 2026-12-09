/**
 * What today is for. Anchor rounds (from syllabus/ncert.py) run Monday to Saturday, one anchor theme a day,
 * 71 anchors in 12 weeks; Sunday is the gap sweep; NCERT reread weeks sit between rounds.
 */
import { ANCHORS, ROUNDS, type Anchor, type Round, GAP_SWEEP, DEPTH_QUEUE, topic } from '@/content/syllabus';

import { mixBlock, repairTopic } from './mix';
import { getProfile, type Profile } from './profile';
import { dayNo, dayNoOfIso, fromMinutes, hm, isoDay, now } from './time';

export type DayKind = 'anchor' | 'sweep' | 'reread' | 'setup' | 'open';
export interface Today {
  kind: DayKind;
  round: Round | null;
  /** Ring this round works at, 1 Foundation to 4 Mastery. */
  ring: number;
  anchor: Anchor;
  /** Anchor number in the round (1-based), when it's an anchor day. */
  anchorNo: number | null;
  /** Day number since the plan began (9 Dec 2026 is day 1). */
  planDay: number;
  /** Depth slot topic for today. */
  depthTopic: string;
  /** Gap-sweep topics on Sundays. */
  sweep: string[];
}

const PLAN_START = dayNoOfIso('2026-12-09');

export function roundOn(iso: string): Round | null {
  return ROUNDS.find((r) => r.start <= iso && iso <= r.end) ?? null;
}

const ringOfRound = (r: Round | null) => {
  const m = r?.name.match(/round (\d)/i);
  return m ? Math.min(4, +m[1]) : 1;
};

export function today(ms = now()): Today {
  const iso = isoDay(ms);
  const dn = dayNo(ms);
  const round = roundOn(iso);
  const weekday = new Date(dn * 86400000).getUTCDay(); // 0 Sunday
  const planDay = Math.max(1, dn - PLAN_START + 1);
  // Tue, Thu, Sat: the depth slot repairs the weakest topic from the review (dynamic subject composition)
  const depthTopic = (round?.kind === 'anchor_round' && repairTopic(dn)) || DEPTH_QUEUE[(Math.max(0, dn - PLAN_START) >> 0) % DEPTH_QUEUE.length];
  const sweep = GAP_SWEEP.slice(0, 6);
  const firstRound = ROUNDS.find((r) => r.kind === 'anchor_round')!;
  if (!round || round.kind !== 'anchor_round') {
    if (iso < firstRound.start) return { kind: 'setup', round: null, ring: 1, anchor: ANCHORS[0], anchorNo: null, planDay, depthTopic, sweep };
    // reread weeks and the open months: keep the anchors cycling so every day still has a theme
    const k = Math.max(0, dn - dayNoOfIso(firstRound.start));
    return { kind: round ? 'reread' : 'open', round, ring: round ? 4 : 4, anchor: ANCHORS[k % ANCHORS.length], anchorNo: null, planDay, depthTopic, sweep };
  }
  if (weekday === 0) return { kind: 'sweep', round, ring: ringOfRound(round), anchor: ANCHORS[0], anchorNo: null, planDay, depthTopic, sweep };
  const off = dn - dayNoOfIso(round.start);
  const slot = Math.floor(off / 7) * 6 + ((weekday + 6) % 7); // Monday 0 … Saturday 5
  const idx = Math.min(slot, ANCHORS.length - 1);
  return { kind: 'anchor', round, ring: ringOfRound(round), anchor: ANCHORS[idx], anchorNo: idx + 1, planDay, depthTopic, sweep };
}

export interface Block {
  id: string;
  start: string;
  end: string;
  what: string;
  detail: string;
  kind: 'rec' | 'anc' | 'gs' | 'psir' | 'stat';
  /** Where Start goes. */
  act?: 'revise' | 'ncert' | 'learn' | 'news' | 'quiz' | 'depth' | 'sweep' | 'optional' | 'prepare';
}

/**
 * The day plan. Same shape and lengths as the hub prototype (which started at 06:00), shifted to begin
 * 30 minutes after the wake time. Optionals: both until the lock-in, then only the chosen one.
 */
export function dayPlan(t: Today, profile: Profile = getProfile(), iso = isoDay()): Block[] {
  const shift = hm(profile.wake) + 30 - hm('06:00');
  const opts = iso <= profile.lockIn || !profile.chosenOptional ? profile.optionals : [profile.chosenOptional];
  const depth = topic(t.depthTopic);
  const theme = t.kind === 'sweep' ? 'Sunday gap sweep' : t.anchor.title;
  const rows: [string, string, Omit<Block, 'start' | 'end' | 'id'>][] = [
    ['06:00', '06:45', { what: 'Revision', detail: 'Spaced-repetition cards', kind: 'rec', act: 'revise' }],
    ['06:50', '07:10', { what: 'NCERT reread', detail: 'Chapters behind today’s theme', kind: 'rec', act: 'ncert' }],
    ['07:15', '09:30', { what: theme, detail: t.kind === 'sweep' ? 'Six topics no anchor reached' : 'Today’s theme, across every paper', kind: 'anc', act: t.kind === 'sweep' ? 'sweep' : 'learn' }],
    ['10:00', '11:15', { what: 'PSIR', detail: 'Optional, 75 minutes', kind: 'psir', act: 'optional' }],
    ['11:30', '12:45', { what: 'Statistics', detail: 'Optional, 75 minutes', kind: 'stat', act: 'optional' }],
    ['14:00', '15:00', { what: 'News', detail: 'Five stories, linked to the theme', kind: 'gs', act: 'news' }],
    ['15:30', '17:00', { what: 'Depth: ' + (depth?.title ?? 'one topic'), detail: 'One topic, no switching', kind: 'gs', act: 'depth' }],
    ['17:15', '18:00', { what: 'Close the theme', detail: 'Mind map, cards, one answer', kind: 'gs', act: 'learn' }],
    ['20:00', '20:30', { what: 'Quiz', detail: 'Five questions', kind: 'gs', act: 'quiz' }],
    // The daily material loop: get tomorrow's theme ready in Studio (gaps filled, lesson written), then sync.
    ['20:30', '21:00', { what: 'Prepare tomorrow', detail: 'Material for tomorrow’s theme, in Studio', kind: 'anc', act: 'prepare' }],
  ];
  return rows
    .filter(([, , b]) => !(b.kind === 'psir' && !opts.includes('PSIR')) && !(b.kind === 'stat' && !opts.includes('Statistics')))
    .map(([s, e, b], i) => ({ id: 'b' + i, start: fromMinutes(hm(s) + shift), end: fromMinutes(hm(e) + shift), ...b }))
    .map(mixBlock(t, iso, profile));
}
