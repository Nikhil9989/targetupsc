import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';

process.env.APP_KEY = 'test-key';
process.env.ANTHROPIC_API_KEY = 'fake';
const { handler } = await import('../index.js');
const { tidyTurn } = await import('../teach.js');

const listen = (h: Parameters<typeof createServer>[1]) =>
  new Promise<{ url: string; close: () => void }>((ok) => {
    const s = createServer(h);
    s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${(s.address() as { port: number }).port}`, close: () => s.close() }));
  });

const turn = { say: ['So the shop is out of rice.', 'What happens to the price?'], figure: 'f9', understood: ['s1', 'nope', 's1'], cards: [], remember: ' likes shop examples ' };

test('one turn: notes cached in the system prompt, the talk sent as real turns, ids checked', async () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let sent: any;
  const claude = await listen(async (req, res) => {
    let b = '';
    for await (const c of req) b += c;
    sent = JSON.parse(b);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify(turn) }] }));
  });
  process.env.ANTHROPIC_BASE_URL = claude.url;
  const app = await listen(handler);
  try {
    const body = {
      title: 'Inflation',
      notes: 'CHECKED NOTES',
      parts: [{ id: 's1', title: 'The big idea' }],
      figures: [{ id: 'f1', title: 'Spiral' }],
      student: { name: 'Asha', about: 'Class 10 level.' },
      memory: ['mixed up deflation and disinflation'],
      history: [
        { role: 'assistant', content: 'Rice went up again?' },
        { role: 'user', content: 'yes, because less supply' },
      ],
    };
    const r = await fetch(app.url + '/v1/teach', { method: 'POST', headers: { 'x-app-key': 'test-key' }, body: JSON.stringify(body) });
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { say: turn.say, figure: '', understood: ['s1'], cards: [], remember: 'likes shop examples' });
    assert.match(sent.system[0].text, /CHECKED NOTES/);
    assert.ok(sent.system[0].cache_control);
    // What changes between talks stays out of the cached block.
    assert.doesNotMatch(sent.system[0].text, /disinflation|Asha/);
    assert.match(sent.system[1].text, /disinflation/);
    assert.deepEqual(sent.messages.map((m: { role: string }) => m.role), ['user', 'assistant', 'user']);
    assert.equal(sent.messages[2].content, 'yes, because less supply');
  } finally {
    app.close();
    claude.close();
  }
});

test('a talk needs at least one turn, and an empty reply is an error, not a blank bubble', async () => {
  const app = await listen(handler);
  const r = await fetch(app.url + '/v1/teach', { method: 'POST', headers: { 'x-app-key': 'test-key' }, body: JSON.stringify({ title: 'X', history: [] }) });
  app.close();
  assert.equal(r.status, 400);
  assert.throws(() => tidyTurn({ ...turn, say: [' '] }, { parts: [], figures: [] }));
  assert.equal(tidyTurn({ ...turn, say: ['a', 'b', 'c', 'd'] }, { parts: [], figures: [] }).say.length, 3);
});
