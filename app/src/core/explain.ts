/**
 * Explain it in your own words: the app's core. Claude grades the explanation against the concept's rubric
 * when a server is set up; offline, a keyword rubric gives a rougher check (marked "offline check").
 */
import { aiConfigured, gradeExplanation, noteAiCall } from '@/ai/client';
import type { Concept, Lesson } from '@/content/lessons';

export interface Mark {
  start: number;
  end: number;
  wrong: boolean;
}
export interface Evaluation {
  a: number;
  c: number;
  l: number;
  got: string[];
  miss: string[];
  mis: { quote?: string; fix: string }[];
  links: string[];
  marks: Mark[];
  question: string;
  model?: string;
  gapCards: { q: string; a: string }[];
  verdict?: string;
  source: 'claude' | 'offline';
  text: string;
  words: number;
}

export const countWords = (t: string) => (t.trim().match(/\S+/g) || []).length;

export const level = (e: Pick<Evaluation, 'a' | 'c' | 'l'>) => {
  const v = (e.a + e.c + e.l) / 3;
  return v >= 4 ? 'Solid' : v >= 2.5 ? 'Getting there' : 'Shaky: reread, then retry';
};

function findAll(text: string, re: RegExp, wrong: boolean): Mark[] {
  const g = new RegExp(re.source, 'gi');
  const out: Mark[] = [];
  let m: RegExpExecArray | null;
  while ((m = g.exec(text))) {
    if (!m[0]) {
      g.lastIndex++;
      continue;
    }
    out.push({ start: m.index, end: m.index + m[0].length, wrong });
  }
  return out;
}

/** Marks that don't overlap, misconceptions first. */
export function tidy(marks: Mark[]): Mark[] {
  const sorted = [...marks].sort((x, y) => x.start - y.start || Number(y.wrong) - Number(x.wrong));
  const out: Mark[] = [];
  let p = 0;
  for (const m of sorted) if (m.start >= p) (out.push(m), (p = m.end));
  return out;
}

/** The offline rubric check, ported from the learn-anchor prototype. */
export function evaluateOffline(text: string, c: Concept, lesson: Lesson): Evaluation {
  const t = text.toLowerCase();
  const got: number[] = [];
  const miss: number[] = [];
  c.keys.forEach((k, i) => ((k.re ? k.re.test(t) : t.includes(k.k.toLowerCase())) ? got : miss).push(i));
  const mis = c.mis.filter((m) => m.re && m.re.test(t));
  const lk = lesson.links.filter((l) => l.p !== c.home && l.re.test(t)).map((l) => l.p);
  const marks = tidy([
    ...mis.flatMap((m) => findAll(text, m.re!, true)),
    ...c.keys.flatMap((k) => (k.re ? findAll(text, k.re, false) : [])),
    ...lesson.links.flatMap((l) => findAll(text, l.re, false)),
  ]);
  const first = miss.length ? c.keys[miss[0]] : null;
  return {
    a: got.length ? Math.max(1, 5 - 2 * mis.length) : mis.length ? 1 : 2,
    c: c.keys.length ? Math.round((5 * got.length) / c.keys.length) : Math.min(5, Math.round(countWords(text) / 25)),
    l: Math.min(5, Math.round((lk.length * 5) / 3)),
    got: got.map((i) => c.keys[i].k),
    miss: miss.map((i) => c.keys[i].k),
    mis: mis.map((m) => ({ fix: m.fix })),
    links: lk,
    marks,
    question: first ? `But why does it matter that ${first.k.charAt(0).toLowerCase() + first.k.slice(1)}?` : 'Can you give me one real example from India?',
    model: c.model,
    gapCards: miss.map((i) => c.keys[i].card),
    source: 'offline',
    text,
    words: countWords(text),
  };
}

/** Grade with Claude if a server is set up, else offline. Claude failures fall back to the offline check. */
export async function evaluate(text: string, c: Concept, lesson: Lesson, previous?: string): Promise<Evaluation & { aiError?: string }> {
  if (!aiConfigured()) return evaluateOffline(text, c, lesson);
  try {
    const r = await gradeExplanation({
      concept: c.t + ' (' + lesson.anchor.title + ')',
      question: c.prompt,
      keyIdeas: c.keys.map((k) => k.k),
      misconceptions: c.mis.map((m) => m.fix),
      links: lesson.links.map((l) => l.p),
      explanation: text,
      previous,
    });
    noteAiCall('explain');
    const marks = tidy([
      ...r.misconceptions.flatMap((m) => quoteMark(text, m.quote, true)),
      ...r.used.flatMap((u) => quoteMark(text, u.quote, false)),
    ]);
    return {
      a: r.accuracy,
      c: r.completeness,
      l: r.links,
      got: r.used.map((u) => u.idea),
      miss: r.missing,
      mis: r.misconceptions,
      links: [],
      marks,
      question: r.studentQuestion,
      model: r.modelExplanation,
      gapCards: r.gapCards,
      verdict: r.verdict,
      source: 'claude',
      text,
      words: countWords(text),
    };
  } catch (e) {
    return { ...evaluateOffline(text, c, lesson), aiError: e instanceof Error ? e.message : 'AI check failed' };
  }
}

function quoteMark(text: string, quote: string, wrong: boolean): Mark[] {
  if (!quote) return [];
  const i = text.toLowerCase().indexOf(quote.toLowerCase().trim());
  return i < 0 ? [] : [{ start: i, end: i + quote.trim().length, wrong }];
}
