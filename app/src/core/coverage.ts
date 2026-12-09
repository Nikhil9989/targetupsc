/**
 * Syllabus coverage, by real topic ID. A topic is "linked" once an anchor day touches it and "deep"
 * once the depth slot or a full topic study covers it. Empty squares are the gaps the Sunday sweep closes.
 */
import { GAP_SWEEP, PAPERS, TOPICS } from '@/content/syllabus';
import { load, save } from '@/data/kv';

import { dayNo } from './time';

export interface Cov {
  l?: number; // day first linked
  d?: number; // day studied in depth
}
export const COV_KEY = 'syl-cov';
export const getCov = () => load<Record<string, Cov>>(COV_KEY, {});

export function markLinked(topicIds: string[], today = dayNo()) {
  const cov = { ...getCov() };
  for (const id of topicIds) cov[id] = { ...cov[id], l: cov[id]?.l ?? today };
  save(COV_KEY, cov);
}

export function markDepth(topicId: string, today = dayNo()) {
  const cov = { ...getCov() };
  cov[topicId] = { l: cov[topicId]?.l ?? today, d: cov[topicId]?.d ?? today };
  save(COV_KEY, cov);
}

/** Per paper: topics, linked, deep. Mains papers and Prelims first, then the Optionals. */
export function coverageByPaper(cov = getCov(), optionals: string[] = ['PSIR', 'Statistics']) {
  const wantOpt = (id: string) => (id.startsWith('PSIR') ? optionals.includes('PSIR') : id.startsWith('STAT') ? optionals.includes('Statistics') : true);
  return PAPERS.filter((p) => wantOpt(p.id) && p.id !== 'LANG' && p.id !== 'ENG').map((p) => {
    const ts = TOPICS.filter((t) => t.paper === p.id);
    return {
      paper: p,
      total: ts.length,
      linked: ts.filter((t) => cov[t.id]?.l != null).length,
      deep: ts.filter((t) => cov[t.id]?.d != null).length,
      ids: ts.map((t) => t.id),
    };
  });
}

/** Sunday gap sweep: six untouched topics, from the papers with the least coverage. Gap-sweep-only topics first. */
export function sweepPicks(cov = getCov(), n = 6): string[] {
  const untouched = TOPICS.filter((t) => cov[t.id]?.l == null);
  if (!untouched.length) {
    return TOPICS.filter((t) => cov[t.id]?.d == null)
      .slice(0, n)
      .map((t) => t.id);
  }
  const byPaper = coverageByPaper(cov);
  const share = new Map(byPaper.map((b) => [b.paper.id, b.total ? b.linked / b.total : 1]));
  return untouched
    .sort((a, b) => Number(GAP_SWEEP.includes(b.id)) - Number(GAP_SWEEP.includes(a.id)) || (share.get(a.paper) ?? 1) - (share.get(b.paper) ?? 1))
    .slice(0, n)
    .map((t) => t.id);
}
