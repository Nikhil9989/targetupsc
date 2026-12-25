import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import PastSubject from '@/app/past-subject/[id]';
import Pyq from '@/app/pyq';
import Quiz from '@/app/quiz';
import { allPapers, isRoman, prelimsQuestions } from '@/content/pyq';
import { breakup, inSubject, SUBJECTS, subjectOf, topicCounts } from '@/content/pyq-subjects';
import { SECTIONS, topic } from '@/content/syllabus';
import { logAttempts } from '@/core/attempts';
import { subjectBank, subjectSet, triedIn } from '@/core/subject-quiz';
import { memoryBackend, setBackend } from '@/data/kv';

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));

beforeEach(() => {
  setBackend(memoryBackend());
  mockParams = {};
  jest.clearAllMocks();
});

describe('the bank itself', () => {
  const qs = allPapers().flatMap((p) => p.questions.map((q) => ({ p, q })));

  test('ids are unique, every question has text and real topics', () => {
    expect(new Set(qs.map((x) => x.q.id)).size).toBe(qs.length);
    const bad = qs.filter(({ q }) => !q.q || !q.t?.length || q.t.some((t) => !topic(t)));
    expect(bad.map((x) => x.q.id)).toEqual([]);
  });

  test('every Prelims paper has questions 1 to 100, four options and an answer with a reason', () => {
    for (const p of allPapers().filter((x) => x.stage === 'prelims')) {
      expect(p.questions.map((q) => q.n)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
      const bad = p.questions.filter((q) => new Set(q.o).size !== 4 || !(q.ans?.dropped || (q.a! >= 0 && q.a! <= 3)) || !q.x);
      expect(bad.map((q) => q.id)).toEqual([]);
    }
  });

  test('statement numbers in the options point at statements that exist', () => {
    const bad = qs.filter(({ q }) => {
      if (!q.st?.length || !q.o) return false;
      const used = q.o.flatMap((o) => (/^(Both )?[\dI]/.test(o) && /^[\dIV, andoly]+$/.test(o) ? (o.match(/\d+/g) ?? []) : [])).map(Number);
      return used.some((n) => n > q.st!.length);
    });
    expect(bad.map((x) => x.q.id)).toEqual([]);
  });
});

test('every syllabus section that Prelims GS I or Mains tests belongs to one subject', () => {
  for (const s of SECTIONS.filter((x) => !['CSAT', 'LANG', 'ENG'].includes(x.paper))) {
    const id = `${s.paper}.${s.code}`;
    expect([id, SUBJECTS.filter((x) => x.in.includes(s.paper) || x.in.includes(id)).length]).toEqual([id, 1]);
  }
  expect(subjectOf('GS1.MOD.08')?.id).toBe('history');
  expect(subjectOf('PSIR2.A.01')?.id).toBe('psir');
  expect(subjectOf(undefined)).toBeUndefined();
});

test('subject counts add up to each year’s paper', () => {
  for (const stage of ['prelims', 'mains'] as const) {
    const b = breakup(stage);
    b.years.forEach((y, i) => {
      const asked = allPapers().filter((p) => p.stage === stage && p.year === y).reduce((s, p) => s + p.questions.length, 0);
      expect([y, b.rows.reduce((s, r) => s + r.byYear[i], 0)]).toEqual([y, asked]);
    });
    for (const r of b.rows) expect(inSubject(r.subject.id, stage)).toHaveLength(r.total);
  }
});

test('statements take roman numbers only where UPSC used them', () => {
  expect(isRoman({ st: ['a', 'b'], tail: 'Which of the statements given above is/are correct?', o: ['I only', 'II only', 'Both I and II', 'Neither I nor II'] })).toBe(true);
  expect(isRoman({ st: ['a', 'b'], tail: '', o: ['1 only', '2 only', 'Both 1 and 2', 'Neither 1 nor 2'] })).toBe(false);
  expect(isRoman({ o: ['I', 'II', 'III', 'IV'] })).toBe(false);
});

test('a subject set brings untried questions first, then misses, then ones he got right', () => {
  const bank = subjectBank('society');
  expect(bank.length).toBeGreaterThan(3);
  const row = (qid: string, res: 'right' | 'wrong') => ({ src: 'quiz' as const, qid, p: 'GS' as const, t: [], ty: 'direct' as const, res, cf: null, cut: 0 });
  logAttempts([row(bank[0].id, 'right'), row(bank[1].id, 'wrong')]);
  const all = subjectSet('society', bank.length);
  expect(all[all.length - 1].id).toBe(bank[0].id);
  expect(all[all.length - 2].id).toBe(bank[1].id);
  expect(triedIn('society')).toEqual({ tried: 2, of: bank.length });
});

test('Past papers opens on the subject table; a subject opens its own page', async () => {
  await render(<Pyq />);
  expect(screen.getByText('Questions by subject and year')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(/^Economy, \d+ questions$/));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/past-subject/[id]', params: { id: 'economy', stage: 'prelims' } });
  await fireEvent.press(screen.getByText('Mains'));
  expect(screen.getByLabelText(/^Ethics, \d+ questions$/)).toBeTruthy();
  await fireEvent.press(screen.getByText('By year'));
  expect(screen.queryByText('Questions by subject and year')).toBeNull();
  expect(screen.getByText(/^Mains \d{4} · /)).toBeTruthy();
});

test('a subject page filters by year and by topic, and starts practice', async () => {
  mockParams = { id: 'economy', stage: 'prelims' };
  await render(<PastSubject />);
  const hits = inSubject('economy', 'prelims');
  const y2016 = hits.filter((h) => h.paper.year === 2016).length;
  await fireEvent.press(screen.getByLabelText(`2016: ${y2016} questions`));
  expect(screen.getByText('Questions from 2016')).toBeTruthy();
  expect(screen.getAllByLabelText(/^2016, Q\d+/)).toHaveLength(Math.min(20, y2016));
  const top = topicCounts(hits)[0];
  expect(screen.queryByText('Topics asked most')).toBeNull();
  await fireEvent.press(screen.getByText('Show all'));
  await fireEvent.press(screen.getByText(topic(top.id)!.title));
  expect(screen.getByText('Questions on this topic')).toBeTruthy();
  expect(screen.queryByText('Questions from 2016')).toBeNull();
  await fireEvent.press(screen.getByText('Practise 10 questions'));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/quiz', params: { subject: 'economy' } });
});

test('the quiz opens straight on a subject’s ten questions', async () => {
  mockParams = { subject: 'polity' };
  await render(<Quiz />);
  expect(screen.getByText('1 of 10')).toBeTruthy();
  expect(prelimsQuestions().length).toBeGreaterThan(900);
});
