import { fireEvent, render, screen } from '@testing-library/react-native';

import News from '@/app/news';
import { getDeck } from '@/core/deck';
import { dkey } from '@/core/time';
import { fromLive, monthItems, MONTHS, paperKey, SAMPLE_TODAY } from '@/content/news';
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

test('sample stories are tied to real topic IDs; the month includes today', () => {
  expect(SAMPLE_TODAY).toHaveLength(5);
  expect(paperKey('PSIR2.A.13')).toBe('PSIR');
  expect(paperKey('GS3.ECO.06')).toBe('GS3');
  const dec = MONTHS.findIndex((m) => m.sofar);
  expect(monthItems(dec, SAMPLE_TODAY).length).toBe(MONTHS[dec].items.length + 5);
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
  await render(<News />);
  expect(screen.getByText('5 to read')).toBeTruthy();
  await fireEvent.press(screen.getByText('Start reading'));
  await fireEvent.changeText(screen.getByLabelText('Card back'), 'Four per cent, two to six band.');
  await fireEvent.press(screen.getByText('Add to deck'));
  expect(getDeck().find((c) => c.id === SAMPLE_TODAY[0].id)?.a).toBe('Four per cent, two to six band.');
  await fireEvent.press(screen.getByText(/^Done ·/));
  expect(load<{ read: string[] }>('hub-ca-' + dkey(), { read: [] }).read).toEqual([SAMPLE_TODAY[0].id]);
});
