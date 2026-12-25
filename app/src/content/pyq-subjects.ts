/**
 * The past-paper bank by subject. A question belongs to one subject, that of its first (main) syllabus topic,
 * so the counts add up to the paper. Its other topics still find it on their own pages.
 */
import { allPapers, type PyqPaper, type PyqQ } from './pyq';

export type Stage = PyqPaper['stage'];
export interface Subject {
  id: string;
  name: string;
  /** Syllabus sections it covers: "GS1.MOD", or a whole paper such as "PSIR1". */
  in: string[];
  /** An optional paper: listed after the common subjects, whose counts it would dwarf. */
  optional?: true;
}

export const SUBJECTS: Subject[] = [
  { id: 'history', name: 'History', in: ['PRE.AHM', 'GS1.MOD', 'GS1.POST', 'GS1.WH'] },
  { id: 'culture', name: 'Art and culture', in: ['GS1.ART'] },
  { id: 'geography', name: 'Geography', in: ['GS1.GEO'] },
  { id: 'society', name: 'Society', in: ['GS1.SOC'] },
  { id: 'polity', name: 'Polity', in: ['GS2.CON', 'GS2.STR'] },
  { id: 'governance', name: 'Governance', in: ['GS2.GOV'] },
  { id: 'ir', name: 'World affairs', in: ['GS2.IR'] },
  { id: 'economy', name: 'Economy', in: ['GS3.ECO'] },
  { id: 'agriculture', name: 'Agriculture', in: ['GS3.AGR'] },
  { id: 'environment', name: 'Environment', in: ['PRE.ENV', 'GS3.ENV'] },
  { id: 'science', name: 'Science and tech', in: ['PRE.SCI', 'GS3.SCI'] },
  { id: 'disaster', name: 'Disasters', in: ['GS3.DM'] },
  { id: 'security', name: 'Security', in: ['GS3.SEC'] },
  { id: 'current', name: 'Current affairs', in: ['PRE.CUR'] },
  { id: 'ethics', name: 'Ethics', in: ['GS4'] },
  { id: 'essay', name: 'Essay', in: ['ESSAY'] },
  { id: 'psir', name: 'PSIR', in: ['PSIR1', 'PSIR2'], optional: true },
  { id: 'statistics', name: 'Statistics', in: ['STAT1', 'STAT2'], optional: true },
];
export const subject = (id: string) => SUBJECTS.find((s) => s.id === id);

export function subjectOf(topicId: string | undefined): Subject | undefined {
  if (!topicId) return undefined;
  const [paper, section] = topicId.split('.');
  return SUBJECTS.find((s) => s.in.includes(paper) || s.in.includes(`${paper}.${section}`));
}

export interface Hit {
  paper: PyqPaper;
  q: PyqQ;
}
/** A subject's questions at one stage, newest first, in paper order. */
export function inSubject(id: string, stage: Stage): Hit[] {
  return allPapers()
    .filter((p) => p.stage === stage)
    .flatMap((paper) => paper.questions.filter((q) => subjectOf(q.t?.[0])?.id === id).map((q) => ({ paper, q })))
    .sort((a, b) => b.paper.year - a.paper.year || a.paper.paper.localeCompare(b.paper.paper) || a.q.n - b.q.n);
}

export interface Breakup {
  years: number[]; // oldest first
  rows: { subject: Subject; total: number; byYear: number[] }[]; // most asked first, optionals last
  max: number; // the fullest cell outside the optionals, for the tint
}
/** Questions per subject per year at one stage. */
export function breakup(stage: Stage): Breakup {
  const papers = allPapers().filter((p) => p.stage === stage);
  const years = [...new Set(papers.map((p) => p.year))].sort((a, b) => a - b);
  const count: Record<string, number[]> = {};
  for (const p of papers)
    for (const q of p.questions) {
      const s = subjectOf(q.t?.[0]);
      if (s) (count[s.id] ??= years.map(() => 0))[years.indexOf(p.year)]++;
    }
  const rows = SUBJECTS.filter((s) => count[s.id])
    .map((s) => ({ subject: s, byYear: count[s.id], total: count[s.id].reduce((a, b) => a + b, 0) }))
    .sort((a, b) => Number(!!a.subject.optional) - Number(!!b.subject.optional) || b.total - a.total);
  return { years, rows, max: Math.max(1, ...rows.filter((r) => !r.subject.optional).flatMap((r) => r.byYear)) };
}

/** Main topics of a set of questions, most asked first. */
export function topicCounts(hits: Hit[]): { id: string; n: number }[] {
  const n: Record<string, number> = {};
  for (const { q } of hits) if (q.t?.[0]) n[q.t[0]] = (n[q.t[0]] ?? 0) + 1;
  return Object.entries(n)
    .map(([id, k]) => ({ id, n: k }))
    .sort((a, b) => b.n - a.n || a.id.localeCompare(b.id));
}
