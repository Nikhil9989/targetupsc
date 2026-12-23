/**
 * Newspaper reading: the Indian Express feed, articles mapped to the syllabus, and the news revision
 * cadence (today, this month, this year) on the shared FSRS deck.
 *
 * Paywall rule: only Nikhil's derived notes (the mapping, facts in short, questions, cards) and the link
 * are stored. The article text itself is never saved: the reader sends it to the server for one mapping
 * call and drops it.
 */
import type { ArticleMap, FeedItem } from '@/ai/client';
import { addCard, deckPaperOfTopic, getDeck, refreshCards, removeCard, updateCard, type Card } from '@/core/deck';
import { idTime } from '@/content/packs';
import { getProfile } from '@/core/profile';
import { dayNo, isoDay } from '@/core/time';
import { ANCHORS, topic, TOPICS } from '@/content/syllabus';
import { load, save } from '@/data/kv';
import { leafCards, readTree, topicsOf, treeCardId, type ConceptTree } from '@/content/tree';

export const NOTES_KEY = 'news-notes';
export const FEED_KEY = 'ie-feed';
export const IE_HOME = 'https://indianexpress.com/';

/** One news item you have read and mapped: an Indian Express article or one of the day's five. */
export interface NewsNote {
  id: string;
  date: string; // ISO day you read it (India time)
  title: string;
  url?: string;
  src: string;
  topics: string[];
  papers: string[];
  anchors: string[];
  map?: ArticleMap;
  /** Your own one-line link from the story to its topics (mapped on the phone); also a revision card. */
  mine?: string;
  cardIds: string[];
  savedAt: number;
  /** When it happened (ms): a lecture's recording start, else when Studio first made the note. Orders the day's material. */
  at?: number;
  /** Set when the note came from Studio (captured in Chrome on the PC, or from a followed source): Studio's rev of it. */
  studio?: number;
  /** From Studio's daily sources (contract 1.4.0): a video or an article, the source, a video's length and key moments.
   *  1.5.0: a lecture (a lesson captured from a course site, or any lecture Studio made), its course and Studio lecture id. */
  kind?: 'article' | 'video' | 'lecture';
  course?: string;
  lectureId?: string;
  sourceId?: string;
  minutes?: number;
  moments?: Moment[];
  /** Since 1.7.0: the full concept tree Studio built from the lecture or video, checked against its transcript. */
  tree?: ConceptTree;
}
export interface Moment {
  t: number;
  label: string;
}

/** A YouTube video id from a youtu.be or youtube.com link. */
export const videoIdOf = (url?: string) => url?.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/)([\w-]{6,})/)?.[1];
/** Opens the video at a moment (YouTube); a lesson on a course site opens its page. */
export const watchUrl = (url: string, t = 0) => {
  const id = videoIdOf(url);
  return id ? `https://youtu.be/${id}${t > 0 ? `?t=${Math.floor(t)}` : ''}` : url;
};

/**
 * When a Studio note's lesson happened. A Studio lecture id starts with its recording start in UTC
 * (YYYYMMDDHHmm-…), which also keeps lessons watched in a row in their order; else the note's capturedAt.
 */
export function happenedAt(n: { lectureId?: string; capturedAt?: string }): number | undefined {
  const at = idTime(n.lectureId);
  if (at !== undefined) return at;
  const t = n.capturedAt ? Date.parse(n.capturedAt) : NaN;
  return Number.isFinite(t) ? t : undefined;
}
const whenOf = (n: NewsNote) => n.at ?? happenedAt(n) ?? n.savedAt;
/** Newest first by the day it is filed under, then by when it happened (never by when the phone got it). */
const newestFirst = (a: NewsNote, b: NewsNote) => (a.date < b.date ? 1 : a.date > b.date ? -1 : whenOf(b) - whenOf(a) || b.id.localeCompare(a.id));

/** Lectures by course, each course's lessons in the order you watched them, courses by their first lesson. */
export function byCourse(notes: NewsNote[]) {
  const groups = new Map<string, { site: string; course: string; notes: NewsNote[] }>();
  for (const n of [...notes].sort((a, b) => whenOf(a) - whenOf(b) || a.id.localeCompare(b.id))) {
    const k = `${n.src}|${n.course ?? ''}`;
    if (!groups.has(k)) groups.set(k, { site: n.src, course: n.course ?? '', notes: [] });
    groups.get(k)!.notes.push(n);
  }
  return [...groups.values()];
}

export const getNotes = () => load<Record<string, NewsNote>>(NOTES_KEY, {});
export const noteByUrl = (url: string) => Object.values(getNotes()).find((n) => n.url && canon(n.url) === canon(url));
/** Drops tracking parameters, but keeps the ones that name the page: PIB's PRID, a pasted Yojana article's issue, Studio's lesson tag tmb. */
export const canon = (url: string) => {
  const [base, q = ''] = url.split('#')[0].split('?');
  const qs = new URLSearchParams(q);
  const keep = ['PRID', 'issue', 'tmb'].filter((k) => qs.get(k)).map((k) => `${k}=${encodeURIComponent(qs.get(k)!)}`);
  return base.replace(/\/+$/, '') + (keep.length ? '?' + keep.join('&') : '');
};

export const isIndianExpress = (url?: string) => !!url && /^https:\/\/([a-z0-9-]+\.)*indianexpress\.com\//i.test(url);
/** Article pages carry /article/ in their path; section fronts and the home page do not. */
export const isArticle = (url?: string) => !!url && /\/article\//.test(url);

export function optionalsNow() {
  const p = getProfile();
  return p.chosenOptional ? [p.chosenOptional] : p.optionals;
}
/** The syllabus list sent to Claude: core papers plus the optionals still in play. */
export function syllabusForAi() {
  const opts = optionalsNow();
  return TOPICS.filter((t) => !t.optional || opts.some((o) => t.paper.startsWith(o === 'PSIR' ? 'PSIR' : 'STAT'))).map((t) => ({ id: t.id, title: t.title }));
}
export const anchorsForAi = () => ANCHORS.map((a) => ({ id: a.id, title: a.title }));

export const paperKey = (topicId: string) => {
  const p = topicId.split('.')[0];
  return p.startsWith('PSIR') ? 'PSIR' : p.startsWith('STAT') ? 'STAT' : p;
};

const LETTERS = ['a', 'b', 'c', 'd'];
/** A Prelims drill as a deck card: the options on the front, the answer and why on the back. */
export function drillCard(d: ArticleMap['prelimsDrills'][number]) {
  return {
    q: `${d.q}\n${d.options.map((o, i) => `(${LETTERS[i]}) ${o}`).join('\n')}`,
    a: `(${LETTERS[d.answer]}) ${d.options[d.answer]}. ${d.why}`,
  };
}

/**
 * Save a mapped article: the notes go to news-notes (linked from topic pages), the cards and drills you
 * picked go into the FSRS deck as news cards, due today, so tonight's revision and every later one
 * brings them back.
 */
export function saveArticle(a: { url: string; title: string; map: ArticleMap; keepCards: number[]; keepDrills: number[]; src?: string }, today = dayNo()): NewsNote {
  const id = 'ie-' + hashUrl(canon(a.url));
  const old = getNotes()[id];
  // Topics you filed it under yourself stay first when fuller notes arrive.
  const own = old && !old.map ? old.topics : [];
  const topics = [...new Set([...own, ...a.map.mapping.map((m) => m.topicId).filter((t) => t && topic(t))])].slice(0, 5);
  const papers = [...new Set([...a.map.mapping.map((m) => m.paper.toUpperCase()), ...topics.map(paperKey)])];
  const anchors = [...new Set([...a.map.anchorIds, ...topics.flatMap((t) => topic(t)?.anchors ?? [])])].slice(0, 3);
  const date = isoDay();
  const base = { src: 'news' as const, sj: 'News · ' + a.title.slice(0, 60), topics, paper: deckPaperOfTopic(topics[0]) };
  const cardIds: string[] = [];
  a.keepCards.forEach((i) => {
    const c = a.map.cards[i];
    if (c && addCard({ ...base, id: `${id}-c${i}`, q: c.q, a: c.a }, today)) cardIds.push(`${id}-c${i}`);
  });
  a.keepDrills.forEach((i) => {
    const d = a.map.prelimsDrills[i];
    if (d && addCard({ ...base, id: `${id}-d${i}`, ...drillCard(d) }, today)) cardIds.push(`${id}-d${i}`);
  });
  const note: NewsNote = {
    id,
    date: old?.date ?? date,
    title: a.title,
    url: canon(a.url),
    src: a.src ?? (isIndianExpress(a.url) ? 'Indian Express' : 'News'),
    topics,
    papers,
    anchors,
    map: a.map,
    ...(old?.mine ? { mine: old.mine } : {}),
    cardIds: [...new Set([...(old?.cardIds ?? []), ...cardIds])],
    savedAt: old?.savedAt ?? Date.now(), // a re-import (renamed in Studio) keeps its place
  };
  save(NOTES_KEY, { ...getNotes(), [id]: note });
  return note;
}

/**
 * File a story under syllabus topics worked out on the phone (core/article-tag.ts), with no Claude notes. Your one
 * line becomes a card due today. Saving again replaces the topics and the line; full notes can be added later.
 */
export function saveTagged(a: { url: string; title: string; topics: string[]; mine?: string; src?: string }, today = dayNo()): NewsNote {
  const id = 'ie-' + hashUrl(canon(a.url));
  const old = getNotes()[id];
  const topics = [...new Set(a.topics.filter((t) => topic(t)))].slice(0, 5);
  const mine = a.mine?.trim() ?? '';
  const cid = `${id}-m`;
  const card = { q: `${a.title}\nWhich syllabus topic does this show, and how?`, a: `${topics.map((t) => topic(t)!.title).join('; ')}. ${mine}`, topics, paper: deckPaperOfTopic(topics[0]) };
  let cardIds = (old?.cardIds ?? []).filter((c) => c !== cid);
  if (mine) {
    if (getDeck().some((c) => c.id === cid)) updateCard(cid, card);
    else addCard({ ...card, id: cid, src: 'news', sj: 'News · ' + a.title.slice(0, 60) }, today);
    cardIds = [...cardIds, cid];
  } else removeCard(cid);
  const { mine: _was, ...kept } = old ?? ({} as Partial<NewsNote>);
  const note: NewsNote = {
    ...kept,
    id,
    date: old?.date ?? isoDay(),
    title: a.title,
    url: canon(a.url),
    src: a.src ?? (isIndianExpress(a.url) ? 'Indian Express' : 'News'),
    topics,
    papers: [...new Set(topics.map(paperKey))],
    anchors: [...new Set(topics.flatMap((t) => topic(t)?.anchors ?? []))].slice(0, 3),
    ...(mine ? { mine } : {}),
    cardIds,
    savedAt: old?.savedAt ?? Date.now(),
  };
  save(NOTES_KEY, { ...getNotes(), [id]: note });
  return note;
}

/** A note as Studio serves it (contracts/teachmebetter/upsc-news-note.schema.json). */
export interface StudioNewsNote {
  id: string;
  url: string;
  title: string;
  src: string;
  date: string;
  status: string;
  rev: number;
  topics: string[];
  papers: string[];
  anchors: string[];
  map: ArticleMap | null;
  /** Since 1.4.0, for notes from followed sources (1.5.0: lectures, with section = the course). */
  kind?: 'article' | 'video' | 'lecture';
  section?: string;
  lectureId?: string;
  sourceId?: string;
  /** When Studio first made the note (ISO). */
  capturedAt?: string;
  minutes?: number;
  moments?: Moment[];
  tree?: unknown;
}

/** How many Prelims drills from a Studio note join the deck (all its cards do); the rest stay on the note. */
export const STUDIO_DRILLS = 2;

/** The deck cards a Studio note makes, by id: with a concept tree its leaves (else the map's cards), and the first drills. */
function studioCards(id: string, map?: ArticleMap, tree?: ConceptTree | null) {
  const out = new Map<string, { q: string; a: string }>();
  if (!map) return out;
  const leaves = tree ? leafCards(tree) : [];
  if (leaves.length < 3) map.cards.forEach((c, i) => out.set(`${id}-c${i}`, { q: c.q, a: c.a }));
  map.prelimsDrills.slice(0, STUDIO_DRILLS).forEach((d, i) => out.set(`${id}-d${i}`, drillCard(d)));
  for (const c of leaves) out.set(treeCardId(id, c.key), { q: c.q, a: c.a });
  return out;
}

/**
 * File an article Studio mapped on the PC into the news revision, like "Save" after mapping it here: the note
 * (dated the day you read it), all its cards and the first drills into the FSRS deck, due today. An article you
 * mapped in the app yourself keeps your own notes and picks; a newer rev from Studio adds what is new.
 * Returns true when something changed.
 */
export function importStudioNote(n: StudioNewsNote, today = dayNo()): boolean {
  if (n.status !== 'done' || !n.map || !/^ie-[a-z0-9]+$/.test(n.id) || !/^https?:\/\//.test(n.url)) return false;
  const old = getNotes()[n.id];
  if (old?.map && old.studio === undefined) return false; // mapped here first: yours wins
  if (old && (old.studio ?? 0) >= n.rev) return false;
  const map = { ...n.map, partial: false } as ArticleMap;
  const tree = n.tree === undefined ? null : readTree(n.tree);
  // With a concept tree, the lecture's cards come from its leaves (they cover the whole lecture); the drills stay.
  const leaves = tree ? leafCards(tree) : [];
  const note = saveArticle(
    {
      url: n.url,
      title: n.title,
      map,
      keepCards: leaves.length >= 3 ? [] : map.cards.map((_, i) => i),
      keepDrills: map.prelimsDrills.slice(0, STUDIO_DRILLS).map((_, i) => i),
      src: n.src || (n.kind === 'video' ? 'YouTube' : n.kind === 'lecture' ? 'Studio' : 'Indian Express'),
    },
    today,
  );
  if (note.id !== n.id) return false; // never: Studio uses the same id as this app
  const extra: Partial<NewsNote> = {};
  if (n.kind === 'video' || n.kind === 'article' || n.kind === 'lecture') extra.kind = n.kind;
  if (n.kind === 'lecture' && typeof n.section === 'string' && n.section) extra.course = n.section;
  if (typeof n.lectureId === 'string') extra.lectureId = n.lectureId;
  const at = happenedAt(n);
  if (at) extra.at = at;
  if (typeof n.sourceId === 'string') extra.sourceId = n.sourceId;
  if (typeof n.minutes === 'number') extra.minutes = n.minutes;
  if (Array.isArray(n.moments)) extra.moments = n.moments.filter((m) => typeof m?.t === 'number' && typeof m.label === 'string').slice(0, 20);
  if (tree) {
    extra.tree = tree;
    // Leaf cards into the deck, due today, like the note's other cards; their ids survive a rebuilt tree.
    const sj = 'News · ' + note.title.slice(0, 60);
    const added: string[] = [];
    for (const c of leaves) {
      const id = treeCardId(n.id, c.key);
      const topics = topicsOf(tree, c.node.id, note.topics).slice(0, 3);
      if (addCard({ id, q: c.q, a: c.a, src: 'news', sj, topics, paper: deckPaperOfTopic(topics[0]), from: { source: n.id, at: c.node.t } }, today)) added.push(id);
    }
    extra.cardIds = [...new Set([...note.cardIds, ...added])];
  }
  // A newer rev (mapped again, tree rebuilt): cards it still has take its text, cards it dropped leave unless reviewed.
  if (old?.studio !== undefined) {
    const now = studioCards(n.id, map, tree);
    const gone = refreshCards(now, studioCards(n.id, old.map, old.tree), old.cardIds);
    if (gone.size) extra.cardIds = (extra.cardIds ?? note.cardIds).filter((id) => !gone.has(id));
  }
  save(NOTES_KEY, { ...getNotes(), [n.id]: { ...note, ...extra, date: old?.date ?? (/^\d{4}-\d{2}-\d{2}$/.test(n.date) ? n.date : note.date), studio: n.rev } });
  // Renamed in Studio (a lecture given its real name): the cards already in the deck carry the new name too.
  if (old && old.title !== note.title) {
    const sj = 'News · ' + note.title.slice(0, 60);
    for (const id of extra.cardIds ?? note.cardIds) updateCard(id, { sj });
  }
  return true;
}

/*
 * Lesson names. Early captures (extension 0.4.0) named StudyIQ lessons after a switch next to the player
 * ("Autodone") and courses after the lesson number ("Lecture 1"). Same test as Studio (sources/names.ts).
 */
const PLAYER_LABEL = /^(auto\s*-?\s*(play|done|next|complete)?|done|mark(ed)? (as )?(done|complete)|completed?|play(ing)?|pause|next|prev(ious)?|notes?|pdfs?|resources?|overview|description|about|home|dashboard|my courses?|courses?|lectures?|lessons?|videos?|chapters?|class(es)?|parts?|topics?|units?|modules?|sessions?|episodes?|untitled|loading|recorded lecture|study ?iq|sark ?labs)(\s*[-:#.]?\s*\d+)?$/i;
export function goodName(t: unknown): t is string {
  if (typeof t !== 'string') return false;
  const s = t.replace(/\s+/g, ' ').trim();
  return s.length >= 4 && s.length <= 400 && /[a-z\u0900-\u0c7f]{3}/i.test(s) && !PLAYER_LABEL.test(s) && (/\s/.test(s) || s.length >= 12);
}

/**
 * Lecture notes still named "Autodone" (or under a course "Lecture 1") take the name of what they taught,
 * from their own notes, and their cards follow. Studio sends the lecture's real name too; this makes the
 * app right even before that arrives. Returns how many notes changed.
 */
export function repairLectureNames(): number {
  const notes = getNotes();
  let changed = 0;
  const next = { ...notes };
  for (const n of Object.values(notes)) {
    if (n.kind !== 'lecture') continue;
    const title = goodName(n.title) ? n.title : [n.map?.staticConcept?.title, n.map?.keyTerms?.[0]?.term].find(goodName);
    const badCourse = n.course !== undefined && !goodName(n.course);
    if ((!title || title === n.title) && !badCourse) continue;
    const { course: _c, ...rest } = n;
    next[n.id] = { ...(badCourse ? rest : n), title: title ?? n.title };
    if (title && title !== n.title) for (const id of n.cardIds) updateCard(id, { sj: 'News · ' + title.slice(0, 60) });
    changed++;
  }
  if (changed) save(NOTES_KEY, next);
  return changed;
}

/** Studio deleted an article: drop its note and the cards you never reviewed; reviewed ones keep their history. */
export function dropStudioNote(id: string) {
  const notes = getNotes();
  const n = notes[id];
  if (!n || n.studio === undefined) return;
  const { [id]: _gone, ...rest } = notes;
  const { map: _m, studio: _s, tree: _t, ...yours } = n;
  const own = `${id}-m`;
  // The line you wrote yourself, its card and its topics stay.
  save(NOTES_KEY, n.mine ? { ...rest, [id]: { ...yours, cardIds: n.cardIds.filter((c) => c === own) } } : rest);
  const ids = new Set(n.cardIds.filter((c) => !n.mine || c !== own));
  for (const c of getDeck()) if (ids.has(c.id) && !c.reps) removeCard(c.id);
}

/** Today's five also join the news log when you make a card, so month and year revision see them. */
export function logStory(s: { id: string; date: string; h: string; url?: string; src?: string; topics: string[]; papers: string[]; anchors: string[] }, cardId?: string) {
  const notes = getNotes();
  const old = notes[s.id];
  save(NOTES_KEY, {
    ...notes,
    [s.id]: {
      id: s.id,
      date: old?.date ?? s.date,
      title: s.h,
      url: s.url,
      src: s.src ?? 'Current affairs',
      topics: s.topics,
      papers: s.papers,
      anchors: s.anchors,
      map: old?.map,
      cardIds: [...new Set([...(old?.cardIds ?? []), ...(cardId ? [cardId] : [])])],
      savedAt: old?.savedAt ?? Date.now(),
    },
  });
}

/** Articles you mapped that touch a topic (topic page "From your reading"). */
export const notesForTopic = (topicId: string) =>
  Object.values(getNotes())
    .filter((n) => n.topics.includes(topicId) || n.map?.mapping.some((m) => m.topicId === topicId))
    .sort(newestFirst);

/* ---------- The day's material (Studio's sources and captures, by the day they came in) ---------- */

/** Notes Studio made for a day (India time), newest first (lectures are put in watching order by byCourse). */
export const materialOn = (iso = isoDay()) =>
  Object.values(getNotes())
    .filter((n) => n.studio !== undefined && n.date === iso && n.map)
    .sort((a, b) => whenOf(b) - whenOf(a) || b.id.localeCompare(a.id));

/**
 * The day's cards to revise, in the order you met them (the lessons in watching order, each note's cards in its
 * own order): due ones first, then the rest of that day's cards (a second look the same evening).
 */
export function materialCards(notes: NewsNote[], today = dayNo(), deck: Card[] = getDeck()) {
  const cs = cardsOf([...notes].sort((a, b) => whenOf(a) - whenOf(b) || a.id.localeCompare(b.id)), deck);
  return [...cs.filter((c) => (c.due ?? today) <= today), ...cs.filter((c) => (c.due ?? today) > today)];
}

/* ---------- Revision: today, this month, this year ---------- */

export type Period = 'day' | 'month' | 'year';
export const periodKey = (iso: string, p: Period) => (p === 'day' ? iso : p === 'month' ? iso.slice(0, 7) : iso.slice(0, 4));
export const notesIn = (p: Period, iso = isoDay()) =>
  Object.values(getNotes())
    .filter((n) => periodKey(n.date, p) === periodKey(iso, p))
    .sort(newestFirst);

/** Deck cards that came from these notes, in the notes' order (the deck is the one FSRS store; notes just point into it). */
export function cardsOf(notes: NewsNote[], deck: Card[] = getDeck()) {
  const pos = new Map<string, number>();
  for (const n of notes) for (const id of n.cardIds) if (!pos.has(id)) pos.set(id, pos.size);
  return deck.filter((c) => pos.has(c.id) && !c.sus).sort((a, b) => pos.get(a.id)! - pos.get(b.id)!);
}

/**
 * The review set for a period. Today: every news card due now. Month and year: a test across the
 * period, weakest first (lowest stability, most lapses), so the ones slipping come back before the exam.
 */
export function reviewSet(p: Period, iso = isoDay(), today = dayNo(), max = p === 'day' ? 40 : p === 'month' ? 25 : 40) {
  const deck = getDeck();
  if (p === 'day')
    return deck
      .filter((c) => c.src === 'news' && !c.sus && (c.due ?? today) <= today)
      .sort((a, b) => (a.due ?? today) - (b.due ?? today)) // longest waiting first, not the first ones the phone got
      .slice(0, max);
  const weak = (c: Card) => (c.s ?? 0) - 3 * (c.lapses ?? 0);
  return cardsOf(notesIn(p, iso), deck)
    .sort((a, b) => weak(a) - weak(b))
    .slice(0, max);
}

/** Papers and topics this period's news reached: where the news landed in the syllabus. */
export function coverage(notes: NewsNote[]) {
  const byPaper: Record<string, number> = {};
  const byTopic: Record<string, number> = {};
  for (const n of notes) {
    for (const p of n.papers) byPaper[p] = (byPaper[p] ?? 0) + 1;
    for (const t of n.topics) byTopic[t] = (byTopic[t] ?? 0) + 1;
  }
  return { byPaper, byTopic };
}

export const getFeed = () => load<{ day: string; items: FeedItem[]; tagger: string; fetchedAt: string } | null>(FEED_KEY, null);
export const setFeed = (f: { day: string; items: FeedItem[]; tagger: string; fetchedAt: string }) => save(FEED_KEY, f);

export function hashUrl(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
