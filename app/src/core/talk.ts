/**
 * Learning by talking: what the teacher is given and what a talk leaves behind. The talk itself is kept on the
 * phone (tutor-<unit or topic id>), so it carries on days later. A turn can finish a part of the unit, make a
 * revision card from a mix-up, and leave a line in the teacher's memory, which every later talk starts from.
 */
import { AiError, noteAiCall, teach, tutor, type TeachRequest, type TeachTurn } from '@/ai/client';
import { unitById, unitsForTopic, type Block, type Unit } from '@/content/books';
import { ncertChapter, topic } from '@/content/syllabus';
import { load, save } from '@/data/kv';

import { getRead, markPart } from './book-plan';
import { addCard, deckPaperOfTopic } from './deck';
import { getProfile } from './profile';
import { now } from './time';

export interface TalkTurn {
  role: 'user' | 'assistant';
  /** The teacher's separate messages are parted by a blank line. */
  content: string;
  at?: number;
  figure?: string;
  /** Titles of the unit's parts this turn finished. */
  done?: string[];
  card?: boolean;
}
export interface Figure {
  id: string;
  title: string;
  block: Block;
}
export interface Subject {
  id: string;
  title: string;
  unit?: Unit;
  topics: string[];
}

export const talkKey = (id: string) => 'tutor-' + id;
export const MEMORY_KEY = 'teacher-memory';
export const STYLE_KEY = 'tutor-profile';
export interface Style {
  level: string;
  analogies: string;
}
export const DEFAULT_STYLE: Style = { level: 'Class 10', analogies: 'Daily life' };
const KEEP_TURNS = 300;
const KEEP_MEMORY = 40;
const SEND_TURNS = 60;

export const getTalk = (id: string) => load<TalkTurn[]>(talkKey(id), []);
const saveTalk = (id: string, t: TalkTurn[]) => save(talkKey(id), t.slice(-KEEP_TURNS));
export const says = (t: TalkTurn) => t.content.split(/\n\s*\n/).filter((x) => x.trim());

export function subjectOf(id: string): Subject | undefined {
  const unit = unitById(id);
  if (unit) return { id, title: unit.title, unit, topics: unit.syllabus };
  const t = topic(id);
  // A topic the book already covers is taught from that unit's checked notes.
  return t ? { id, title: t.title, unit: unitsForTopic(id)[0], topics: [id] } : undefined;
}

/** The unit's drawings and small tables: what the teacher can put on the board. Ids hold as long as the unit's text does. */
export function figuresOf(u?: Unit): Figure[] {
  const out: Figure[] = [];
  for (const s of u?.sections ?? []) {
    if (s.group === 'test' || s.special) continue;
    let title = '';
    for (const b of s.blocks) {
      if (b.t === 'h' || b.t === 'p') title = b.s;
      else if (b.t === 'pre' || (b.t === 'table' && b.rows.length <= 7)) out.push({ id: `f${out.length + 1}`, title: (title || s.title).replace(/\*\*/g, '').slice(0, 160), block: b });
    }
  }
  return out;
}

/** The parts a talk can finish: the ones that hold ideas. Drawings, cards and questions stay on the unit page. */
export const talkParts = (u?: Unit) => (u?.sections ?? []).filter((s) => (s.group === 'learn' || s.group === 'deeper') && !s.special && !/^(Links to other|Refresh)/.test(s.title));

const blockText = (b: Block) => (b.t === 'table' ? b.rows.map((r) => r.join(' | ')).join('\n') : b.t === 'li' ? '- ' + b.s : b.s);
export function notesOf(s: Subject): string {
  const u = s.unit;
  if (!u) {
    const t = topic(s.id);
    if (!t) return '';
    const read = [...t.ncert.map((r) => ncertChapter(r).chapter), ...Object.values(t.rings).flat()];
    return [`Syllabus topic: ${t.title}`, read.length ? 'Standard reading for it:\n' + read.map((r) => '- ' + r).join('\n') : ''].filter(Boolean).join('\n\n');
  }
  const figs = new Map(figuresOf(u).map((f) => [f.block, f.id]));
  const body = u.sections
    .filter((x) => x.group !== 'test' && !/^Refresh/.test(x.title))
    .map((x) => `## ${x.title}\n` + x.blocks.filter((b) => !(b.t !== 'table' && /^Sources/.test(b.s))).map((b) => (figs.has(b) ? `[figure ${figs.get(b)}]\n` : '') + blockText(b)).join('\n'));
  const check = u.explain.map((e) => `- ${e.prompt}\n  A full answer has: ${e.keys.join('; ')}`).join('\n');
  return [`Facts checked on ${u.checked}`, ...body, check ? `## What a student who has understood can explain\n${check}` : ''].filter(Boolean).join('\n\n');
}

const HOUR = 3_600_000;
/** What the teacher is told when the student opens the talk; null when it is simply the student's turn to speak. */
export function opening(turns: TalkTurn[], ms = now()): string | null {
  const last = turns[turns.length - 1];
  if (!last) return '(The student has just sat down to learn this and has said nothing yet. You speak first: something small and concrete that pulls them in.)';
  if (last.role === 'user' || !last.at) return null;
  const h = (ms - last.at) / HOUR;
  if (h < 6) return null;
  const ago = h < 36 ? 'after a break of some hours' : `after ${Math.round(h / 24)} days`;
  return `(The student is back ${ago}. You speak first: pick up where you two left off, and lightly bring back one earlier idea so they recall it themselves.)`;
}

export function request(s: Subject, turns: TalkTurn[], direction?: string | null): TeachRequest {
  const read = s.unit ? (getRead()[s.unit.id] ?? []) : [];
  const style = { ...DEFAULT_STYLE, ...load<Partial<Style>>(STYLE_KEY, {}) };
  const pr = getProfile();
  return {
    title: s.title.slice(0, 300),
    notes: notesOf(s).slice(0, 90_000),
    parts: talkParts(s.unit)
      .filter((x) => !read.includes(x.id))
      .map((x) => ({ id: x.id, title: x.title.slice(0, 200) })),
    figures: figuresOf(s.unit).slice(0, 40).map(({ id, title }) => ({ id, title })),
    student: { name: pr.name.slice(0, 60), about: `Preparing for UPSC ${pr.target}. Start explanations at ${style.level} level. Examples from ${style.analogies.toLowerCase()} usually work.` },
    memory: load<string[]>(MEMORY_KEY, []),
    history: [...turns.slice(-SEND_TURNS).map(({ role, content }) => ({ role, content: content.slice(0, 8000) })), ...(direction ? [{ role: 'user' as const, content: direction }] : [])],
  };
}

/** A PC server from before /v1/teach still has the tutor route: same notes and manner, without cards, parts or memory. */
async function olderServer(r: TeachRequest): Promise<TeachTurn> {
  const manner = `You are my teacher and we are talking, not writing. In "reply" say only your next turn of the talk: one to three short sentences, plain speech, no lists or headings, starting from what I just said. Ask at most one question, and not every time; put it in "reply". If I am stuck, explain instead of asking again. A message in (round brackets) describes the scene. Leave "steps" empty. ${r.student.about}`;
  const notes = r.notes.match(/[\s\S]{1,7900}/g) ?? [];
  const last = r.history[r.history.length - 1].content.slice(0, 4000);
  const x = await tutor({
    topic: r.title,
    message: last,
    history: [{ role: 'user', content: manner }, ...notes.slice(0, 8).map((n) => ({ role: 'user' as const, content: 'Checked notes to teach from:\n' + n })), ...r.history.slice(0, -1).slice(-20)],
  });
  return { say: says({ role: 'assistant', content: x.reply }), figure: '', understood: [], cards: [], remember: '' };
}

export async function nextTurn(s: Subject, turns: TalkTurn[], direction?: string | null): Promise<TeachTurn> {
  const r = request(s, turns, direction);
  noteAiCall('teach');
  try {
    return await teach(r);
  } catch (e) {
    if (e instanceof AiError && e.status === 404) return olderServer(r);
    throw e;
  }
}

/** The student's words join the talk at once, before any reply. */
export const say = (s: Subject, content: string) => saveTalk(s.id, [...getTalk(s.id), { role: 'user', content, at: now() }]);

/** The teacher's turn joins the talk, and what came out of it goes where the rest of the app looks for it. */
export function keep(s: Subject, t: TeachTurn): TalkTurn {
  const u = s.unit;
  const at = now();
  const read = u ? (getRead()[u.id] ?? []) : [];
  const parts = talkParts(u).filter((x) => t.understood.includes(x.id) && !read.includes(x.id));
  parts.forEach((x) => markPart(u!, x.id, true));
  const c = t.cards[0];
  const card = !!c && addCard({ id: `talk-${s.id}-${at}`, q: c.q, a: c.a, src: 'explain', paper: deckPaperOfTopic(s.topics[0]), topics: s.topics, from: { source: 'Talk, ' + s.title } });
  if (t.remember) save(MEMORY_KEY, [...load<string[]>(MEMORY_KEY, []).filter((m) => m !== t.remember), t.remember].slice(-KEEP_MEMORY));
  const turn: TalkTurn = {
    role: 'assistant',
    content: t.say.join('\n\n'),
    at,
    ...(t.figure ? { figure: t.figure } : {}),
    ...(parts.length ? { done: parts.map((x) => x.title.replace(/\s*\(.*\)\s*$/, '')) } : {}),
    ...(card ? { card: true } : {}),
  };
  saveTalk(s.id, [...getTalk(s.id), turn]);
  return turn;
}
