import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { CARD_HELP_KEY } from '@/ai/card-help';
import { setAiServer } from '@/ai/client';
import Pyq from '@/app/pyq';
import Revise from '@/app/revise';
import UnitScreen from '@/app/unit/[id]';
import { cardId, passagesFor, UNITS, unitOfCard } from '@/content/books';
import { setPapers, type PyqPaper } from '@/content/pyq';
import { questionCard, type Question } from '@/content/quiz';
import { unitQuestions } from '@/core/book-plan';
import { addCard, getDeck } from '@/core/deck';
import { load, memoryBackend, setBackend } from '@/data/kv';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({ id: 'eco-11a', g: 'test' }),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const unit = UNITS.find((u) => u.id === 'eco-11a')!;
const reply = (text: string) => ({ ok: true, json: async () => ({ reply: text, steps: [], checkQuestion: 'SPOILER', upscAngle: 'Prelims fact' }) });
let sent: { message: string; history: unknown[]; topic: string }[] = [];
const claude = (...texts: (string | null)[]) => {
  setAiServer({ url: 'https://pc.example', key: 'k'.repeat(20) });
  global.fetch = jest.fn(async (_u: string, init: { body: string }) => {
    sent.push(JSON.parse(init.body));
    const t = texts.shift();
    if (t == null) throw new Error('down');
    return reply(t);
  }) as unknown as typeof fetch;
};
const unitCard = () => addCard({ id: cardId(unit, 0), q: unit.cards[0].q, a: unit.cards[0].a, topics: unit.syllabus });

beforeEach(() => {
  setBackend(memoryBackend());
  sent = [];
});

/* ---------- wrong answers become cards ---------- */

const paper = (questions: PyqPaper['questions']): PyqPaper => ({ id: 'P2025-GS1', stage: 'prelims', year: 2025, paper: 'GS1', exam: '', source: { url: 'https://upsc.gov.in/x.pdf', publisher: 'UPSC', note: '' }, answers: 'official', questions });
const q = (n: number, more = {}) => ({ id: `P2025-GS1-${n}`, n, q: `Which one of the following is number ${n}?`, o: ['w', 'x', 'y', 'z'], a: 1, ans: { by: 'official' as const }, t: ['PRE.ECO.02'], pages: [1], ocrMatch: 1, ...more });

test('Past papers: a wrong pick becomes one card, a right pick or a dropped question none', async () => {
  setPapers([paper([q(1), q(2), q(3, { ans: { by: 'official', dropped: true } })])]);
  await render(<Pyq />);
  await fireEvent.press(screen.getByLabelText('By year'));
  await fireEvent.press(screen.getByLabelText(/^Q1:/));
  await fireEvent.press(screen.getByLabelText('Option b'));
  expect(getDeck()).toHaveLength(0);
  await fireEvent.press(screen.getByLabelText(/^Q3:/));
  await fireEvent.press(screen.getByLabelText('Option a'));
  expect(getDeck()).toHaveLength(0);
  await fireEvent.press(screen.getByLabelText(/^Q2:/));
  await fireEvent.press(screen.getByLabelText('Option a'));
  expect(screen.getByText('Added to your revision deck.')).toBeTruthy();
  expect(getDeck()).toHaveLength(1);
  expect(getDeck()[0]).toMatchObject({ id: 'pyq-P2025-GS1-2', src: 'quiz', sj: 'Past paper, PYQ 2025' });
  // "Which one of the following" can't be recalled without the options.
  expect(getDeck()[0].q).toContain('(c) y');
});

test('Unit questions: a wrong answer becomes the same card the evening quiz would make; missing it again adds no second one', async () => {
  await render(<UnitScreen />);
  const m = unit.mcqs[0];
  const wrong = m.options.findIndex((_, j) => j !== m.answer);
  const press = () => fireEvent.press(screen.getAllByText(`(${'abcd'[wrong]}) ${m.options[wrong]}`)[0]);
  await press();
  expect(screen.getByText('Added to your revision deck.')).toBeTruthy();
  expect(getDeck().map((c) => c.id)).toEqual([questionCard(unitQuestions(unit)[0], '').id]);
  expect(unitOfCard(getDeck()[0].id)?.id).toBe(unit.id);
  await screen.unmount();
  await render(<UnitScreen />);
  await press();
  expect(screen.getByText('Already in your revision deck.')).toBeTruthy();
  expect(getDeck()).toHaveLength(1);
});

test('a question that lists its statements keeps a short card, without the options', () => {
  const x: Question = { id: 'z', src: '2025', p: 'GS', t: [], q: 'Consider the following:', st: ['One', 'Two'], tail: 'Which are correct?', o: ['1 only', '2 only', 'Both', 'Neither'], a: 2, x: '' };
  expect(questionCard(x, '').q).not.toContain('(a)');
  expect(questionCard(x, '').a).toBe('(c) Both.');
});

/* ---------- help on the card ---------- */

test('before the answer only a hint is offered, and the request forbids giving the answer away', async () => {
  unitCard();
  claude('Think of the two accounts.');
  await render(<Revise />);
  expect(screen.queryByText('Explain')).toBeNull();
  await fireEvent.press(screen.getByText('Ask AI'));
  await fireEvent.press(screen.getByText('Give me a hint'));
  await waitFor(() => expect(screen.getByText('Think of the two accounts.')).toBeTruthy());
  expect(sent[0].message).toContain('do not state or give away the answer');
  expect(screen.queryByText('SPOILER')).toBeNull();
  expect(screen.getByText('Show answer')).toBeTruthy();
});

test('Explain: unit lines at once, then Claude; kept for next time, and never open on the next card', async () => {
  unitCard();
  claude('Because every entry has a twin.');
  await render(<Revise />);
  await fireEvent.press(screen.getByText('Show answer'));
  await fireEvent.press(screen.getByText('Explain'));
  expect(screen.getByText('From your unit')).toBeTruthy();
  await waitFor(() => expect(screen.getByText('Because every entry has a twin.')).toBeTruthy());
  expect(sent[0].message).toContain('From my checked study notes');
  expect(sent[0].message.length).toBeLessThanOrEqual(4000);
  expect(load<unknown[]>(CARD_HELP_KEY, [])).toHaveLength(1);

  await fireEvent.press(screen.getByLabelText(/^Again, back/)); // the only card comes straight back
  expect(screen.queryByText('Because every entry has a twin.')).toBeNull();
  await fireEvent.press(screen.getByText('Show answer'));
  await fireEvent.press(screen.getByText('Explain'));
  expect(screen.getByText('Because every entry has a twin.')).toBeTruthy();
  expect(sent).toHaveLength(1); // no second call
});

test('PC unreachable: the unit lines still explain, with a way to retry; a follow-up carries the conversation', async () => {
  unitCard();
  claude(null, 'Second time lucky.', 'First reply', 'Second reply');
  await render(<Revise />);
  await fireEvent.press(screen.getByText('Show answer'));
  await fireEvent.press(screen.getByText('Explain'));
  await waitFor(() => expect(screen.getByText('Could not reach the AI server.')).toBeTruthy());
  expect(screen.getByText('From your unit')).toBeTruthy();
  await fireEvent.press(screen.getByText('Try again'));
  await waitFor(() => expect(screen.getByText('Second time lucky.')).toBeTruthy());

  await fireEvent.press(screen.getByText('Ask AI'));
  for (const [ask, got] of [['Why?', 'First reply'], ['And then?', 'Second reply']]) {
    await fireEvent.changeText(screen.getByLabelText('Your question about this card'), ask);
    await fireEvent.press(screen.getByText('Send'));
    await waitFor(() => expect(screen.getByText(got)).toBeTruthy());
  }
  expect(sent[3].history).toHaveLength(2);
});

test('no PC paired: says how to connect, and the longest card still fits the server limit', async () => {
  addCard({ id: 'long', q: 'x'.repeat(5000), a: 'y'.repeat(5000), sj: 's'.repeat(500) });
  await render(<Revise />);
  await fireEvent.press(screen.getByText('Ask AI'));
  expect(screen.getByText('Connect Claude')).toBeTruthy();
  await screen.unmount();
  claude('ok');
  await render(<Revise />);
  await fireEvent.press(screen.getByText('Ask AI'));
  await fireEvent.changeText(screen.getByLabelText('Your question about this card'), 'z'.repeat(900));
  await fireEvent.press(screen.getByText('Send'));
  await waitFor(() => expect(screen.getByText('ok')).toBeTruthy());
  expect(sent[0].message.length).toBeLessThanOrEqual(4000);
  expect(sent[0].topic.length).toBeLessThanOrEqual(300);
});

test('every unit card finds lines in its own unit to explain it', () => {
  for (const u of UNITS) u.cards.forEach((c, i) => expect([cardId(u, i), passagesFor(u, `${c.q}\n${c.a}`).length > 0]).toEqual([cardId(u, i), true]));
});
