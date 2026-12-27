import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { setAiServer, type TeachRequest } from '@/ai/client';
import TalkScreen from '@/app/talk';
import TeachMeBetter from '@/app/tutor';
import { READ_KEY, unitById, UNITS } from '@/content/books';
import { getDeck } from '@/core/deck';
import { figuresOf, getTalk, MEMORY_KEY, notesOf, opening, request, subjectOf, talkParts } from '@/core/talk';
import { load, memoryBackend, save, setBackend } from '@/data/kv';

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const unit = unitById('eco-01a')!;
let sent: { path: string; body: TeachRequest & { message?: string } }[] = [];
type Reply = object | number | null;
const pc = (...replies: (Reply | Promise<Reply>)[]) => {
  setAiServer({ url: 'https://pc.example', key: 'k'.repeat(20) });
  global.fetch = jest.fn(async (u: string, init: { body: string }) => {
    sent.push({ path: u.replace('https://pc.example', ''), body: JSON.parse(init.body) });
    const r = await replies.shift();
    if (r == null) throw new Error('down');
    if (typeof r === 'number') return { ok: false, status: r, json: async () => ({ error: 'Not found' }) };
    return { ok: true, json: async () => r };
  }) as unknown as typeof fetch;
};
const t = (say: string[], more = {}) => ({ say, figure: '', understood: [], cards: [], remember: '', ...more });
const type = async (s: string) => {
  await fireEvent.changeText(screen.getByLabelText('Your reply'), s);
  await fireEvent.press(screen.getByText('Send'));
};
const lastOf = (r: TeachRequest) => r.history[r.history.length - 1].content;

beforeEach(() => {
  setBackend(memoryBackend());
  sent = [];
  mockParams = { unit: unit.id };
});

test('the teacher speaks first, in separate messages, and hears what you said', async () => {
  pc(t(['You have one free evening.', 'What do you give up to study?']), t(['Right, the film. That is the cost.']));
  await render(<TalkScreen />);
  await waitFor(() => expect(screen.getByText('You have one free evening.')).toBeTruthy());
  expect(screen.queryByText('What do you give up to study?')).toBeNull(); // still being said
  await waitFor(() => expect(screen.getByText('What do you give up to study?')).toBeTruthy(), { timeout: 4000 });
  expect(lastOf(sent[0].body)).toMatch(/You speak first/);
  await type('a movie');
  expect(screen.getByText('a movie')).toBeTruthy();
  await waitFor(() => expect(screen.getByText('Right, the film. That is the cost.')).toBeTruthy());
  expect(sent[1].body.history.map((h) => h.role)).toEqual(['assistant', 'user']);
  expect(sent[1].body.notes).toContain('opportunity cost');
  // Stage directions are never kept as something you said.
  expect(getTalk(unit.id).some((x) => x.content.startsWith('('))).toBe(false);
});

test('what a turn leaves behind: part done, card in the deck, memory for the next talk', async () => {
  const part = talkParts(unit)[1];
  pc(t(['There it is.'], { understood: [part.id], cards: [{ q: 'Is income a stock?', a: 'No, a flow.' }], remember: 'Mixed up stock and flow.' }));
  await render(<TalkScreen />);
  await waitFor(() => expect(screen.getByText('There it is.')).toBeTruthy());
  expect(load<Record<string, string[]>>(READ_KEY, {})[unit.id]).toEqual([part.id]);
  expect(screen.getByText(/You’ve got this part/)).toBeTruthy();
  expect(getDeck()[0]).toMatchObject({ q: 'Is income a stock?', topics: unit.syllabus });
  const next = request(subjectOf('eco-11a')!, []);
  expect(next.memory).toEqual(['Mixed up stock and flow.']);
  expect(request(subjectOf(unit.id)!, []).parts.map((x) => x.id)).not.toContain(part.id);
  await fireEvent.press(screen.getByLabelText('More about this talk'));
  await fireEvent.press(screen.getByLabelText('Forget: Mixed up stock and flow.'));
  expect(load<string[]>(MEMORY_KEY, [])).toEqual([]);
});

test('cutting in: the reply to the older message is dropped, both messages go together', async () => {
  save('tutor-' + unit.id, [{ role: 'assistant', content: 'Tell me.', at: Date.now() }]);
  let late: (r: Reply) => void = () => {};
  pc(new Promise<Reply>((ok) => (late = ok)), t(['Now I have both.']));
  await render(<TalkScreen />);
  await type('first thought');
  await type('wait, one more thing');
  await waitFor(() => expect(screen.getByText('Now I have both.')).toBeTruthy());
  await act(async () => late(t(['Stale answer.'])));
  expect(screen.queryByText('Stale answer.')).toBeNull();
  expect(sent[1].body.history.map((h) => h.content)).toEqual(['Tell me.', 'first thought', 'wait, one more thing']);
  expect(getTalk(unit.id)).toHaveLength(4);
});

test('PC unreachable: your words stay, and Try again sends them once more', async () => {
  save('tutor-' + unit.id, [{ role: 'assistant', content: 'Tell me.', at: Date.now() }]);
  pc(null, t(['Got you now.']));
  await render(<TalkScreen />);
  await type('scarcity');
  await waitFor(() => expect(screen.getByText('Could not reach the AI server.')).toBeTruthy());
  await fireEvent.press(screen.getByText('Try again'));
  await waitFor(() => expect(screen.getByText('Got you now.')).toBeTruthy());
  expect(getTalk(unit.id).filter((x) => x.role === 'user')).toHaveLength(1);
});

test('a PC not updated yet still talks, through the older route and within its limits', async () => {
  pc(404, { reply: 'Think of a shop.\n\nOnly one packet left.', steps: [], checkQuestion: 'SPOILER', upscAngle: '' });
  await render(<TalkScreen />);
  await waitFor(() => expect(screen.getByText('Think of a shop.')).toBeTruthy());
  expect(sent[1].path).toBe('/v1/tutor');
  expect(sent[1].body.history.length).toBeLessThanOrEqual(30);
  sent[1].body.history.forEach((h) => expect(h.content.length).toBeLessThanOrEqual(8000));
  expect(screen.queryByText('SPOILER')).toBeNull();
});

test('back after days the teacher speaks first; within the hour it is your turn', () => {
  const at = Date.UTC(2026, 11, 20);
  const x = [{ role: 'assistant' as const, content: 'x', at }];
  expect(opening(x, at + 3_600_000)).toBeNull();
  expect(opening(x, at + 3 * 86_400_000)).toMatch(/after 3 days/);
});

test('Teach Me Better: a gap opens the talk with that gap as your first words, once', async () => {
  mockParams = { topic: 'GS1.GEO.16', ask: 'I missed: jet streams.' };
  pc(t(['Jet streams, then.']));
  await render(<TeachMeBetter />);
  await waitFor(() => expect(screen.getByText('Jet streams, then.')).toBeTruthy());
  expect(lastOf(sent[0].body)).toBe('I missed: jet streams.');
  await screen.unmount();
  await render(<TeachMeBetter />);
  expect(sent).toHaveLength(1);
});

test('no PC: says so and offers the unit to read', async () => {
  await render(<TalkScreen />);
  expect(screen.getByText('Connect Claude')).toBeTruthy();
  expect(screen.getByText('Read the unit instead')).toBeTruthy();
});

test('every unit fits the server limits and names each figure it offers', () => {
  for (const u of UNITS) {
    const s = subjectOf(u.id)!;
    const n = notesOf(s);
    expect(n.length).toBeLessThan(90_000);
    expect(talkParts(u).length).toBeGreaterThan(3);
    figuresOf(u).forEach((f) => expect(n).toContain(`[figure ${f.id}]`));
    expect(figuresOf(u).length).toBeLessThanOrEqual(40);
  }
});
