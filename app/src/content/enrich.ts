/**
 * The teacher's layer from TeachMeBetter Studio (contract 1.6.0+, contracts/teachmebetter/upsc-enrich-pack.schema.json):
 * for one anchor theme, what a good teacher adds on top of Nikhil's own notes. Nuances ("yes, and actually..."),
 * corrections, the latest official data, how the topic evolved, links to other topics and likely questions.
 *
 * Studio researches every factual point on the web and keeps only source links the search really returned. A point
 * it could not back is `verified: false`: shown apart, never as a card. His own material is never changed; a point that
 * builds on it quotes the claim.
 */
import { load } from '@/data/kv';

import { majorOf, PACK_MAJOR } from './packs';

export const ENRICH_KEY = 'tmb-enrich';

export type EnrichKind = 'nuance' | 'correction' | 'latest' | 'history' | 'link' | 'question';
export interface EnrichItem {
  id: string;
  kind: EnrichKind;
  topicIds: string[];
  head: string;
  body: string[];
  claim: { text: string; ref: string } | null;
  asOf: string | null;
  timeline: { when: string; what: string }[];
  links: string[];
  why: string;
  sources: { title: string; url: string; publisher: string }[];
  verified: boolean;
  card: { id: string; q: string; a: string } | null;
}
export interface EnrichPack {
  contract: string;
  kind: 'enrich';
  anchorId: string;
  title: string;
  syllabusVersion: string;
  rev: number;
  updatedAt: string;
  researchedOn: string;
  builtFrom: { sourceId: string; section: string; title: string }[];
  searches: number;
  items: EnrichItem[];
}

/** Sentence-case labels, in the order a teacher would go: fix what you have, then add to it. */
export const KIND_LABEL: Record<EnrichKind, string> = {
  correction: 'Correction',
  nuance: 'And actually',
  latest: 'Latest data',
  history: 'How it evolved',
  link: 'Connects to',
  question: 'Could be asked',
};
const ORDER: EnrichKind[] = ['correction', 'nuance', 'latest', 'history', 'link', 'question'];

export const getEnrich = () => load<Record<string, EnrichPack>>(ENRICH_KEY, {});

/** Light check before a teacher's layer is stored. Returns a reason when it can't be used. */
export function checkEnrich(x: unknown): string | null {
  const e = x as Partial<EnrichPack>;
  if (!e || typeof e !== 'object') return 'not an object';
  if (typeof e.contract !== 'string' || majorOf(e.contract) !== PACK_MAJOR) return `contract ${e.contract} is not readable here (this app reads ${PACK_MAJOR}.x)`;
  if (e.kind !== 'enrich' || typeof e.anchorId !== 'string' || typeof e.researchedOn !== 'string') return "not a teacher's layer";
  if (!Array.isArray(e.items) || e.items.some((i) => !i || typeof i.head !== 'string' || !Array.isArray(i.topicIds) || !Array.isArray(i.sources))) return 'points missing';
  return null;
}

const rank = (i: EnrichItem) => ORDER.indexOf(i.kind);
const sorted = (xs: EnrichItem[]) => [...xs].sort((a, b) => rank(a) - rank(b));

/** Checked points on any of these topics, corrections first. Unchecked ones are left out (see unverified). */
export function teacherPoints(e: EnrichPack | undefined, topicIds?: string[]): EnrichItem[] {
  if (!e) return [];
  const want = topicIds ? new Set(topicIds) : null;
  return sorted(e.items.filter((i) => i.verified && (!want || i.topicIds.some((t) => want.has(t)))));
}

export const unverified = (e: EnrichPack | undefined) => (e ? e.items.filter((i) => !i.verified) : []);

/** Every checked point on one topic, from every theme's layer (a topic can sit in more than one theme). */
export function teacherPointsForTopic(topicId: string, all = getEnrich()): { anchorId: string; researchedOn: string; item: EnrichItem }[] {
  return Object.values(all).flatMap((e) => teacherPoints(e, [topicId]).map((item) => ({ anchorId: e.anchorId, researchedOn: e.researchedOn, item })));
}

/** Cards a teacher's layer offers: checked points only. */
export const teacherCards = (e: EnrichPack | undefined) => teacherPoints(e).flatMap((i) => (i.card ? [{ ...i.card, topics: i.topicIds }] : []));

/** "researched 12 days ago": the latest data ages, so the age is always shown. */
export function researchedAgo(day: string, todayKey: string): string {
  const d = Math.round((Date.parse(todayKey) - Date.parse(day)) / 86_400_000);
  if (!Number.isFinite(d) || d <= 0) return 'researched today';
  if (d === 1) return 'researched yesterday';
  if (d < 60) return `researched ${d} days ago`;
  return `researched ${Math.round(d / 30)} months ago`;
}

/** Publisher shown on a source: its own name when Studio gave one, else the site. */
export function publisher(s: { publisher: string; url: string }): string {
  if (s.publisher) return s.publisher;
  const m = s.url.match(/^https?:\/\/(?:www\.)?([^/]+)/);
  return m ? m[1] : s.url;
}
