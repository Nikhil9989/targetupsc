import { keys, load, memoryBackend, getMtimes, save, remove, setBackend, exportAll } from '@/data/kv';
import { link, listVersions, merge, newRecoveryCode, normalizeCode, open, restoreVersion, seal, snapshot, syncNow, fromB64, toB64, deriveKeys, getCfg } from '@/data/sync';

jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => require('crypto').randomBytes(n) }));

/** A fake of server/src/backup.ts: vault -> versions, newest last. */
const cloud = new Map<string, { id: string; savedAt: string; device: string; blob: string }[]>();
let n = 0;
beforeAll(() => {
  (global as any).fetch = jest.fn(async (url: string, init: { body: string; headers: Record<string, string> }) => {
    const path = url.replace(/^https?:\/\/[^/]+/, '');
    const b = JSON.parse(init.body);
    const list = cloud.get(b.vault) ?? [];
    let out: unknown;
    if (init.headers['x-app-key'] !== 'k') return { ok: false, status: 401, json: async () => ({ error: 'Wrong or missing app key' }) };
    if (path === '/v1/backup/put') {
      list.push({ id: String(++n), savedAt: b.savedAt, device: b.device, blob: b.blob });
      cloud.set(b.vault, list);
      out = { ok: true };
    } else if (path === '/v1/backup/get') {
      const v = b.id ? list.find((x) => x.id === b.id) : list[list.length - 1];
      out = v ? { found: true, ...v } : { found: false };
    } else if (path === '/v1/backup/list') out = { versions: [...list].reverse().map(({ id, savedAt, device, blob }) => ({ id, savedAt, device, bytes: blob.length })) };
    else if (path === '/v1/backup/delete') {
      cloud.delete(b.vault);
      out = { ok: true };
    }
    return { ok: true, status: 200, json: async () => out };
  });
});

const phone = () => memoryBackend({ 'ai-server': { url: 'https://s', key: 'k' } });
beforeEach(() => setBackend(phone()));

test('recovery codes are 120 bits, typed any way', () => {
  const c = newRecoveryCode();
  expect(c).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){5}[0-9A-HJKMNP-TV-Z]{4}$/);
  expect(normalizeCode(c.toLowerCase().replace(/-/g, ' '))).toBe(c.replace(/-/g, ''));
  expect(normalizeCode('O1IL' + c.slice(4))).toBe('0111' + c.replace(/-/g, '').slice(4));
  expect(normalizeCode('ABC')).toBeNull();
  expect(new Set(Array.from({ length: 50 }, newRecoveryCode)).size).toBe(50);
});

test('the same code gives the same key and vault on any phone; another code does not', async () => {
  const c = newRecoveryCode();
  const a = await deriveKeys(c);
  const b = await deriveKeys(c.toLowerCase());
  expect(a.vault).toBe(b.vault);
  expect(a.vault).toMatch(/^[0-9a-f]{64}$/);
  expect(toB64(a.key)).toBe(toB64(b.key));
  expect((await deriveKeys(newRecoveryCode())).vault).not.toBe(a.vault);
});

test('sealed backups open only with the right key and hide the content', () => {
  const key = new Uint8Array(32).fill(7);
  save('hub-deck', [{ q: 'Monsoon trigger?', a: 'Differential heating' }]);
  const blob = seal(snapshot('p'), key);
  expect(Buffer.from(fromB64(blob)).toString('latin1')).not.toContain('Monsoon');
  expect(open(blob, key).data['hub-deck']).toEqual([{ q: 'Monsoon trigger?', a: 'Differential heating' }]);
  expect(() => open(blob, new Uint8Array(32).fill(8))).toThrow('does not open');
  expect(toB64(fromB64(blob))).toBe(blob);
});

test('device-only keys never enter a backup or an export', () => {
  save('sync-cfg', { key: 'secret' });
  save('quiz-history', [1]);
  const s = snapshot('p');
  expect(Object.keys(s.data)).toEqual(['quiz-history']);
  expect(s.mtimes['sync-cfg']).toBeUndefined();
  expect(exportAll()['sync-cfg']).toBeUndefined();
  expect(exportAll()['ai-server']).toBeUndefined();
});

test('merge: the newer side wins each key, deletions carry over', () => {
  save('a', 1, 100);
  save('b', 1, 300);
  save('c', 1, 100);
  const remote = { v: 1 as const, savedAt: '', device: 'web', data: { a: 2, b: 2, d: 2 }, mtimes: { a: 200, b: 200, c: -150, d: 50 } };
  expect(merge(remote)).toBe(3);
  expect(load('a', 0)).toBe(2); // remote newer
  expect(load('b', 0)).toBe(1); // local newer
  expect(keys()).not.toContain('c'); // deleted remotely after the local change
  expect(load('d', 0)).toBe(2); // only remote
  expect(getMtimes().a).toBe(200);
});

test('first link adopts the cloud copy, so starter data cannot overwrite real progress', () => {
  save('hub-deck', ['starter'], Date.now()); // fresh install, stamped now
  save('only-here', 1);
  const remote = { v: 1 as const, savedAt: '', device: 'old phone', data: { 'hub-deck': ['two years of cards'] }, mtimes: { 'hub-deck': 1000 } };
  merge(remote, { adopt: true });
  expect(load('hub-deck', [])).toEqual(['two years of cards']);
  expect(load('only-here', 0)).toBe(1);
});

test('end to end: back up on one phone, link a new phone, sync both ways, restore an old version', async () => {
  const code = newRecoveryCode();
  save('quiz-history', ['q1']);
  save('aw-hist', ['a1']);
  expect((await link(code, 'Pixel')).restored).toBe(false);
  expect(keys()).toContain('sync-cfg');

  // New phone: fresh starter data, same code.
  setBackend(phone());
  save('quiz-history', ['starter']);
  const r = await link(code, 'New phone');
  expect(r.restored).toBe(true);
  expect(load('quiz-history', [])).toEqual(['q1']);
  expect(load('aw-hist', [])).toEqual(['a1']);
  expect(getCfg()!.device).toBe('New phone');

  // A change on the new phone reaches the cloud; an older version can be restored.
  await new Promise((res) => setTimeout(res, 5));
  save('aw-hist', ['a1', 'a2']);
  remove('quiz-history');
  await syncNow();
  const versions = await listVersions();
  expect(versions.length).toBeGreaterThanOrEqual(3);
  const firstId = versions[versions.length - 1].id;
  await restoreVersion(firstId);
  expect(load('quiz-history', [])).toEqual(['q1']);
  expect(load('aw-hist', [])).toEqual(['a1']);
});

test('a wrong app key reports clearly and leaves local data alone', async () => {
  setBackend(memoryBackend({ 'ai-server': { url: 'https://s', key: 'wrong' } }));
  save('quiz-history', ['mine']);
  await expect(link(newRecoveryCode(), 'p')).rejects.toThrow('Wrong or missing app key');
  expect(load('quiz-history', [])).toEqual(['mine']);
  expect(getCfg()).toBeNull();
});
