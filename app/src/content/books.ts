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
/** Book units to read beside a news story: they share a topic with it, and their title names something in it. */
export function unitsForStory(topics: string[], text: string, max = 2): Unit[] {
  const stem = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !COMMON.has(w)).map((w) => w.replace(/s$/, ''));
  const have = new Set(stem(text));
  return UNITS.map((u) => ({ u, n: u.syllabus.some((t) => topics.includes(t)) ? new Set(stem(u.title).filter((w) => have.has(w))).size : 0 }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, max)
    .map((x) => x.u);
}
const COMMON = new Set('the and for how why what who with from into its india indian world new gets get matter does work works where that this are has have one two three four five first last behind own real runs run every really slowly story policy country government committee committees scheme schemes law laws bank banks money rich reports big'.split(' '));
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

/** The unit a revision card was made from: its flashcards (book-<unit>-c1), its tree (book-<unit>-t1) and its missed questions (pyq-book-<unit>-q1). */
export const unitOfCard = (id: string): Unit | undefined => {
  const m = /^(?:pyq-)?book-(.+)-[cqt]\d+$/.exec(id);
  return m ? unitById(m[1]) : undefined;
};

export interface Passage {
  section: string;
  s: string;
}
const stems = (s: string) => new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => (w.length > 2 || /\d/.test(w)) && !COMMON.has(w)).map((w) => w.replace(/s$/, '')));

/**
 * The lines of a unit that bear on a card, best first: those sharing the most telling words with it (a word found
 * all over the unit counts little). They back "Explain" when Claude can't be reached, and go along when it can.
 */
export function passagesFor(u: Unit, text: string, max = 3): Passage[] {
  const all: Passage[] = [];
  for (const sec of u.sections) {
    if (sec.group === 'test' || /^(Links to other|Refresh)/.test(sec.title)) continue;
    const section = sec.title.replace(/\s*\(.*\)\s*$/, '');
    for (const b of sec.blocks) {
      if (b.t === 'table') {
        const [head, ...rows] = b.rows;
        // Two columns read as "term: meaning"; wider rows need the column names to make sense.
        for (const r of rows) {
          const cells = r.slice(1).map((c, i) => (c && c !== '-' ? (r.length > 2 && head[i + 1] ? `${head[i + 1]}: ${c}` : c) : '')).filter(Boolean);
          all.push({ section, s: `${r[0]}${r.length > 2 ? '. ' : ': '}${cells.join('; ')}` });
        }
      } else if ((b.t === 'p' || b.t === 'li') && !/^Sources/.test(b.s)) all.push({ section, s: b.s });
    }
  }
  const words = all.map((x) => stems(x.s));
  const seenIn = new Map<string, number>();
  words.forEach((ws) => ws.forEach((w) => seenIn.set(w, (seenIn.get(w) ?? 0) + 1)));
  const want = stems(text);
  return all
    .map((x, i) => {
      const hits = [...want].filter((w) => words[i].has(w));
      return { x, hits: hits.length, score: hits.reduce((n, w) => n + Math.log(1 + all.length / seenIn.get(w)!), 0) / Math.sqrt(8 + words[i].size) };
    })
    .filter((r) => r.hits >= 2)
    .sort((a, b) => b.score - a.score)
    .filter((r, _, sorted) => r.score >= sorted[0].score * 0.6) // a weak second line distracts more than it explains
    .slice(0, max)
    .map((r) => r.x);
}
