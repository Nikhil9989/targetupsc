import { fireEvent, render, screen } from '@testing-library/react-native';

import Mocks from '@/app/mocks';
import { getDeck } from '@/core/deck';
import { analyse, MOCK_DATES, newHall, nextMock, paperQuestions, preRankBand, SCHEDULE } from '@/core/mocks';
import { dayNoOfIso } from '@/core/time';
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

test('schedule runs from the diagnostic to Mains 2028, in order', () => {
  expect(SCHEDULE[0].d).toBe('2026-12-13');
  expect(SCHEDULE.at(-1)!.d).toBe('2028-08-18');
  expect(MOCK_DATES.length).toBeGreaterThan(40);
  expect(nextMock(dayNoOfIso('2027-01-01'))!.d).toBe('2027-01-31');
});

test('papers resolve to real bank questions', () => {
  expect(paperQuestions('GS')).toHaveLength(14);
  expect(paperQuestions('CSAT')).toHaveLength(8);
});

test('analysis: only the sheet scores; two bubbles are wrong; lost transfers are counted', () => {
  const h = newHall('GS');
  const [q0, q1, q2] = h.qs;
  h.book[0].tick = q0.a;
  h.omr[0] = [q0.a]; // right
  h.book[1].tick = q1.a; // ticked, never shaded
  h.omr[2] = [0, 1]; // two bubbles
  h.book[2].tick = q2.a;
  const R = analyse(h);
  expect(R.rows[0].res).toBe('right');
  expect(R.rows[1].xfer).toBe('lost');
  expect(R.rows[2].res).toBe('multi');
  expect(R.net).toBeCloseTo(2 - 2 / 3, 5);
  expect(R.bookNet).toBeCloseTo(6, 5);
  expect(R.scaled).toBeCloseTo(((2 - 2 / 3) / 28) * 200, 5);
});

test('rank band widens with lower scores and qualifies near the cutoff', () => {
  const [lo, hi] = preRankBand(110);
  expect(lo).toBeLessThan(hi);
  expect(preRankBand(60)[0]).toBeGreaterThan(hi);
});

test('hall flow: checklist, shade one, hand in, results and cards', async () => {
  await render(<Mocks />);
  await fireEvent.press(screen.getByLabelText('Practise CSAT, Paper II'));
  expect(screen.getByText('Tick all four to enter')).toBeTruthy();
  for (const c of screen.getAllByRole('checkbox')) await fireEvent.press(c);
  await fireEvent.press(screen.getByText('Enter the hall'));
  await fireEvent.press(screen.getByText(/^OMR sheet/));
  const q0 = paperQuestions('CSAT')[0];
  await fireEvent.press(screen.getByLabelText(`Question 1 option ${'abcd'[q0.a]}`));
  await fireEvent.press(screen.getByText('Hand in the sheet'));
  await fireEvent.press(screen.getByText('Hand in'));
  expect(screen.getByText('Qualifying')).toBeTruthy();
  expect(load<unknown[]>('mock-history', []).length).toBe(1);
  expect(load<{ src: string }[]>('q-attempts', []).every((a) => a.src === 'mock')).toBe(true);
  expect(load<unknown[]>('q-attempts', []).length).toBeGreaterThan(0);
  // the 7 blanks become cards
  expect(getDeck().filter((c) => c.id.startsWith('pyq-c-')).length).toBe(7);
});
