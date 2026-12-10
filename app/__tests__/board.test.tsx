/**
 * Board diagrams (contract 1.9.0): a Studio lesson pack's diagrams are read, checked and drawn a step at a time beside
 * the text they explain; a topic page shows the diagrams on its topic; with no lesson pack there is no board at all.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { Board, BOARD_KEY } from '@/components/board';
import TopicPage from '@/app/topic/[id]';
import { diagramsAt, drawable, fromPack, steps, structureOrder, type Diagram } from '@/content/diagrams';
import { diagramsForTopic, fromLessonPack, LESSONS_KEY, type LessonPack } from '@/content/lesson-packs';
import { builtLesson } from '@/content/lessons';
import { anchor } from '@/content/syllabus';
import { load, memoryBackend, save, setBackend } from '@/data/kv';

const sampleLesson = require('../../contracts/teachmebetter/sample-lesson.json') as LessonPack;

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({ id: 'GS1.GEO.04' }),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeEach(() => setBackend(memoryBackend()));

test('the sample lesson pack from Studio carries drawable diagrams, each with its place and its source', () => {
  const ds = fromPack(sampleLesson.diagrams, sampleLesson.builtFrom);
  expect(ds.map((d) => d.type)).toEqual(['flow', 'cause', 'structure', 'compare']);
  expect(ds[0].from).toEqual(['The ITCZ shifts north']);
  expect(ds[1].from).toEqual([]); // textbook knowledge: shown as such
  const L = fromLessonPack(builtLesson(anchor('A01')!), sampleLesson);
  expect(diagramsAt(L.diagrams, 'angle:GS1').map((d) => d.title)).toEqual(['Why the winds turn']);
  expect(diagramsAt(L.diagrams, 'theme')).toHaveLength(1);
  expect(diagramsAt(L.diagrams, `concept:${L.explain[0].id}`)).toHaveLength(1);
});

test('malformed or unknown diagrams are dropped, never drawn', () => {
  const ok = sampleLesson.diagrams![0];
  expect(drawable(ok)).toBe(true);
  expect(drawable({ ...ok, type: 'hologram' })).toBe(false);
  expect(drawable({ ...ok, steps: [{ label: 'one', note: '' }] })).toBe(false);
  expect(drawable({ ...ok, type: 'bars', unit: '%', asOf: '', bars: [{ label: 'a', value: 1 }, { label: 'b', value: 2 }], refs: [] })).toBe(false); // numbers need material
  expect(fromPack('nonsense', [])).toEqual([]);
  expect(fromPack(undefined, [])).toEqual([]);
});

test('a structure is drawn parent first, children under it', () => {
  const order = structureOrder([
    { id: 'p4', parent: 'p3' },
    { id: 'p1', parent: '' },
    { id: 'p3', parent: '' },
    { id: 'p9', parent: 'gone' },
  ]);
  expect(order).toEqual([
    { id: 'p1', depth: 0 },
    { id: 'p3', depth: 0 },
    { id: 'p4', depth: 1 },
  ]);
});

test('the board draws one element per tap, then says what to notice and remembers it was drawn', async () => {
  const d = sampleLesson.diagrams![0] as Diagram;
  const { unmount } = await render(<Board d={{ ...d, from: ['The ITCZ shifts north'] }} />);
  expect(screen.getByText('Land heats')).toBeTruthy();
  expect(screen.queryByText('Low pressure')).toBeNull();
  expect(screen.getByText('Say what comes next before you tap.')).toBeTruthy();
  await fireEvent.press(screen.getByText(`Draw next, 2 of ${steps(d)}`));
  expect(screen.getByText('Low pressure')).toBeTruthy();
  expect(screen.queryByText(d.look)).toBeNull();
  await fireEvent.press(screen.getByText('Show all'));
  expect(screen.getByText('Moist winds drawn in')).toBeTruthy();
  expect(screen.getByText(d.look)).toBeTruthy();
  expect(screen.getByText(/Drawn from your material: The ITCZ shifts north/)).toBeTruthy();
  expect(load<Record<string, true>>(BOARD_KEY, {})[d.id]).toBe(true);
  await unmount();
  // Drawn once: opens whole next time, and can be drawn again.
  await render(<Board d={d} />);
  expect(screen.getByText('Moist winds drawn in')).toBeTruthy();
  await fireEvent.press(screen.getByText('Draw again'));
  expect(screen.queryByText('Low pressure')).toBeNull();
});

test('every diagram type in the sample draws fully', async () => {
  for (const d of fromPack(sampleLesson.diagrams, sampleLesson.builtFrom)) {
    const { unmount } = await render(<Board d={d} />);
    await fireEvent.press(screen.getByText('Show all'));
    expect(screen.getByText(d.look)).toBeTruthy();
    await unmount();
  }
});

test('a topic page shows the boards on its topic, and nothing when no lesson has any', async () => {
  await render(<TopicPage />);
  expect(screen.queryByText('On the board')).toBeNull();
  await screen.unmount();
  save(LESSONS_KEY, { A01: sampleLesson });
  expect(diagramsForTopic('GS1.GEO.04').map((d) => d.title)).toEqual(['Why the winds turn', 'What drives the monsoon']);
  await render(<TopicPage />);
  expect(screen.getByText('On the board')).toBeTruthy();
  expect(screen.getByText('What drives the monsoon')).toBeTruthy();
});
