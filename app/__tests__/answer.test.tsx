import { fireEvent, render, screen } from '@testing-library/react-native';

import Answer from '@/app/answer';
import { marks, offlineReview, QUESTIONS, reviewed, RUBRIC } from '@/content/answers';
import { load, memoryBackend, save, setBackend } from '@/data/kv';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeEach(() => setBackend(memoryBackend()));

test('every question type has a six-row rubric; marks cap at 70%', () => {
  for (const q of QUESTIONS) expect(RUBRIC[q.t]).toHaveLength(6);
  expect(marks([2, 2, 2, 2, 2, 2], 10)).toBe(7);
  expect(marks([1, 1, 1, 1, 1, 1], 15)).toBe(5.5);
});

const GOOD =
  'Largely true, but less than before. About half of net sown area is still rainfed, so a weak monsoon still hurts.\n\nStill true: food prices drive CPI inflation; rural demand and income follow the rains.\n\nLess true: services are now over half of GDP, and buffer stocks, PDS and MSP soften the shock.\n\nWay forward: the government should expand micro-irrigation under PMKSY, widen PMFBY insurance and use better forecasts.';

test('offline check rewards the directive, coverage and a way forward', () => {
  const q = QUESTIONS[0];
  const o = offlineReview(q, GOOD, 0);
  expect(o.r[0]).toBe(2);
  expect(o.r[2]).toBe(2);
  expect(o.r[4]).toBe(2);
  expect(o.covered.filter(Boolean).length).toBeGreaterThanOrEqual(4);
  expect(offlineReview(q, 'Rain is important for farmers in India and the budget.', 0).r[2]).toBe(0);
});

test('reviewed() skips the Learn screen’s older closing-answer entries', () => {
  save('aw-hist', [{ at: 1, q: 'x', text: 'y' }]);
  expect(reviewed(load('aw-hist', []))).toHaveLength(0);
});

test('type an answer, guess, review, save', async () => {
  await render(<Answer />);
  await fireEvent.press(screen.getByText(/^Start,/));
  await fireEvent.press(screen.getByText('⌨ Type it'));
  await fireEvent.changeText(screen.getByLabelText('Your answer'), GOOD);
  await fireEvent.press(screen.getByText('Done: review it'));
  expect(await screen.findByText('Your guess first')).toBeTruthy();
  await fireEvent.press(screen.getByText('5'));
  expect(screen.getByText('The six rows')).toBeTruthy();
  expect(screen.getByText(/offline check/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Save and see your trend'));
  const h = reviewed(load('aw-hist', []));
  expect(h).toHaveLength(1);
  expect(h[0].g).toBe(5);
  expect(screen.getByText('Mains answers')).toBeTruthy();
});

test('no reviewer ran: you mark the six rows yourself, no sample marks', async () => {
  await render(<Answer />);
  await fireEvent.press(screen.getByText(/^Start,/));
  await fireEvent.press(screen.getByText('Done: review it'));
  expect(await screen.findByText('Be the examiner')).toBeTruthy();
  expect(screen.queryByText(/sample/i)).toBeNull();
  for (const chip of screen.getAllByText('Done well')) await fireEvent.press(chip);
  await fireEvent.press(screen.getByText('See my marks'));
  expect(screen.getByText(/marked by you/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Save and see your trend'));
  const h = reviewed(load('aw-hist', []));
  expect(h).toHaveLength(1);
  expect(h[0].self).toBe(true);
  expect(h[0].r).toEqual([2, 2, 2, 2, 2, 2]);
});
