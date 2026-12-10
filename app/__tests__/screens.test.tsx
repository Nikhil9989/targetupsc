import { fireEvent, render, screen } from '@testing-library/react-native';

import Countdown from '@/app/(tabs)/countdown';
import Today from '@/app/(tabs)/index';
import Practice from '@/app/(tabs)/practice';
import Revise from '@/app/revise';
import TopicPage from '@/app/topic/[id]';
import { addCard, ensureDeck, getDeck } from '@/core/deck';
import { memoryBackend, setBackend } from '@/data/kv';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({ id: 'GS1.GEO.04' }),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeEach(() => {
  setBackend(memoryBackend());
  ensureDeck();
});

test('Today hub shows the day, the counters and the theme', async () => {
  await render(<Today />);
  expect(screen.getByText('Your day')).toBeTruthy();
  expect(screen.getByText('Cards to revise')).toBeTruthy();
  expect(screen.getAllByText('The monsoon').length).toBeGreaterThan(0); // today's theme, and tomorrow's too during the setup week
});

test('Countdown shows days to Prelims and the cycle', async () => {
  await render(<Countdown />);
  expect(screen.getByText('Prelims 2028')).toBeTruthy();
  expect(screen.getByText('The whole CSE 2028 cycle')).toBeTruthy();
});

const someCards = () => ['a', 'b', 'c'].forEach((k) => addCard({ id: k, q: `Question ${k}?`, a: `Answer ${k}` }));

test('Practice recommends revising when cards are due', async () => {
  someCards();
  await render(<Practice />);
  expect(screen.getByText(/Revise \d+ due card/)).toBeTruthy();
});

test('Revision: an empty deck says where cards come from', async () => {
  await render(<Revise />);
  expect(screen.getByText('Your deck starts empty')).toBeTruthy();
});

test('Revision: show the answer, rate it, the card leaves the queue', async () => {
  someCards();
  await render(<Revise />);
  const before = getDeck().filter((c) => c.seen).length;
  await fireEvent.press(screen.getByText('Show answer'));
  await fireEvent.press(screen.getByLabelText(/^Good, back/));
  expect(getDeck().filter((c) => c.seen).length).toBe(before + 1);
});

test('Topic page shows rings and NCERT chapters', async () => {
  await render(<TopicPage />);
  expect(screen.getByText('Four rings')).toBeTruthy();
  expect(screen.getByText('NCERT chapters')).toBeTruthy();
});
