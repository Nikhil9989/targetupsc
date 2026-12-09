import { fireEvent, render, screen } from '@testing-library/react-native';

import Interview from '@/app/interview';
import { fill, judge, pickMock, questionsFor } from '@/content/interview';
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

test('questions fill from the form; blanks read as the field name', () => {
  expect(fill('What is {home} known for?', {})).toBe('What is hometown known for?');
  expect(fill('What is {home} known for?', { home: 'Guntur' })).toBe('What is Guntur known for?');
  expect(questionsFor('PSIR').some((q) => q.opt === 'STAT')).toBe(false);
});

test('mock board opens with the chair and skips questions with blank form lines', () => {
  const ids = pickMock({}, {}, 'PSIR', () => 0);
  expect(ids[0]).toBe('q1');
  expect(ids).not.toContain('q5'); // needs hometown
  expect(new Set(ids).size).toBe(ids.length);
});

test('honest “I don’t know” lifts integrity; balance words lift judgement', () => {
  const a = judge([{ q: 'x', a: 'I don’t know, sir.', fu: false }]);
  const b = judge([{ q: 'x', a: 'Long answer that sees both sides: it helps farmers, however it costs the state 2% of GDP, so we should phase it.', fu: false }]);
  expect(a.pts.integ).toBeGreaterThan(b.pts.integ);
  expect(b.pts.bal).toBeGreaterThan(a.pts.bal);
});

test('locked until the Mains result; preview opens the form', async () => {
  await render(<Interview />);
  expect(screen.getByText('Opens after your Mains result')).toBeTruthy();
  await fireEvent.press(screen.getByText('Preview it'));
  await fireEvent.changeText(screen.getByLabelText('Hometown (district)'), 'Guntur');
  expect(load<Record<string, string>>('pt-daf', {}).home).toBe('Guntur');
});
