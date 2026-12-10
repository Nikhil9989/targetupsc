/**
 * A lecture's or video's concept tree, as Studio sends it on the note (contract 1.7.0, module concepttree):
 * every concept the teacher taught is a node, sub-concepts under it, facts and examples at the leaves, and even
 * a passing mention has its own node (brief). Coverage says how much of the speech, minute by minute, is in it.
 * The leaves carry the lecture's recall cards.
 */
import type { MapNode } from '@/content/lessons';

export interface TreeNode {
  id: string;
  parent: string;
  label: string;
  gloss: string;
  pts: string[];
  t: number;
  topics: string[];
  brief?: boolean;
  card?: { key: string; q: string; a: string };
}
export interface Coverage {
  windowSec: number;
  windows: number;
  covered: number;
  skipped: { start: number; end: number; reason: string }[];
  gaps: { start: number; end: number; detail: string }[];
  rounds: number;
  added: number;
}
export interface ConceptTree {
  v: 1;
  root: string;
  builtAt: string;
  nodes: TreeNode[];
  coverage: Coverage;
}

const str = (x: unknown, max = 600) => (typeof x === 'string' ? x.slice(0, max) : '');
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.round(x) : 0);

/** A tree from Studio, checked field by field; null when it is not one this app can read. */
export function readTree(x: unknown): ConceptTree | null {
  const t = x as Partial<ConceptTree> | null;
  if (!t || t.v !== 1 || !Array.isArray(t.nodes) || !t.coverage) return null;
  const ids = new Set<string>();
  const nodes: TreeNode[] = [];
  for (const n of t.nodes.slice(0, 2000)) {
    if (!n || typeof n.id !== 'string' || ids.has(n.id) || !str(n.label)) continue;
    ids.add(n.id);
    const node: TreeNode = {
      id: n.id,
      parent: typeof n.parent === 'string' ? n.parent : '',
      label: str(n.label, 200),
      gloss: str(n.gloss, 400),
      pts: Array.isArray(n.pts) ? n.pts.map((p) => str(p)).filter(Boolean) : [],
      t: num(n.t),
      topics: Array.isArray(n.topics) ? n.topics.filter((x): x is string => typeof x === 'string') : [],
    };
    if (n.brief === true) node.brief = true;
    if (n.card && str(n.card.q) && str(n.card.a) && str(n.card.key)) node.card = { key: str(n.card.key, 40), q: str(n.card.q, 400), a: str(n.card.a, 600) };
    nodes.push(node);
  }
  // A parent that is not in the tree: the node becomes a main concept.
  for (const n of nodes) if (n.parent && !ids.has(n.parent)) n.parent = '';
  const c = t.coverage as Partial<Coverage>;
  const ranges = <T,>(xs: unknown, f: (r: Record<string, unknown>) => T) => (Array.isArray(xs) ? xs.filter((r) => r && typeof r === 'object').map(f) : []);
  return {
    v: 1,
    root: str(t.root, 200),
    builtAt: str(t.builtAt, 40),
    nodes,
    coverage: {
      windowSec: num(c.windowSec) || 60,
      windows: num(c.windows),
      covered: num(c.covered),
      skipped: ranges(c.skipped, (r) => ({ start: num(r.start), end: num(r.end), reason: str(r.reason, 40) })),
      gaps: ranges(c.gaps, (r) => ({ start: num(r.start), end: num(r.end), detail: str(r.detail, 300) })),
      rounds: num(c.rounds),
      added: num(c.added),
    },
  };
}

/** The tree in the mind map's shape: main concepts at the top, children nested, times and passing mentions kept. */
export function treeToMap(t: ConceptTree): MapNode[] {
  const kids = new Map<string, TreeNode[]>();
  for (const n of t.nodes) kids.set(n.parent, [...(kids.get(n.parent) ?? []), n]);
  const seen = new Set<string>();
  const build = (parent: string): MapNode[] =>
    (kids.get(parent) ?? []).filter((n) => !seen.has(n.id) && seen.add(n.id)).map((n) => {
      const sub = build(n.id);
      return { k: n.label, ...(n.gloss ? { a: n.gloss } : {}), ...(n.pts.length ? { pts: n.pts } : {}), ...(sub.length ? { kids: sub } : {}), t: n.t, ...(n.brief ? { brief: true } : {}) };
    });
  return build('');
}

/** A leaf's topics: its own, else the nearest ancestor's, else the note's. */
export function topicsOf(t: ConceptTree, id: string, fallback: string[] = []): string[] {
  const byId = new Map(t.nodes.map((n) => [n.id, n]));
  let n = byId.get(id);
  for (let i = 0; n && i < 50; i++) {
    if (n.topics.length) return n.topics;
    n = byId.get(n.parent);
  }
  return fallback;
}

/** The leaves' recall cards, with where each is taught. */
export const leafCards = (t: ConceptTree) => t.nodes.filter((n) => n.card).map((n) => ({ node: n, ...n.card! }));

/** Card id in the deck: stable across rebuilds of the tree (the key hashes the question). */
export const treeCardId = (noteId: string, key: string) => `${noteId}-k${key}`;

/** One line on how complete the tree is. */
export function coverageLine(c: Coverage): string {
  if (!c.windows) return 'No speech to check.';
  const skipped = c.skipped.reduce((a, s) => a + Math.max(1, Math.round((s.end - s.start) / c.windowSec)), 0);
  const rest = skipped ? `; ${skipped} min of greetings, ads or filler left out` : '';
  const taught = Math.max(c.covered, c.windows - skipped);
  return c.gaps.length
    ? `${c.covered} of ${taught} minutes of teaching are in the tree${rest}. Watch the minutes below: they are not in it yet.`
    : `Every minute of teaching is in the tree (${c.covered} min checked${rest}).`;
}
