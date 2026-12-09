/** In a browser, app data lives in localStorage, under the same keys the HTML prototypes used. */
import type { Backend } from './types';

const mem = new Map<string, string>();
const ls = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export const backend: Backend = {
  get: (k) => (ls() ? ls()!.getItem(k) : mem.get(k) ?? null),
  set: (k, v) => (ls() ? ls()!.setItem(k, v) : void mem.set(k, v)),
  remove: (k) => (ls() ? ls()!.removeItem(k) : void mem.delete(k)),
  keys: () => (ls() ? Object.keys(ls()!) : [...mem.keys()]),
};
