import { fireEvent, render, screen } from '@testing-library/react-native';

import Prepare from '@/app/prepare';
import { checkLesson, fromLessonPack, getLessonPacks, LESSONS_KEY, wordsRe } from '@/content/lesson-packs';
import { builtLesson, lessonFor, lessonSource } from '@/content/lessons';
import { anchor } from '@/content/syllabus';
import { setLink, syncStudio } from '@/content/studio';
import { evaluateOffline } from '@/core/explain';
import { dayReady, readyLine } from '@/core/prepare';
import { dayPlan, today } from '@/core/schedule';
import { at, setClock } from '@/core/time';
import { memoryBackend, save, setBackend } from '@/data/kv';

const samplePack = require('../../contracts/teachmebetter/sample-pack.json');
const sampleLesson = require('../../contracts/teachmebetter/sample-lesson.json');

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
afterEach(() => setClock(() => Date.now()));

/*
 * The same dates as teachmebetter tests/upsc-plan.test.ts: Studio follows these rules to know what tomorrow is.
 * If the plan rules change, change both tests (and teachmebetter src/modules/upsc/plan.ts) together.
 */
const GOLDEN: [string, string, string | null][] = [
  ['2026-12-10', 'setup', 'A01'],
  ['2026-12-14', 'anchor', 'A01'],
  ['2026-12-15', 'anchor', 'A02'],
  ['2026-12-19', 'anchor', 'A06'],
  ['2026-12-20', 'sweep', null],
  ['2026-12-21', 'anchor', 'A07'],
  ['2027-03-06', 'anchor', 'A71'],
  ['2027-03-08', 'reread', 'A14'],
];

test('the plan dates Studio relies on', () => {
  for (const [iso, kind, id] of GOLDEN) {
    const [y, m, d] = iso.split('-').map(Number);
    const t = today(at(y, m, d, 9));
    expect([iso, t.kind]).toEqual([iso, kind]);
    if (id) expect([iso, t.anchor.id]).toEqual([iso, id]);
  }
});

test('the day ends with a 30-minute Prepare tomorrow block after the quiz', () => {
  const plan = dayPlan(today(at(2026, 12, 15, 9)));
  const i = plan.findIndex((b) => b.act === 'prepare');
  expect(i).toBe(plan.length - 1);
  expect(plan[i - 1].act).toBe('quiz');
  expect(plan[i].start).toBe(plan[i - 1].end);
});

test('a lesson pack replaces the outline; its words become matchers that grade explanations', () => {
  expect(checkLesson(sampleLesson)).toBeNull();
  expect(checkLesson({ ...sampleLesson, contract: '2.0.0' })).toMatch(/not readable/);
  expect(wordsRe(['c++ (x)', 'itcz'])!.test('The ITCZ moves')).toBe(true);
  const base = builtLesson(anchor('A01')!);
  const L = fromLessonPack(base, sampleLesson);
  expect(L.lessonPack).toEqual({ rev: 1, sections: 1, missing: sampleLesson.missingTopics.length, updatedAt: sampleLesson.updatedAt });
  expect(L.ncert).toBe(base.ncert);
  expect(L.cards[0].q).toBe(sampleLesson.cards[0].q);
  const c = L.explain[0];
  const r = evaluateOffline('In summer the land heats faster than the sea and the ITCZ moves north.', c, L);
  expect(r.got.length).toBe(c.keys.length);
  expect(lessonSource('A02')).toBe('outline');
  save(LESSONS_KEY, { A02: { ...sampleLesson, anchorId: 'A02' } });
  expect(lessonSource('A02')).toBe('studio');
  expect(lessonFor('A02').lessonPack?.rev).toBe(1);
  save(LESSONS_KEY, { A02: { ...sampleLesson, anchorId: 'A02', rev: 2 } });
  expect(lessonFor('A02').lessonPack?.rev).toBe(2);
});

test('sync brings lesson packs listed in the manifest, skipping ones already held', async () => {
  setLink('http://10.0.0.5:4547/phone/#k=secret');
  const seen: string[] = [];
  const fake = (async (url: string) => {
    const path = url.replace(/^https?:\/\/[^/]+\/phone\/api\/upsc\//, '');
    seen.push(path);
    const json = (j: unknown) => ({ ok: true, status: 200, json: async () => j }) as Response;
    if (path.startsWith('manifest')) return json({ contract: '1.2.0', packs: [], deleted: [], lessons: [{ anchorId: 'A01', rev: 1, updatedAt: '2026-12-09T12:00:00Z' }] });
    if (path === 'lessons/A01') return json(sampleLesson);
    return json({});
  }) as unknown as typeof fetch;
  const r = await syncStudio(fake);
  expect(r.got).toBe(1);
  expect(getLessonPacks().A01.rev).toBe(1);
  await syncStudio(fake);
  expect(seen.filter((p) => p === 'lessons/A01')).toHaveLength(1);
});

test('tomorrow’s readiness: gaps from synced material, ready once a lesson is in', () => {
  const ms = at(2026, 12, 13, 20); // Sunday evening; tomorrow is A01 (Monday 14 Dec)
  let d = dayReady(1, ms);
  expect(d.iso).toBe('2026-12-14');
  expect(d.lesson).toBe('written'); // A01 has the hand-written lesson
  save('tmb-packs', { [samplePack.sourceId]: samplePack });
  d = dayReady(1, ms);
  expect(d.topics.find((t) => t.id === 'GS1.GEO.04')!.sections).toBe(1);
  expect(d.gaps).toBe(d.topics.length - 1);
  const mon = dayReady(2, ms); // Tuesday: A02, outline only
  expect(mon.ready).toBe(false);
  expect(readyLine(mon)).toMatch(/topics need material/);
  save(LESSONS_KEY, { A02: { ...sampleLesson, anchorId: 'A02' } });
  expect(dayReady(2, ms).ready).toBe(true);
  expect(readyLine(dayReady(2, ms))).toMatch(/lesson ready from your material/);
});

test('Prepare tomorrow screen: topics, next step, pairing', async () => {
  setClock(() => at(2026, 12, 14, 20)); // tomorrow is A02
  await render(<Prepare />);
  expect(screen.getByText(anchor('A02')!.title)).toBeTruthy();
  // without Studio the evening is a look at tomorrow in the app, not a pointer to a missing desktop app
  expect(screen.getByText(/Next: Look over tomorrow’s question and NCERT chapters/)).toBeTruthy();
  expect(screen.getByText('Look at tomorrow')).toBeTruthy();
  expect(screen.getByText('The week ahead')).toBeTruthy();
  await fireEvent.press(screen.getByText('Pair Studio in Settings'));
  expect(require('expo-router').router.push).toHaveBeenCalledWith('/settings');
});
