import { fireEvent, render, screen } from '@testing-library/react-native';

import Ethics, { covers, HIST_KEY } from '@/app/ethics';
import { question } from '@/content/answers';
import { CASES, caseById, VALUE_BANK } from '@/content/ethics';
import { topic } from '@/content/syllabus';
import { getDeck } from '@/core/deck';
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

describe('case bank', () => {
  test('every case is complete and consistent', () => {
    expect(CASES.length).toBeGreaterThanOrEqual(12);
    expect(new Set(CASES.map((c) => c.id)).size).toBe(CASES.length);
    for (const c of CASES) {
      expect(c.text.length).toBeGreaterThan(150);
      expect(c.asks.length).toBeGreaterThan(0);
      expect(c.stakeholders.length).toBeGreaterThanOrEqual(3);
      expect(c.issues.length).toBeGreaterThanOrEqual(3);
      expect(c.options.length).toBeGreaterThanOrEqual(3);
      expect(c.best).toBeGreaterThanOrEqual(0);
      expect(c.best).toBeLessThan(c.options.length);
      expect(c.course.length).toBeGreaterThanOrEqual(3);
      expect(c.cite.length).toBeGreaterThan(0);
      c.values.forEach((v) => expect(VALUE_BANK).toContain(v));
      c.topics.forEach((t) => expect(topic(t)).toBeTruthy());
    }
  });
  test('a case opens in the answer writer as a 250-word GS IV question', () => {
    const q = question('eth-e01')!;
    expect(q).toBeTruthy();
    expect(q.id).toBe('eth-e01');
    expect(q.q).toContain(caseById('e01')!.text.slice(0, 40));
  });
  test('covers() credits a telling word, in other forms too', () => {
    expect(covers('the health of the villagers', 'Villagers with cholera cases')).toBe(true);
    expect(covers('the MLA wants votes', 'The MLA')).toBe(false); // too short to tell
    expect(covers('publish a roster', 'Draw up a need-based roster for all villages')).toBe(true);
    expect(covers('nothing relevant here', 'Inform the Divisional Commissioner')).toBe(false);
  });
});

test('a quick drill: write, compare, choose, plan; misses go to the deck', async () => {
  await render(<Ethics />);
  expect(screen.getByText('0 of 12 cases drilled')).toBeTruthy();
  await fireEvent.press(screen.getByText('Quick · about 5 min'));
  await fireEvent.press(screen.getByLabelText('Tankers and the MLA'));
  await fireEvent.press(screen.getByText('Start'));

  await fireEvent.changeText(screen.getByLabelText('Your stakeholders'), 'Villagers with cholera: life\nMy staff: morale');
  await fireEvent.press(screen.getByText('Compare with the model'));
  expect(screen.getByLabelText('Villagers with cholera cases').props.accessibilityState.checked).toBe(true);
  await fireEvent.press(screen.getByText('Next'));

  const c = caseById('e01')!;
  await fireEvent.press(screen.getByLabelText('Choose: ' + c.options[c.best].o));
  expect(screen.getByText('Same choice as the model.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Next: course of action'));

  await fireEvent.changeText(screen.getByLabelText('Your course of action'), '1. Tankers to the cholera villages first with chlorination');
  await fireEvent.press(screen.getByText('Compare with the model'));
  await fireEvent.press(screen.getByText('Finish'));

  expect(screen.getByText('Drill done')).toBeTruthy();
  expect(screen.getByText('Same as model')).toBeTruthy();
  const h = load<{ id: string; best: boolean; stake: number }[]>(HIST_KEY, []);
  expect(h).toHaveLength(1);
  expect(h[0]).toMatchObject({ id: 'e01', best: true });
  expect(h[0].stake).toBeGreaterThan(0);
  expect(h[0].stake).toBeLessThan(1);
  const ids = getDeck().map((d) => d.id);
  expect(ids).toEqual(expect.arrayContaining(['eth-e01-s', 'eth-e01-c', 'eth-e01-q']));
  expect(screen.getByText('Write the full answer · 15 min')).toBeTruthy();

  await fireEvent.press(screen.getByText('Back to cases'));
  expect(screen.getByText('1 of 12 cases drilled')).toBeTruthy();
});

test('a guided drill adds the values step', async () => {
  await render(<Ethics />);
  await fireEvent.press(screen.getByLabelText('Tankers and the MLA'));
  expect(screen.getByText('Guided · step 1 of 5')).toBeTruthy();
});
