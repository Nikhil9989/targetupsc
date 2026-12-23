import { fireEvent, render, screen } from '@testing-library/react-native';

import Progress from '@/app/progress';
import { logDay } from '@/core/days';
import { COMMIT_KEY, mondayOf, optionalEvidence, weekStats, type Commit } from '@/core/progress';
import { at, DAY, dayNo, setClock } from '@/core/time';
import { load, memoryBackend, save, setBackend } from '@/data/kv';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const SUN = at(2027, 1, 10, 18); // Sunday of week 4, round 1
beforeEach(() => {
  setBackend(memoryBackend());
  setClock(() => SUN);
});

test('week stats come from the stored logs', () => {
  logDay('full', SUN - 2 * DAY);
  logDay('light', SUN - DAY);
  logDay('rest', SUN);
  save('quiz-history', [{ at: SUN - DAY, marks: 6, max: 10 }]);
  save('rev-log', [
    [dayNo(SUN), 1],
    [dayNo(SUN), 0],
  ]);
  save('aw-hist', [{ day: dayNo(SUN), id: 'q01', t: 'gs', r: [1, 1, 1, 1, 1, 1], s10: 3.5 }]);
  save('themes-closed', { A01: dayNo(SUN) - 3, A02: dayNo(SUN) - 20 });
  const w = weekStats(4).at(-1)!;
  expect(w.mon).toBe(mondayOf(SUN));
  expect(w.days).toBe(2);
  expect(w.quiz).toBe(60);
  expect(w.ret).toBe(50);
  expect(w.ans).toBe(3.5);
  expect(w.themes).toBe(1);
});

test('optional evidence splits PSIR and Statistics', () => {
  save('quiz-weak', { 'PSIR1.A.01': { n: 4, miss: 1 }, 'STAT1.PRB.01': { n: 2, miss: 2 } });
  const ev = optionalEvidence();
  expect(ev.psir.quiz).toBe(75);
  expect(ev.stat.quiz).toBe(0);
});

test('sign next week: obstacle fills the if-then, commitment is saved', async () => {
  await render(<Progress />);
  expect(screen.getByText('Sunday review')).toBeTruthy();
  await fireEvent.press(screen.getByText('2. Reflect'));
  await fireEvent.press(screen.getByText('Phone'));
  await fireEvent.press(screen.getByLabelText('Close panel'));
  await fireEvent.press(screen.getByText('3. Commit to next week'));
  await fireEvent.press(screen.getByText('Seven answers, one a day'));
  await fireEvent.press(screen.getByText('Sign next week'));
  const c = load<Commit | null>(COMMIT_KEY, null)!;
  expect(c.week).toBe(mondayOf(SUN) + 7);
  expect(c.ifThen[0]).toBe('I reach for my phone before noon');
  expect(screen.getByText('Next week starts Monday, fresh.')).toBeTruthy();
});
