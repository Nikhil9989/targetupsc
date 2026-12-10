/**
 * What a Learn session teaches for one anchor theme. Four layers, the most personal on top:
 *  1. Studio packs: sections tagged with today's topics add "From your lecture" notes and replace the
 *     flashcards (your own teacher's words beat a generic text).
 *  2. A Studio lesson pack (synced into tmb-lessons): the whole lesson, written from the lectures and
 *     documents Nikhil tagged with the theme's topics.
 *  3. Written lessons in lessons/<id>.json: A01 by hand, the rest from scripts/lessons/build_lessons.py
 *     (meta.src "claude"), checked against the syllabus map.
 *  4. A lesson built from the syllabus map alone, for any anchor with no JSON yet.
 */
import { packsInOrder, readable, type Pack } from './packs';
import { anchor as anchorById, ANCHORS, DEPTH_QUEUE, ncertChapter, topic, type Anchor } from './syllabus';

import { LESSON_JSON } from './lessons/index';
import { fromLessonPack, getLessonPacks } from './lesson-packs';
import { getWritten } from './lesson-writer';
import type { Diagram } from './diagrams';

export interface Rx {
  re: RegExp;
}
export interface KeyIdea {
  k: string;
  re?: RegExp;
  card: { q: string; a: string };
}
export interface Concept {
  id: string;
  t: string;
  home: string;
  prompt: string;
  topicIds: string[];
  keys: KeyIdea[];
  mis: { re?: RegExp; text?: string; fix: string }[];
  model?: string;
}
/**
 * A mind map node. Any node, at any depth, can carry its own points, not only the leaves
 * (Nikhil, 2026-12-10). Old lessons with flat { k, a } branches still read as a one-level map.
 */
export interface MapNode {
  k: string;
  /** A one-line gloss shown under the node's name. */
  a?: string;
  pts?: string[];
  kids?: MapNode[];
  /** Concept trees of lectures: seconds into the video where it is taught, and whether it was only mentioned in passing. */
  t?: number;
  brief?: boolean;
}
export interface Angle {
  p: string;
  ids: string[];
  str?: string[];
  pts: string[];
  sq?: string;
  sa?: string;
  di?: boolean;
}
export interface Lesson {
  anchor: Anchor;
  written: boolean;
  /** Set when the lesson came from a Studio lesson pack, written from Nikhil's own material. */
  lessonPack?: { rev: number; sections: number; missing: number; updatedAt: string };
  answerQ: string;
  guess?: { k: string; t: string; e: string }[];
  chain?: { e: string; t: string; s: string; k?: string }[];
  angles: Angle[];
  di?: { rows: [string, number, number][]; q: string; a: number; why?: string; title?: string; cols?: [string, string] };
  ncert: { cl: string; b: string; t: string; m: number; d?: boolean }[];
  facts: { id: string; q: string; a: string }[];
  depth: { id: string; mins: number; src: string; cps: string[] };
  map: MapNode[];
  cards: { id: string; q: string; a: string }[];
  links: { p: string; re: RegExp }[];
  explain: Concept[];
  teach: Concept;
  rubric: string[];
  next?: { id: string; title: string; q: string };
  /** Where the written content came from: 'hand' (A01), 'claude' (generated baseline), or absent when built from the map. */
  src?: 'hand' | 'claude';
  studio?: StudioOverlay;
  /** Board diagrams from a Studio lesson pack (contract 1.9.0), each placed beside the text it explains. */
  diagrams?: Diagram[];
}
export interface StudioOverlay {
  packs: { sourceId: string; title: string }[];
  notes: { title: string; summary?: string; keyIdeas: string[] }[];
}

const RUBRIC = ['Intro states the link in one line', 'Angles from two or more papers', 'One number or example', 'A way forward to end'];

/** JSON stores regexes as {re, flags}; turn them back into RegExp. */
function revive<T>(x: unknown): T {
  if (Array.isArray(x)) return x.map(revive) as T;
  if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if (typeof o.re === 'string' && typeof o.flags === 'string' && Object.keys(o).length === 2) return new RegExp(o.re, o.flags) as T;
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, revive(v)])) as T;
  }
  return x as T;
}

/** A01 predates topicIds on concepts. */
const A01_EXPLAIN: Record<string, string[]> = { mech: ['GS1.GEO.04', 'GS1.GEO.07'], price: ['GS3.ECO.06', 'GS3.AGR.01'], data: ['STAT2.QES.01'], whole: [] };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function writtenLesson(raw: any): Lesson {
  const d = revive<any>(raw); // eslint-disable-line @typescript-eslint/no-explicit-any
  const id: string = d.ANCHOR.id;
  const a = anchorById(id)!;
  const concept = (c: any): Concept => ({ ...c, topicIds: c.topicIds ?? A01_EXPLAIN[c.id] ?? (c.id === 'whole' ? a.topics : []) }); // eslint-disable-line @typescript-eslint/no-explicit-any
  return {
    anchor: a,
    written: true,
    src: d.meta?.src === 'claude' ? 'claude' : 'hand',
    answerQ: d.ANCHOR.answerQ,
    guess: d.GUESS,
    chain: d.CHAIN,
    angles: d.ANG,
    di: d.DI,
    ncert: d.NCERT,
    facts: d.FACTS,
    depth: d.DEPTH,
    map: d.MAP,
    cards: d.CARDS,
    links: d.LINKS,
    explain: d.EXPL.map(concept),
    teach: concept(d.TEACH),
    rubric: d.RUB,
    next: d.ANCHOR.next,
  };
}

const PAPER_HOME: Record<string, string> = { GS1: 'GS I', GS2: 'GS II', GS3: 'GS III', GS4: 'GS IV', PRE: 'Prelims', CSAT: 'CSAT', ESSAY: 'Essay', PSIR1: 'PSIR I', PSIR2: 'PSIR II', STAT1: 'Statistics', STAT2: 'Statistics' };

/** A lesson made from the syllabus map alone. Claude grades the explanations; offline, the check looks for the topic's own words. */
export function builtLesson(a: Anchor): Lesson {
  const papers = Object.keys(a.by_paper);
  const idx = ANCHORS.findIndex((x) => x.id === a.id);
  const nx = ANCHORS[idx + 1];
  const depthId = a.topics.find((id) => DEPTH_QUEUE.includes(id)) ?? a.topics.find((id) => topic(id)?.depth) ?? a.topics[0];
  const words = (s: string) =>
    s
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 4);
  const concepts: Concept[] = papers
    .filter((p) => !['CSAT', 'PRE'].includes(p))
    .slice(0, 3)
    .map((p) => {
      const ids = a.by_paper[p];
      const ts = ids.map((id) => topic(id)!).filter(Boolean);
      return {
        id: p,
        t: ts[0]?.title.split(':')[0] ?? p,
        home: PAPER_HOME[p] ?? p,
        prompt: `Explain ${ts.map((t) => t.title.toLowerCase()).join('; ')}, and how it ties to ${a.title.toLowerCase()}.`,
        topicIds: ids,
        keys: ts.flatMap((t) =>
          t.title
            .split(/[:,;]| and /)
            .map((s) => s.trim())
            .filter((s) => s.length > 3)
            .slice(0, 3)
            .map((s) => ({ k: s, re: new RegExp(words(s).slice(0, 2).join('|') || s.toLowerCase(), 'i'), card: { q: `${a.title}: explain “${s}” in two lines.`, a: `Write your own answer from ${t.title} (${t.id}).` } })),
        ),
        mis: [],
      };
    });
  return {
    anchor: a,
    written: false,
    answerQ: `${a.question} Discuss, drawing on at least two papers. (150 words)`,
    angles: papers.map((p) => ({ p, ids: a.by_paper[p], pts: a.by_paper[p].map((id) => topic(id)?.title ?? id) })),
    ncert: a.ncert_daily.map((ref, i) => {
      const n = ncertChapter(ref);
      return { cl: n.book?.class ?? '', b: n.book?.title ?? n.label, t: n.chapter, m: 25, d: i < 3 };
    }),
    facts: [],
    depth: { id: depthId, mins: 90, src: (topic(depthId)?.rings['2'] ?? topic(depthId)?.rings['1'] ?? []).join('; '), cps: ['Read the core text once, end to end', 'Make notes in your own words', 'Recall without notes, then check the gaps'] },
    // Paper, then its topics; a topic's own sub-parts (after the colon) become that node's points.
    map: papers.map((p) => ({
      k: PAPER_HOME[p] ?? p,
      kids: a.by_paper[p].map((id) => {
        const [head, rest] = (topic(id)?.title ?? id).split(/:(.*)/s);
        const pts = (rest ?? '').split(/[;,]/).map((x) => x.trim()).filter((x) => x.length > 2);
        return { k: head.trim(), ...(pts.length > 1 ? { pts } : {}) };
      }),
    })),
    cards: [],
    links: papers.map((p) => ({ p: PAPER_HOME[p] ?? p, re: new RegExp(a.by_paper[p].flatMap((id) => words(topic(id)?.title ?? '').slice(0, 3)).join('|') || p, 'i') })),
    explain: concepts,
    teach: { id: 'whole', t: 'The whole theme', home: 'Essay', prompt: a.question, topicIds: a.topics, keys: [], mis: [] },
    rubric: RUBRIC,
    next: nx ? { id: nx.id, title: nx.title, q: nx.question } : undefined,
  };
}

const cache = new Map<string, Lesson>();

function baseLesson(anchorId: string): Lesson {
  const a = anchorById(anchorId) ?? ANCHORS[0];
  const pack = getLessonPacks()[a.id];
  const json = LESSON_JSON[a.id] ?? getWritten()[a.id];
  const key = (pack ? `${a.id}@${pack.rev}` : a.id) + (json ? `#${json.meta?.built ?? 'w'}` : '');
  if (!cache.has(key)) {
    const base = json ? writtenLesson(json) : builtLesson(a);
    cache.set(key, pack ? fromLessonPack(base, pack) : base);
  }
  return cache.get(key)!;
}

const MIN_CONF = 0.5;

/**
 * Studio packs override the baseline: sections tagged with today's topics become "From your lecture" notes,
 * and the pack's cards for those topics replace the lesson's flashcards once there are at least three.
 */
export function withStudio(base: Lesson, packs: Pack[]): Lesson {
  const mine = new Set(base.anchor.topics);
  const hit = (ts: { id: string; conf?: number }[]) => ts.some((t) => mine.has(t.id) && (t.conf ?? 1) >= MIN_CONF);
  const used: Pack[] = [];
  const notes: StudioOverlay['notes'] = [];
  const cards: Lesson['cards'] = [];
  for (const p of packs.filter(readable)) {
    const secs = p.sections.filter((s) => hit(s.topics));
    const cs = p.cards.filter((c) => c.topics.some((t) => mine.has(t)) && !(p.removed ?? []).includes(c.key));
    if (!secs.length && !cs.length) continue;
    used.push(p);
    secs.forEach((s) => notes.push({ title: s.title, summary: s.summary, keyIdeas: s.keyIdeas ?? [] }));
    cs.forEach((c) => cards.push({ id: 'st-' + p.sourceId + '-' + c.key, q: c.front, a: c.back }));
  }
  if (!used.length) return base;
  return {
    ...base,
    cards: cards.length >= 3 ? cards.slice(0, 12) : base.cards,
    studio: { packs: used.map((p) => ({ sourceId: p.sourceId, title: p.title })), notes: notes.slice(0, 8) },
  };
}

export function lessonFor(anchorId: string): Lesson {
  return withStudio(baseLesson(anchorId), packsInOrder()); // lectures in the order you studied them
}

/** Is tomorrow's (or any) theme ready: a Studio lesson, or a written one. */
export const lessonSource = (anchorId: string): 'studio' | 'written' | 'outline' => (getLessonPacks()[anchorId] ? 'studio' : LESSON_JSON[anchorId] || getWritten()[anchorId] ? 'written' : 'outline');
