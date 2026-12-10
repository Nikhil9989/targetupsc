import { fireEvent, render, screen } from '@testing-library/react-native';

import News from '@/app/news';
import { getDeck } from '@/core/deck';
import { dkey, isoDay } from '@/core/time';
import { fromLive, liveArchive, newsMonths, paperKey, type Story } from '@/content/news';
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

const live = (date: string, n: number): Story[] =>
  Array.from({ length: n }, (_, i) =>
    fromLive({ title: `Story ${date} ${i}`, source: 'PIB', url: 'https://pib.gov.in/x', paper: 'GS3', topicIds: ['GS3.ECO.06'], what: 'W', why: 'Y', prelimsFact: 'F', mainsQuestion: 'Q', card: { q: `cq ${i}`, a: 'ca' } }, i, date, () => []),
  );

test('no sample stories: the day starts empty and says how it fills in', async () => {
  await render(<News />);
  await fireEvent.press(screen.getByText('Today’s five'));
  expect(screen.getByText('Today’s five are not in yet')).toBeTruthy();
  expect(screen.queryByText(/sample/i)).toBeNull();
});

test('months are built only from the days you fetched', () => {
  expect(paperKey('PSIR2.A.13')).toBe('PSIR');
  expect(paperKey('GS3.ECO.06')).toBe('GS3');
  setBackend(memoryBackend({ 'ca-live-2026-11-30': live('2026-11-30', 2), 'ca-live-2026-12-9': live('2026-12-09', 5) }));
  const m = newsMonths(liveArchive(), '2026-12-10');
  expect(m.map((x) => [x.n, x.items.length, x.sofar])).toEqual([
    ['November 2026', 2, false],
    ['December 2026', 5, true],
  ]);
  expect(newsMonths([], '2026-12-10')).toEqual([]);
});

test('a live story maps to the screen shape', () => {
  const s = fromLive(
    { title: 'T', source: 'PIB', url: 'https://pib.gov.in/x', paper: 'GS3', topicIds: ['GS3.ECO.06', 'STAT2.QES.02'], what: 'W', why: 'Y', prelimsFact: 'F', mainsQuestion: 'Q', card: { q: 'cq', a: 'ca' } },
    0,
    '2026-12-09',
    () => ['A11'],
  );
  expect(s.papers).toEqual(['GS3', 'STAT']);
  expect(s.anchors).toEqual(['A11']);
  expect(s.id).toBe('live-2026-12-09-0');
});

test('read a story, make a card in your own words', async () => {
  const today = live(isoDay(), 5);
  setBackend(memoryBackend({ ['ca-live-' + dkey()]: today }));
  await render(<News />);
  expect(screen.getByText('5 to read')).toBeTruthy();
  await fireEvent.press(screen.getByText('Start reading'));
  await fireEvent.changeText(screen.getByLabelText('Card back'), 'Inflation target band.');
  await fireEvent.press(screen.getByText('Add to deck'));
  expect(getDeck().find((c) => c.id === today[0].id)?.a).toBe('Inflation target band.');
  await fireEvent.press(screen.getByText(/^Done,/));
  expect(load<{ read: string[] }>('hub-ca-' + dkey(), { read: [] }).read).toEqual([today[0].id]);
});
