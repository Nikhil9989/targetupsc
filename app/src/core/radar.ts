/**
 * Syllabus gap radar: how well your material covers each syllabus topic, from everything on this phone (Studio's
 * master topic trees, lecture and PDF packs, news notes with or without a concept tree, Studio lessons).
 *   none     no source has taught it yet
 *   thin     a source touches it, but only in passing, or only news (no lecture, book, NCERT or lesson for the static
 *            part), or fewer than THIN_POINTS points in all
 *   covered  otherwise
 * SAME RULES AS STUDIO (teachmebetter src/modules/mastertree/radar.ts); keep the two in step. This side also counts
 * articles mapped on the phone, which Studio never sees.
 * The Sunday gap sweep takes topics with no source first, then thin ones (sweepFor).
 */
import { getLessonPacks } from '@/content/lesson-packs';
import { getPacks, readable } from '@/content/packs';
import { getNotes, type NewsNote } from '@/content/reading';
import { GAP_SWEEP, PAPERS, TOPICS } from '@/content/syllabus';
import { getTrees, pointCount, type SourceKind, type TopicTree } from '@/content/topic-trees';
import { load, save } from '@/data/kv';

import { getCov, type Cov } from './coverage';

export const THIN_POINTS = 8;
export const TEACHING: SourceKind[] = ['lecture', 'video', 'document', 'ncert', 'lesson'];
export type RadarState = 'none' | 'thin' | 'covered';

export function radarState(x: { kinds: SourceKind[]; points: number; briefOnly: boolean }): { state: RadarState; reasons: string[] } {
  if (!x.kinds.length) return { state: 'none', reasons: ['No source yet'] };
  const reasons: string[] = [];
  if (x.briefOnly) reasons.push('Only mentioned in passing');
  if (!x.kinds.some((k) => TEACHING.includes(k))) reasons.push('Only news so far: no lecture, book or NCERT');
  if (x.points < THIN_POINTS) reasons.push(`Only ${x.points} point${x.points === 1 ? '' : 's'} so far`);
  return { state: reasons.length ? 'thin' : 'covered', reasons };
}

/** One source's share of a topic: what kind, how many points, whether only in passing. */
interface Share {
  key: string;
  kind: SourceKind;
  title: string;
  points: number;
  brief: boolean;
}

export interface RadarRow {
  id: string;
  paper: string;
  state: RadarState;
  reasons: string[];
  sources: Share[];
  points: number;
  conflicts: number;
  tree: TopicTree | null;
}

const isNcert = (title: string) => /\bncert\b/i.test(title) || /\bclass\s*(vi|vii|viii|ix|x|xi|xii|[6-9]|1[0-2])\b/i.test(title);
const noteKind = (n: NewsNote): SourceKind => (n.kind === 'lecture' ? 'lecture' : n.kind === 'video' ? 'video' : 'article');

/** A note's share of each topic it teaches. A concept tree counts the main concepts tagged with the topic and what is under them. */
function noteShares(n: NewsNote, add: (topic: string, s: Share) => void) {
  const base = { key: `note:${n.id}`, kind: noteKind(n), title: n.title };
  const tree = n.tree;
  if (tree?.nodes.length) {
    const mains = tree.nodes.filter((x) => !x.parent);
    const topics = new Set([...n.topics, ...mains.flatMap((m) => m.topics)]);
    const untagged = mains.every((m) => !m.topics.length);
    for (const t of topics) {
      const keep = new Set(mains.filter((m) => m.topics.includes(t) || (untagged && n.topics.includes(t))).map((m) => m.id));
      if (!keep.size) continue;
      let points = 0,
        all = 0,
        brief = 0;
      for (const x of tree.nodes) {
        if (!(keep.has(x.id) || keep.has(x.parent))) continue;
        keep.add(x.id);
        points += x.pts.length;
        all++;
        if (x.brief) brief++;
      }
      add(t, { ...base, points, brief: all > 0 && brief === all });
    }
    return;
  }
  const m = n.map;
  const points = m ? m.keyFacts.length + m.keyTerms.length + m.staticConcept.explain.split(/(?<=[.!?])\s+/).filter(Boolean).length : 0;
  for (const t of new Set([...n.topics, ...(m?.mapping.map((x) => x.topicId).filter(Boolean) ?? [])])) add(t, { ...base, points, brief: false });
}

/** Every topic's sources and radar state. */
export function radarAll(): Map<string, RadarRow> {
  const shares = new Map<string, Share[]>();
  const add = (topic: string, s: Share) => {
    const xs = shares.get(topic) ?? [];
    if (!xs.some((x) => x.key === s.key)) shares.set(topic, [...xs, s]);
  };
  const notes = Object.values(getNotes());
  const treed = new Set(notes.filter((n) => n.tree?.nodes.length && n.lectureId).map((n) => n.lectureId!));
  for (const n of notes) noteShares(n, add);
  for (const p of Object.values(getPacks()).filter(readable)) {
    if (treed.has(p.sourceId)) continue; // read from the lecture's tree instead
    const kind: SourceKind = p.kind === 'document' ? (isNcert(p.title) ? 'ncert' : 'document') : 'lecture';
    const byTopic = new Map<string, number>();
    for (const s of p.sections) {
      const n = (s.keyIdeas?.length ?? 0) + (s.bullets?.length ?? 0) + (s.terms?.length ?? 0);
      for (const t of s.topics) byTopic.set(t.id, (byTopic.get(t.id) ?? 0) + n);
    }
    for (const [t, points] of byTopic) add(t, { key: `pack:${p.sourceId}`, kind, title: p.title, points, brief: false });
  }
  for (const l of Object.values(getLessonPacks())) {
    const byTopic = new Map<string, number>();
    for (const c of [...(l.explain ?? []), ...(l.teach ? [l.teach] : [])]) for (const t of c.topicIds ?? []) byTopic.set(t, (byTopic.get(t) ?? 0) + (c.keys?.length ?? 0));
    for (const c of l.cards ?? []) for (const t of c.topics ?? []) byTopic.set(t, (byTopic.get(t) ?? 0) + 1);
    for (const [t, points] of byTopic) add(t, { key: `lesson:${l.anchorId}`, kind: 'lesson', title: `Lesson · ${l.title}`, points, brief: false });
  }
  const trees = getTrees();
  const out = new Map<string, RadarRow>();
  for (const tp of TOPICS) {
    const tree = trees[tp.id] ?? null;
    const own = shares.get(tp.id) ?? [];
    // Sources the master tree has that this phone has not (yet) synced on their own.
    const extra: Share[] = (tree?.sources ?? [])
      .map((s) => ({ key: s.noteId ? `note:${s.noteId}` : s.sourceId ? `pack:${s.sourceId}` : `lesson:${s.anchorId}`, kind: s.kind, title: s.title, points: 0, brief: false }))
      .filter((s) => !own.some((o) => o.key === s.key));
    const sources = [...own, ...extra];
    const points = Math.max(tree ? pointCount(tree) : 0, own.reduce((a, s) => a + s.points, 0));
    const briefOnly = sources.length > 0 && (tree ? tree.nodes.length > 0 && tree.nodes.every((n) => n.brief) && !own.some((s) => !s.brief) : own.every((s) => s.brief));
    const r = radarState({ kinds: sources.map((s) => s.kind), points, briefOnly });
    out.set(tp.id, { id: tp.id, paper: tp.paper, ...r, sources, points, conflicts: tree?.conflicts.length ?? 0, tree });
  }
  return out;
}

/** Per paper: how many topics are covered, thin, or have no source. */
export function radarByPaper(rows = radarAll(), optionals: string[] = ['PSIR', 'Statistics']) {
  const wantOpt = (id: string) => (id.startsWith('PSIR') ? optionals.includes('PSIR') : id.startsWith('STAT') ? optionals.includes('Statistics') : true);
  return PAPERS.filter((p) => wantOpt(p.id)).map((p) => {
    const rs = TOPICS.filter((t) => t.paper === p.id).map((t) => rows.get(t.id)!);
    return { paper: p, total: rs.length, none: rs.filter((r) => r.state === 'none').length, thin: rs.filter((r) => r.state === 'thin').length, covered: rs.filter((r) => r.state === 'covered').length };
  }).filter((x) => x.total);
}

/**
 * The Sunday gap sweep's six topics: no source first, then thin; within each, topics no theme has reached yet first,
 * then the plan's gap-sweep list, then the papers least covered. Covered topics come last (not yet studied first).
 */
export function sweepRank(cov: Record<string, Cov> = getCov(), rows = radarAll(), n = 6): string[] {
  const tier = (id: string) => {
    const st = rows.get(id)?.state ?? 'none';
    const touched = cov[id]?.l != null;
    if (st === 'covered') return touched ? (cov[id]?.d != null ? 9 : 5) : 4;
    return (st === 'none' ? 0 : 2) + (touched ? 1 : 0);
  };
  const share = new Map<string, number>();
  for (const p of PAPERS) {
    const ts = TOPICS.filter((t) => t.paper === p.id);
    share.set(p.id, ts.length ? ts.filter((t) => cov[t.id]?.l != null).length / ts.length : 1);
  }
  return TOPICS.filter((t) => tier(t.id) < 9)
    .sort((a, b) => tier(a.id) - tier(b.id) || Number(GAP_SWEEP.includes(b.id)) - Number(GAP_SWEEP.includes(a.id)) || (share.get(a.paper) ?? 1) - (share.get(b.paper) ?? 1))
    .slice(0, n)
    .map((t) => t.id);
}

export const SWEEP_KEY = 'sweep-picks';
/** A Sunday's picks, worked out once (the evening before, or on the day) and kept, so Saturday's prep and Sunday agree. */
export function sweepFor(iso: string, n = 6): string[] {
  const all = load<Record<string, string[]>>(SWEEP_KEY, {});
  if (all[iso]?.length) return all[iso];
  const picks = sweepRank(getCov(), radarAll(), n);
  const keep = Object.fromEntries(Object.entries(all).sort(([a], [b]) => a.localeCompare(b)).slice(-7));
  save(SWEEP_KEY, { ...keep, [iso]: picks });
  return picks;
}
