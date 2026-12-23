import { fireEvent, render, screen } from '@testing-library/react-native';

import { router } from 'expo-router';

import Countdown from '@/app/(tabs)/countdown';
import Today from '@/app/(tabs)/index';
import Practice from '@/app/(tabs)/practice';
import Revise from '@/app/revise';
import Settings from '@/app/settings';
import TopicPage from '@/app/topic/[id]';
import { linkedTopics, topic, treePlace } from '@/content/syllabus';
import { addCard, ensureDeck, getDeck } from '@/core/deck';
import { at, setClock } from '@/core/time';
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

afterEach(() => setClock(() => Date.now()));

beforeEach(() => {
  setBackend(memoryBackend());
  ensureDeck();
});

test('Today hub shows the day, the counters and the next book unit', async () => {
  // The hub shows the block that is on now, so pin the clock: 10 Dec 2026, 08:30 IST, setup week, during the book's block.
  setClock(() => at(2026, 12, 10, 8, 30));
  await render(<Today />);
  expect(screen.getByText('Cards to revise')).toBeTruthy();
  // The main screen stays clear: the ring, the news list and commitments are closed until asked for.
  expect(screen.queryByText('Indian Express')).toBeNull();
  expect(screen.queryByText('Focus lock')).toBeNull();
  // A closed row still says what waits inside it.
  expect(screen.getByText('Not set today')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(/^Your day, 0 of \d+ done$/));
  await fireEvent.press(screen.getAllByLabelText(/^Done: /)[0]);
  await fireEvent.press(screen.getByLabelText('Close panel'));
  expect(screen.getByLabelText(/^Your day, 1 of \d+ done$/)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Current affairs'));
  expect(screen.getByText('Indian Express')).toBeTruthy();
  expect(screen.getByText('PIB and government sources')).toBeTruthy();
  // The book leads; the dated theme does not show.
  expect(screen.getByText('What economics is: choices, systems and sectors')).toBeTruthy();
  expect(screen.getByText('Start this unit')).toBeTruthy();
  expect(screen.queryByText('The monsoon')).toBeNull();
});

test('a link inside a sheet closes the sheet before it opens the next screen', async () => {
  await render(<Today />);
  await fireEvent.press(screen.getByLabelText('Current affairs'));
  await fireEvent.press(screen.getByText('Indian Express'));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/news', params: { view: 'ie' } });
  expect(screen.queryByText('Indian Express')).toBeNull();
});

test('Countdown shows days to Prelims; the cycle opens from the next date', async () => {
  await render(<Countdown />);
  expect(screen.getByText('Prelims 2028')).toBeTruthy();
  expect(screen.queryByText('The whole CSE 2028 cycle')).toBeNull();
  await fireEvent.press(screen.getByText(/^Next: /));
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

test('Topic page shows where the topic sits and the topics linked to it', async () => {
  await render(<TopicPage />);
  const place = treePlace('GS1.GEO.04')!;
  expect(screen.getByText(`Topic ${place.index + 1} of ${place.siblings.length} in this section`)).toBeTruthy();
  expect(screen.getByText('Same section')).toBeTruthy();
  expect(screen.getByText(/^You are here: /)).toBeTruthy();
  expect(screen.getByText('Linked topics')).toBeTruthy();
});

test('Linked topics come through shared themes, strongest first, labelled by theme, at most two per paper', () => {
  for (const id of ['GS1.GEO.04', 'GS2.CON.03', 'GS3.ECO.01']) {
    const t = topic(id);
    if (!t) continue;
    const links = linkedTopics(id);
    expect(links.length).toBeGreaterThan(0);
    expect(links.length).toBeLessThanOrEqual(5);
    for (const l of links) {
      expect(l.id).not.toBe(id);
      l.via.forEach((a) => expect(t.anchors).toContain(a));
      l.via.forEach((a) => expect(topic(l.id)!.anchors).toContain(a));
    }
    for (let i = 1; i < links.length; i++) expect(links[i - 1].via.length).toBeGreaterThanOrEqual(links[i].via.length);
    const papers = links.map((l) => l.id.split('.')[0]);
    papers.forEach((pp) => expect(papers.filter((x) => x === pp).length).toBeLessThanOrEqual(2));
  }
});

test('Settings opens after Today when Studio was never linked', async () => {
  const view = await render(<Today />);
  await view.unmount();
  await render(<Settings />);
  expect(screen.getByText('Sync now')).toBeTruthy();
});
