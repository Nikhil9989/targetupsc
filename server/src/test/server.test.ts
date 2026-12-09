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

test('routes arrive the same direct or through the Vercel rewrite', async () => {
  const { routePath } = await import('../index.js');
  assert.equal(routePath('/v1/tutor'), '/v1/tutor');
  assert.equal(routePath('/api?p=/v1/tutor'), '/v1/tutor');
  assert.equal(routePath('/api?p=%2Fhealth'), '/health');
  assert.equal(routePath('/api/v1/cards'), '/v1/cards');
  assert.equal(routePath('/health?x=1'), '/health');
  await withServer(async (base) => {
    const h = await fetch(base + '/api?p=/health');
    assert.equal(h.status, 200);
  });
});

test('app key check is exact', async () => {
  const { keyOk } = await import('../index.js');
  assert.equal(keyOk('test-key'), true);
  assert.equal(keyOk('test-ke'), false);
  assert.equal(keyOk(undefined), false);
  assert.equal(keyOk('x', ''), false);
});

test('ping checks the app key without calling Claude', async () => {
  await withServer(async (base) => {
    assert.equal((await fetch(base + '/v1/ping', { method: 'POST' })).status, 401);
    const r = await fetch(base + '/v1/ping', { method: 'POST', headers: { 'x-app-key': 'test-key' } });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).ok, true);
  });
});

test('PYQ build tools validate before any AI call', async () => {
  await withServer(async (base) => {
    const h = { 'x-app-key': 'test-key' };
    const bad = await fetch(base + '/v1/pyq/page', { method: 'POST', headers: h, body: JSON.stringify({ stage: 'prelims', year: 2025, paper: 'GS1', page: 3 }) });
    assert.equal(bad.status, 400);
    const tooMany = await fetch(base + '/v1/pyq/tag', { method: 'POST', headers: h, body: JSON.stringify({ stage: 'mains', year: 2025, paper: 'GS2', syllabus: [{ id: 'x', title: 'y' }], questions: Array.from({ length: 26 }, (_, i) => ({ id: String(i), q: 'q' })) }) });
    assert.equal(tooMany.status, 400);
  });
});

test('Lesson writer validates before any AI call', async () => {
  await withServer(async (base) => {
    const h = { 'x-app-key': 'test-key' };
    const noTopics = await fetch(base + '/v1/lesson/write', { method: 'POST', headers: h, body: JSON.stringify({ anchor: { id: 'A02', cluster: 'c', title: 't', question: 'q' }, topics: [], ncert: [], depthId: 'x', depthSrc: '', exemplar: '{}' }) });
    assert.equal(noTopics.status, 400);
    const badId = await fetch(base + '/v1/lesson/write', { method: 'POST', headers: h, body: JSON.stringify({ anchor: { id: 'Z9', cluster: 'c', title: 't', question: 'q' }, topics: [{ id: 'GS1.GEO.01', paper: 'GS1', title: 'x' }], ncert: [], depthId: 'x', depthSrc: '', exemplar: '{}' }) });
    assert.equal(badId.status, 400);
  });
});

test('Ethics breakdown validates the case text before any AI call', async () => {
  await withServer(async (base) => {
    const h = { 'x-app-key': 'test-key' };
    const short = await fetch(base + '/v1/ethics/breakdown', { method: 'POST', headers: h, body: JSON.stringify({ text: 'too short' }) });
    assert.equal(short.status, 400);
    const long = await fetch(base + '/v1/ethics/breakdown', { method: 'POST', headers: h, body: JSON.stringify({ text: 'x'.repeat(6001) }) });
    assert.equal(long.status, 400);
  });
});

test('an `ant auth login` sign-in counts as Claude credentials', async () => {
  const { aiReady, aiSource, detectLogin } = await import('../auth.js');
  const saved = { k: process.env.ANTHROPIC_API_KEY, t: process.env.ANTHROPIC_AUTH_TOKEN, p: process.env.ANTHROPIC_PROFILE };
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_AUTH_TOKEN;
  delete process.env.ANTHROPIC_PROFILE;
  try {
    assert.equal(await detectLogin((cb) => cb('Credentials\n  Profile  default  (active)\n')), true);
    assert.equal(aiReady(), true);
    assert.equal(aiSource(), 'ant-login');
    assert.equal(await detectLogin((cb) => cb('Credentials\n  (none)\n')), false);
    assert.equal(aiReady(), false);
    assert.equal(await detectLogin((cb) => cb(null)), false);
  } finally {
    if (saved.k !== undefined) process.env.ANTHROPIC_API_KEY = saved.k;
    if (saved.t !== undefined) process.env.ANTHROPIC_AUTH_TOKEN = saved.t;
    if (saved.p !== undefined) process.env.ANTHROPIC_PROFILE = saved.p;
  }
});

test('the pairing page is served without the app key and carries no secret', async () => {
  await withServer(async (base) => {
    const r = await fetch(base + '/pair');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type') ?? '', /text\/html/);
    const html = await r.text();
    assert.match(html, /intent:\/\/pair\?/);
    assert.match(html, /package=com\.nikhil9989\.targetupsc/);
    assert.doesNotMatch(html, /test-key/);
  });
});
