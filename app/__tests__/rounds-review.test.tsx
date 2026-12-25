import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import Progress from '@/app/progress';
import Review from '@/app/review';
import RoundScreen from '@/app/round';
import Practice from '@/app/(tabs)/practice';
import { getAttempts, type Attempt } from '@/core/attempts';
import { addCard } from '@/core/deck';
import { windowOf } from '@/core/rounds';
import { at, dayNo, setClock } from '@/core/time';
import { load, memoryBackend, save, setBackend } from '@/data/kv';

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const TUE = at(2027, 1, 12, 20);
const D = dayNo(TUE);
beforeEach(() => {
  mockParams = {};
  (router.push as jest.Mock).mockClear();
  (router.back as jest.Mock).mockClear();
  setBackend(memoryBackend());
  setClock(() => TUE);
});

const att = (over: Partial<Attempt>): Attempt => ({ d: D - 5, src: 'quiz', qid: 'x', p: 'GS', t: ['GS1.GEO.07'], ty: 'direct', res: 'right', cf: 'sure', cut: 0, ...over });
const weakGeo = () => {
  const rows: Attempt[] = [];
  for (let i = 0; i < 12; i++) rows.push(att({ qid: 'g' + i, t: ['GS2.CON.03'], res: 'right' }));
  for (let i = 0; i < 8; i++) rows.push(att({ qid: 'w' + i, t: ['GS1.GEO.16'], ty: 'statements', res: i < 6 ? 'wrong' : 'right', cf: 'sure' }));
  save('q-attempts', rows);
};

test('end-of-day round: questions, a card and an outline, then results that feed revision', async () => {
  save('themes-closed', { A01: D });
  addCard({ id: 'c1', q: 'What is the monsoon trough?', a: 'A low-pressure belt', topics: ['GS1.GEO.07'] }, D);
  await render(<RoundScreen />);
  expect(screen.getByText('End-of-day quiz')).toBeTruthy();
  expect(screen.getByText('The ladder')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('End-of-day quiz'));
  await screen.findByText(/^1 of /);
  // walk the round: pick option (a) on every question, recall the card, outline the Mains question
  for (let guard = 0; guard < 20; guard++) {
    if (screen.queryByText('Show answer')) {
      await fireEvent.press(screen.getByText('Show answer'));
      await fireEvent.press(screen.getByText('Got it'));
      continue;
    }
    if (screen.queryByLabelText('Your outline')) {
      await fireEvent.changeText(screen.getByLabelText('Your outline'), 'Rainfed farms, food inflation, rural demand; way forward: irrigation');
      await fireEvent.press(screen.getByText(/Check (against key points|my outline)/));
    } else if (screen.queryByText('(a)')) {
      await fireEvent.press(screen.getByText('(a)'));
    }
    if (screen.queryByText('Finish the round')) {
      await fireEvent.press(screen.getByText('Finish the round'));
      break;
    }
    await fireEvent.press(screen.getByText(/^(Next|Skip)$/));
  }
  expect(await screen.findByText('Round done')).toBeTruthy();
  expect(screen.getByText('questions right')).toBeTruthy();
  const rec = load<{ key: string; kind: string; cards: { ok: number } }[]>('round-history', [])[0];
  expect(rec.key).toBe(windowOf('daily', D).key);
  expect(rec.cards.ok).toBe(1);
  expect(getAttempts().every((a) => a.src === 'round')).toBe(true);
  expect(getAttempts().length).toBeGreaterThan(0);
  expect(load('hub-qday-2027-1-12', 0)).toBeGreaterThan(0);
});

test('a drill opened from the review runs only that topic', async () => {
  mockParams = { kind: 'drill', topics: 'GS1.GEO.16', label: 'Drill' };
  await render(<RoundScreen />);
  expect(await screen.findByText('1 of 10')).toBeTruthy();
});

test('review: the biggest Prelims gap first, one tap to a drill and to Teach Me Better', async () => {
  weakGeo();
  await render(<Review />);
  expect(screen.getByText('Marks left on the table')).toBeTruthy();
  expect(screen.getByText('Fix first')).toBeTruthy();
  await fireEvent.press(screen.getAllByLabelText(/^Drill: /)[0]);
  expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/round', params: expect.objectContaining({ kind: 'drill' }) }));
  await fireEvent.press(screen.getAllByLabelText(/^Teach me: /)[0]);
  expect(router.push).toHaveBeenCalledWith({ pathname: '/tutor', params: { topic: 'GS1.GEO.16', from: 'review' } });
  expect(screen.getByText('Repair topics')).toBeTruthy();
});

test('review: Mains tab points a weak rubric row at an answer with that row in focus', async () => {
  const r = (ev: number) => [2, 2, 2, ev, 2, 2];
  save('aw-hist', [
    { day: D - 3, id: 'q01', t: 'gs', r: r(0), s10: 6 },
    { day: D - 2, id: 'q02', t: 'gs', r: r(0), s10: 6 },
    { day: D - 2, id: 'q04', t: 'eth', r: r(0), s10: 6 },
    { day: D - 1, id: 'q07', t: 'psir', r: r(1), s10: 6.5 },
  ]);
  await render(<Review />);
  await fireEvent.press(screen.getByText('Mains'));
  expect(screen.getByText('Answer skills')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Write one: Examples and data'));
  expect(load<{ i: number }>('aw-focus', { i: -1 }).i).toBe(3);
  expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/answer' }));
});

test('review with no data asks for one round, not a wall of empty charts', async () => {
  await render(<Review />);
  expect(screen.getByText('Patterns need a few more answers')).toBeTruthy();
});

test('progress shows where marks are lost and offers the gap as the week’s focus', async () => {
  weakGeo();
  await render(<Progress />);
  expect(screen.getByText('Where marks are lost')).toBeTruthy();
  await fireEvent.press(screen.getByText('3. Commit to next week'));
  expect(screen.getAllByText(/Fix: /).length).toBeGreaterThan(0);
});

test('practice suggests the month-end round when it is due', async () => {
  setClock(() => at(2027, 4, 30, 20));
  save('themes-closed', { A01: dayNo(at(2027, 4, 12, 12)) });
  save('hub-deck', []);
  save('deck-seeded-v1', true);
  await render(<Practice />);
  expect(screen.getByText('Monthly round is due')).toBeTruthy();
});
