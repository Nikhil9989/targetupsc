/**
 * What a Learn session teaches for one anchor theme. A01 (the monsoon) carries the hand-written content
 * from the learn-anchor prototype; every other anchor gets a lesson built from the syllabus map
 * (papers, topics, NCERT chapters, the depth topic), with Claude grading explanations against the topic.
 * A lesson pack from TeachMeBetter Studio (synced into tmb-lessons) wins over both: Studio writes it from the
 * lectures and documents Nikhil tagged with the theme's topics.
 */
import { anchor as anchorById, ANCHORS, DEPTH_QUEUE, ncertChapter, topic, type Anchor } from './syllabus';

import a01 from './lessons/A01.json';
import { fromLessonPack, getLessonPacks } from './lesson-packs';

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
  studio?: { rev: number; sections: number; missing: number; updatedAt: string };
  answerQ: string;
  guess?: { k: string; t: string; e: string }[];
  chain?: { e: string; t: string; s: string; k?: string }[];
  angles: Angle[];
  di?: { rows: [string, number, number][]; q: string; a: number };
  ncert: { cl: string; b: string; t: string; m: number; d?: boolean }[];
  facts: { id: string; q: string; a: string }[];
  depth: { id: string; mins: number; src: string; cps: string[] };
  map: { k: string; a: string }[];
  cards: { id: string; q: string; a: string }[];
  links: { p: string; re: RegExp }[];
  explain: Concept[];
  teach: Concept;
  rubric: string[];
  next?: { id: string; title: string; q: string };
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

function writtenA01(): Lesson {
  const d = revive<any>(a01); // eslint-disable-line @typescript-eslint/no-explicit-any
  const PAPER_EXPLAIN: Record<string, string[]> = { mech: ['GS1.GEO.04', 'GS1.GEO.07'], price: ['GS3.ECO.06', 'GS3.AGR.01'], data: ['STAT2.QES.01'], whole: [] };
  const concept = (c: any): Concept => ({ ...c, topicIds: PAPER_EXPLAIN[c.id] ?? [] }); // eslint-disable-line @typescript-eslint/no-explicit-any
  return {
    anchor: anchorById('A01')!,
    written: true,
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
    map: papers.map((p) => ({ k: PAPER_HOME[p] ?? p, a: a.by_paper[p].map((id) => topic(id)?.title.split(':')[0]).join(', ') })),
    cards: [],
    links: papers.map((p) => ({ p: PAPER_HOME[p] ?? p, re: new RegExp(a.by_paper[p].flatMap((id) => words(topic(id)?.title ?? '').slice(0, 3)).join('|') || p, 'i') })),
    explain: concepts,
    teach: { id: 'whole', t: 'The whole theme', home: 'Essay', prompt: a.question, topicIds: a.topics, keys: [], mis: [] },
    rubric: RUBRIC,
    next: nx ? { id: nx.id, title: nx.title, q: nx.question } : undefined,
  };
}

const WRITTEN: Record<string, () => Lesson> = { A01: writtenA01 };
const cache = new Map<string, Lesson>();

export function lessonFor(anchorId: string): Lesson {
  const a = anchorById(anchorId) ?? ANCHORS[0];
  const pack = getLessonPacks()[a.id];
  const key = pack ? `${a.id}@${pack.rev}` : a.id;
  if (!cache.has(key)) {
    const base = WRITTEN[a.id] ? WRITTEN[a.id]() : builtLesson(a);
    cache.set(key, pack ? fromLessonPack(base, pack) : base);
  }
  return cache.get(key)!;
}

/** Is tomorrow's (or any) theme ready: a Studio lesson, or the hand-written one. */
export const lessonSource = (anchorId: string): 'studio' | 'written' | 'outline' => (getLessonPacks()[anchorId] ? 'studio' : WRITTEN[anchorId] ? 'written' : 'outline');
