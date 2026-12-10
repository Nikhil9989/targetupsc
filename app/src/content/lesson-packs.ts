/**
 * Lesson packs from TeachMeBetter Studio (contract 1.2.0+, contracts/teachmebetter/upsc-lesson-pack.schema.json):
 * a full Learn lesson for one anchor theme, written by Claude from Nikhil's own material. Learn uses it in place
 * of the outline built from the syllabus map; anything the pack leaves out (NCERT list, next theme) comes from
 * that outline.
 */
import { load } from '@/data/kv';

import { majorOf, PACK_MAJOR } from './packs';
import type { Concept, Lesson, MapNode } from './lessons';
import { fromPack, type Diagram } from './diagrams';

export const LESSONS_KEY = 'tmb-lessons';

interface PackConcept {
  id: string;
  t: string;
  home: string;
  prompt: string;
  topicIds: string[];
  keys: { k: string; words: string[]; card: { q: string; a: string } }[];
  mis: { words: string[]; fix: string }[];
  model: string;
}
export interface LessonPack {
  contract: string;
  kind: 'lesson';
  anchorId: string;
  title: string;
  syllabusVersion: string;
  rev: number;
  updatedAt: string;
  builtFrom: { sourceId: string; section: string; title: string }[];
  missingTopics: string[];
  answerQ: string;
  angles: { p: string; ids: string[]; pts: string[] }[];
  facts: { id: string; q: string; a: string; refs: string[] }[];
  depth: { id: string; mins: number; src: string; cps: string[] };
  map: MapNode[];
  cards: { id: string; q: string; a: string; topics: string[]; refs: string[] }[];
  explain: PackConcept[];
  teach: PackConcept;
  rubric: string[];
  /** Since contract 1.9.0: the board diagrams (content/diagrams.ts). */
  diagrams?: Diagram[];
}

export const getLessonPacks = () => load<Record<string, LessonPack>>(LESSONS_KEY, {});

/** Light check before a lesson pack is stored. Returns a reason when it can't be used. */
export function checkLesson(x: unknown): string | null {
  const l = x as Partial<LessonPack>;
  if (!l || typeof l !== 'object') return 'not an object';
  if (typeof l.contract !== 'string' || majorOf(l.contract) !== PACK_MAJOR) return `contract ${l.contract} is not readable here (this app reads ${PACK_MAJOR}.x)`;
  if (l.kind !== 'lesson' || typeof l.anchorId !== 'string') return 'not a lesson pack';
  if (!Array.isArray(l.explain) || !l.teach || !Array.isArray(l.cards) || !Array.isArray(l.facts) || typeof l.answerQ !== 'string') return 'lesson parts missing';
  return null;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Any of the words, case-insensitive. */
export const wordsRe = (words: string[]) => (words.length ? new RegExp(words.map(esc).join('|'), 'i') : undefined);

function concept(c: PackConcept): Concept {
  return {
    id: c.id,
    t: c.t,
    home: c.home,
    prompt: c.prompt,
    topicIds: c.topicIds,
    keys: c.keys.map((k) => ({ k: k.k, re: wordsRe(k.words), card: k.card })),
    mis: c.mis.filter((m) => m.words.length).map((m) => ({ re: wordsRe(m.words), fix: m.fix })),
    model: c.model,
  };
}

/** The lesson pack laid over the outline lesson for the same anchor. */
export function fromLessonPack(base: Lesson, p: LessonPack): Lesson {
  return {
    ...base,
    written: true,
    lessonPack: { rev: p.rev, sections: p.builtFrom.length, missing: p.missingTopics.length, updatedAt: p.updatedAt },
    answerQ: p.answerQ || base.answerQ,
    angles: p.angles.length ? p.angles : base.angles,
    facts: p.facts.map((f) => ({ id: f.id, q: f.q, a: f.a })),
    depth: p.depth ?? base.depth,
    map: p.map.length ? p.map : base.map,
    cards: p.cards.map((c) => ({ id: c.id, q: c.q, a: c.a })),
    explain: p.explain.length ? p.explain.map(concept) : base.explain,
    teach: concept(p.teach),
    rubric: p.rubric.length ? p.rubric : base.rubric,
    diagrams: fromPack(p.diagrams, p.builtFrom),
  };
}

/** Board diagrams from every lesson pack that teach this topic, for its topic page. */
export function diagramsForTopic(topicId: string): Diagram[] {
  return Object.values(getLessonPacks())
    .filter((p) => !checkLesson(p))
    .sort((a, b) => a.anchorId.localeCompare(b.anchorId)) // in theme order, not the order they synced
    .flatMap((p) => fromPack(p.diagrams, p.builtFrom))
    .filter((d) => d.topicIds.includes(topicId));
}
