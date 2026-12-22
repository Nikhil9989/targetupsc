/**
 * The book decides what to study next (Nikhil, 2026-12-22): Today, the day plan, Learn and the evening quiz all
 * follow the book's path instead of the dated anchor themes. The path is stage by stage, chapter by chapter; it
 * moves when a unit is finished, never because a date passed. When the last unit is finished (or a day has no book),
 * the day plan falls back to the anchor themes.
 */
import { GROUPS, READ_KEY, sectionsIn, SUBJECTS, unitProgress, unitsForChapter, type Book, type GroupId, type ReadState, type Subject, type Unit } from '@/content/books';
import { BANK, isPyq, type Question } from '@/content/quiz';
import { load, save } from '@/data/kv';

import { markLinked } from './coverage';
import { dayNo, now } from './time';

export interface PathStep {
  unit: Unit;
  subject: Subject;
  book: Book;
  stage: number; // 1-based
  stageName: string;
  chapter: string;
  chapterTitle: string;
}

/** Every unit once, in study order: stage, then chapter in the stage's order, then the unit's place in the chapter. */
export const PATH: PathStep[] = SUBJECTS.flatMap((subject) => {
  const seen = new Set<string>();
  return subject.books.flatMap((book) =>
    book.stages.flatMap((st, i) =>
      st.chapters.flatMap((c) =>
        unitsForChapter(book, c.n)
          .filter((u) => !seen.has(u.id) && seen.add(u.id))
          .map((unit) => ({ unit, subject, book, stage: i + 1, stageName: st.name, chapter: c.n, chapterTitle: c.title })),
      ),
    ),
  );
});
export const placeOf = (unitId: string) => PATH.find((s) => s.unit.id === unitId);

/** Units touched, by day: first and last day a part was marked, and the day the unit was finished. */
export interface UnitLog {
  from: number;
  last: number;
  done?: number;
}
export const LOG_KEY = 'book-log';
export const LAST_KEY = 'book-last';
export const getRead = () => load<ReadState>(READ_KEY, {});
export const getLog = () => load<Record<string, UnitLog>>(LOG_KEY, {});

export const finished = (u: Unit, r: ReadState = getRead()) => unitProgress(u, r) >= 1;
export const finishedCount = (r: ReadState = getRead()) => PATH.filter((s) => finished(s.unit, r)).length;

/** What to study now: the unit you last had open if it is half done, else the first unfinished one on the path. */
export function nextStep(r: ReadState = getRead(), last: string | null = load<string | null>(LAST_KEY, null)): PathStep | null {
  const open = last ? placeOf(last) : undefined;
  if (open) {
    const pr = unitProgress(open.unit, r);
    if (pr > 0 && pr < 1) return open;
  }
  return PATH.find((s) => !finished(s.unit, r)) ?? null;
}

/** The unit a day belongs to: the one worked on that day (so finishing it doesn't rename the day), else the next one. */
export function stepOn(dn = dayNo()): PathStep | null {
  const touched = Object.entries(getLog())
    .filter(([, l]) => l.last === dn)
    .map(([id]) => id);
  const last = load<string | null>(LAST_KEY, null);
  const id = last && touched.includes(last) ? last : touched[touched.length - 1];
  return (id ? placeOf(id) : undefined) ?? nextStep();
}

/** The first group with a part still open; Test yourself when all are done. */
export const nextGroup = (u: Unit, r: ReadState = getRead()): GroupId => GROUPS.find((g) => sectionsIn(u, g.id).some((s) => !r[u.id]?.includes(s.id)))?.id ?? 'test';

/** Mark a part read (or not). Logs the day, and links the unit's topics on the syllabus map once it is finished. */
export function markPart(u: Unit, sectionId: string, on: boolean, ms = now()) {
  const r = getRead();
  const mine = r[u.id] ?? [];
  const next = { ...r, [u.id]: on ? [...new Set([...mine, sectionId])] : mine.filter((x) => x !== sectionId) };
  save(READ_KEY, next);
  if (!on) return;
  const dn = dayNo(ms);
  const log = getLog();
  const l = log[u.id];
  const done = finished(u, next) ? (l?.done ?? dn) : undefined;
  save(LOG_KEY, { ...log, [u.id]: { from: l?.from ?? dn, last: dn, ...(done != null ? { done } : {}) } });
  if (done != null) markLinked(u.syllabus, dn);
}

/** Units worked on between two days, for the revision rounds. */
export const unitsIn = (from: number, to: number): Unit[] =>
  Object.entries(getLog())
    .filter(([, l]) => (l.last >= from && l.last <= to) || (l.from >= from && l.from <= to) || (l.done != null && l.done >= from && l.done <= to))
    .map(([id]) => placeOf(id)?.unit)
    .filter((u): u is Unit => !!u);

/** Units finished in a week or any other span of days. */
export const finishedIn = (from: number, to: number) => Object.values(getLog()).filter((l) => l.done != null && l.done >= from && l.done <= to).length;

const plain = (s: string) => s.replace(/\*\*/g, '');
/** A unit's own Prelims questions, in the quiz bank's shape. */
export const unitQuestions = (u: Unit): Question[] =>
  u.mcqs.map((m, i) => ({ id: `book-${u.id}-q${i + 1}`, src: 'Book', p: 'GS', t: u.syllabus, q: plain(m.q), o: m.options.map(plain), a: m.answer, x: plain(m.why) }));

/** Today's set for a unit: its own questions, then real PYQs on its topics. */
export const unitSet = (u: Unit, n = 10): Question[] => [...unitQuestions(u), ...BANK.filter((q) => isPyq(q) && q.t.some((t) => u.syllabus.includes(t)))].slice(0, n);

/** Questions from every unit you have started: what the evening quiz and the wider rounds may ask. Never an unread one. */
export function startedQuestions(r: ReadState = getRead()): Question[] {
  return PATH.filter((s) => (r[s.unit.id]?.length ?? 0) > 0).flatMap((s) => unitQuestions(s.unit));
}
