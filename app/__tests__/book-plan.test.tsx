/** The book leads the day: what comes next, what the day plan and the quiz take from it, and the Learn tab. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import Today from '@/app/(tabs)/index';
import Learn from '@/app/(tabs)/learn';
import { READ_KEY, UNITS, type Unit } from '@/content/books';
import { finishedCount, getLog, LAST_KEY, markPart, nextGroup, nextStep, PATH, startedQuestions, stepOn } from '@/core/book-plan';
import { getCov } from '@/core/coverage';
import { buildRound, studied, windowOf } from '@/core/rounds';
import { dayPlan, today } from '@/core/schedule';
import { at, dayNo, DAY, setClock } from '@/core/time';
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

const TUE = at(2026, 12, 22, 9); // the day Nikhil saw "pollution" on Today
beforeEach(() => {
  setBackend(memoryBackend());
  setClock(() => TUE);
});
afterEach(() => setClock(() => Date.now()));
const finish = (u: Unit, ms = TUE) => u.sections.forEach((s) => markPart(u, s.id, true, ms));
const main = (ms = TUE) => dayPlan(today(ms)).find((b) => b.act === 'book')!;

test('the path holds every unit once, in stage order: chapters 1, 6, 2, 3 first', () => {
  expect(PATH.length).toBe(UNITS.length);
  expect(new Set(PATH.map((s) => s.unit.id)).size).toBe(UNITS.length);
  expect([...new Set(PATH.filter((s) => s.stage === 1).map((s) => s.chapter))]).toEqual(['1', '6', '2', '3']);
});

test('next is the first unfinished unit, unless the one last open is half done', () => {
  expect(nextStep()!.unit).toBe(PATH[0].unit);
  const far = PATH[20].unit;
  save(LAST_KEY, far.id);
  expect(nextStep()!.unit).toBe(PATH[0].unit); // only opened, not started
  markPart(far, far.sections[0].id, true);
  expect(nextStep()!.unit).toBe(far);
  finish(far);
  expect(nextStep()!.unit).toBe(PATH[0].unit);
  finish(PATH[0].unit);
  expect(nextStep()!.unit).toBe(PATH[1].unit);
  expect(finishedCount()).toBe(2);
});

test('a unit resumes on its first open step; unticking a part reopens it', () => {
  const u = PATH[0].unit;
  u.sections.filter((s) => s.group === 'learn').forEach((s) => markPart(u, s.id, true));
  expect(nextGroup(u)).toBe('see');
  markPart(u, 's0', false);
  expect(nextGroup(u)).toBe('learn');
});

test('finishing a unit links its topics on the syllabus map and dates it', () => {
  const u = PATH[0].unit;
  markPart(u, u.sections[0].id, true);
  expect(getCov()[u.syllabus[0]]).toBeUndefined();
  finish(u);
  u.syllabus.forEach((t) => expect(getCov()[t].l).toBe(dayNo(TUE)));
  expect(getLog()[u.id].done).toBe(dayNo(TUE));
});

test('the date alone never changes the topic; finishing the unit does, from the next day', () => {
  const week = [0, 1, 2, 3, 4].map((d) => {
    setClock(() => TUE + d * DAY);
    return main(TUE + d * DAY).unit;
  });
  expect(new Set(week)).toEqual(new Set([PATH[0].unit.id]));
  setClock(() => TUE);
  save(LAST_KEY, PATH[0].unit.id);
  finish(PATH[0].unit);
  expect(main().unit).toBe(PATH[0].unit.id); // today keeps its name
  expect(stepOn(dayNo(TUE) + 1)!.unit).toBe(PATH[1].unit);
});

test('the day keeps the same blocks and times with and without the book, so ticks and locks still match', () => {
  const shape = () => dayPlan(today(TUE)).map((b) => [b.id, b.start, b.end, b.kind]);
  const withBook = shape();
  save(READ_KEY, Object.fromEntries(UNITS.map((u) => [u.id, u.sections.map((s) => s.id)])));
  expect(nextStep()).toBeNull();
  expect(dayPlan(today(TUE)).some((b) => b.act === 'learn')).toBe(true); // themes lead again
  expect(shape()).toEqual(withBook);
});

test('the evening quiz asks about the unit studied, never a unit not started', () => {
  const u = PATH[0].unit;
  expect(startedQuestions()).toHaveLength(0);
  markPart(u, 's0', true);
  const w = windowOf('daily', dayNo(TUE));
  expect(studied(w, dayNo(TUE)).fallback).toBe(false);
  const ids = buildRound(w, dayNo(TUE)).items.flatMap((i) => (i.k === 'mcq' ? [i.q.id] : []));
  expect(ids.filter((x) => x.startsWith(`book-${u.id}-`)).length).toBeGreaterThan(0);
  expect(ids.filter((x) => x.startsWith('book-') && !x.startsWith(`book-${u.id}-`))).toEqual([]);
});

test('Today opens the unit on its step, and shows only unread headlines', async () => {
  const story = (id: string, h: string) => ({ id, h, date: '2026-12-22', papers: ['GS3'], topics: [], anchors: [], facts: [], card: { q: '', a: '' } });
  save('ca-live-2026-12-22', [story('a', 'Repo rate held'), story('b', 'New crop data')]);
  save('hub-ca-2026-12-22', { read: ['a'], card: [] });
  await render(<Today />);
  await fireEvent.press(screen.getByLabelText('1 Current affairs'));
  expect(screen.getByText('New crop data')).toBeTruthy();
  expect(screen.queryByText('Repo rate held')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Close panel'));
  await fireEvent.press(screen.getByText('Start this unit'));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/unit/[id]', params: { id: PATH[0].unit.id, g: 'learn' } });
});

test('Learn leads with the unit and its stage; the theme is one row, not the headline', async () => {
  await render(<Learn />);
  expect(screen.getByText(PATH[0].unit.title)).toBeTruthy();
  await fireEvent.press(screen.getByText('Stage 1: Core'));
  expect(screen.getByText('National Income')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Close panel'));
  await fireEvent.press(screen.getByText('More to learn from'));
  expect(screen.getByText('One theme across papers')).toBeTruthy();
  expect(load(LAST_KEY, null)).toBeNull();
});
