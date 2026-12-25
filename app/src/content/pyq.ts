/**
 * The PYQ bank: real UPSC questions transcribed from the official papers (scripts/pyq/build_pyq.py).
 * Prelims answers say where they come from: UPSC's own key ("official") or worked out by Claude
 * ("claude", with a confidence) until a key is applied. Mains questions carry topic IDs and the directive.
 */
import type { AwQuestion, Kind } from './answers';
import { PAPERS } from './pyq/papers';
import type { Question } from './quiz';

export interface PyqQ {
  id: string;
  n: number;
  part?: string;
  section?: string;
  q: string;
  st?: string[];
  tail?: string;
  o?: string[];
  a?: number;
  ans?: { by: 'official' | 'claude'; confidence?: 'high' | 'medium' | 'low'; dropped?: boolean; source?: string; claudeDisagreed?: string };
  x?: string;
  t?: string[];
  marks?: number;
  words?: number;
  directive?: string;
  gist?: string;
  pages: number[];
  ocrMatch: number;
  check?: boolean;
}
export interface PyqPaper {
  id: string;
  stage: 'prelims' | 'mains';
  year: number;
  paper: string;
  exam: string;
  source: { url: string; publisher: string; note: string };
  answers: 'official' | 'claude' | 'none';
  questions: PyqQ[];
}

let papers: PyqPaper[] = PAPERS;
/** Tests swap in fixtures. */
export const setPapers = (p: PyqPaper[]) => {
  papers = p;
};
export const allPapers = () => papers;

export const PAPER_NAMES: Record<string, string> = {
  GS1: 'GS I',
  GS2: 'GS II',
  GS3: 'GS III',
  GS4: 'GS IV',
  ESSAY: 'Essay',
  PSIR1: 'PSIR I',
  PSIR2: 'PSIR II',
  STAT1: 'Statistics I',
  STAT2: 'Statistics II',
};
export const paperLabel = (p: Pick<PyqPaper, 'stage' | 'paper' | 'year'>) => `${p.stage === 'prelims' ? 'Prelims' : 'Mains'} ${p.year} · ${p.stage === 'prelims' ? 'GS I' : (PAPER_NAMES[p.paper] ?? p.paper)}`;

export const answerSource = (q: PyqQ) =>
  q.ans?.dropped ? 'UPSC dropped this question' : q.ans?.by === 'official' ? 'Answer from UPSC’s official key' : q.ans?.by === 'claude' ? `Answer worked out by Claude (${q.ans.confidence ?? 'medium'} confidence), not yet checked against UPSC’s key` : '';

export const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'];
/** UPSC numbers statements 1, 2, 3 in most papers and I, II, III in others; the closing line and the options say which. */
export const isRoman = (q: Pick<PyqQ, 'st' | 'tail' | 'o'>) => !!q.st?.length && /\bII?\b/.test([q.tail ?? '', ...(q.o ?? [])].join(' '));

export type PyqQuestion = Question & { by: 'official' | 'claude'; srcNote: string };

/** One Prelims PYQ in the quiz's format; undefined when UPSC dropped it or there is no usable answer. */
export function asQuizQuestion(p: PyqPaper, q: PyqQ): PyqQuestion | undefined {
  if (p.stage !== 'prelims' || q.a == null || q.ans?.dropped || !q.o || q.o.length !== 4) return undefined;
  return {
    id: q.id,
    src: String(p.year),
    p: 'GS',
    t: q.t ?? [],
    q: q.q,
    st: q.st,
    tail: q.tail,
    roman: isRoman(q) ? 1 : undefined,
    o: q.o,
    a: q.a,
    x: [q.x, answerSource(q)].filter(Boolean).join(' · '),
    by: q.ans?.by ?? 'claude',
    srcNote: `UPSC CSE Prelims ${p.year}, Q${q.n}`,
  };
}

/** Every usable Prelims PYQ in the bank. */
export const prelimsQuestions = (): PyqQuestion[] => papers.flatMap((p) => p.questions.map((q) => asQuizQuestion(p, q)).filter((q): q is PyqQuestion => !!q));

const KIND: Record<string, Kind> = { GS1: 'gs', GS2: 'gs', GS3: 'gs', GS4: 'eth', ESSAY: 'essay', PSIR1: 'psir', PSIR2: 'psir', STAT1: 'stat', STAT2: 'stat' };

/** A Mains PYQ as a "Write an answer" question: time from the marks (about 7 min per 10 marks, essays 60). */
export function asAnswerQuestion(id: string): AwQuestion | undefined {
  for (const p of papers) {
    if (p.stage !== 'mains') continue;
    const q = p.questions.find((x) => x.id === id);
    if (!q) continue;
    const kind = KIND[p.paper] ?? 'gs';
    const m = q.marks || (kind === 'essay' ? 125 : q.words === 250 ? 15 : 10);
    return {
      id: q.id,
      t: kind,
      p: PAPER_NAMES[p.paper] ?? p.paper,
      w: kind === 'stat' ? 0 : q.words || (kind === 'essay' ? 1100 : m >= 15 ? 250 : 150),
      m,
      min: kind === 'essay' ? 60 : Math.max(5, Math.round(m * 0.72)),
      d: q.directive || 'Discuss',
      from: `UPSC Mains ${p.year} ${PAPER_NAMES[p.paper] ?? p.paper}, Q${q.n}${q.part ? ' (' + q.part + ')' : ''}`,
      topics: q.t,
      q: q.q,
    } as AwQuestion;
  }
  return undefined;
}

/** Every PYQ on a topic, newest first, for the topic page. */
export function byTopic(topicId: string): { paper: PyqPaper; q: PyqQ }[] {
  const out: { paper: PyqPaper; q: PyqQ }[] = [];
  for (const p of papers) for (const q of p.questions) if (q.t?.includes(topicId)) out.push({ paper: p, q });
  return out.sort((a, b) => b.paper.year - a.paper.year || a.q.n - b.q.n);
}

export function stats() {
  const pre = papers.filter((p) => p.stage === 'prelims');
  const mains = papers.filter((p) => p.stage === 'mains');
  const pq = pre.flatMap((p) => p.questions);
  return {
    prelimsPapers: pre.length,
    prelimsQuestions: pq.length,
    official: pq.filter((q) => q.ans?.by === 'official').length,
    mainsPapers: mains.length,
    mainsQuestions: mains.reduce((s, p) => s + p.questions.length, 0),
    years: [...new Set(papers.map((p) => p.year))].sort((a, b) => b - a),
  };
}
