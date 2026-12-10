/**
 * The teacher's layer from Studio (contract 1.6.0): checked points shown under each paper in Learn and on the topic
 * page, unchecked ones kept apart with no card. The sample is Studio's own contract file.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import Learn from '@/app/(tabs)/learn';
import TopicPage from '@/app/topic/[id]';
import { checkEnrich, ENRICH_KEY, getEnrich, researchedAgo, teacherCards, teacherPoints, teacherPointsForTopic, unverified, type EnrichPack } from '@/content/enrich';
import { setLink, syncStudio } from '@/content/studio';
import { getDeck } from '@/core/deck';
import { memoryBackend, save, setBackend } from '@/data/kv';

const params: { anchor?: string; step?: string; id?: string } = {};
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => params,
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const sample = require('../../contracts/teachmebetter/sample-enrich.json') as EnrichPack;

beforeEach(() => {
  setBackend(memoryBackend());
  for (const k of Object.keys(params)) delete params[k as keyof typeof params];
});

test('the contract sample is readable; a wrong major or kind is refused', () => {
  expect(checkEnrich(sample)).toBeNull();
  expect(checkEnrich({ ...sample, contract: '2.0.0' })).toMatch(/not readable/);
  expect(checkEnrich({ ...sample, kind: 'lesson' })).toMatch(/teacher/);
});

test('only checked points are shown as points, corrections first; unchecked ones never become cards', () => {
  const pts = teacherPoints(sample);
  expect(pts.every((i) => i.verified)).toBe(true);
  expect(unverified(sample).length).toBeGreaterThan(0);
  expect(teacherPoints(sample, ['GS3.AGR.01']).map((i) => i.kind)).toEqual(['latest', 'question']);
  const cards = teacherCards(sample);
  expect(cards.length).toBeGreaterThan(0);
  expect(cards.every((c) => sample.items.find((i) => i.card?.id === c.id)!.verified)).toBe(true);
  expect(teacherPointsForTopic('GS1.GEO.04', { A01: sample }).every((x) => x.anchorId === 'A01')).toBe(true);
  expect(researchedAgo('2026-12-01', '2026-12-10')).toBe('researched 9 days ago');
  expect(researchedAgo('2026-12-10', '2026-12-10')).toBe('researched today');
});

test('sync brings a changed teacher’s layer and skips one it already has', async () => {
  setLink('http://192.168.1.20:4547/phone/#k=k1');
  const seen: string[] = [];
  const fake = (async (url: string) => {
    seen.push(url);
    const json = (j: unknown, status = 200) => ({ ok: status < 400, status, json: async () => j }) as Response;
    if (url.includes('/upsc/manifest')) return json({ contract: '1.6.0', packs: [], deleted: [], lessons: [], enrichments: [{ anchorId: 'A01', rev: sample.rev, updatedAt: sample.updatedAt, researchedOn: sample.researchedOn }] });
    if (url.includes('/upsc/enrich/A01')) return json(sample);
    return json({ error: 'nope' }, 404);
  }) as unknown as typeof fetch;
  await syncStudio(fake);
  expect(seen).toContain('http://192.168.1.20:4547/phone/api/upsc/enrich/A01');
  expect(getEnrich().A01.items.length).toBe(sample.items.length);
  seen.length = 0;
  await syncStudio(fake);
  expect(seen.some((u) => u.includes('/enrich/'))).toBe(false);
});

test('Learn shows the teacher’s points under the open paper, with the quoted claim, sources and a card', async () => {
  save(ENRICH_KEY, { A01: sample });
  params.anchor = 'A01';
  params.step = 'papers';
  await render(<Learn />);
  expect(screen.getByText(/^Teacher adds to /)).toBeTruthy();
  const nuance = sample.items.find((i) => i.kind === 'nuance')!;
  await fireEvent.press(screen.getByText(nuance.head));
  expect(screen.getByText('Your notes say')).toBeTruthy();
  expect(screen.getByText(`“${nuance.claim!.text}”`)).toBeTruthy();
  expect(screen.getByText(nuance.sources[0].publisher)).toBeTruthy();
  await fireEvent.press(screen.getByText('Add to revision'));
  expect(getDeck().some((c) => c.q === nuance.card!.q && c.sj?.startsWith('Teacher adds'))).toBe(true);
  // The point Studio could not check is not shown as a point, only counted.
  const bad = unverified(sample)[0];
  expect(screen.queryByText(bad.head)).toBeNull();
  expect(screen.getByText(/could not be checked against a source/)).toBeTruthy();
});

test('Learn without a teacher’s layer shows nothing new', async () => {
  params.anchor = 'A01';
  params.step = 'papers';
  await render(<Learn />);
  expect(screen.queryByText(/^Teacher adds/)).toBeNull();
});

test('the topic page lists the teacher’s points for that topic', async () => {
  save(ENRICH_KEY, { A01: sample });
  params.id = 'GS3.AGR.01';
  await render(<TopicPage />);
  expect(screen.getByText(/^Teacher adds, from /)).toBeTruthy();
  expect(screen.getByText(sample.items.find((i) => i.kind === 'latest')!.head)).toBeTruthy();
});
