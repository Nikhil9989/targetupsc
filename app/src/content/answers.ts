/**
 * Mains answer writing: questions, the six-row rubric per answer type, directive words and the marks model.
 * Ported from prototype/screens/answer-writing.html. Claude reviews against the same rubric when the AI
 * server is set up; otherwise an offline check runs on typed answers.
 */
import data from './practice/aw.json';

import { caseAsQuestion, caseById } from './ethics';
import { asAnswerQuestion } from './pyq';

export type Kind = 'gs' | 'eth' | 'essay' | 'psir' | 'stat' | 'tel';
export interface AwQuestion {
  id: string;
  t: Kind;
  p: string;
  w: number; // word limit, 0 = none (Statistics)
  m: number;
  min: number;
  d: string;
  today?: number;
  from?: string;
  topics?: string[];
  te?: boolean;
  q: string;
  dk: string[];
  pts: [string, string[]][];
  wf: string[];
  mock: number[];
}
export const QUESTIONS = data.QS as unknown as AwQuestion[];
export const RUBRIC = data.RUB as unknown as Record<Kind, [string, string][]>;
export const ALL_ROWS = data.ALLRUB as string[];
export const KINDS = data.TY as unknown as Record<Kind, { n: string }>;
export const DIRECTIVES = data.DIR as Record<string, string>;
export const GROUPS = data.GROUPS as { n: string; s: string; ts: Kind[] }[];
export const todaysQuestion = () => QUESTIONS.find((q) => q.today) ?? QUESTIONS[0];
export const question = (id: string) => {
  const c = id.startsWith('eth-') ? caseById(id.slice(4)) : undefined;
  return QUESTIONS.find((q) => q.id === id) ?? (c ? caseAsQuestion(c) : undefined) ?? asAnswerQuestion(id);
};

/** Full rubric = 7 of 10: Mains rarely gives more, and toppers average about 5. Rounded to half marks. */
export const marks = (r: number[], max: number) => Math.round((r.reduce((a, b) => a + b, 0) / 12) * max * 0.7 * 2) / 2;
export const countWords = (s: string) => (s.trim().match(/\S+/g) ?? []).length;

/** One rewrite line per rubric row, per answer type, shown when a row is not full. */
export const TRY: Record<Kind, string[]> = {
  gs: ['Open with the verdict: “Largely true, but less than before.”', '“About half of India’s net sown area is still rainfed (Agriculture Census).”', 'Two headings: “Still true” and “Less true”, two points each.', 'Name one: CPI food weight ≈ 46%; PMKSY; Economic Survey.', '“Expand micro-irrigation (PMKSY), widen PMFBY, use IMD extended forecasts.”', 'Cut the second example in your longest paragraph.'],
  eth: ['Answer the parts in the order asked.', 'List them in one line each: who, and what they lose.', '“Impartiality vs political pressure; right to life (Art. 21).”', 'Three options, one line of merit and flaw each.', '“I will route by need, cholera villages first, and record the MLA’s request.”', 'Keep each option to one line.'],
  essay: ['Paraphrase the topic in your own words in paragraph two.', 'Start with a village well, a treaty or a dam.', 'Run the PESTLE check before you write.', 'One Indian story and one from abroad.', 'Return to your opening image in the last line.', 'Link every paragraph to the one before it.'],
  psir: ['Say your view in the first two lines.', 'Place the thinker in one line: who, when, which school.', 'Quote one line, then a supporting and an opposing thinker.', 'One Indian case, one from abroad.', 'A critique, then a balanced verdict.', 'Trim theory you can’t link to the question.'],
  stat: ['State the model and assumptions before the first equation.', 'Number each step.', 'Box the final answer.', 'One line: what λ̂ means for the data.', 'Leave margins; draw a line between parts.', 'Move on at time; come back if left.'],
  tel: ['Re-read the task line before you start.', 'Check verb endings against the subject.', 'Use the plainest correct word.', 'One idea per paragraph.', 'Read the source again, line by line, against yours.', 'Count lines, not words: about 10 words a line.'],
};

const has = (t: string, ks: string[]) => ks.filter((k) => t.includes(k.toLowerCase())).length;

/** Offline check of a typed answer: keyword and shape heuristics on the six rows. A rough guide only. */
export function offlineReview(q: AwQuestion, raw: string, overSeconds: number) {
  const t = raw.toLowerCase();
  const n = countWords(raw);
  const T = q.w || n;
  const paras = raw.split(/\n\s*\n/).filter((x) => x.trim());
  const first = raw.split(/[.!?।]/)[0] ?? '';
  const tail = t.slice(Math.floor(t.length * 0.7));
  const covered = q.pts.map((p) => has(t, p[1]) > 0);
  const cv = covered.filter(Boolean).length;
  const nums = (raw.match(/\d/g) ?? []).length;
  const named = has(t, ['scheme', 'report', 'survey', 'act', 'article', 'committee', 'index', 'pmksy', 'pmfby', 'rbi', 'cpi', 'gdp', 'e.g.', 'for example']);
  const r = q.te
    ? [n > 3 ? 2 : 0, 1, 1, paras.length > 1 || n < 60 ? 2 : 1, cv >= q.pts.length - 1 ? 2 : cv ? 1 : 0, n >= T * 0.7 && n <= T * 1.4 ? 2 : 1]
    : [
        has(t, q.dk) >= 2 ? 2 : has(t, q.dk) ? 1 : 0,
        !first.trim() ? 0 : countWords(first) <= 30 && (/\d/.test(first) || has(first.toLowerCase(), [...q.pts.flatMap((p) => p[1]), '“', '"', 'called', 'defined', 'means'])) ? 2 : 1,
        cv >= Math.min(4, q.pts.length - 1) ? 2 : cv >= 2 ? 1 : 0,
        nums + named * 2 >= 6 ? 2 : nums + named >= 2 ? 1 : 0,
        has(tail, q.wf.filter((k) => !['should', 'need', 'must', 'will', 'thus', 'hence', 'therefore'].includes(k))) && has(tail, ['way forward', 'should', 'need', 'must', 'will'])
          ? 2
          : has(tail, [...q.wf, 'way forward', 'should', 'need', 'must', 'thus', 'hence', 'so '])
            ? 1
            : 0,
        (!q.w || (n >= T * 0.9 && n <= T * 1.1)) && overSeconds <= 30 ? 2 : !q.w || (n >= T * 0.75 && n <= T * 1.3) ? 1 : 0,
      ];
  return { r, covered, words: n };
}

export interface AwRecord {
  day: number;
  id: string;
  t: Kind;
  r: number[];
  s10: number; // rubric marks scaled to 10
  g?: number; // own guess, scaled to 10
  ai?: boolean;
  self?: boolean; // marked by you on the six rows (no reviewer ran)
}
export const AW_KEY = 'aw-hist';
/** Older entries (the Learn screen's closing answer) have no rubric; keep only reviewed ones. */
export const reviewed = (h: unknown[]): AwRecord[] => (h as AwRecord[]).filter((x) => Array.isArray(x?.r) && typeof x.s10 === 'number');
