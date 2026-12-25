/**
 * The voice of listen mode. On the phone a native media service (modules/narrator) reads on its own with the screen
 * off; in a browser the page's speech synthesis does, while the tab is open. Both take the same script and report
 * the same state, so the player screen doesn't know which one it has.
 */
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

import { getRate, playlist, RATE_KEY, savePlace, scriptOf, startLine, type Place, type Script } from '@/core/listen';
import { unitById } from '@/content/books';

import { save } from './kv';

export interface Now {
  status: 'idle' | 'loading' | 'playing' | 'paused' | 'done';
  unit: string | null;
  line: number;
  /** voice: no usable English voice on this device. sound: the voice's files won't play. */
  error: 'voice' | 'sound' | null;
}
type Command = 'play' | 'pause' | 'next' | 'prev' | 'stop';
interface Engine {
  start(scripts: Script[], unit: string, line: number, rate: number): void;
  append(scripts: Script[]): void;
  command(c: Command): void;
  seek(line: number): void;
  setRate(r: number): void;
  openVoiceSettings?(): void;
}

let now: Now = { status: 'idle', unit: null, line: 0, error: null };
const subs = new Set<() => void>();
function set(n: Partial<Now>) {
  now = { ...now, ...n };
  if (now.unit && now.status !== 'idle') savePlace({ unit: now.unit, line: now.line });
  subs.forEach((f) => f());
}

/* ---------- Phone ---------- */

interface Native {
  start(json: string): void;
  append(json: string): void;
  command(c: string): void;
  seek(line: number): void;
  setRate(r: number): void;
  state(): Now;
  lastPlace(): Place | null;
  openVoiceSettings(): void;
  addListener(e: 'change', f: (n: Now) => void): { remove(): void };
}
const pack = (ss: Script[]) => ss.map((s) => ({ id: s.id, title: s.title, parts: s.parts, lines: s.lines.map((l) => [l.say, l.gap]) }));

function phone(): Engine | null {
  const m = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('Narrator') : null;
  if (!m) return null;
  const take = (n: Now) => set({ status: n.status, unit: n.unit ?? null, line: n.line, error: n.error ?? null });
  m.addListener('change', take);
  const last = m.lastPlace();
  if (last && unitById(last.unit)) savePlace({ unit: last.unit, line: last.line });
  // The service moves on while this side sleeps: catch up on coming back.
  AppState.addEventListener('change', (s) => s === 'active' && take(m.state()));
  const live = m.state();
  if (live.status !== 'idle') take(live);
  return {
    start: (ss, unit, line, rate) => m.start(JSON.stringify({ rate, unit, line, units: pack(ss) })),
    append: (ss) => m.append(JSON.stringify({ units: pack(ss) })),
    command: (c) => m.command(c),
    seek: (l) => m.seek(l),
    setRate: (r) => m.setRate(r),
    openVoiceSettings: () => m.openVoiceSettings(),
  };
}

/* ---------- Browser ---------- */

function browser(): Engine | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.speechSynthesis) return null;
  const synth = window.speechSynthesis;
  let list: Script[] = [];
  let u = 0;
  let l = 0;
  let rate = 1;
  let gen = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const halt = () => {
    gen++;
    clearTimeout(timer);
    synth.cancel();
  };
  const say = () => {
    halt();
    const mine = gen;
    const line = list[u].lines[l];
    const x = new SpeechSynthesisUtterance(line.say);
    const voices = synth.getVoices();
    const v = ['en-IN', 'en-GB', 'en-US'].map((g) => voices.find((y) => y.lang.replace('_', '-') === g)).find(Boolean);
    if (v) x.voice = v;
    x.lang = v?.lang ?? 'en-IN';
    x.rate = rate;
    x.onend = () => {
      if (mine === gen) timer = setTimeout(() => mine === gen && forward(), line.gap);
    };
    x.onerror = (e) => {
      if (mine === gen && e.error !== 'canceled' && e.error !== 'interrupted') set({ status: 'idle', error: 'voice' });
    };
    synth.speak(x);
    set({ status: 'playing', unit: list[u].id, line: l, error: null });
  };
  const forward = () => {
    if (l + 1 < list[u].lines.length) l++;
    else if (u + 1 < list.length) {
      u++;
      l = 0;
    } else return set({ status: 'done' });
    say();
  };
  const move = (nu: number, nl: number) => {
    u = nu;
    l = nl;
    if (now.status === 'paused') set({ unit: list[u].id, line: l });
    else say();
  };
  const part = (d: 1 | -1) => {
    const ps = list[u].parts;
    const i = ps.findLastIndex((x) => x.at <= l);
    if (d > 0) {
      if (ps[i + 1]) move(u, ps[i + 1].at);
      else if (list[u + 1]) move(u + 1, 0);
    } else move(u, l - ps[i].at > 1 ? ps[i].at : (ps[i - 1]?.at ?? 0));
  };
  return {
    start(ss, unit, line, r) {
      list = ss;
      u = Math.max(0, ss.findIndex((s) => s.id === unit));
      l = line;
      rate = r;
      say();
    },
    append: (ss) => void (list = [...list, ...ss.filter((s) => !list.some((x) => x.id === s.id))]),
    command(c) {
      if (!list.length) return;
      if (c === 'play') say();
      else if (c === 'next') part(1);
      else if (c === 'prev') part(-1);
      else {
        halt();
        set({ status: c === 'stop' ? 'idle' : 'paused' });
      }
    },
    seek: (n) => list.length && move(u, n),
    setRate(r) {
      rate = r;
      if (now.status === 'playing') say(); // a browser voice can't change speed mid-sentence, so the line starts again
    },
  };
}

/* ---------- What screens use ---------- */

let engine: Engine | null | undefined;
const get = () => {
  if (engine === undefined) {
    try {
      engine = phone() ?? browser();
    } catch {
      engine = null;
    }
  }
  return engine;
};
/** Tests put a fake voice in. */
export function setEngine(e: Engine | null | undefined) {
  engine = e;
  now = { status: 'idle', unit: null, line: 0, error: null };
}
export const report = set;

/** False where nothing can speak: the button isn't shown there. */
export const canListen = () => !!get();
/** Connects to a unit still being read from before the app's screen was closed. Called once at start. */
export const wakeNarrator = () => void get();

export function useNow(): Now {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
    () => now,
    () => now,
  );
}


export const isLive = (n: Now) => n.status === 'loading' || n.status === 'playing' || n.status === 'paused';

/** Read a unit aloud from where it stopped (or a given line), then the units after it. */
export function listenTo(unitId: string, line?: number) {
  const e = get();
  const u = unitById(unitId);
  if (!e || !u) return;
  if (isLive(now) && now.unit === unitId) {
    if (line != null) e.seek(line);
    if (now.status === 'paused') e.command('play');
    return;
  }
  const at = line ?? startLine(unitId);
  e.start([scriptOf(u)], unitId, at, getRate());
  if (now.unit !== unitId || !isLive(now)) set({ status: 'loading', unit: unitId, line: at, error: null });
  // The units that follow are written one at a time, so the first word is never kept waiting.
  const mine = ++starts;
  playlist(unitId).forEach((next, i) => {
    if (i) setTimeout(() => mine === starts && e.append([next()]), i * 120);
  });
}
let starts = 0;

export const pause = () => get()?.command('pause');
export const nextPart = () => get()?.command('next');
export const seek = (line: number) => get()?.seek(line);
export const openVoiceSettings = () => get()?.openVoiceSettings?.();
export const hasVoiceSettings = () => !!get()?.openVoiceSettings;
export function setRate(r: number) {
  save(RATE_KEY, r);
  get()?.setRate(r);
}
