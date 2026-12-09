/**
 * Content packs from TeachMeBetter Studio (the desktop lecture engine), contract in contracts/teachmebetter.
 * The engine owns content, the app owns progress. A reader must check the contract's major version.
 */
import { load, save } from '@/data/kv';
import { addCard, deckPaperOfTopic, getDeck } from '@/core/deck';
import { dayNo } from '@/core/time';

export const PACK_MAJOR = 1;

export interface PackCard {
  key: string;
  front: string;
  back: string;
  topics: string[];
  at?: number;
  kind?: string;
}
export interface PackSection {
  id: string;
  title: string;
  topics: { id: string; conf: number }[];
  summary?: string;
  keyIdeas?: string[];
  bullets?: { text: string; at?: number; kind?: string }[];
  terms?: { term: string; meaning: string; at?: number }[];
  at?: { start: number; end: number } | { page: number } | Record<string, number>;
}
export interface Pack {
  contract: string;
  sourceId: string;
  kind: 'lecture' | 'document';
  title: string;
  source?: { platform?: string; url?: string; file?: string };
  durationSec?: number;
  pages?: number;
  syllabusVersion?: string;
  rev?: number;
  sections: PackSection[];
  cards: PackCard[];
  removed?: string[];
}

export const majorOf = (v: string) => +String(v).split('.')[0];
export const readable = (p: Pack) => majorOf(p.contract) === PACK_MAJOR;

/** Light structural check before a pack is stored. Returns a reason when it can't be used. */
export function checkPack(p: unknown): string | null {
  const x = p as Partial<Pack>;
  if (!x || typeof x !== 'object') return 'not an object';
  if (typeof x.contract !== 'string') return 'no contract version';
  if (majorOf(x.contract) !== PACK_MAJOR) return `contract ${x.contract} needs a newer app (this app reads ${PACK_MAJOR}.x)`;
  if (typeof x.sourceId !== 'string' || !x.sourceId) return 'no sourceId';
  if (!Array.isArray(x.sections) || !Array.isArray(x.cards)) return 'sections or cards missing';
  return null;
}

export const getPacks = () => load<Record<string, Pack>>('tmb-packs', {});
export function storePack(p: Pack) {
  const packs = getPacks();
  const old = packs[p.sourceId];
  if (old && (old.rev ?? 0) > (p.rev ?? 0)) return false;
  save('tmb-packs', { ...packs, [p.sourceId]: p });
  return true;
}

interface InboxState {
  kept: string[];
  skipped: string[];
}
export const getInbox = () => load<InboxState>('tmb-inbox', { kept: [], skipped: [] });

/** Lecture cards waiting in the inbox: not kept, not skipped, not already in the deck. */
export function pendingCards(): (PackCard & { pack: Pack })[] {
  const inbox = getInbox();
  const deck = getDeck();
  return Object.values(getPacks())
    .filter(readable)
    .flatMap((p) => p.cards.map((c) => ({ ...c, pack: p })))
    .filter((c) => !inbox.kept.includes(c.key) && !inbox.skipped.includes(c.key) && !deck.some((d) => d.key === c.key));
}

export function keepCard(c: PackCard & { pack: Pack }, today = dayNo()) {
  addCard(
    {
      id: 'tmb-' + c.key,
      key: c.key,
      src: 'lecture',
      paper: deckPaperOfTopic(c.topics[0]),
      sj: 'Lecture · ' + c.pack.title,
      q: c.front,
      a: c.back,
      topics: c.topics,
      from: { source: c.pack.sourceId, at: c.at },
    },
    today,
  );
  const ib = getInbox();
  save('tmb-inbox', { ...ib, kept: [...ib.kept, c.key] });
}

export function skipCard(key: string) {
  const ib = getInbox();
  save('tmb-inbox', { ...ib, skipped: [...ib.skipped, key] });
}

/** Sections from all packs tagged with a topic (topic page "From your lectures"). */
export function sectionsForTopic(topicId: string) {
  return Object.values(getPacks())
    .filter(readable)
    .flatMap((p) => p.sections.filter((s) => s.topics.some((t) => t.id === topicId)).map((s) => ({ pack: p, section: s })));
}
