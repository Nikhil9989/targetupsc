import { fireEvent, render, screen } from '@testing-library/react-native';

import Learn from '@/app/(tabs)/learn';
import SyllabusMap from '@/app/syllabus';
import Library from '@/app/library';
import { evaluateOffline } from '@/core/explain';
import { builtLesson, lessonFor, withStudio, writtenLesson } from '@/content/lessons';
import { LESSON_JSON } from '@/content/lessons/index';
import { storePack, type Pack } from '@/content/packs';
import { topic } from '@/content/syllabus';
import { ANCHORS } from '@/content/syllabus';
import { load, memoryBackend, setBackend } from '@/data/kv';
import { getCov } from '@/core/coverage';
import { at, setClock } from '@/core/time';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeEach(() => {
  setBackend(memoryBackend());
  // a fixed day whose theme is A01, the monsoon (the setup week before round 1); the real date moves on
  setClock(() => at(2026, 12, 10, 9));
});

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
  test('every written lesson JSON is sound: topic ids from its anchor, regexes compile, data answer is a row', () => {
    for (const [id, raw] of Object.entries(LESSON_JSON)) {
      const L = writtenLesson(raw);
      expect(L.anchor.id).toBe(id);
      const mine = new Set(L.anchor.topics);
      for (const c of [...L.explain, L.teach]) {
        expect(c.keys.length).toBeGreaterThan(2);
        c.keys.forEach((k) => expect(k.re).toBeInstanceOf(RegExp));
        c.topicIds.forEach((t) => expect(mine.has(t)).toBe(true));
      }
      L.angles.forEach((a) => a.ids.forEach((t) => expect(topic(t)).toBeTruthy()));
      if (L.di) expect(L.di.a).toBeLessThan(L.di.rows.length);
      expect(L.depth.cps).toHaveLength(3);
    }
  });
  test('a Studio pack tagged with today’s topics overrides the cards and adds lecture notes', () => {
    const base = lessonFor('A01');
    expect(base.studio).toBeUndefined();
    const pack: Pack = {
      contract: '1.0',
      sourceId: 'lec-monsoon',
      kind: 'lecture',
      title: 'Monsoon lecture',
      sections: [
        { id: 's1', title: 'ITCZ and the trough', topics: [{ id: 'GS1.GEO.07', conf: 0.9 }], summary: 'The trough sits over the Ganga plain.', keyIdeas: ['ITCZ moves north'] },
        { id: 's2', title: 'Off topic', topics: [{ id: 'GS2.IR.01', conf: 0.9 }] },
        { id: 's3', title: 'Weak tag', topics: [{ id: 'GS1.GEO.04', conf: 0.2 }] },
      ],
      cards: ['a', 'b', 'c'].map((k) => ({ key: k, front: 'Q ' + k, back: 'A ' + k, topics: ['GS1.GEO.07'] })),
    };
    const L = withStudio(base, [pack]);
    expect(L.studio?.notes.map((n) => n.title)).toEqual(['ITCZ and the trough']);
    expect(L.cards.map((c) => c.q)).toEqual(['Q a', 'Q b', 'Q c']);
    expect(withStudio(base, [{ ...pack, cards: pack.cards.slice(0, 2) }]).cards).toBe(base.cards); // too few cards: keep the lesson's own
    storePack(pack);
    expect(lessonFor('A01').studio?.packs[0].sourceId).toBe('lec-monsoon');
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
  await fireEvent.press(screen.getAllByLabelText(/ reached$/)[0]);
  expect(screen.getAllByText(/Not reached yet|Linked by a theme|In today's theme|Studied in depth/).length).toBeGreaterThan(0);
  await render(<Library />);
  expect(screen.getByText('From TeachMeBetter Studio')).toBeTruthy();
});

describe('readable Learn: mind map and the Close step', () => {
  test('A01 mind map carries points on branches and on sub-nodes, not only leaves', () => {
    const L = lessonFor('A01');
    expect(L.map.length).toBeGreaterThanOrEqual(5);
    expect(L.map.some((b) => b.pts?.length && b.kids?.length)).toBe(true);
    expect(L.map.every((b) => (b.kids ?? []).every((k) => k.pts?.length))).toBe(true);
  });
  test('a lesson built from the syllabus map has a paper, then topic tree', () => {
    const L = builtLesson(ANCHORS[5]);
    expect(L.map.every((b) => (b.kids ?? []).length > 0)).toBe(true);
  });
  test('the mind map opens to show every level’s points, and ticks a branch', async () => {
    const { MindMap } = require('@/components/lesson-visuals');
    const onCheck = jest.fn();
    const nodes = [{ k: 'Root branch', pts: ['Branch point'], kids: [{ k: 'Child', pts: ['Child point'], kids: [{ k: 'Grandchild', pts: ['Deep point'] }] }] }];
    await render(<MindMap center="Theme" nodes={nodes} checked={[]} onCheck={onCheck} />);
    expect(screen.queryByText('Deep point')).toBeNull();
    await fireEvent.press(screen.getByText('Open all'));
    for (const t of ['Branch point', 'Child point', 'Deep point']) expect(screen.getByText(t)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('I recalled the branch Root branch'));
    expect(onCheck).toHaveBeenCalledWith(0);
  });
  test('Explain renders with no attempt yet (Close used to crash on open)', async () => {
    const { Explain } = require('@/components/explain');
    const L = lessonFor('A01');
    await render(<Explain concept={L.teach} lesson={L} state={{ text: '', att: [] }} onChange={() => {}} />);
    expect(screen.getByText('Write 25+ words to check')).toBeTruthy();
  });
});
