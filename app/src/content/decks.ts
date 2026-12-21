import { useEffect, useMemo } from 'react';

import bundled from './generated/decks.json';
import { useKV } from '@/data/kv';

/**
 * Slide decks made in NotebookLM from the book units, turned into one image per slide by scripts/build_decks.py.
 * The list and the images are read from GitHub, so a deck pushed there shows up without a new APK; the copy
 * bundled at build time and the last list fetched (kept on the phone) cover offline use. Images are cached on disk
 * by expo-image once seen.
 */
export interface Deck {
  id: string;
  subject: string;
  /** The unit the deck teaches, or null for a chapter's big-picture deck. */
  unit: string | null;
  chapter: number;
  label: string;
  title: string;
  slides: number;
  w: number;
  h: number;
  /** Content hash: changes when the deck is replaced, so cached images refresh. */
  v: string;
  made: string;
}

/** EXPO_PUBLIC_DECKS_BASE points a local build at another copy (for example the website served on this machine). */
export const DECKS_BASE = process.env.EXPO_PUBLIC_DECKS_BASE ?? 'https://raw.githubusercontent.com/Nikhil9989/targetupsc/master/website/';
const KEY = 'decks-cache';
const BUNDLED = (bundled as unknown as { decks: Deck[] }).decks;

export const slideUrl = (d: Deck, i: number) => `${DECKS_BASE}decks/${d.subject}/${d.id}/${String(i + 1).padStart(2, '0')}.webp?v=${d.v}`;
export const deckName = (d: Deck) => (d.label ? `${d.title} (${d.label})` : d.title);

let inflight: Promise<Deck[] | null> | null = null;
let fetchedAt = 0;
/** One fetch per 10 minutes, shared by every screen that asks. */
function fetchDecks(): Promise<Deck[] | null> {
  if (inflight && Date.now() - fetchedAt < 10 * 60_000) return inflight;
  fetchedAt = Date.now();
  if (typeof fetch !== 'function') return Promise.resolve(null);
  inflight = fetch(`${DECKS_BASE}data/decks.json`, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((m: { decks?: Deck[] } | null) => (Array.isArray(m?.decks) ? m.decks : null))
    .catch(() => null);
  return inflight;
}

/** Every deck: the fetched list if there is one, else the bundled one. */
export function useDecks(): Deck[] {
  const [cached, setCached] = useKV<Deck[] | null>(KEY, null);
  useEffect(() => {
    let live = true;
    fetchDecks().then((ds) => {
      if (live && ds) setCached(ds);
    });
    return () => {
      live = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return cached ?? BUNDLED;
}

export function useDecksWhere(test: (d: Deck) => boolean, deps: unknown[]): Deck[] {
  const all = useDecks();
  return useMemo(() => all.filter(test), [all, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
}
