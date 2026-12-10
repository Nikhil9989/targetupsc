/**
 * Master topic trees from TeachMeBetter Studio (contract 1.8.0, module mastertree): every source on one syllabus topic
 * (lecture and video concept trees, lecture and PDF sections, NCERT, news, the theme's lesson) folded into one tree, so
 * the topic is revised once instead of once per source. Each point names its sources; where sources disagree, both
 * versions are kept as a conflict. Stored under tmb-trees by topic ID.
 */
import { load } from '@/data/kv';

export const TREES_KEY = 'tmb-trees';
export const KINDS = ['lecture', 'video', 'document', 'ncert', 'article', 'lesson'] as const;
export type SourceKind = (typeof KINDS)[number];

export interface TreeSource {
  s: string;
  kind: SourceKind;
  title: string;
  sourceId?: string;
  noteId?: string;
  anchorId?: string;
  url?: string;
  date?: string;
}
export interface From {
  s: string;
  t?: number;
  page?: number;
}
export interface MasterNode {
  id: string;
  parent: string;
  label: string;
  gloss: string;
  pts: { text: string; from: string[] }[];
  from: From[];
  brief?: boolean;
  cards?: string[];
}
export interface Conflict {
  node: string;
  about: string;
  claims: { text: string; from: string[] }[];
}
export interface TopicTree {
  contract: string;
  kind: 'topic-tree';
  topicId: string;
  title: string;
  syllabusVersion: string;
  rev: number;
  updatedAt: string;
  sources: TreeSource[];
  nodes: MasterNode[];
  conflicts: Conflict[];
  unplaced: number;
}

export const getTrees = () => load<Record<string, TopicTree>>(TREES_KEY, {});
export const treeFor = (topicId: string): TopicTree | null => getTrees()[topicId] ?? null;

const str = (x: unknown, max = 600) => (typeof x === 'string' ? x.slice(0, max) : '');
const strs = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string').slice(0, 50) : []);
const int = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.round(x) : undefined);

/** A topic tree from Studio, checked field by field; null when it is not one this app can read. */
export function readTopicTree(x: unknown): TopicTree | null {
  const t = x as Partial<TopicTree> | null;
  if (!t || t.kind !== 'topic-tree' || typeof t.topicId !== 'string' || !Array.isArray(t.nodes) || !Array.isArray(t.sources)) return null;
  if (+String(t.contract).split('.')[0] !== 1) return null;
  const sources: TreeSource[] = [];
  for (const s of t.sources.slice(0, 200)) {
    if (!s || typeof s.s !== 'string' || !KINDS.includes(s.kind as SourceKind)) continue;
    const src: TreeSource = { s: s.s, kind: s.kind, title: str(s.title, 200) || s.s };
    for (const k of ['sourceId', 'noteId', 'anchorId', 'url', 'date'] as const) if (typeof s[k] === 'string') src[k] = str(s[k], 400);
    sources.push(src);
  }
  const ss = new Set(sources.map((s) => s.s));
  const ids = new Set<string>();
  const nodes: MasterNode[] = [];
  for (const n of t.nodes.slice(0, 3000)) {
    if (!n || typeof n.id !== 'string' || ids.has(n.id) || !str(n.label)) continue;
    ids.add(n.id);
    const node: MasterNode = {
      id: n.id,
      parent: typeof n.parent === 'string' ? n.parent : '',
      label: str(n.label, 200),
      gloss: str(n.gloss, 400),
      pts: (Array.isArray(n.pts) ? n.pts : []).filter((p) => p && str(p.text)).map((p) => ({ text: str(p.text), from: strs(p.from).filter((s) => ss.has(s)) })),
      from: (Array.isArray(n.from) ? n.from : []).filter((f) => f && ss.has(f.s)).map((f) => ({ s: f.s, ...(int(f.t) !== undefined ? { t: int(f.t) } : {}), ...(int(f.page) ? { page: int(f.page) } : {}) })),
    };
    if (n.brief === true) node.brief = true;
    const cards = strs(n.cards);
    if (cards.length) node.cards = cards;
    nodes.push(node);
  }
  for (const n of nodes) if (n.parent && !ids.has(n.parent)) n.parent = '';
  const conflicts = (Array.isArray(t.conflicts) ? t.conflicts : [])
    .filter((c) => c && ids.has(c.node) && Array.isArray(c.claims))
    .map((c) => ({ node: c.node, about: str(c.about, 200), claims: c.claims.filter((x) => x && str(x.text)).map((x) => ({ text: str(x.text), from: strs(x.from).filter((s) => ss.has(s)) })) }))
    .filter((c) => c.claims.length >= 2);
  return {
    contract: str(t.contract, 20),
    kind: 'topic-tree',
    topicId: t.topicId,
    title: str(t.title, 200),
    syllabusVersion: str(t.syllabusVersion, 20),
    rev: int(t.rev) ?? 1,
    updatedAt: str(t.updatedAt, 40),
    sources,
    nodes,
    conflicts,
    unplaced: int(t.unplaced) ?? 0,
  };
}

/** Children by parent id, in the tree's order. */
export function childrenOf(t: TopicTree): Map<string, MasterNode[]> {
  const kids = new Map<string, MasterNode[]>();
  for (const n of t.nodes) kids.set(n.parent, [...(kids.get(n.parent) ?? []), n]);
  return kids;
}

export const pointCount = (t: TopicTree) => t.nodes.reduce((a, n) => a + n.pts.length, 0);
/** Points two or more sources teach: what every source agrees matters. */
export const sharedPoints = (t: TopicTree) => t.nodes.reduce((a, n) => a + n.pts.filter((p) => p.from.length > 1).length, 0);

export const KIND_LABEL: Record<SourceKind, string> = { lecture: 'Lecture', video: 'Video', document: 'PDF', ncert: 'NCERT', article: 'News', lesson: 'Lesson' };
