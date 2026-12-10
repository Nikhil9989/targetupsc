import { fireEvent, render, screen } from '@testing-library/react-native';

import ExamStructure from '@/app/exam';
import PaperPage from '@/app/paper/[id]';
import { GUIDES, TOTALS } from '@/content/exam-structure';
import { PAPERS, topicsOf } from '@/content/syllabus';
import { memoryBackend, setBackend } from '@/data/kv';

let mockParams: { id: string } = { id: 'PRE' };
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

test('marks add up to the official scheme', () => {
  const rank = GUIDES.filter((g) => g.role === 'rank');
  const written = rank.filter((g) => g.stage === 'Mains').reduce((s, g) => s + g.marks, 0);
  expect(written).toBe(TOTALS.written);
  expect(written + TOTALS.interview).toBe(TOTALS.final);
  // 11 papers: 2 Prelims + 9 Mains (the Optional pair counts as two).
  expect(GUIDES.filter((g) => g.stage !== 'Interview').length + 1).toBe(11);
});

test('every syllabus paper belongs to a guide', () => {
  const fed = new Set(GUIDES.flatMap((g) => g.feeds));
  PAPERS.forEach((p) => expect(fed.has(p.id)).toBe(true));
  GUIDES.forEach((g) => g.feeds.forEach((f) => expect(topicsOf(f).length).toBeGreaterThan(0)));
});

test('overview shows stages, gates and the self-check', async () => {
  await render(<ExamStructure />);
  expect(screen.getByText('1. Prelims')).toBeTruthy();
  expect(screen.getByText('Paper A: Telugu')).toBeTruthy();
  expect(screen.getAllByText('Just pass').length).toBeGreaterThan(1);
  await fireEvent.press(screen.getAllByText('No')[0]);
  expect(screen.getByText(/Prelims only decides who writes Mains/)).toBeTruthy();
});

test('paper page lists its syllabus blocks and opens topics', async () => {
  mockParams = { id: 'GS2' };
  await render(<PaperPage />);
  expect(screen.getByText('What it really is')).toBeTruthy();
  const block = screen.getByText(/^Indian Constitution: history/);
  await fireEvent.press(block);
  expect(screen.getAllByText(/GS2\.CON\.\d\d/).length).toBeGreaterThan(0);
});

test('an Optional paper id opens the Optional guide with both subjects', async () => {
  mockParams = { id: 'STAT1' };
  await render(<PaperPage />);
  expect(screen.getByText('Optional, Papers 1 and 2')).toBeTruthy();
  expect(screen.getByText(/^PSIR Paper 1/)).toBeTruthy();
  expect(screen.getByText(/^Statistics Paper 2/)).toBeTruthy();
});
