/**
 * Listen mode (Nikhil, 2026-12-25): a book unit read aloud, for a commute or a walk. A unit becomes a script of
 * short lines in parts. What only works on the eye (mind map, board, drawings, practice questions) is left out, and
 * the flashcards become quick recall: the question, a pause to answer in, then the answer (testing effect).
 * Listening never marks a part done: hearing is not yet knowing, and "Got it" stays his own call.
 */
import { UNITS, unitById, type Block, type Unit } from '@/content/books';
import { load, save } from '@/data/kv';

import { PATH } from './book-plan';
import { plainText, sentences, toSpeech } from './speech';

export interface Line {
  /** Shown on the player. */
  show: string;
  /** Given to the voice. */
  say: string;
  part: number;
  /** Silence after the line, ms. */
  gap: number;
  kind?: 'part' | 'q' | 'a';
}
export interface Script {
  id: string;
  title: string;
  parts: { title: string; at: number }[];
  lines: Line[];
}
export interface Place {
  unit: string;
  line: number;
}

/** In listening order. Not here: s4 mind map, s8 board, s10 explain back, s12 practice, s13 links, s14 refresh flags. */
const HEARD: [string, string][] = [
  ['s0', 'Before you start'],
  ['s1', 'The big idea'],
  ['s2', 'Definitions'],
  ['s3', 'How it is built'],
  ['s5', 'Memory hooks'],
  ['s6', "India's system"],
  ['s7', 'Live data'],
  ['s7a', 'Then and now'],
  ['s9', 'Common confusions'],
];
export const RECALL = 'Quick recall';
/** Time to answer in before the answer is read. */
export const RECALL_MS = 5000;
const MYTH_MS = 2500;
const GAP = { line: 250, para: 550, head: 700, part: 900 };

const end = (s: string) => (/[.?!:]["”)]?$/.test(s) ? s : s + '.');

const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

/** A table row as speech: its name, then each cell under its heading. */
function rows(t: string[][]): string[] {
  const [head, ...body] = t;
  const two = head.length === 2;
  return [
    ...(two ? [end(/^(US\$|[₹$%])/.test(head[1]) ? `The figures, in ${head[1]}` : `${head[0]} and ${lower(head[1])}`)] : []),
    ...body.map((r) => {
      const cells = r.slice(1).map((c, i) => ({ h: (head[i + 1] ?? '').replace(/\s*\(.*\)/, ''), c: c.trim() })).filter((x) => x.c && !/^[-–−—]$/.test(x.c));
      if (two) return cells.length ? end(`${r[0]}: ${cells[0].c}`) : end(r[0]);
      return [end(r[0]), ...cells.map((x) => end(x.h ? `${x.h}: ${x.c}` : x.c))].join(' ');
    }),
  ];
}

const isSource = (s: string) => /^\**Sources?\b[^.]*:/.test(s);

function read(b: Block): { text: string; head?: boolean }[] {
  if (b.t === 'pre') return [{ text: 'There is a drawing here. Look at it when you are back at the screen.' }];
  if (b.t === 'table') return rows(b.rows).map((text) => ({ text }));
  if (isSource(b.s)) return [];
  return [{ text: b.t === 'h' ? end(b.s) : b.s, head: b.t === 'h' }];
}

const made = new Map<string, Script>();
export function scriptOf(u: Unit): Script {
  const old = made.get(u.id);
  if (old) return old;
  const parts: Script['parts'] = [];
  const lines: Line[] = [];
  const add = (show: string, gap: number, kind?: Line['kind']) => {
    const say = toSpeech(show);
    if (/[a-z0-9]/i.test(say)) lines.push({ show: plainText(show), say, part: parts.length - 1, gap, ...(kind ? { kind } : {}) });
  };
  const open = (title: string, intro: string) => {
    parts.push({ title, at: lines.length });
    add(intro, GAP.part, 'part');
  };
  for (const [id, title] of HEARD) {
    const s = u.sections.find((x) => x.id === id);
    const text = s?.blocks.flatMap(read) ?? [];
    if (!text.length) continue;
    open(title, parts.length ? `${title}.` : `${end(u.title)} ${title}.`);
    for (const t of text) {
      const ss = sentences(t.text);
      // A wrong belief must never be heard as a fact, so it is asked, with a moment to judge it.
      const myth = id === 's9' && /^\**["“]/.test(t.text) && ss.length > 1;
      if (myth) add(`True or false? ${ss.shift()}`, MYTH_MS, 'q');
      ss.forEach((x, i) => add(x, i < ss.length - 1 ? GAP.line : t.head ? GAP.head : GAP.para, myth && !i ? 'a' : undefined));
    }
  }
  if (u.cards.length) {
    open(RECALL, `${RECALL}. Say each answer aloud before you hear it.`);
    for (const c of u.cards) {
      add(end(c.q), RECALL_MS, 'q');
      add(end(c.a), GAP.part, 'a');
    }
  }
  const sc = { id: u.id, title: u.title, parts, lines };
  made.set(u.id, sc);
  return sc;
}

/** Seconds a stretch of lines takes at normal speed: about 150 words a minute, plus the pauses. */
export const seconds = (ls: Line[]) => ls.reduce((n, l) => n + (l.say.split(' ').length / 150) * 60 + l.gap / 1000, 0);
export const minutesOf = (u: Unit) => Math.max(1, Math.round(seconds(scriptOf(u).lines) / 60));

/** This unit and the ones after it on the book's path, so a long drive never runs dry. Scripts are made when called. */
export function playlist(unitId: string, n = 8): (() => Script)[] {
  const i = PATH.findIndex((s) => s.unit.id === unitId);
  const us = i >= 0 ? PATH.slice(i, i + n).map((s) => s.unit) : UNITS.filter((u) => u.id === unitId);
  return us.map((u) => () => scriptOf(u));
}

/** Where listening stopped. One place only: the last one. */
export const PLACE_KEY = 'listen-place';
export const RATE_KEY = 'listen-rate';
export const RATES = [0.8, 1, 1.25, 1.5, 1.75];
export const getRate = () => {
  const r = load<number>(RATE_KEY, 1);
  return RATES.includes(r) ? r : 1;
};
export function savePlace(p: Place) {
  const was = load<Place | null>(PLACE_KEY, null);
  if (was?.unit !== p.unit || was.line !== p.line) save(PLACE_KEY, p);
}
/** The line to start a unit from: where it stopped, or the top. A finished or changed script starts over. */
export function startLine(unitId: string, p: Place | null = load<Place | null>(PLACE_KEY, null)): number {
  const u = unitById(unitId);
  if (!u || p?.unit !== unitId) return 0;
  return p.line > 0 && p.line < scriptOf(u).lines.length - 1 ? p.line : 0;
}
