import { fireEvent, render, screen } from '@testing-library/react-native';

import Learn from '@/app/(tabs)/learn';
import SyllabusMap from '@/app/syllabus';
import Library from '@/app/library';
import { evaluateOffline } from '@/core/explain';
import { builtLesson, lessonFor } from '@/content/lessons';
import { ANCHORS } from '@/content/syllabus';
import { load, memoryBackend, setBackend } from '@/data/kv';
import { getCov } from '@/core/coverage';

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

describe('lessons', () => {
  test('A01 carries the written monsoon content with working regex rubrics', () => {
    const L = lessonFor('A01');
    expect(L.written).toBe(true);
    expect(L.explain.map((c) => c.id)).toEqual(['mech', 'price', 'data']);
    expect(L.explain[0].keys[0].re).toBeInstanceOf(RegExp);
  });
  test('every anchor builds a lesson', () => {
    for (const a of ANCHORS) {
      const L = lessonFor(a.id);
      expect(L.angles.length).toBeGreaterThan(0);
      expect(L.depth.cps).toHaveLength(3);
    }
    expect(builtLesson(ANCHORS[5]).written).toBe(false);
  });
});

describe('offline explanation check (prototype rubric)', () => {
  const L = lessonFor('A01');
  const mech = L.explain[0];
  test('a good explanation scores well and marks its words', () => {
    const e = evaluateOffline('In summer the land heats faster than the sea, so low pressure forms over north-west India. Moist south-west winds rush in from the Arabian Sea. The ITCZ moves north and the jet streams shift. El Niño years weaken it, which hurts kharif crops and raises food prices.', mech, L);
    expect(e.c).toBeGreaterThanOrEqual(4);
    expect(e.a).toBe(5);
    expect(e.l).toBeGreaterThan(0);
    expect(e.marks.length).toBeGreaterThan(3);
  });
  test('a misconception lowers accuracy and is flagged with a fix', () => {
    const e = evaluateOffline('The sea heats faster than the land, and El Niño brings more rain to India with moist winds.', mech, L);
    expect(e.mis.length).toBeGreaterThan(0);
    expect(e.a).toBeLessThan(5);
    expect(e.marks.some((m) => m.wrong)).toBe(true);
    expect(e.gapCards.length).toBeGreaterThan(0);
  });
});

test('Learn walks the steps and the Ask guess reveals where the day ends', async () => {
  await render(<Learn />);
  expect(screen.getByText('The monsoon')).toBeTruthy();
  await fireEvent.press(screen.getByText('🌾 Food'));
  expect(screen.getByText(/Where today ends/i)).toBeTruthy();
  await fireEvent.press(screen.getByText(/Next: Papers/));
  expect(screen.getByText('One idea, every paper')).toBeTruthy();
});

test('closing the theme lights its topics on the map', async () => {
  const { markLinked } = require('@/core/coverage');
  markLinked(ANCHORS[0].topics);
  expect(Object.keys(load('syl-cov', {}))).toEqual(expect.arrayContaining(ANCHORS[0].topics));
  expect(Object.keys(getCov()).length).toBe(ANCHORS[0].topics.length);
});

test('Syllabus map and Library render', async () => {
  await render(<SyllabusMap />);
  expect(screen.getByText('Sunday gap sweep')).toBeTruthy();
  await render(<Library />);
  expect(screen.getByText('From TeachMeBetter Studio')).toBeTruthy();
});
