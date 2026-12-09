/** All dates are India time (Asia/Kolkata, UTC+5:30), as in the prototypes. */
export const IST = 330 * 60000;
export const DAY = 86400000;

let clock: () => number = () => Date.now();
/** Tests pin the clock. */
export function setClock(fn: () => number) {
  clock = fn;
}
export const now = () => clock();

/** UTC time of a moment given as India date and time. */
export const at = (y: number, m: number, d: number, h = 0, mi = 0) => Date.UTC(y, m - 1, d, h, mi) - IST;

/** Whole India days since 1 Jan 1970: the unit every card's due date uses (hub-deck). */
export const dayNo = (ms = now()) => Math.floor((ms + IST) / DAY);
export const istDate = (ms = now()) => new Date(ms + IST);

/** Day key used in stored keys, e.g. hub-plan-2026-12-9 (no zero padding, as the prototypes wrote it). */
export function dkey(ms = now()) {
  const d = istDate(ms);
  return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
}

/** ISO date (YYYY-MM-DD) in India time. */
export const isoDay = (ms = now()) => istDate(ms).toISOString().slice(0, 10);
export const dayNoOfIso = (iso: string) => Math.floor(Date.parse(iso + 'T00:00:00Z') / DAY);

/** Minutes since India midnight. */
export function nowMinutes(ms = now()) {
  const d = istDate(ms);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export const hm = (t: string) => {
  const [a, b] = t.split(':').map(Number);
  return a * 60 + b;
};
export const fromMinutes = (m: number) =>
  `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

const fmtCache = new Map<string, Intl.DateTimeFormat>();
export function fmt(ms: number, o: Intl.DateTimeFormatOptions) {
  const k = JSON.stringify(o);
  if (!fmtCache.has(k)) fmtCache.set(k, new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...o }));
  return fmtCache.get(k)!.format(new Date(ms));
}

export const plural = (n: number, w: string) => `${n.toLocaleString('en-IN')} ${w}${n === 1 ? '' : 's'}`;

export function greeting(ms = now()) {
  const h = istDate(ms).getUTCHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
