/**
 * Write a theme's Learn lesson with Claude on Nikhil's PC, from the app. The same steps as
 * scripts/lessons/build_lessons.py: send the syllabus map's data for the anchor plus A01 as the worked example
 * to /v1/lesson/write, turn the answer into the lesson JSON shape, check it, and keep it on the phone
 * (kv lesson-written). Learn then opens on that lesson instead of the bare outline. Nothing is invented here:
 * a lesson exists only once Claude has written it from the syllabus map, and a failed check keeps the outline.
 */
import { writeLessonAi } from '@/ai/client';
import { load, save } from '@/data/kv';

import A01 from './lessons/A01.json';
import { ANCHORS, anchor as anchorById, DEPTH_QUEUE, ncertChapter, topic, type Anchor } from './syllabus';

export const WRITTEN_KEY = 'lesson-written';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const getWritten = () => load<Record<string, any>>(WRITTEN_KEY, {});

const RUBRIC = ['Intro states the link in one line', 'Angles from two or more papers', 'One number or example', 'A way forward to end'];
const EXTRA = new Set(['PRE', 'CSAT', 'ESSAY']);

function ncertRows(a: Anchor) {
  return a.ncert_daily.map((ref, i) => {
    const n = ncertChapter(ref);
    return { cl: n.book?.class ?? '', b: n.book?.title ?? n.label, t: n.chapter, m: 25, ...(i < 3 ? { d: 1 } : {}) };
  });
}

export function depthOf(a: Anchor): [string, string] {
  const id = a.topics.find((t) => DEPTH_QUEUE.includes(t)) ?? a.topics.find((t) => topic(t)?.depth) ?? a.topics[0];
  const r = topic(id)?.rings ?? {};
  return [id, (r['2'] ?? r['1'] ?? []).join('; ')];
}

export function requestFor(a: Anchor) {
  const [depthId, depthSrc] = depthOf(a);
  return {
    anchor: { id: a.id, cluster: a.cluster, title: a.title, question: a.question, triggers: a.ca_triggers.slice(0, 12) },
    topics: a.topics.filter((t) => topic(t)).map((t) => ({ id: t, paper: topic(t)!.paper, title: topic(t)!.title, pyq: topic(t)!.pyq ?? '' })),
    stretch: [],
    ncert: ncertRows(a).slice(0, 14).map(({ cl, b, t }) => ({ cl, b, t })),
    depthId,
    depthSrc: depthSrc.slice(0, 400),
    fix: [] as string[],
    exemplar: JSON.stringify(A01),
  };
}

const rx = (re: string) => ({ re, flags: '' });

/** The server's answer → the lesson JSON (same keys as A01.json). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toStorage(a: Anchor, out: any, built = new Date().toISOString().slice(0, 10)) {
  const idx = ANCHORS.findIndex((x) => x.id === a.id);
  const nx = ANCHORS[idx + 1];
  const [depthId, depthSrc] = depthOf(a);
  const mine = new Set(a.topics);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const concept = (c: any) => ({
    id: c.id,
    t: c.t,
    home: c.home,
    prompt: c.prompt,
    topicIds: (c.topicIds ?? []).filter((t: string) => mine.has(t)),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    keys: (c.keys ?? []).map((k: any) => ({ k: k.k, re: rx(k.re), card: k.card })),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mis: (c.mis ?? []).map((m: any) => ({ re: rx(m.re), fix: m.fix })),
    model: c.model,
  });
  const di = out.di;
  return {
    meta: { src: 'claude', built, reviewed: false, via: 'app' },
    ANCHOR: {
      id: a.id,
      n: idx + 1,
      of: ANCHORS.length,
      cluster: a.cluster,
      title: a.title,
      question: a.question,
      answerQ: out.answerQ,
      ...(nx ? { next: { id: nx.id, title: nx.title, q: nx.question } } : {}),
    },
    GUESS: out.guess,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    CHAIN: out.chain.map((c: any) => (c.k ? c : { e: c.e, t: c.t, s: c.s })),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ANG: out.angles.map((x: any) => ({ p: x.p, ids: x.ids.filter((t: string) => mine.has(t)), pts: x.pts, sq: x.sq, sa: x.sa, ...(x.str?.length ? { str: x.str } : {}), ...(x.di ? { di: 1 } : {}) })),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    DI: { title: di.title, cols: di.cols, rows: di.rows.map((r: any) => [r.label, r.a, r.b]), q: di.q, a: di.a, why: di.why },
    NCERT: ncertRows(a),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    FACTS: out.facts.map((f: any, i: number) => ({ id: `n${i + 1}`, ...f })),
    DEPTH: { id: depthId, mins: 90, src: depthSrc, cps: out.depthCps },
    MAP: out.map,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    CARDS: out.cards.map((c: any, i: number) => ({ id: `m${i + 1}`, ...c })),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    LINKS: out.links.map((l: any) => ({ p: l.p, re: rx(l.re) })),
    EXPL: out.explain.map(concept),
    TEACH: concept({ ...out.teach, id: 'whole', home: 'Essay' }),
    RUB: RUBRIC,
  };
}

/** What is wrong with a written lesson, in the same terms as the build script's checks. Empty = fine. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function problems(a: Anchor, L: any): string[] {
  const p: string[] = [];
  const papers = new Set([...Object.keys(a.by_paper), ...EXTRA]);
  const allowed = new Set(a.topics);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const res: [string, string][] = [...L.EXPL, L.TEACH].flatMap((c: any) => [...c.keys.map((k: any) => [`${c.id} key`, k.re.re]), ...c.mis.map((m: any) => [`${c.id} misconception`, m.re.re])]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  L.LINKS.forEach((l: any) => res.push(['link ' + l.p, l.re.re]));
  for (const [where, src] of res) {
    if (src !== src.toLowerCase()) p.push(`${where}: regex has uppercase`);
    if (src.includes('(?<')) p.push(`${where}: lookbehind`);
    try {
      if (new RegExp(src).test('')) p.push(`${where}: regex matches empty text`);
    } catch {
      p.push(`${where}: bad regex ${src}`);
    }
  }
  for (const x of L.ANG) {
    if (!papers.has(x.p) && !x.str) p.push(`angle paper ${x.p} is not one this anchor reaches`);
    if (x.ids.some((t: string) => !allowed.has(t))) p.push(`angle ${x.p} uses topic ids outside the anchor`);
    if (!x.pts?.length) p.push(`angle ${x.p} has no points`);
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const missing = Object.keys(a.by_paper).filter((q) => !L.ANG.some((x: any) => x.p === q));
  if (missing.length) p.push('no angle for ' + missing.join(', '));
  for (const c of [...L.EXPL, L.TEACH]) {
    if (c.keys.length < 3 || c.keys.length > 7) p.push(`concept ${c.id} has ${c.keys.length} key ideas`);
    if ((c.model ?? '').split(/\s+/).length < 40) p.push(`concept ${c.id} model answer too short`);
  }
  if (L.EXPL.length < 2) p.push('fewer than 2 concepts');
  if (!(L.DI.rows.length >= 2 && L.DI.rows.length <= 6 && L.DI.a >= 0 && L.DI.a < L.DI.rows.length)) p.push('data table answer is not a row');
  for (const [k, lo, hi] of [['FACTS', 3, 8], ['CARDS', 5, 12], ['MAP', 4, 8], ['CHAIN', 3, 7], ['GUESS', 2, 4]] as const)
    if (L[k].length < lo || L[k].length > hi) p.push(`${k}: ${L[k].length} items`);
  if (L.DEPTH.cps.length !== 3) p.push('depth needs 3 checkpoints');
  if (!/words\)\s*$/.test(L.ANCHOR.answerQ)) p.push('answer question lacks a word limit');
  return p;
}

/** Write one theme's lesson on the PC. Tries twice, the second time with the first try's problems listed. */
export async function writeLesson(anchorId: string): Promise<{ ok: boolean; problems: string[] }> {
  const a = anchorById(anchorId);
  if (!a) return { ok: false, problems: ['unknown theme'] };
  const body = requestFor(a);
  let ps: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    body.fix = ps.slice(0, 20).map((x) => x.slice(0, 300));
    try {
      const L = toStorage(a, await writeLessonAi(body));
      ps = problems(a, L);
      if (!ps.length) {
        save(WRITTEN_KEY, { ...getWritten(), [a.id]: L });
        return { ok: true, problems: [] };
      }
    } catch (e) {
      ps = [e instanceof Error ? e.message : String(e)];
      if (/reach|No AI server|too long/.test(ps[0])) break;
    }
  }
  return { ok: false, problems: ps };
}
