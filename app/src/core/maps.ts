/**
 * Maps practice logic: the projection used by the outline maps, distances, and the three kinds of question.
 * - find: a name, you tap where it is (recall, the hardest and most useful);
 * - name: a marked spot or highlighted river, four names to pick from (recognition, a warm-up);
 * - order: four places, put them north to south or west to east (how Prelims asks it).
 * Weakest first: each place keeps a small tally, and misses come back sooner.
 */
import india from '@/content/maps/india.json';
import { PLACES, SETS, type MapSet, type Place } from '@/content/maps/places';
import world from '@/content/maps/world.json';
import { load, save } from '@/data/kv';

export interface Proj {
  lon0: number;
  lon1: number;
  lat0: number;
  lat1: number;
  s: number;
  k: number;
  w: number;
  h: number;
}
export const INDIA = india as { src: string; proj: Proj; india: string; others: { name: string; d: string }[]; rivers: { id: string; name: string; d: string; pts: [number, number][] }[] };
export const WORLD = world as { src: string; proj: Proj; land: { name: string; d: string; ind: boolean }[] };
export const RIVERS = INDIA.rivers;

export const toXY = (p: Proj, lat: number, lon: number) => ({ x: (lon - p.lon0) * p.s * p.k, y: (p.lat1 - lat) * p.s });
export const toLatLon = (p: Proj, x: number, y: number) => ({ lat: p.lat1 - y / p.s, lon: p.lon0 + x / (p.s * p.k) });

export function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371;
  const r = (d: number) => (d * Math.PI) / 180;
  const dl = r(b.lat - a.lat);
  const dn = r(b.lon - a.lon);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dn / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const kmToRiver = (at: { lat: number; lon: number }, river: { pts: [number, number][] }) => Math.min(...river.pts.map(([lon, lat]) => km(at, { lat, lon })));

export type Topic = MapSet | 'rivers';
export const SET_ORDER: Topic[] = ['rivers', 'passes', 'peaks', 'parks', 'wetlands', 'ports', 'coast', 'harappan', 'heritage', 'straits', 'news'];
export type Q =
  | { kind: 'find'; id: string; name: string; set: Topic }
  | { kind: 'name'; id: string; set: Topic; options: string[]; answer: number }
  | { kind: 'order'; set: Topic; ids: string[]; dir: 'ns' | 'we' };

export const STATS_KEY = 'map-stats';
type Stats = Record<string, { n: number; ok: number; last: number }>;
export const getStats = () => load<Stats>(STATS_KEY, {});
export function record(id: string, ok: boolean, at = Date.now()) {
  const s = getStats();
  const x = s[id] ?? { n: 0, ok: 0, last: 0 };
  save(STATS_KEY, { ...s, [id]: { n: x.n + 1, ok: x.ok + (ok ? 1 : 0), last: at } });
}

export const placesOf = (set: Topic): { id: string; name: string; lat?: number; lon?: number }[] =>
  set === 'rivers' ? RIVERS.map((r) => ({ id: 'river-' + r.id, name: r.name })) : PLACES.filter((p) => p.set === set);
export const place = (id: string): Place | undefined => PLACES.find((p) => p.id === id);
export const river = (id: string) => RIVERS.find((r) => 'river-' + r.id === id);
export const mapOf = (set: Topic) => SETS[set].map;

/** Weakest and least-seen first, with a little shuffle so sessions differ. */
function pick<T extends { id: string }>(xs: T[], n: number, rnd: () => number): T[] {
  const s = getStats();
  const score = (id: string) => {
    const x = s[id];
    return x ? x.ok / x.n + Math.min(x.n, 5) * 0.05 : -0.5;
  };
  return [...xs]
    .map((x) => ({ x, k: score(x.id) + rnd() * 0.35 }))
    .sort((a, b) => a.k - b.k)
    .slice(0, n)
    .map((y) => y.x);
}

function shuffle<T>(xs: T[], rnd: () => number) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A round of ten: mostly find, some name, and one or two ordering questions. */
export function round(set: Topic, rnd: () => number = Math.random, n = 10): Q[] {
  const pool = placesOf(set);
  const chosen = pick(pool, Math.min(n, pool.length), rnd);
  const qs: Q[] = chosen.map((p, i) => {
    if (i % 3 === 2 && pool.length >= 4) {
      const others = shuffle(pool.filter((x) => x.id !== p.id), rnd).slice(0, 3);
      const options = shuffle([p, ...others], rnd);
      return { kind: 'name', id: p.id, set, options: options.map((o) => o.name), answer: options.indexOf(p) };
    }
    return { kind: 'find', id: p.id, name: p.name, set };
  });
  if (set !== 'rivers' && pool.length >= 4) {
    const four = shuffle(pool, rnd).slice(0, 4);
    qs.splice(Math.min(4, qs.length), 0, { kind: 'order', set, ids: four.map((x) => x.id), dir: rnd() < 0.5 ? 'ns' : 'we' });
  }
  return qs;
}

/** The right order for an ordering question. */
export function ordered(ids: string[], dir: 'ns' | 'we') {
  return [...ids].sort((a, b) => (dir === 'ns' ? place(b)!.lat - place(a)!.lat : place(a)!.lon - place(b)!.lon));
}

/** Judge a tap for a find question: right, close (within three times the allowance) or off. */
export function judge(id: string, at: { lat: number; lon: number }) {
  const rv = river(id);
  const p = place(id);
  const d = rv ? kmToRiver(at, rv) : km(at, p!);
  const r = rv ? 35 : p!.r;
  return { km: Math.round(d), verdict: d <= r ? 'right' : d <= r * 3 ? 'close' : 'off' } as const;
}

/** A place counts as known after two right answers at 70% or better. */
export function mastery(set: Topic, stats: Stats = getStats()) {
  const pool = placesOf(set);
  const known = pool.filter((p) => {
    const s = stats[p.id];
    return s && s.ok >= 2 && s.ok / s.n >= 0.7;
  }).length;
  return { known, total: pool.length };
}

