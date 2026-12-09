import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';

process.env.APP_KEY = 'test-key';
const { handler } = await import('../index.js');
const { KEEP, memoryStore, newId, parseId, setStore } = await import('../backup.js');
setStore(memoryStore());

const vault = 'ab'.repeat(32);
async function post(base: string, path: string, body: unknown) {
  const r = await fetch(base + path, { method: 'POST', headers: { 'x-app-key': 'test-key' }, body: JSON.stringify(body) });
  return { status: r.status, data: (await r.json()) as any };
}
async function withServer(fn: (base: string) => Promise<void>) {
  const s = createServer(handler);
  await new Promise<void>((r) => s.listen(0, r));
  try {
    await fn(`http://127.0.0.1:${(s.address() as { port: number }).port}`);
  } finally {
    s.close();
  }
}

test('version ids carry time and device and sort by time', () => {
  const a = newId('2026-12-09T08:00:00.000Z', 'Pixel 8');
  const v = parseId(a)!;
  assert.equal(v.savedAt, '2026-12-09T08:00:00.000Z');
  assert.equal(v.device, 'pixel-8');
  assert.ok(newId('2026-12-10T08:00:00.000Z', 'x') > a);
  assert.equal(parseId('../../etc'), null);
});

test('put, list, get latest and a named version', async () => {
  await withServer(async (base) => {
    assert.equal((await post(base, '/v1/backup/get', { vault })).data.found, false);
    const one = await post(base, '/v1/backup/put', { vault, blob: 'QUFBQUFBQUFBQUFBQUFBQQ==', savedAt: '2026-12-09T08:00:00.000Z', device: 'phone' });
    assert.equal(one.status, 200);
    await post(base, '/v1/backup/put', { vault, blob: 'QkJCQkJCQkJCQkJCQkJCQg==', savedAt: '2026-12-09T09:00:00.000Z', device: 'web' });
    const list = await post(base, '/v1/backup/list', { vault });
    assert.deepEqual(list.data.versions.map((v: any) => v.device), ['web', 'phone']);
    const latest = await post(base, '/v1/backup/get', { vault });
    assert.equal(latest.data.blob, 'QkJCQkJCQkJCQkJCQkJCQg==');
    const first = await post(base, '/v1/backup/get', { vault, id: one.data.id });
    assert.equal(first.data.blob, 'QUFBQUFBQUFBQUFBQUFBQQ==');
  });
});

test(`keeps the newest ${KEEP} versions`, async () => {
  await withServer(async (base) => {
    const v2 = 'cd'.repeat(32);
    for (let i = 0; i < KEEP + 3; i++) {
      const at = new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString();
      await post(base, '/v1/backup/put', { vault: v2, blob: 'QUFBQUFBQUFBQUFBQUFBQQ==', savedAt: at });
    }
    const list = await post(base, '/v1/backup/list', { vault: v2 });
    assert.equal(list.data.versions.length, KEEP);
    assert.equal(list.data.versions[0].savedAt, new Date(Date.UTC(2026, 11, 1, 0, KEEP + 2)).toISOString());
    assert.equal((await post(base, '/v1/backup/delete', { vault: v2 })).data.deleted, KEEP);
    assert.equal((await post(base, '/v1/backup/list', { vault: v2 })).data.versions.length, 0);
  });
});

test('backups need the app key, a hex vault and base64', async () => {
  await withServer(async (base) => {
    assert.equal((await fetch(base + '/v1/backup/list', { method: 'POST', body: JSON.stringify({ vault }) })).status, 401);
    assert.equal((await post(base, '/v1/backup/list', { vault: '../x' })).status, 400);
    assert.equal((await post(base, '/v1/backup/put', { vault, blob: 'not base64!!!!!!!!', savedAt: '2026-12-09T08:00:00.000Z' })).status, 400);
  });
});
