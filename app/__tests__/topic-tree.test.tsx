/**
 * Master topic trees and the gap radar (contract 1.8.0): sync brings a topic's merged tree, the topic page shows it with
 * each point's sources and the disagreements, the radar marks topics none / thin / covered by the same rules as Studio,
 * and the Sunday sweep takes the topics no source covers first.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import RadarScreen from '@/app/radar';
import TopicPage from '@/app/topic/[id]';
import { importStudioNote, type StudioNewsNote } from '@/content/reading';
import { setLink, syncStudio } from '@/content/studio';
import { GAP_SWEEP, TOPICS } from '@/content/syllabus';
import { getTrees, readTopicTree, sharedPoints, TREES_KEY } from '@/content/topic-trees';
import { markLinked } from '@/core/coverage';
import { dayReady } from '@/core/prepare';
import { radarAll, radarState, sweepFor, sweepRank, THIN_POINTS } from '@/core/radar';
import { at, setClock } from '@/core/time';
import { memoryBackend, save, setBackend } from '@/data/kv';

const sampleTree = require('../../contracts/teachmebetter/sample-tree.json');
const sampleNews = require('../../contracts/teachmebetter/sample-news.json') as { notes: StudioNewsNote[] };
const T = 'GS2.STR.03';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({ id: 'GS2.STR.03' }),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeEach(() => setBackend(memoryBackend()));
afterEach(() => setClock(() => Date.now()));

test('the sample tree from Studio reads cleanly; a bad one is refused', () => {
  const t = readTopicTree(sampleTree)!;
  expect(t.topicId).toBe(T);
  expect(t.sources.map((s) => s.kind)).toEqual(['lecture', 'article']);
  expect(t.conflicts).toHaveLength(1);
  expect(sharedPoints(t)).toBeGreaterThan(0);
  expect(readTopicTree({ ...sampleTree, contract: '2.0.0' })).toBeNull();
  expect(readTopicTree({ kind: 'lesson' })).toBeNull();
  // A point naming a source the tree does not list loses that tag.
  const odd = readTopicTree({ ...sampleTree, nodes: [{ ...sampleTree.nodes[1], pts: [{ text: 'x', from: ['s1', 's9'] }] }] })!;
  expect(odd.nodes[0].pts[0].from).toEqual(['s1']);
  expect(odd.nodes[0].parent).toBe(''); // its parent is not in the tree
});

function fakeStudio(seen: string[], trees: { topicId: string; rev: number; updatedAt: string }[]) {
  return (async (url: string) => {
    seen.push(url);
    const json = (j: unknown, status = 200) => ({ ok: status < 400, status, json: async () => j }) as Response;
    if (url.includes('/upsc/manifest')) return json({ contract: '1.8.0', packs: [], deleted: [], lessons: [], trees });
    if (url.includes(`/upsc/trees/${T}`)) return json(sampleTree);
    if (url.includes('/upsc/news')) return json({ notes: [], deleted: [], at: '2026-12-10T00:00:00.000Z' });
    return json({ error: 'nope' }, 404);
  }) as unknown as typeof fetch;
}

test('sync brings changed trees only', async () => {
  setLink('http://10.0.0.5:4547/phone/#k=secret');
  const seen: string[] = [];
  const e = [{ topicId: T, rev: 2, updatedAt: '2026-12-10T00:00:00.000Z' }];
  await syncStudio(fakeStudio(seen, e));
  expect(seen).toContain(`http://10.0.0.5:4547/phone/api/upsc/trees/${T}`);
  expect(getTrees()[T].rev).toBe(2);
  seen.length = 0;
  await syncStudio(fakeStudio(seen, e));
  expect(seen.some((u) => u.includes('/trees/'))).toBe(false);
});

test('radar rules match Studio: none, thin (passing, news only, few points), covered', () => {
  expect(radarState({ kinds: [], points: 0, briefOnly: false }).state).toBe('none');
  expect(radarState({ kinds: ['article'], points: 30, briefOnly: false }).reasons).toEqual(['Only news so far: no lecture, book or NCERT']);
  expect(radarState({ kinds: ['lecture'], points: 30, briefOnly: true }).state).toBe('thin');
  expect(radarState({ kinds: ['video'], points: THIN_POINTS - 1, briefOnly: false }).state).toBe('thin');
  expect(radarState({ kinds: ['ncert', 'article'], points: THIN_POINTS, briefOnly: false }).state).toBe('covered');
});

test('radar from what is on the phone: a lecture tree and an article cover one topic, the article alone leaves another thin', () => {
  for (const n of sampleNews.notes.filter((x) => x.kind !== 'video')) importStudioNote(n);
  let rows = radarAll();
  expect(rows.get(T)!.state).toBe('covered');
  expect(rows.get('GS2.CON.06')!.state).toBe('thin');
  expect(rows.get('GS2.CON.06')!.reasons).toContain('Only news so far: no lecture, book or NCERT');
  expect(rows.get('PRE.AHM.01')!.state).toBe('none');
  // The master tree arrives: the topic reads from it, and its disagreement is counted.
  save(TREES_KEY, { [T]: readTopicTree(sampleTree)! });
  rows = radarAll();
  expect(rows.get(T)!.tree?.rev).toBe(2);
  expect(rows.get(T)!.conflicts).toBe(1);
});

test('Sunday sweep: no source first, then thin; unreached before reached; picks kept for the day', () => {
  // Nothing anywhere: the plan's gap-sweep topics lead, as before.
  const first = sweepRank({}, radarAll());
  expect(first.filter((id) => GAP_SWEEP.includes(id)).length).toBe(Math.min(6, GAP_SWEEP.length));
  // Every topic has a source except one reached and one not: the unreached one comes first.
  const rows = radarAll();
  const [a, b] = [TOPICS[10].id, TOPICS[20].id];
  for (const t of TOPICS) if (t.id !== a && t.id !== b) rows.set(t.id, { ...rows.get(t.id)!, state: 'covered' });
  markLinked([a]);
  expect(sweepRank(undefined, rows, 2)).toEqual([b, a]);
  // A Sunday's picks are worked out once and kept (Saturday's prep shows the same six).
  setClock(() => at(2026, 12, 19, 18));
  const sat = dayReady(1);
  expect(sat.t.kind).toBe('sweep');
  const picks = sweepFor('2026-12-20');
  expect(sat.topics.map((x) => x.id)).toEqual(picks);
  markLinked(picks);
  expect(sweepFor('2026-12-20')).toEqual(picks);
});

test('topic page: the merged tree with its sources, shared points, disagreements; the radar screen lists the gaps', async () => {
  for (const n of sampleNews.notes) importStudioNote(n);
  save(TREES_KEY, { [T]: readTopicTree(sampleTree)! });
  const page = await render(<TopicPage />);
  expect(screen.getByText('One tree from all your sources')).toBeTruthy();
  expect(screen.getByText('Sources: covered')).toBeTruthy();
  expect(screen.getByText(/Your sources disagree on 1 thing/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Open all'));
  expect(screen.getByText(/Assent, withhold, return/)).toBeTruthy();
  expect(screen.getAllByText(/✓✓/).length).toBeGreaterThan(0);
  expect(screen.getByText(/Sources disagree: Whether the Governor/)).toBeTruthy();
  // Tapping the article's source opens it in the reader.
  await fireEvent.press(screen.getAllByText('News')[0]);
  expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/reader' }));
  page.unmount();
});

test('radar screen: per paper, the sweep, filters', async () => {
  for (const n of sampleNews.notes) importStudioNote(n);
  save(TREES_KEY, { [T]: readTopicTree(sampleTree)! });
  await render(<RadarScreen />);
  expect(screen.getByText(/topics have a source/)).toBeTruthy();
  expect(screen.getByText("Next Sunday's sweep")).toBeTruthy();
  expect(screen.getByText(/^2 covered, 0 thin, \d+ none$/)).toBeTruthy(); // GS II
  expect(screen.getAllByText(/No source yet/).length).toBeGreaterThan(0);
  await fireEvent.press(screen.getByText('Covered'));
  expect(screen.getByText(/^GS2.STR.03. .*1 Lecture/)).toBeTruthy();
  expect(screen.getAllByText('covered')).toHaveLength(2);
});
