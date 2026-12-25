/**
 * Offline-first app state. Every value is JSON under a string key, cached in memory and written
 * straight through to the device database. Keys and shapes match the HTML prototypes
 * (hub-deck, quiz-history, upsc-why, tmb-packs…) so data and logic carry over one to one.
 */
import { useCallback, useSyncExternalStore } from 'react';

import { backend as defaultBackend } from './backend';
import type { Backend } from './types';

let backend: Backend = defaultBackend;
const cache = new Map<string, unknown>();
const listeners = new Map<string, Set<() => void>>();
/** First fallback seen per key, so React snapshots stay referentially stable. */
const fallbacks = new Map<string, unknown>();
const stable = <T,>(key: string, fb: T): T => {
  if (!fallbacks.has(key)) fallbacks.set(key, fb);
  return fallbacks.get(key) as T;
};

/** Tests swap in an in-memory backend. */
export function setBackend(b: Backend) {
  backend = b;
  mtimes = null;
  cache.clear();
  fallbacks.clear();
}

export function memoryBackend(seed: Record<string, unknown> = {}): Backend {
  const m = new Map(Object.entries(seed).map(([k, v]) => [k, JSON.stringify(v)]));
  return {
    get: (k) => m.get(k) ?? null,
    set: (k, v) => void m.set(k, v),
    remove: (k) => void m.delete(k),
    keys: () => [...m.keys()],
  };
}

/* ---------- Change times, for cloud sync ---------- */

/** Per-key last-change time in ms; negative = deleted at that time. Lives on this device only. */
export const MTIMES = '__mtimes';
/** Keys that describe this device and never leave it in a backup. */
export const LOCAL_KEYS = new Set([MTIMES, 'sync-cfg', 'sync-state', 'ai-server', 'decks-cache', 'pictures-sent']);
/** Photo data stays out of the main backup (it would outgrow the upload limit); sync.ts sends each photo on its own. */
export const PICTURE_DATA = 'picture-data:';
export const isLocal = (k: string) => LOCAL_KEYS.has(k) || k.startsWith(PICTURE_DATA);
let mtimes: Record<string, number> | null = null;

export function getMtimes(): Record<string, number> {
  if (!mtimes) {
    try {
      mtimes = JSON.parse(backend.get(MTIMES) ?? '{}') ?? {};
    } catch {
      mtimes = {};
    }
  }
  return mtimes!;
}
function stamp(key: string, t: number) {
  if (isLocal(key)) return;
  const m = getMtimes();
  m[key] = t;
  try {
    backend.set(MTIMES, JSON.stringify(m));
  } catch {
    /* best effort */
  }
}
/** Set every change time at once (restore, first link of a new phone). */
export function setMtimes(m: Record<string, number>) {
  mtimes = { ...m };
  backend.set(MTIMES, JSON.stringify(mtimes));
}

export function load<T>(key: string, fallback: T): T {
  if (cache.has(key)) return (cache.get(key) as T) ?? stable(key, fallback);
  let v: T | null = null;
  try {
    const raw = backend.get(key);
    v = raw == null ? null : (JSON.parse(raw) as T);
  } catch {
    v = null;
  }
  cache.set(key, v);
  return v ?? stable(key, fallback);
}

export function save<T>(key: string, value: T, changedAt = Date.now()) {
  stamp(key, changedAt);
  cache.set(key, value);
  try {
    backend.set(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable: the value stays in memory for this session */
  }
  listeners.get(key)?.forEach((l) => l());
}

/** True when the value reached the device's storage (save() keeps going in memory when storage is full). */
export const isStored = (key: string) => {
  try {
    return backend.get(key) != null;
  } catch {
    return false;
  }
};

export function remove(key: string, changedAt = Date.now()) {
  stamp(key, -changedAt);
  cache.delete(key);
  backend.remove(key);
  listeners.get(key)?.forEach((l) => l());
}

export function keys(prefix = ''): string[] {
  return backend.keys().filter((k) => k.startsWith(prefix));
}

export function subscribe(key: string, fn: () => void) {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key)!.add(fn);
  return () => {
    listeners.get(key)!.delete(fn);
  };
}

/** React state bound to a stored key. Every screen that reads the key re-renders on change. */
export function useKV<T>(key: string, fallback: T): [T, (v: T | ((prev: T) => T)) => void] {
  const value = useSyncExternalStore(
    useCallback((fn) => subscribe(key, fn), [key]),
    () => load(key, fallback),
    () => load(key, fallback),
  );
  const set = useCallback(
    (v: T | ((prev: T) => T)) => {
      const next = typeof v === 'function' ? (v as (p: T) => T)(load(key, fallback)) : v;
      save(key, next);
    },
    // fallback is a literal at call sites; the key decides identity
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return [value, set];
}

/** Export everything (backup to a file, or move to a new phone). */
export function exportAll(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of backend.keys()) if (!isLocal(k)) out[k] = load(k, null);
  return out;
}

export function importAll(data: Record<string, unknown>) {
  for (const [k, v] of Object.entries(data)) save(k, v);
}
