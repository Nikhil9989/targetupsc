import type { MapNode } from './lessons';
import data from './generated/books.json';

/**
 * Book-based study units (Nikhil, 2026-12-18): one standard book per subject, its TOC mapped to the syllabus and
 * to concentric stages, and teaching units written to that TOC from official sources (RBI, Survey, Budget, NCERT).
 * Built by scripts/build_book_units.py from syllabus/books/. Hierarchy: Subject › Stage › Chapter › Section › Unit,
 * and inside a unit four groups: Learn · See it · Go deeper · Test yourself.
 */

export type Block =
  | { t: 'h' | 'p' | 'pre' | 'quote'; s: string }
  | { t: 'li'; s: string; d: number; n?: number }
  | { t: 'table'; rows: string[][] };

export type GroupId = 'learn' | 'see' | 'deeper' | 'test';
export const GROUPS: { id: GroupId; title: string; hint: string }[] = [
  { id: 'learn', title: 'Learn', hint: 'Start here: the idea, the words, how it is built' },
  { id: 'see', title: 'See it', hint: 'The tree, memory hooks and the board' },
  { id: 'deeper', title: 'Go deeper', hint: 'India’s system, live data, then and now, traps, links' },
  { id: 'test', title: 'Test yourself', hint: 'Explain it back, cards, questions' },
];

export interface UnitSection {
  id: string;
  title: string;
  group: GroupId;
  blocks: Block[];
  special?: 'tree' | 'cards' | 'mcqs' | 'explain' | 'trend';
}

export interface Unit {
  id: string;
  title: string;
  book: string;
  bookSections: string[];
  pages: string;
  syllabus: string[];
  anchors: string[];
  ring1: string[];
  buildsOn: string[];
  time: string;
  checked: string;
  sections: UnitSection[];
  cards: { q: string; a: string; refresh?: boolean }[];
  mcqs: { q: string; options: string[]; answer: number; why: string }[];
  explain: { kind: string; prompt: string; keys: string[] }[];
  tree: MapNode;
  /** "Then and now" rows (header first): older figures kept beside the latest, for trends and old-number questions. */
  trend?: string[][] | null;
}

/** Compact TOC row: [number, title, page, layer, topics, children, stale?]. */
export type TocRow = [string, string, number, number, string[], TocRow[], string?];

export interface Book {
  id: string;
  title: string;
  publisher: string;
  edition: string;
  dataAsOf: string;
  ring: number;
  chapters: number;
  entries: number;
  pagesByLayer: Record<string, number>;
  stages: { name: string; chapters: { n: string; title: string; pages: number; needs: string[] }[] }[];
  toc: TocRow[];
  unitOf: Record<string, string[]>;
}

export interface Subject {
  id: string;
  title: string;
  layers: Record<string, { name: string; what: string; pass: string }>;
  books: Book[];
  coverage: { topic: string; title: string; sections: number; pages: number; status: 'covered' | 'thin' | 'missing' }[];
  thin: { topic: string; need: string; book: string; fill: string }[];
  topicTitles: Record<string, string>;
  /** What the units still leave out of the book and the syllabus (built by scripts/build_book_units.py). */
  unitCoverage: { entries: number; taught: number; missing: string[]; topicsMissing: string[]; thinOpen: string[] };
  units: Unit[];
}

export const SUBJECTS = (data as unknown as { subjects: Subject[] }).subjects;
export const UNITS: Unit[] = SUBJECTS.flatMap((s) => s.units);

export const subjectOf = (id: string) => SUBJECTS.find((s) => s.id === id);
export const unitById = (id: string) => UNITS.find((u) => u.id === id);
export const unitsForTopic = (topicId: string) => UNITS.filter((u) => u.syllabus.includes(topicId));

/** Units for a chapter of a book, in the order of their first TOC section. */
export function unitsForChapter(b: Book, chapter: string): Unit[] {
  const ids = new Set<string>();
  Object.entries(b.unitOf).forEach(([n, us]) => (n === chapter || n.startsWith(chapter + '.')) && us.forEach((u) => ids.add(u)));
  return UNITS.filter((u) => ids.has(u.id));
}

export const tocChapter = (b: Book, n: string) => b.toc.find((r) => r[0] === n);

/** Sections of a unit grouped in the fixed reading order. */
export const sectionsIn = (u: Unit, g: GroupId) => u.sections.filter((s) => s.group === g);

/** Read progress: unit id → ids of sections marked read. */
export const READ_KEY = 'book-unit-read';
export type ReadState = Record<string, string[]>;
export const unitProgress = (u: Unit, r: ReadState) => (r[u.id]?.filter((id) => u.sections.some((s) => s.id === id)).length ?? 0) / u.sections.length;

/** Deck ids for a unit's flashcards: stable across rebuilds as long as the order holds. */
export const cardId = (u: Unit, i: number) => `book-${u.id}-c${i + 1}`;

/** **bold** spans of a line, for rendering. */
export function spans(s: string): { s: string; b: boolean }[] {
  return s.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((x) => (x.startsWith('**') && x.endsWith('**') ? { s: x.slice(2, -2), b: true } : { s: x, b: false }));
}
