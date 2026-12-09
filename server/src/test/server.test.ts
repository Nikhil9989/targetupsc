import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';

process.env.APP_KEY = 'test-key';
const { handler } = await import('../index.js');

async function withServer(fn: (base: string) => Promise<void>) {
  const s = createServer(handler);
  await new Promise<void>((r) => s.listen(0, r));
  const port = (s.address() as { port: number }).port;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    s.close();
  }
}

test('health is open, AI routes need the app key', async () => {
  await withServer(async (base) => {
    const h = await fetch(base + '/health');
    assert.equal(h.status, 200);
    const r = await fetch(base + '/v1/tutor', { method: 'POST', body: '{}' });
    assert.equal(r.status, 401);
  });
});

test('bad input is rejected before any AI call', async () => {
  await withServer(async (base) => {
    const r = await fetch(base + '/v1/explain/grade', { method: 'POST', headers: { 'x-app-key': 'test-key' }, body: JSON.stringify({ concept: '' }) });
    assert.equal(r.status, 400);
  });
});

test('answer review needs text or pages', async () => {
  await withServer(async (base) => {
    const body = { question: 'Q', paper: 'GS III', kind: 'gs', marks: 10, words: 150, rubric: Array.from({ length: 6 }, (_, i) => ['r' + i, 'what']), points: [] };
    const r = await fetch(base + '/v1/answer/review', { method: 'POST', headers: { 'x-app-key': 'test-key' }, body: JSON.stringify(body) });
    assert.equal(r.status, 400);
  });
});

test('news needs an ISO date', async () => {
  await withServer(async (base) => {
    const r = await fetch(base + '/v1/news', { method: 'POST', headers: { 'x-app-key': 'test-key' }, body: JSON.stringify({ date: '9 Dec' }) });
    assert.equal(r.status, 400);
  });
});

test('round questions need at least one topic and sane counts', async () => {
  await withServer(async (base) => {
    const h = { 'x-app-key': 'test-key' };
    const none = await fetch(base + '/v1/round', { method: 'POST', headers: h, body: JSON.stringify({ kind: 'daily', topics: [], mcq: 5, mains: 1 }) });
    assert.equal(none.status, 400);
    const many = await fetch(base + '/v1/round', { method: 'POST', headers: h, body: JSON.stringify({ kind: 'daily', topics: [{ id: 'GS1.GEO.07', title: 'Monsoon' }], mcq: 99, mains: 1 }) });
    assert.equal(many.status, 400);
  });
});
