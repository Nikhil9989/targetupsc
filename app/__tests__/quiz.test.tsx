import { fireEvent, render, screen } from '@testing-library/react-native';

import Quiz from '@/app/quiz';
import { getDeck } from '@/core/deck';
import { BANK, MARKING, score, years } from '@/content/quiz';
import { load, memoryBackend, setBackend } from '@/data/kv';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeEach(() => setBackend(memoryBackend()));

test('bank is sane: four options, a valid key, an explanation', () => {
  expect(BANK.length).toBeGreaterThanOrEqual(20);
  for (const q of BANK) {
    expect(q.o).toHaveLength(4);
    expect(q.a).toBeGreaterThanOrEqual(0);
    expect(q.a).toBeLessThan(4);
    expect(q.x.length).toBeGreaterThan(10);
  }
  expect(years().length).toBeGreaterThan(3);
});

test('negative marking: right +2, wrong -0.66, blank 0 (GS)', () => {
  const gs = BANK.filter((q) => q.p === 'GS').slice(0, 3);
  const r = score(gs, {
    [gs[0].id]: { pick: gs[0].a, conf: 'sure', struck: [] },
    [gs[1].id]: { pick: (gs[1].a + 1) % 4, conf: 'guess', struck: [] },
  });
  expect(r.right).toBe(1);
  expect(r.wrong).toBe(1);
  expect(r.blank).toBe(1);
  expect(r.marks).toBeCloseTo(MARKING.GS.r - MARKING.GS.w, 2);
  expect(r.byConf.guess).toEqual({ n: 1, ok: 0 });
});

test('a year set: answer wrong, finish, the miss becomes a card and history is saved', async () => {
  const y = years()[0];
  const set = BANK.filter((q) => q.src === y);
  await render(<Quiz />);
  await fireEvent.press(screen.getByText(new RegExp(`^${y} \\(`)));
  const wrong = (set[0].a + 1) % 4;
  await fireEvent.press(screen.getAllByRole('radio')[wrong]);
  for (let k = 1; k < set.length; k++) await fireEvent.press(screen.getByText(/^(Skip|Next)$/));
  await fireEvent.press(screen.getByText('Finish and see results'));
  expect(load<unknown[]>('quiz-history', []).length).toBe(1);
  expect(getDeck().some((c) => c.id === `pyq-${set[0].id}`)).toBe(true);
  // every question is logged for the review, the first as wrong
  const log = load<{ qid: string; res: string; src: string }[]>('q-attempts', []);
  expect(log).toHaveLength(set.length);
  expect(log[0]).toMatchObject({ qid: set[0].id, res: 'wrong', src: 'quiz' });
});
