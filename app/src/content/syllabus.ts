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

/** "G11I:Climate" → { book, chapter, label }. */
export function ncertChapter(ref: string) {
  const i = ref.indexOf(':');
  const b = bookById.get(ref.slice(0, i));
  const chapter = ref.slice(i + 1);
  return { ref, book: b, chapter, label: b ? `${b.title} (${b.class})` : ref.slice(0, i) };
}

/** Short paper label for chips: GS1 → GS I, PSIR2 → PSIR II, STAT1 → Stats I. */
export function paperShort(id: string) {
  const roman = (n: string) => ({ '1': 'I', '2': 'II', '3': 'III', '4': 'IV' })[n] ?? n;
  if (id.startsWith('GS')) return 'GS ' + roman(id.slice(2));
  if (id.startsWith('PSIR')) return 'PSIR ' + roman(id.slice(4));
  if (id.startsWith('STAT')) return 'Stats ' + roman(id.slice(4));
  return { PRE: 'Prelims', CSAT: 'CSAT', ESSAY: 'Essay', LANG: 'Paper A', ENG: 'Paper B' }[id] ?? id;
}
