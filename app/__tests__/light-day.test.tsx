import { fireEvent, render, screen } from '@testing-library/react-native';

import LightDay from '@/app/light-day';
import { ensureDeck } from '@/core/deck';
import { getDays, logDay, markFull, recentLight, weekCount } from '@/core/days';
import { at, DAY, dkey, setClock } from '@/core/time';
import { memoryBackend, setBackend } from '@/data/kv';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const T0 = at(2026, 12, 17, 9); // a Thursday
beforeEach(() => {
  setBackend(memoryBackend());
  setClock(() => T0);
  ensureDeck();
});

test('a light day counts; a rest day does not; full is never downgraded', () => {
  logDay('light', T0 - DAY);
  logDay('rest', T0 - 2 * DAY);
  expect(weekCount(T0)).toBe(1);
  expect(recentLight(T0)).toBe(2);
  markFull(T0);
  markFull(T0);
  expect(getDays()[dkey(T0)]).toBe('full');
});

test('rest today logs a rest day', async () => {
  await render(<LightDay />);
  await fireEvent.press(screen.getByText('Unwell? Rest today'));
  expect(getDays()[dkey(T0)]).toBe('rest');
  expect(screen.getByText('Rest today')).toBeTruthy();
});

test('four small tasks finish the light day', async () => {
  await render(<LightDay />);
  await fireEvent.press(screen.getByText('Make it a light day'));
  // news task: read and finish
  await fireEvent.press(screen.getByLabelText('One news story'));
  await fireEvent.press(screen.getAllByText('Done').at(-1)!);
  expect(screen.getByLabelText('One news story, done')).toBeTruthy();
  expect(getDays()[dkey(T0)]).toBeUndefined();
});
