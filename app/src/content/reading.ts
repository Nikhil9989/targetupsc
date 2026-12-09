/**
 * Newspaper reading: the Indian Express feed, articles mapped to the syllabus, and the news revision
 * cadence (today, this month, this year) on the shared FSRS deck.
 *
 * Paywall rule: only Nikhil's derived notes (the mapping, facts in short, questions, cards) and the link
 * are stored. The article text itself is never saved: the reader sends it to the server for one mapping
 * call and drops it.
 */
import type { ArticleMap, FeedItem } from '@/ai/client';
import { addCard, deckPaperOfTopic, getDeck, type Card } from '@/core/deck';
import { getProfile } from '@/core/profile';
import { dayNo, isoDay } from '@/core/time';
import { ANCHORS, topic, TOPICS } from '@/content/syllabus';
import { load, save } from '@/data/kv';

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
  cardIds: string[];
  savedAt: number;
}

export const getNotes = () => load<Record<string, NewsNote>>(NOTES_KEY, {});
export const noteByUrl = (url: string) => Object.values(getNotes()).find((n) => n.url && canon(n.url) === canon(url));
/** Drops tracking parameters, but keeps the ones that name the page: PIB's PRID and a pasted Yojana article's issue. */
export const canon = (url: string) => {
  const [base, q = ''] = url.split('#')[0].split('?');
  const qs = new URLSearchParams(q);
  const keep = ['PRID', 'issue'].filter((k) => qs.get(k)).map((k) => `${k}=${encodeURIComponent(qs.get(k)!)}`);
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
  const topics = [...new Set(a.map.mapping.map((m) => m.topicId).filter((t) => t && topic(t)))].slice(0, 5);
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
  const old = getNotes()[id];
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
    cardIds: [...new Set([...(old?.cardIds ?? []), ...cardIds])],
    savedAt: Date.now(),
  };
  save(NOTES_KEY, { ...getNotes(), [id]: note });
  return note;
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
    .sort((a, b) => (a.date < b.date ? 1 : -1));

/* ---------- Revision: today, this month, this year ---------- */

export type Period = 'day' | 'month' | 'year';
export const periodKey = (iso: string, p: Period) => (p === 'day' ? iso : p === 'month' ? iso.slice(0, 7) : iso.slice(0, 4));
export const notesIn = (p: Period, iso = isoDay()) =>
  Object.values(getNotes())
    .filter((n) => periodKey(n.date, p) === periodKey(iso, p))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.savedAt - a.savedAt));

/** Deck cards that came from these notes (the deck is the one FSRS store; notes just point into it). */
export function cardsOf(notes: NewsNote[], deck: Card[] = getDeck()) {
  const ids = new Set(notes.flatMap((n) => n.cardIds));
  return deck.filter((c) => ids.has(c.id) && !c.sus);
}

/**
 * The review set for a period. Today: every news card due now. Month and year: a test across the
 * period, weakest first (lowest stability, most lapses), so the ones slipping come back before the exam.
 */
export function reviewSet(p: Period, iso = isoDay(), today = dayNo(), max = p === 'day' ? 40 : p === 'month' ? 25 : 40) {
  const deck = getDeck();
  if (p === 'day') return deck.filter((c) => c.src === 'news' && !c.sus && (c.due ?? today) <= today).slice(0, max);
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

function hashUrl(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
