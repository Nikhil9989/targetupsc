/**
 * What today is for. Anchor rounds (from syllabus/ncert.py) run Monday to Saturday, one anchor theme a day,
 * 71 anchors in 12 weeks; Sunday is the gap sweep; NCERT reread weeks sit between rounds.
 */
import { ANCHORS, ROUNDS, type Anchor, type Round, GAP_SWEEP, DEPTH_QUEUE, topic } from '@/content/syllabus';

import { load } from '@/data/kv';

import { nextStep, stepOn } from './book-plan';
import { mixBlock, repairTopic } from './mix';
import { getProfile, planStartIso, type Profile } from './profile';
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
  /** Day number since the plan began (the day setup was finished is day 1). */
  planDay: number;
  /** Depth slot topic for today. */
  depthTopic: string;
  /** Gap-sweep topics on Sundays. */
  sweep: string[];
}


/** The day anchor round 1 begins (ISO). Before it: the setup week. */
export const firstRoundStart = () => ROUNDS.find((r) => r.kind === 'anchor_round')!.start;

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
  const start = dayNoOfIso(planStartIso(getProfile(), ms));
  const planDay = Math.max(1, dn - start + 1);
  // Tue, Thu, Sat: the depth slot repairs the weakest topic from the review (dynamic subject composition).
  // Otherwise the next topic of the depth queue: topics the anchors never reach, covered only here.
  const depthTopic = (round?.kind === 'anchor_round' && repairTopic(dn)) || DEPTH_QUEUE[Math.max(0, dn - start) % DEPTH_QUEUE.length];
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
  /** The book unit this block belongs to, when the day follows the book. */
  unit?: string;
  /** The depth slot's syllabus topic. */
  topic?: string;
  /** Where Start goes. */
  act?: 'book' | 'ahead' | 'topic' | 'revise' | 'ncert' | 'learn' | 'news' | 'quiz' | 'depth' | 'sweep' | 'optional' | 'prepare' | 'close';
}

/** Ring 1 is the first time through the NCERT base: it is read properly, not skimmed. */
export const firstRead = (t: Today) => t.ring === 1 && t.kind !== 'sweep';

/** Optional minutes a day: 75 each while both run, the whole 150 to the chosen one after the lock-in. */
const OPT_MIN = 150;
/** Template GS minutes at 10 hours a day (every block but the Optionals). */
const GS_TEMPLATE = 455;

/**
 * The day plan, built from one table of block lengths so Today and Learn show the same minutes.
 * The day starts 30 minutes after waking. The Optionals keep their 150 minutes; every other block is scaled
 * so the day adds up to the study hours set in Settings (10 hours is the template). Breaks stay as they are.
 * Ring 1 gives NCERT a real first read (60 minutes) out of the theme block.
 *
 * The main block, its NCERT reading and its close follow the book (core/book-plan.ts). The block lengths and their
 * order never depend on it, so ticks, focus locks and study debt keep pointing at the same blocks. Sundays stay the
 * gap sweep, and once the book is finished the anchor themes take over again.
 */
export function dayPlan(t: Today, profile: Profile = getProfile(), iso = isoDay()): Block[] {
  const opts = iso <= profile.lockIn || !profile.chosenOptional ? profile.optionals : [profile.chosenOptional];
  const depth = topic(t.depthTopic);
  const sweep = t.kind === 'sweep';
  const step = sweep ? null : dayNoOfIso(iso) > dayNo() ? nextStep() : stepOn(dayNoOfIso(iso));
  const unit = step?.unit;
  const onBook = !!(step ?? nextStep());
  const theme = sweep ? 'Sunday gap sweep' : unit ? shortTitle(unit.title) : t.anchor.title;
  const first = firstRead(t);
  const studio = !!load<{ link?: string }>('tmb-sync', {}).link;
  const optEach = opts.length ? OPT_MIN / opts.length : 0;
  const gsBudget = profile.hoursPerDay * 60 - optEach * opts.length;
  const f = Math.min(1.5, Math.max(0.4, Math.round((gsBudget / GS_TEMPLATE) * 20) / 20));
  const sc = (m: number) => Math.max(10, Math.round((m * f) / 5) * 5);
  // [minutes, break after, block]
  const rows: [number, number, Omit<Block, 'start' | 'end' | 'id'>][] = [
    [sc(45), 5, { what: 'Revision', detail: 'Spaced-repetition cards', kind: 'rec', act: 'revise' }],
    first
      ? [sc(60), 5, { what: 'NCERT first read', detail: unit ? unit.ring1.map(ncertName).join(', ') || 'The chapters behind today’s unit' : 'Read today’s chapters properly, make fact cards', kind: 'rec', act: 'ncert', unit: unit?.id }]
      : [sc(20), 5, { what: 'NCERT reread', detail: unit ? unit.ring1.map(ncertName).join(', ') || 'Skim the chapters behind today’s unit' : 'Skim the chapters behind today’s theme', kind: 'rec', act: 'ncert', unit: unit?.id }],
    [sc(first ? 95 : 135), 30, { what: theme, detail: sweep ? 'Six topics not reached yet' : step ? `${step.subject.title}, chapter ${step.chapter}` : 'Today’s theme, across every paper', kind: 'anc', act: sweep ? 'sweep' : unit ? 'book' : 'learn', unit: unit?.id }],
    ...(opts.includes('PSIR') ? [[optEach, 15, { what: 'PSIR', detail: `Optional, ${optEach} minutes`, kind: 'psir', act: 'optional' }] as [number, number, Omit<Block, 'start' | 'end' | 'id'>]] : []),
    ...(opts.includes('Statistics') ? [[optEach, 75, { what: 'Statistics', detail: `Optional, ${optEach} minutes`, kind: 'stat', act: 'optional' }] as [number, number, Omit<Block, 'start' | 'end' | 'id'>]] : []),
    [sc(60), 30, { what: 'News', detail: 'Five stories, tied to the syllabus', kind: 'gs', act: 'news' }],
    [sc(90), 15, { what: 'Depth: ' + (depth?.title ?? 'one topic'), detail: 'One topic, no switching', kind: 'gs', act: onBook ? 'topic' : 'depth', topic: t.depthTopic }],
    [sc(45), 120, sweep
      ? { what: 'Close the sweep', detail: 'Cards and one answer on what you found', kind: 'gs', act: 'sweep' }
      : unit
        ? { what: 'Test yourself', detail: 'Explain it back, cards, questions', kind: 'gs', act: 'close', unit: unit.id }
        : { what: 'Close the theme', detail: 'Mind map, cards, one answer', kind: 'gs', act: 'close' }],
    [sc(30), 0, { what: 'Quiz', detail: 'Five questions', kind: 'gs', act: 'quiz' }],
    // On the book, tomorrow's unit is already written: a look at what comes next is enough.
    // On the themes, the daily material loop: get tomorrow's theme ready in Studio (gaps filled, lesson written), then sync.
    // Without Studio paired, the same slot previews tomorrow in the app instead of pointing at a missing desktop app.
    [sc(30), 0, onBook ? { what: 'Look ahead', detail: 'What comes next in the book', kind: 'anc', act: 'ahead' } : studio ? { what: 'Prepare tomorrow', detail: 'Material for tomorrow’s theme, in Studio', kind: 'anc', act: 'prepare' } : { what: 'Look at tomorrow', detail: 'Tomorrow’s question and NCERT chapters', kind: 'anc', act: 'prepare' }],
  ];
  // the Optional pair keeps the template's 15-minute break between them; a lone Optional takes the lunch break after it
  if (opts.length === 1) {
    const k = rows.findIndex((r) => r[2].act === 'optional');
    rows[k] = [rows[k][0], 75, rows[k][2]];
  }
  let at = hm(profile.wake) + 30;
  return rows
    .map(([mins, gap, b], i) => {
      const blk = { id: 'b' + i, start: fromMinutes(at), end: fromMinutes(at + mins), ...b };
      at += mins + gap;
      return blk;
    })
    .map(mixBlock(t, iso, profile));
}

/** "Money: how it evolved, from barter…" → "Money": enough to name a block. */
export const shortTitle = (s: string) => s.split(':')[0];
/** "E10: Money and Credit" → "Money and Credit". */
const ncertName = (s: string) => s.replace(/^[^:]*:\s*/, '');

const span = (b?: Block) => (b ? (hm(b.end) - hm(b.start) + 24 * 60) % (24 * 60) : 0);

/** Minutes for each Learn step, taken from the day plan so the two never disagree. */
export function stepMinutes(plan: Block[]) {
  const theme = span(plan.find((b) => b.act === 'learn' || b.act === 'book'));
  const ask = theme ? 5 : 0;
  const explain = theme ? Math.min(20, Math.round(theme / 6 / 5) * 5) : 0;
  return {
    ask,
    papers: Math.max(10, theme - ask - explain),
    ncert: span(plan.find((b) => b.act === 'ncert')),
    explain,
    depth: span(plan.find((b) => b.act === 'depth' || b.act === 'topic')),
    close: span(plan.find((b) => b.act === 'close')),
  };
}

/** Minutes of study in a plan. */
export const planMinutes = (plan: Block[]) => plan.reduce((n, b) => n + span(b), 0);
