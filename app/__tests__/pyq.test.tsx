import { fireEvent, render, screen } from '@testing-library/react-native';

import Pyq from '@/app/pyq';
import { question } from '@/content/answers';
import { answerSource, asAnswerQuestion, byTopic, prelimsQuestions, setPapers, stats, type PyqPaper } from '@/content/pyq';
import { memoryBackend, setBackend } from '@/data/kv';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() }, useLocalSearchParams: () => ({}) }));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));

const pre: PyqPaper = {
  id: 'P2025-GS1',
  stage: 'prelims',
  year: 2025,
  paper: 'GS1',
  exam: 'Civil Services (Preliminary) Examination, 2025',
  source: { url: 'https://upsc.gov.in/x.pdf', publisher: 'UPSC', note: '' },
  answers: 'claude',
  questions: [
    { id: 'P2025-GS1-1', n: 1, q: 'With reference to investments, consider the following:', st: ['Bonds', 'Hedge Funds', 'Stocks', 'Venture Capital'], tail: 'How many of the above are treated as Alternative Investment Funds?', o: ['Only one', 'Only two', 'Only three', 'All the four'], a: 1, ans: { by: 'official', source: 'UPSC key' }, x: 'Hedge funds and VC are AIFs.', t: ['PRE.ECO.02'], pages: [3], ocrMatch: 0.97 },
    { id: 'P2025-GS1-2', n: 2, q: 'Dropped one', o: ['a', 'b', 'c', 'd'], a: 0, ans: { by: 'official', dropped: true }, pages: [3], ocrMatch: 1 },
    { id: 'P2025-GS1-3', n: 3, q: 'Claude one', o: ['w', 'x', 'y', 'z'], a: 2, ans: { by: 'claude', confidence: 'low' }, t: ['PRE.ECO.02'], pages: [4], ocrMatch: 0.6, check: true },
  ],
};
const mains: PyqPaper = {
  id: 'M2025-GS2',
  stage: 'mains',
  year: 2025,
  paper: 'GS2',
  exam: 'Civil Services (Main) Examination, 2025',
  source: { url: 'https://upsc.gov.in/y.pdf', publisher: 'UPSC', note: '' },
  answers: 'none',
  questions: [{ id: 'M2025-GS2-3', n: 3, q: 'Compare and contrast the President’s power to pardon in India and in the USA.', marks: 10, words: 150, directive: 'Compare and contrast', t: ['GS2.POL.04'], pages: [2], ocrMatch: 0.95 }],
};

beforeEach(() => {
  setBackend(memoryBackend());
  setPapers([pre, mains]);
});

test('Prelims PYQs join the quiz format, leaving out dropped questions, and say whose answer it is', () => {
  const qs = prelimsQuestions();
  expect(qs.map((q) => q.id)).toEqual(['P2025-GS1-1', 'P2025-GS1-3']);
  expect(qs[0]).toMatchObject({ src: '2025', p: 'GS', a: 1, by: 'official' });
  expect(qs[0].x).toContain('official key');
  expect(qs[1].x).toContain('not yet checked');
  expect(answerSource(pre.questions[1])).toBe('UPSC dropped this question');
});

test('a Mains PYQ opens in Write an answer with time, words and source', () => {
  const aw = asAnswerQuestion('M2025-GS2-3')!;
  expect(aw).toMatchObject({ t: 'gs', w: 150, m: 10, min: 7, d: 'Compare and contrast', from: 'UPSC Mains 2025 GS II, Q3' });
  expect(question('M2025-GS2-3')?.q).toContain('power to pardon');
});

test('topic lookup and counts', () => {
  expect(byTopic('PRE.ECO.02').map((h) => h.q.n)).toEqual([1, 3]);
  expect(stats()).toMatchObject({ prelimsQuestions: 3, official: 2, mainsQuestions: 1 });
});

test('past papers screen: pick first, then the answer and its source', async () => {
  await render(<Pyq />);
  await fireEvent.press(screen.getByText('By year'));
  await fireEvent.press(screen.getByLabelText(/^Q1:/));
  expect(screen.getByText('Pick one before you see the answer.')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Option a'));
  expect(screen.getByText('Answer: (b)')).toBeTruthy();
  expect(screen.getByText('Answer from UPSC’s official key')).toBeTruthy();
  await fireEvent.press(screen.getByText('Mains'));
  await fireEvent.press(screen.getByLabelText(/^Q3:/));
  expect(screen.getByText('Write this answer')).toBeTruthy();
});

test('empty bank explains itself', async () => {
  setPapers([]);
  await render(<Pyq />);
  expect(screen.getByText('The past-paper bank is being built')).toBeTruthy();
});
