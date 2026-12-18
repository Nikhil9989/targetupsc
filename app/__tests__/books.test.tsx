import { fireEvent, render, screen } from '@testing-library/react-native';

import BookScreen from '@/app/book';
import UnitScreen from '@/app/unit/[id]';
import { GROUPS, SUBJECTS, UNITS, cardId, spans, unitsForChapter, unitsForTopic } from '@/content/books';
import { topic } from '@/content/syllabus';
import { getDeck } from '@/core/deck';
import { load, memoryBackend, setBackend } from '@/data/kv';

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

beforeEach(() => setBackend(memoryBackend()));

test('every unit hangs on the hierarchy: subject, chapter, sections, syllabus', () => {
  expect(SUBJECTS.length).toBeGreaterThan(0);
  expect(UNITS.length).toBeGreaterThan(0);
  const b = SUBJECTS[0].books[0];
  UNITS.forEach((u) => {
    // 15 parts plus "7a. Then and now", where older figures are kept beside the latest (Nikhil, 2026-12-18).
    expect(u.sections.length).toBe(16);
    expect(u.sections.some((s) => s.special === 'trend')).toBe(true);
    expect((u.trend ?? []).length).toBeGreaterThanOrEqual(4);
    GROUPS.forEach((g) => expect(u.sections.some((s) => s.group === g.id)).toBe(true));
    u.syllabus.forEach((t) => expect(topic(t)).toBeTruthy());
    expect(unitsForChapter(b, u.bookSections[0].split('.')[0])).toContainEqual(u);
    u.mcqs.forEach((m) => {
      expect(m.options).toHaveLength(4);
      expect(m.answer).toBeGreaterThanOrEqual(0);
    });
  });
  expect(unitsForTopic('GS3.ECO.09').map((u) => u.id)).toContain('eco-11a');
  expect(spans('a **b** c')).toEqual([{ s: 'a ', b: false }, { s: 'b', b: true }, { s: ' c', b: false }]);
});

test('book screen: stages, chapters that open to their units and sections', async () => {
  mockParams = { subject: 'economy' };
  await render(<BookScreen />);
  expect(screen.getByText(/^Stage 1: /)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Chapter 11, External Sector'));
  expect(screen.getByText("Balance of Payments: India's account with the world")).toBeTruthy();
});

test('unit reader: four groups, explain back, cards into the deck, questions', async () => {
  mockParams = { id: 'eco-11a' };
  const u = UNITS.find((x) => x.id === 'eco-11a')!;
  await render(<UnitScreen />);
  expect(screen.getByText('The big idea in one story')).toBeTruthy();
  await fireEvent.press(screen.getAllByText('Got it')[0]);
  expect((load<Record<string, string[]>>('book-unit-read', {}))['eco-11a']).toEqual(['s0']);

  await fireEvent.press(screen.getByRole('tab', { name: /^Test yourself/ }));
  await fireEvent.changeText(screen.getByLabelText('Your explanation 1'), 'Every transaction is written twice, so it balances.');
  await fireEvent.press(screen.getAllByText('Show the key points')[0]);
  expect(screen.getByText('Did you say…')).toBeTruthy();

  await fireEvent.press(screen.getByText(`Add these ${u.cards.length} cards to my deck`));
  expect(getDeck().filter((c) => c.id.startsWith('book-eco-11a-')).length).toBe(u.cards.length);
  expect(getDeck().find((c) => c.id === cardId(u, 0))?.topics).toEqual(u.syllabus);

  const m = u.mcqs[0];
  await fireEvent.press(screen.getAllByText(`(${'abcd'[m.answer]}) ${m.options[m.answer]}`)[0]);
  expect(screen.getAllByText(/^Right\./).length).toBe(1);
});
