/**
 * Current affairs: today's five stories and the month compilation. Live stories come from the server's
 * /v1/news (a Claude web search, cached per day) and are kept under ca-live-<dkey>. There is no sample set:
 * until the first fetch the screen says how the day's five fill in, and the month compilation is built
 * only from the days you actually fetched.
 */
import type { NewsStory } from '@/ai/client';
import { keys, load } from '@/data/kv';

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

export interface NewsMonth {
  k: string; // YYYY-MM
  n: string; // "December 2026"
  sofar: boolean;
  items: Story[];
}
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Every day's five you fetched, oldest first, without repeats. */
export function liveArchive(): Story[] {
  const seen = new Set<string>();
  return keys('ca-live-')
    .sort() // the earliest day a story came in keeps it
    .flatMap((k) => load<Story[] | null>(k, null) ?? [])
    .filter((s) => s && !seen.has(s.id) && seen.add(s.id))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));
}

/** Month compilations from your own fetched days only; the current month is marked "so far". */
export function newsMonths(archive: Story[], todayIso: string): NewsMonth[] {
  const by = new Map<string, Story[]>();
  for (const s of archive) {
    const k = s.date.slice(0, 7);
    by.set(k, [...(by.get(k) ?? []), s]);
  }
  return [...by.keys()].sort().map((k) => ({ k, n: `${MONTH_NAMES[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`, sofar: k === todayIso.slice(0, 7), items: by.get(k)! }));
}

/** The most recent day you fetched, for screens that need one story (light day). */
export function latestStories(): Story[] {
  const a = liveArchive();
  const last = a[a.length - 1]?.date;
  return last ? a.filter((s) => s.date === last) : [];
}
