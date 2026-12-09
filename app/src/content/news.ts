/**
 * Current affairs: today's five stories and the month compilation. Live stories come from the server's
 * /v1/news (a Claude web search, cached per day); offline the app shows the prototype's real stories of
 * 4 to 8 Dec 2026, labelled as a sample.
 */
import type { NewsStory } from '@/ai/client';
import data from './practice/news.json';

export interface Story {
  id: string;
  date: string;
  src?: string;
  url?: string;
  h: string;
  papers: string[];
  topics: string[];
  anchors: string[];
  facts: ([string, string] | string)[];
  stat?: string;
  card: { q: string; a: string };
  mains?: { q: string; m: string; angles: [string, string][] };
}
export const SAMPLE_TODAY = data.TODAY as unknown as Story[];
export const MONTHS = data.MONTHS as unknown as { k: string; n: string; sofar?: boolean; items: Story[] }[];
export const DIMS = data.DIMS as string[];
export const PAPER_NAME: Record<string, string> = { PRE: 'Prelims', GS1: 'GS I', GS2: 'GS II', GS3: 'GS III', GS4: 'GS IV', PSIR: 'PSIR', STAT: 'Statistics' };

/** Topic ID → the paper chips used here: GS3.ECO.06 → GS3, PSIR2.A.13 → PSIR, STAT1.PRB.01 → STAT. */
export const paperKey = (topicId: string) => {
  const p = topicId.split('.')[0];
  return p.startsWith('PSIR') ? 'PSIR' : p.startsWith('STAT') ? 'STAT' : p;
};

/** A live story from the server, in the screen's shape. */
export function fromLive(s: NewsStory, i: number, date: string, anchorOf: (topicId: string) => string[]): Story {
  const topics = s.topicIds.slice(0, 3);
  return {
    id: `live-${date}-${i}`,
    date,
    src: s.source,
    url: s.url,
    h: s.title,
    papers: [...new Set([s.paper.toUpperCase(), ...topics.map(paperKey)])].filter((p) => p in PAPER_NAME),
    topics,
    anchors: [...new Set(topics.flatMap(anchorOf))].slice(0, 3),
    facts: [s.what, `Prelims: ${s.prelimsFact}`],
    stat: s.why,
    card: s.card,
    mains: { q: s.mainsQuestion, m: '10 marks · 150 words', angles: [] },
  };
}

export const monthItems = (m: number, today: Story[]) => {
  const M = MONTHS[m];
  return [...M.items, ...(M.sofar ? today : [])].sort((a, b) => (a.date < b.date ? -1 : 1));
};
