/**
 * The shared spaced-repetition deck (stored under hub-deck, as in the prototypes). Every screen that
 * makes a card (theme close, NCERT reread, explain gaps, quiz misses, news, lectures) adds it here,
 * and every screen that reviews uses the same FSRS scheduler.
 */
import { load, save } from '@/data/kv';
import type { Diagram } from '@/content/diagrams';

import * as FSRS from './fsrs';
import { dayNo } from './time';

export type Source = 'theme' | 'ncert' | 'quiz' | 'news' | 'lecture' | 'explain' | 'map' | 'picture';
export type DeckPaper = 'GS1' | 'GS2' | 'GS3' | 'GS4' | 'PSIR' | 'STAT' | 'PRE' | 'CSAT' | 'ESSAY';

/**
 * What a picture card shows. Drawings, maps and unit trees are drawn from data the app already has; a board carries
 * its own spec because Studio may replace the lesson; a photo is looked up by id, with the covered box to recall.
 */
export type Pic =
  | { k: 'map'; id: string }
  | { k: 'art'; id: string; part?: string }
  | { k: 'tree'; unit: string; branch: number }
  | { k: 'board'; d: Diagram }
  | { k: 'photo'; id: string; box?: number };

export interface Card extends FSRS.Sched {
  id: string;
  q: string;
  a: string;
  sj?: string;
  src?: Source;
  paper?: DeckPaper | string;
  topics?: string[];
  pic?: Pic;
  key?: string; // lecture card key from a content pack
  sus?: boolean; // suspended
  from?: { source: string; at?: number };
  born?: number; // day number the card joined the deck (cumulative rounds draw by it)
}

export const DECK_KEY = 'hub-deck';
export const NEW_CAP = 10;
export const LEECH = 4;
export const SECS_PER_CARD = 12;

export const SOURCES: Record<Source, string> = {
  theme: 'Theme',
  ncert: 'NCERT',
  quiz: 'Quiz miss',
  news: 'News',
  lecture: 'Lecture',
  explain: 'Explain gap',
  map: 'Map',
  picture: 'Picture',
};

/** Topic paper (GS1, PSIR2, STAT1…) to the deck's coarser paper filter. */
export function deckPaperOfTopic(topicId?: string): DeckPaper {
  const p = (topicId || '').split('.')[0];
  if (p.startsWith('PSIR')) return 'PSIR';
  if (p.startsWith('STAT')) return 'STAT';
  if (['GS1', 'GS2', 'GS3', 'GS4', 'CSAT', 'ESSAY'].includes(p)) return p as DeckPaper;
  return 'PRE';
}

export function getDeck(): Card[] {
  return load<Card[]>(DECK_KEY, []);
}

function saveDeck(deck: Card[]) {
  save(DECK_KEY, deck);
}

/**
 * Applies the longest-gap cap (Settings → Revision cards) to cards already scheduled further out.
 * Cards that are now overdue are spread over the next few days instead of all landing today.
 */
export function capDue(deck: Card[], today: number, cap = FSRS.getMaxGap()): Card[] {
  let late = 0;
  const spread = Math.max(1, Math.min(cap, 7));
  return deck.map((c) => {
    if (c.last == null || c.due == null || c.due - c.last <= cap) return c;
    const due = c.last + cap >= today ? c.last + cap : today + (late++ % spread);
    return { ...c, due, iv: due - c.last };
  });
}

/** Rough reviews per day once the deck settles: each seen card comes back at least once per cap, plus new cards. */
export function reviewLoad(deck: Card[], cap: number) {
  const seen = deck.filter((c) => c.seen && !c.sus).length;
  return Math.round(seen / cap) + NEW_CAP;
}

/** Settings: change the cap and pull far-off cards in. */
export function setDeckMaxGap(days: number, today = dayNo()) {
  FSRS.setMaxGap(days);
  save(FSRS.MAX_GAP_KEY, FSRS.getMaxGap());
  saveDeck(capDue(getDeck(), today));
}

/**
 * The 41 demo cards earlier builds put in the deck on first open (deck-seeded-v1), as id:hash of the question.
 * They are taken out on every open (a synced copy from an older phone can bring them back); a card you rewrote
 * no longer matches its hash and stays.
 */
const DEMO_CARDS = new Set('c1:1x99unj c2:1t4v52x c3:2k2d1j c4:1tygcbu c5:1ioa1mp c6:rk11ap c7:s1pnp r01:13fevlh r02:1jvirry r03:kt7kru r04:1nbzmr0 r05:196wxrt r06:13p1f51 r07:1582ox0 r08:b6dkxg r09:1mf0me0 r10:1sjqcif r11:gsvsl5 r12:1st79mq r13:1wtimjf r14:1mgt9an r15:196flvv r16:158948z r17:qrsf4q r18:zrz5yj r19:1lxz2rh r20:1yimjft r21:wsdly0 r22:nxclyt r23:6eqmyw r24:8il0fs r25:6n5zf3 r26:o8mtc2 r27:1id80sc r28:luzd0k r29:muel6e r30:zvsb81 r31:1jqxdk2 r32:17qaus5 r33:fztmne r34:yruvpr'.split(' '));
const qHash = (s: string) => {
  let x = 5381;
  for (const ch of s) x = ((x * 33) ^ ch.codePointAt(0)!) >>> 0;
  return x.toString(36);
};
export const isDemoCard = (c: Pick<Card, 'id' | 'q'>) => DEMO_CARDS.has(c.id + ':' + qHash(c.q));

/** On open: old SM-2 cards convert to FSRS, and demo cards from earlier builds leave. A new deck starts empty. */
export function ensureDeck(today = dayNo()) {
  FSRS.setMaxGap(load(FSRS.MAX_GAP_KEY, FSRS.MAX_GAP_DEFAULT));
  const deck = capDue(
    getDeck()
      .filter((c) => !isDemoCard(c))
      .map((c) => FSRS.migrate({ ...c })),
    today,
  );
  saveDeck(deck);
  return deck;
}

/** Add a card unless one with the same id (or the same question) is already in the deck. Picture cards may share their words. */
export function addCard(card: Omit<Card, 'due'> & { due?: number }, today = dayNo()): boolean {
  const deck = getDeck();
  const norm = (s: string) => s.trim().toLowerCase();
  if (deck.some((d) => d.id === card.id || (!d.pic && !card.pic && norm(d.q) === norm(card.q)))) return false;
  saveDeck([...deck, { iv: 0, reps: 0, lapses: 0, seen: false, born: today, ...card, due: card.due ?? today }]);
  return true;
}

/**
 * Studio sent a newer version of what some cards came from (a re-mapped note, a rebuilt tree, a pack whose cards
 * were edited or dropped). Cards still in it take its new text, unless you rewrote them here (their text is no
 * longer what Studio sent before); `patch` (the source's name) applies to all of them. Cards it dropped leave
 * the deck if you never reviewed them; reviewed ones keep their history. Returns the ids that left.
 */
export function refreshCards(now: Map<string, { q: string; a: string }>, before: Map<string, { q: string; a: string }>, dropped: Iterable<string>, patch: Partial<Card> = {}): Set<string> {
  const drop = new Set([...dropped].filter((id) => !now.has(id)));
  const gone = new Set<string>();
  let changed = false;
  const next = getDeck().flatMap((c) => {
    const w = now.get(c.id);
    if (w) {
      const b = before.get(c.id);
      const mine = !!b && (c.q !== b.q || c.a !== b.a); // rewritten by you: keep your words
      const text = !mine && (c.q !== w.q || c.a !== w.a) ? { q: w.q, a: w.a } : {};
      const p = Object.fromEntries(Object.entries(patch).filter(([k, v]) => JSON.stringify(c[k as keyof Card]) !== JSON.stringify(v)));
      if (!Object.keys(text).length && !Object.keys(p).length) return [c];
      changed = true;
      return [{ ...c, ...p, ...text }];
    }
    if (drop.has(c.id) && !c.reps) {
      changed = true;
      gone.add(c.id);
      return [];
    }
    return [c];
  });
  if (changed) saveDeck(next);
  return gone;
}

export function updateCard(id: string, patch: Partial<Card>) {
  saveDeck(getDeck().map((c) => (c.id === id ? { ...c, ...patch } : c)));
}

export function removeCard(id: string) {
  saveDeck(getDeck().filter((c) => c.id !== id));
}

export interface DayTally {
  n: number;
  ok: number;
  nw: number;
}
export const tallyKey = (today: number) => `rev-today-${today}`;

/** Rate a card: 0 Again, 1 Good, 2 Easy. Logs the answer for deck health and counts the day. */
export function rate(id: string, r: FSRS.Rating, today = dayNo()) {
  const deck = getDeck();
  const c = deck.find((x) => x.id === id);
  if (!c) return;
  const wasNew = !c.seen;
  const n = FSRS.next({ ...c }, r, today);
  saveDeck(deck.map((x) => (x.id === id ? { ...x, ...n, ef: undefined } : x)));
  const log = load<[number, 0 | 1][]>('rev-log', []);
  save('rev-log', [...log.slice(-5000), [today, r === 0 ? 0 : 1]]);
  const t = load<DayTally>(tallyKey(today), { n: 0, ok: 0, nw: 0 });
  save(tallyKey(today), { n: t.n + 1, ok: t.ok + (r === 0 ? 0 : 1), nw: (t.nw || 0) + (wasNew ? 1 : 0) });
}

export const dueAll = (deck: Card[], today = dayNo()) => deck.filter((c) => (c.due ?? today) <= today && !c.sus);

/** Today's queue: due reviews first (oldest first), then new cards up to the daily cap, papers interleaved. */
export function queue(deck: Card[], today = dayNo(), filter: (c: Card) => boolean = () => true): Card[] {
  const d = dueAll(deck, today).filter(filter);
  const rev = d.filter((c) => c.seen).sort((a, b) => (a.due ?? 0) - (b.due ?? 0) || (a.iv ?? 0) - (b.iv ?? 0));
  const newDone = load<DayTally>(tallyKey(today), { n: 0, ok: 0, nw: 0 }).nw || 0;
  const nw = d.filter((c) => !c.seen).slice(0, Math.max(0, NEW_CAP - newDone));
  return interleave([...rev, ...nw]);
}

/** No two cards from the same paper back to back where it can be helped (interleaving). */
export function interleave(a: Card[]): Card[] {
  const out: Card[] = [];
  const pool = a.slice();
  while (pool.length) {
    const last = out.length ? out[out.length - 1].paper : null;
    let i = pool.findIndex((c) => c.paper !== last);
    if (i < 0) i = 0;
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

export const stage = (c: Card) =>
  !c.seen ? 'new' : (c.iv ?? 0) < 1 || c.reps === 0 ? 'learn' : (c.iv ?? 0) < 21 ? 'young' : 'mature';
export const isLeech = (c: Card) => (c.lapses ?? 0) >= LEECH;

export function intervalText(d: number) {
  if (d === 0) return 'again today';
  if (d === 1) return 'tomorrow';
  if (d < 14) return `${d} days`;
  if (d < 60) return `${Math.round(d / 7)} weeks`;
  if (d < 365) return `${Math.round(d / 30)} months`;
  return `${(d / 365).toFixed(1)} years`;
}

/** Cards due on each of the next n days (forecast bars). */
export function forecast(deck: Card[], today = dayNo(), n = 14): number[] {
  const out = new Array(n).fill(0);
  for (const c of deck) {
    if (c.sus || !c.seen) continue;
    const k = Math.max(0, (c.due ?? today) - today);
    if (k < n) out[k]++;
  }
  return out;
}

/** Share remembered in the last 30 days, or null with too few answers. */
export function retention(today = dayNo()): number | null {
  const log = load<[number, 0 | 1][]>('rev-log', []).filter(([d]) => d > today - 30);
  return log.length < 10 ? null : log.reduce((s, [, ok]) => s + ok, 0) / log.length;
}
