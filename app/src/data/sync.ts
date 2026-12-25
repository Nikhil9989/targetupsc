/**
 * Cloud backup and sync, end-to-end encrypted.
 *
 * A 24-character recovery code is the only secret. On the phone it is stretched with scrypt into
 * 64 bytes: the first half is the AES-256-GCM key, the second half (hashed) names the vault on the
 * server. The server stores only ciphertext under that opaque name, so neither Vercel nor the server
 * can read a backup, and losing the code means losing the backup.
 *
 * Sync merges key by key: every save stamps a change time (kv.ts), and the newer side wins. Each sync
 * pulls the latest cloud copy, merges it in, then uploads the merged state as a new version; the
 * server keeps the last 30 versions, so any of them can be restored.
 */
import { gcm } from '@noble/ciphers/aes.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { getRandomBytes } from 'expo-crypto';
import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate';

import { AiError, getAiServer } from '@/ai/client';

import { MTIMES, isLocal, getMtimes, keys, load, remove, save, setMtimes } from './kv';
import { PICTURES_KEY, SENT_KEY, pictureData, savePictureData, type Picture } from './pictures';

export const CFG_KEY = 'sync-cfg';
export const STATE_KEY = 'sync-state';

export interface SyncCfg {
  vault: string;
  key: string; // base64 AES key, this device only
  device: string;
  linkedAt: string;
}
export interface SyncState {
  lastAt?: string;
  lastBytes?: number;
  lastError?: string;
  lastErrorAt?: string;
  pulled?: number;
}
export interface Snapshot {
  v: 1;
  savedAt: string;
  device: string;
  data: Record<string, unknown>;
  mtimes: Record<string, number>;
}
export interface CloudVersion {
  id: string;
  savedAt: string;
  bytes: number;
  device: string;
}

/* ---------- bytes ---------- */

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function toB64(u: Uint8Array): string {
  let out = '';
  for (let i = 0; i < u.length; i += 3) {
    const n = (u[i] << 16) | ((u[i + 1] ?? 0) << 8) | (u[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < u.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < u.length ? B64[n & 63] : '=');
  }
  return out;
}
export function fromB64(s: string): Uint8Array {
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n = (B64.indexOf(clean[i]) << 18) | (B64.indexOf(clean[i + 1]) << 12) | ((B64.indexOf(clean[i + 2]) & 63) << 6) | (B64.indexOf(clean[i + 3]) & 63);
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}
const hex = (u: Uint8Array) => Array.from(u, (b) => b.toString(16).padStart(2, '0')).join('');

function random(n: number): Uint8Array {
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) return c.getRandomValues(new Uint8Array(n));
  return getRandomBytes(n);
}

/* ---------- recovery code ---------- */

/** Crockford base32: no I, L, O, U, so the code survives being written by hand. */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** 24 characters = 120 random bits, shown as six groups of four. */
export function newRecoveryCode(): string {
  const bytes = random(24);
  const chars = Array.from(bytes, (b) => CROCKFORD[b & 31]).join('');
  return chars.match(/.{4}/g)!.join('-');
}

/** Accepts the code however it was typed: any case, spaces or dashes, O for 0, I or L for 1. */
export function normalizeCode(input: string): string | null {
  const c = input
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  if (c.length !== 24 || [...c].some((ch) => !CROCKFORD.includes(ch))) return null;
  return c;
}

const SALT = strToU8('targetupsc/vault/v1');
/**
 * The code is 120 random bits, so the stretch only has to stop casual guessing, not a dictionary attack.
 * N = 2^13 takes about a second on a phone (Hermes has no JIT); the fixed salt lets every device derive
 * the same vault from the code alone. Changing these parameters orphans existing backups.
 */
const SCRYPT = { N: 2 ** 13, r: 8, p: 1, dkLen: 64 };

export async function deriveKeys(code: string, onProgress?: (p: number) => void): Promise<{ key: Uint8Array; vault: string }> {
  const norm = normalizeCode(code);
  if (!norm) throw new Error('That recovery code is not complete. It has 24 letters and numbers.');
  const out = await scryptAsync(strToU8(norm), SALT, { ...SCRYPT, onProgress, asyncTick: 25 });
  return { key: out.slice(0, 32), vault: hex(sha256(out.slice(32))) };
}

/* ---------- sealing ---------- */

const VERSION_BYTE = 1;

export function seal(snapshot: unknown, key: Uint8Array): string {
  const nonce = random(12);
  const ct = gcm(key, nonce).encrypt(gzipSync(strToU8(JSON.stringify(snapshot)), { level: 9 }));
  const out = new Uint8Array(1 + 12 + ct.length);
  out[0] = VERSION_BYTE;
  out.set(nonce, 1);
  out.set(ct, 13);
  return toB64(out);
}

export function open<T = Snapshot>(blob: string, key: Uint8Array): T {
  const raw = fromB64(blob);
  if (raw[0] !== VERSION_BYTE) throw new Error('This backup was made by a newer app version.');
  let plain: Uint8Array;
  try {
    plain = gcm(key, raw.slice(1, 13)).decrypt(raw.slice(13));
  } catch {
    throw new Error('This backup does not open with this recovery code.');
  }
  return JSON.parse(strFromU8(gunzipSync(plain))) as T;
}

/* ---------- merge ---------- */

export function snapshot(device: string): Snapshot {
  const data: Record<string, unknown> = {};
  for (const k of keys()) if (!isLocal(k)) data[k] = load(k, null);
  const m = getMtimes();
  const mt: Record<string, number> = {};
  for (const [k, t] of Object.entries(m)) if (!isLocal(k)) mt[k] = t;
  return { v: 1, savedAt: new Date().toISOString(), device, data, mtimes: mt };
}

/**
 * Brings remote changes in. A key from the cloud wins when its change time is newer than this
 * phone's (no time counts as 0). With `adopt`, the first time a phone links to an existing backup,
 * the cloud wins every key it has, so a fresh install's starter data can't overwrite two years of cards;
 * keys that exist only on this phone are kept.
 */
export function merge(remote: Snapshot, opts: { adopt?: boolean } = {}): number {
  const local = getMtimes();
  const next = { ...local };
  let pulled = 0;
  const all = new Set([...Object.keys(remote.data), ...Object.keys(remote.mtimes)]);
  for (const k of all) {
    if (isLocal(k)) continue;
    const rt = remote.mtimes[k] ?? 0;
    const lt = local[k] ?? 0;
    const remoteDeleted = rt < 0 || !(k in remote.data);
    const win = opts.adopt ? !remoteDeleted || Math.abs(rt) > Math.abs(lt) : Math.abs(rt) > Math.abs(lt);
    if (!win) continue;
    if (remoteDeleted) {
      if (keys().includes(k)) {
        remove(k, Math.abs(rt));
        pulled++;
      }
    } else {
      const before = JSON.stringify(load(k, null));
      const after = JSON.stringify(remote.data[k]);
      if (before !== after) {
        save(k, remote.data[k], Math.max(rt, 1));
        pulled++;
      }
    }
    next[k] = remote.mtimes[k] ?? (remoteDeleted ? -1 : 1);
  }
  setMtimes({ ...getMtimes(), ...next });
  return pulled;
}

/** Make this phone exactly the snapshot (restoring an older version). */
export function replaceWith(s: Snapshot) {
  const now = Date.now();
  for (const k of keys()) if (!isLocal(k) && !(k in s.data)) remove(k, now);
  for (const [k, v] of Object.entries(s.data)) if (!isLocal(k)) save(k, v, now);
}

/* ---------- server calls ---------- */

async function post<T>(path: string, body: unknown, timeoutMs = 60_000): Promise<T> {
  const { url, key } = getAiServer();
  if (!url || !key) throw new AiError('Add the app key in Settings → Claude first; backups go through the same server.');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-app-key': key }, body: JSON.stringify(body), signal: ctl.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new AiError((data as { error?: string }).error || `Server answered ${res.status}`, res.status);
    return data as T;
  } catch (e) {
    if (e instanceof AiError) throw e;
    throw new AiError(ctl.signal.aborted ? 'The server took too long.' : 'Could not reach the server. Your data is safe on this phone; it will back up next time.');
  } finally {
    clearTimeout(timer);
  }
}

type Got = { found: false } | { found: true; id: string; savedAt: string; device: string; blob: string };

export const getCfg = () => load<SyncCfg | null>(CFG_KEY, null);
export const getState = () => load<SyncState>(STATE_KEY, {});

/** Vercel accepts 4.5 MB per request; leave room for the JSON around the blob. */
export const MAX_BLOB = 4_200_000;

async function upload(cfg: SyncCfg, s: Snapshot) {
  const blob = seal(s, fromB64(cfg.key));
  if (blob.length > MAX_BLOB) throw new Error(`Backup is ${(blob.length / 1e6).toFixed(1)} MB, over the 4 MB the server takes.`);
  await post('/v1/backup/put', { vault: cfg.vault, blob, savedAt: s.savedAt, device: cfg.device });
  return blob.length;
}

/* ---------- photos: one small vault each, uploaded once ---------- */

const pictureVault = (cfg: SyncCfg, id: string) => hex(sha256(strToU8(`${cfg.vault}/picture/${id}`)));
const sent = () => load<Record<string, true>>(SENT_KEY, {});

/** Send the photos the cloud does not have yet. One that fails is tried again on the next sync. */
async function uploadPictures(cfg: SyncCfg) {
  for (const id of Object.keys(load<Record<string, Picture>>(PICTURES_KEY, {}))) {
    const data = pictureData(id);
    if (sent()[id] || !data) continue;
    await post('/v1/backup/put', { vault: pictureVault(cfg, id), blob: seal(data, fromB64(cfg.key)), savedAt: new Date().toISOString(), device: cfg.device });
    save(SENT_KEY, { ...sent(), [id]: true });
  }
}

/** Bring one photo down on a phone that only has its cards. False when the cloud does not have it. */
export async function fetchPicture(id: string): Promise<boolean> {
  const cfg = getCfg();
  if (!cfg) return false;
  const got = await post<Got>('/v1/backup/get', { vault: pictureVault(cfg, id) });
  if (!got.found) return false;
  savePictureData(id, open<string>(got.blob, fromB64(cfg.key)));
  save(SENT_KEY, { ...sent(), [id]: true });
  return true;
}

export async function deleteCloudPicture(id: string) {
  const cfg = getCfg();
  if (!cfg || !sent()[id]) return;
  await post('/v1/backup/delete', { vault: pictureVault(cfg, id) });
  const { [id]: _, ...rest } = sent();
  save(SENT_KEY, rest);
}

let running: Promise<SyncState> | null = null;

/** Pull, merge, push. Safe to call often; concurrent calls share one run. */
export function syncNow(): Promise<SyncState> {
  if (running) return running;
  running = (async () => {
    const cfg = getCfg();
    if (!cfg) throw new Error('Cloud backup is not set up.');
    try {
      const key = fromB64(cfg.key);
      const got = await post<Got>('/v1/backup/get', { vault: cfg.vault }, 90_000);
      const pulled = got.found ? merge(open(got.blob, key)) : 0;
      const bytes = await upload(cfg, snapshot(cfg.device));
      await uploadPictures(cfg).catch(() => {}); // the cards are safe already; the picture screen shows which photos are not
      const st: SyncState = { lastAt: new Date().toISOString(), lastBytes: bytes, pulled };
      save(STATE_KEY, st);
      return st;
    } catch (e) {
      const st: SyncState = { ...getState(), lastError: e instanceof Error ? e.message : String(e), lastErrorAt: new Date().toISOString() };
      save(STATE_KEY, st);
      throw e;
    }
  })().finally(() => {
    running = null;
  });
  return running;
}

/**
 * Link this phone to a recovery code. If the vault already has a backup, the cloud copy is adopted
 * (see merge); otherwise this phone's data becomes the first backup.
 */
export async function link(code: string, device: string, onProgress?: (p: number) => void): Promise<{ restored: boolean; pulled: number }> {
  const { key, vault } = await deriveKeys(code, onProgress);
  const cfg: SyncCfg = { vault, key: toB64(key), device: device.trim() || 'phone', linkedAt: new Date().toISOString() };
  const got = await post<Got>('/v1/backup/get', { vault }, 90_000);
  let pulled = 0;
  if (got.found) pulled = merge(open(got.blob, key), { adopt: true });
  save(CFG_KEY, cfg);
  const bytes = await upload(cfg, snapshot(cfg.device));
  save(STATE_KEY, { lastAt: new Date().toISOString(), lastBytes: bytes, pulled } satisfies SyncState);
  return { restored: got.found, pulled };
}

export async function listVersions(): Promise<CloudVersion[]> {
  const cfg = getCfg();
  if (!cfg) return [];
  return (await post<{ versions: CloudVersion[] }>('/v1/backup/list', { vault: cfg.vault })).versions;
}

/** Restore one version. The current state is uploaded first, so a restore can itself be undone. */
export async function restoreVersion(id: string) {
  const cfg = getCfg();
  if (!cfg) throw new Error('Cloud backup is not set up.');
  await upload(cfg, snapshot(cfg.device));
  const got = await post<Got>('/v1/backup/get', { vault: cfg.vault, id }, 90_000);
  if (!got.found) throw new Error('That version is gone.');
  replaceWith(open(got.blob, fromB64(cfg.key)));
  await upload(cfg, snapshot(cfg.device));
  save(STATE_KEY, { ...getState(), lastAt: new Date().toISOString() });
}

/** Stop backing up from this phone. With `wipe`, the cloud copies are deleted too. */
export async function unlink(wipe = false) {
  const cfg = getCfg();
  if (cfg && wipe) {
    for (const id of Object.keys(load<Record<string, Picture>>(PICTURES_KEY, {}))) await post('/v1/backup/delete', { vault: pictureVault(cfg, id) });
    await post('/v1/backup/delete', { vault: cfg.vault });
  }
  remove(SENT_KEY);
  remove(CFG_KEY);
  remove(STATE_KEY);
}

/* ---------- automatic sync ---------- */

const minutesSince = (iso?: string) => (iso ? (Date.now() - Date.parse(iso)) / 60_000 : Infinity);

/** Called on app start and whenever the app goes to the background. Quiet on failure; Settings shows the last error. */
export function autoSync(reason: 'start' | 'background') {
  if (!getCfg()) return;
  const st = getState();
  const gap = reason === 'start' ? 60 : 10;
  if (minutesSince(st.lastAt) < gap || minutesSince(st.lastErrorAt) < 5) return;
  syncNow().catch(() => {});
}

export { MTIMES };
