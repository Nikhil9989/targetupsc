/**
 * The concentric syllabus map, bundled with the app. Generated from syllabus/syllabus-map.json by
 * scripts/build_app_data.py; edit syllabus/build_map.py, never the generated file.
 */
import data from './generated/syllabus.json';

export interface Paper {
  id: string;
  name: string;
  stage: string;
  marks: number;
  counts: boolean;
  note?: string;
}
export interface Topic {
  id: string;
  paper: string;
  section: string;
  title: string;
  optional: string | null;
  entry_ring: number;
  pyq: 'H' | 'M' | 'L';
  depth: boolean;
  track: string;
  anchors: string[];
  coverage: 'anchor' | 'depth_slot' | 'drill' | 'gap_sweep';
  rings: Record<string, string[]>;
  ncert: string[];
}
export interface Anchor {
  id: string;
  cluster: string;
  title: string;
  question: string;
  ca_triggers: string[];
  best_months: number[];
  topics: string[];
  by_paper: Record<string, string[]>;
  papers_reached: string[];
  ncert_daily: string[];
}
export interface Round {
  kind: 'anchor_round' | 'ncert_reread' | string;
  name: string;
  start: string;
  end: string;
  what: string;
}

export const SYLLABUS_VERSION: string = data.version;
export const RINGS = data.rings as { ring: number; name: string; what: string; done_when: string }[];
export const RING_GATE: number = data.ringGate;
export const PAPERS = data.papers as Paper[];
export const SECTIONS = data.sections as { paper: string; code: string; heading: string }[];
export const TOPICS = data.topics as unknown as Topic[];
export const ANCHORS = data.anchors as unknown as Anchor[];
export const DEPTH_QUEUE: string[] = data.depthQueue;
export const GAP_SWEEP: string[] = data.gapSweep;
export const NCERT_BOOKS = data.ncertBooks as { id: string; class: string; subject: string; title: string; chapters: string[] }[];
export const ROUNDS = data.ncertRounds as Round[];

const topicById = new Map(TOPICS.map((t) => [t.id, t]));
const anchorById = new Map(ANCHORS.map((a) => [a.id, a]));
const bookById = new Map(NCERT_BOOKS.map((b) => [b.id, b]));

export const topic = (id: string) => topicById.get(id);
export const anchor = (id: string) => anchorById.get(id);
export const paper = (id: string) => PAPERS.find((p) => p.id === id);
export const topicsOf = (paperId: string) => TOPICS.filter((t) => t.paper === paperId);

/**
 * Each book's code on ncert.nic.in, where NCERT puts its textbooks free to read and download
 * (ncert.nic.in/textbook.php?<code>=0-<chapters> opens the book with its chapter list). The old NCERTs
 * (RS Sharma, Satish Chandra, Bipan Chandra) are out of print and not on the site.
 * Note: the site serves the current (2023 onward, rationalised) editions; a few pre-2023 chapters were dropped.
 */
export const NCERT_CODE: Record<string, string> = {
  H6: 'fess1', H7: 'gess1', H8: 'hess2', H9: 'iess3', H10: 'jess3', H11: 'kehs1', H12: 'lehs1',
  A11: 'kefa1', A12: 'lefa1',
  G6: 'fess2', G7: 'gess2', G8: 'hess4', G9: 'iess1', G10: 'jess1', G11P: 'kegy2', G11I: 'kegy1', G12H: 'legy1', G12I: 'legy2',
  P8: 'hess3', P9: 'iess4', P10: 'jess4', P11C: 'keps2', P11T: 'keps1', P12W: 'leps1', P12I: 'leps2',
  E9: 'iess2', E10: 'jess2', E11: 'keec1', E12: 'leec2', S11: 'kest1',
  SO12A: 'lesy1', SO12B: 'lesy2', SC8: 'hesc1', SC9: 'iesc1', SC10: 'jesc1', B12: 'lebo1', M11: 'kemh1', M12: 'lemh1',
};
export const NCERT_SITE = 'https://ncert.nic.in/textbook.php';
export function ncertUrl(bookId: string): string | null {
  const code = NCERT_CODE[bookId];
  const b = bookById.get(bookId);
  return code && b ? `${NCERT_SITE}?${code}=0-${b.chapters.length}` : null;
}

/**
 * "G11I:Climate" → { book, chapter, label, url (the book on ncert.nic.in) }. Chapters are found by title: the
 * catalogue lists only the chapters the syllabus uses, so their position is not the book's chapter number.
 */
export function ncertChapter(ref: string) {
  const i = ref.indexOf(':');
  const id = ref.slice(0, i);
  const b = bookById.get(id);
  const chapter = ref.slice(i + 1);
  return { ref, book: b, chapter, url: ncertUrl(id), label: b ? `${b.title} (${b.class})` : id };
}

/** Short paper label for chips: GS1 → GS I, PSIR2 → PSIR II, STAT1 → Stats I. */
export function paperShort(id: string) {
  const roman = (n: string) => ({ '1': 'I', '2': 'II', '3': 'III', '4': 'IV' })[n] ?? n;
  if (id.startsWith('GS')) return 'GS ' + roman(id.slice(2));
  if (id.startsWith('PSIR')) return 'PSIR ' + roman(id.slice(4));
  if (id.startsWith('STAT')) return 'Stats ' + roman(id.slice(4));
  return { PRE: 'Prelims', CSAT: 'CSAT', ESSAY: 'Essay', LANG: 'Paper A', ENG: 'Paper B' }[id] ?? id;
}

/** A lesson's NCERT row names its book by title: find the book, its link and the chapter number. */
export function ncertRow(bookTitle: string, chapter: string) {
  const b = NCERT_BOOKS.find((x) => x.title === bookTitle);
  return { url: b ? ncertUrl(b.id) : null, chapter };
}

// ---- Tree and graph navigation ----
// The syllabus is a tree (paper › section › topic) with a graph on top (themes link topics across papers).
// Browse by the tree; show the graph one hop at a time, each link labelled with the theme behind it.

export const sectionOf = (paperId: string, code: string) => SECTIONS.find((s) => s.paper === paperId && s.code === code);
export const sectionsOf = (paperId: string) => SECTIONS.filter((s) => s.paper === paperId);
export const topicsInSection = (paperId: string, code: string) => TOPICS.filter((t) => t.paper === paperId && t.section === code);

/** Where a topic sits in the tree: its section, its place in it, and its neighbours either side. */
export function treePlace(id: string) {
  const t = topicById.get(id);
  if (!t) return null;
  const siblings = topicsInSection(t.paper, t.section);
  const i = siblings.findIndex((x) => x.id === id);
  return {
    section: sectionOf(t.paper, t.section),
    siblings,
    index: i,
    prev: siblings[i - 1],
    next: siblings[i + 1],
  };
}

export interface LinkedTopic {
  id: string;
  /** Themes both topics share, the reason for the link. */
  via: string[];
}

/**
 * Topics one hop away through shared themes. Most shared themes first; on a tie, the more specific link first
 * (a topic reached by few themes says more than an Essay topic reached by many). At most two per paper, so the
 * list spans papers the way a Mains answer should.
 */
export function linkedTopics(id: string, n = 5): LinkedTopic[] {
  const t = topicById.get(id);
  if (!t) return [];
  const via = new Map<string, string[]>();
  for (const a of t.anchors) {
    for (const other of anchorById.get(a)?.topics ?? []) {
      if (other === id) continue;
      via.set(other, [...(via.get(other) ?? []), a]);
    }
  }
  const spread = (o: string) => topicById.get(o)?.anchors.length ?? 99;
  const ranked = [...via.entries()].sort((x, y) => y[1].length - x[1].length || spread(x[0]) - spread(y[0]) || x[0].localeCompare(y[0]));
  const perPaper = new Map<string, number>();
  const out: LinkedTopic[] = [];
  for (const [o, v] of ranked) {
    const pp = topicById.get(o)?.paper ?? '';
    if ((perPaper.get(pp) ?? 0) >= 2) continue;
    perPaper.set(pp, (perPaper.get(pp) ?? 0) + 1);
    out.push({ id: o, via: v });
    if (out.length >= n) break;
  }
  return out;
}
