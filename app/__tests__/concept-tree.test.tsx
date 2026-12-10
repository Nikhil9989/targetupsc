/**
 * The lecture screen shows a lecture's concept tree (contract 1.7.0): coverage first, main concepts, one level
 * deeper at a time or all at once, passing mentions marked, and every node opening the video at its minute.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import NoteScreen from '@/app/note/[id]';
import { getNotes, importStudioNote, type StudioNewsNote } from '@/content/reading';
import { memoryBackend, setBackend } from '@/data/kv';

const sample = (require('../../contracts/teachmebetter/sample-news.json') as { notes: StudioNewsNote[] }).notes.find((n) => n.kind === 'lecture')!;

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({ id: 'ie-1bbf1tq' }),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeEach(() => setBackend(memoryBackend()));

test('a lecture opens as its concept tree: coverage, levels, open all, passing mentions, times', async () => {
  expect(sample.id).toBe('ie-1bbf1tq');
  importStudioNote(sample);
  expect(getNotes()[sample.id].tree).toBeTruthy();
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await render(<NoteScreen />);

  expect(screen.getByText('Concept tree')).toBeTruthy();
  expect(screen.getByText(/48 of 49 minutes of teaching are in the tree/)).toBeTruthy();
  expect(screen.getByText('No node holds what is taught in this minute')).toBeTruthy();
  // The short moment list gives way to the tree.
  expect(screen.queryByText('Lecture map')).toBeNull();

  // Main concepts first; deeper nodes appear level by level.
  expect(screen.getAllByText('Discretionary powers').length).toBeGreaterThan(0);
  expect(screen.queryByText('Qualifications')).toBeNull();
  expect(screen.getByText('Level 1 of 4')).toBeTruthy();
  await fireEvent.press(screen.getByText('One level deeper'));
  expect(screen.getByText('Qualifications')).toBeTruthy();
  expect(screen.queryByText('Nabam Rebia case (2016)')).toBeNull();
  await fireEvent.press(screen.getByText('One level deeper'));
  expect(screen.getByText('Nabam Rebia case (2016)')).toBeTruthy();
  expect(screen.getByText('Mentioned in passing')).toBeTruthy();

  expect(screen.queryByText(/Discretion is limited/)).toBeNull();
  await fireEvent.press(screen.getByText('Open all'));
  expect(screen.getByText(/Discretion is limited/)).toBeTruthy();
  expect(screen.queryByText('One level deeper')).toBeNull();
  await fireEvent.press(screen.getByText('Close all'));
  expect(screen.queryByText('Qualifications')).toBeNull();
  await fireEvent.press(screen.getByText('Open all'));

  // A node's time opens the lesson at that minute; an uncovered minute too.
  await fireEvent.press(screen.getByLabelText('Watch from 19:10'));
  expect(open).toHaveBeenLastCalledWith(sample.url);
  await fireEvent.press(screen.getByText('47:00–48:00'));
  expect(open).toHaveBeenCalledTimes(2);
});
