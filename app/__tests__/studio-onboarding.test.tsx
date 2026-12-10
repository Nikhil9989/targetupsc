import { fireEvent, render, screen } from '@testing-library/react-native';

import Onboarding from '@/app/onboarding';
import { getProfile } from '@/core/profile';
import { getPacks } from '@/content/packs';
import { getSync, OUTBOX_KEY, parseLink, queueEdit, setLink, syncStudio } from '@/content/studio';
import { load, memoryBackend, setBackend } from '@/data/kv';

const sample = require('../../contracts/teachmebetter/sample-pack.json');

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

test('pairing link parses base and key', () => {
  expect(parseLink('http://192.168.1.20:4547/phone/#k=abc123')).toEqual({ base: 'http://192.168.1.20:4547', key: 'abc123' });
  expect(parseLink('http://192.168.1.20:4547/phone/')).toBeNull();
});

function fakeStudio(seen: { path: string; key: string | null; body?: string }[], contract = '1.1.0') {
  return (async (url: string, init?: RequestInit) => {
    const path = url.replace(/^https?:\/\/[^/]+\/phone\/api\/upsc\//, '');
    seen.push({ path, key: (init?.headers as Record<string, string>)['x-tmb-key'] ?? null, body: init?.body as string | undefined });
    const json = (j: unknown, status = 200) => ({ ok: status < 400, status, json: async () => j }) as Response;
    if (path.startsWith('overrides')) return json({ ok: true });
    if (path.startsWith('manifest')) return json({ contract, packs: [{ sourceId: sample.sourceId, updatedAt: '2026-12-09T10:00:00Z' }], deleted: [] });
    if (path.startsWith('packs/')) return json(sample);
    return json({ error: 'nope' }, 404);
  }) as unknown as typeof fetch;
}

test('sync sends card edits first, then stores changed packs and remembers where it got to', async () => {
  setLink('http://10.0.0.5:4547/phone/#k=secret');
  queueEdit({ key: 'k1', front: 'old' });
  queueEdit({ key: 'k1', front: 'new' });
  const seen: { path: string; key: string | null; body?: string }[] = [];
  const r = await syncStudio(fakeStudio(seen));
  expect(seen[0].path).toBe('overrides');
  expect(JSON.parse(seen[0].body!).edits).toEqual([{ key: 'k1', front: 'new' }]);
  expect(seen.every((s) => s.key === 'secret')).toBe(true);
  expect(r).toEqual({ got: 1, n: Object.keys(getPacks()).length, sent: 1, news: 0 });
  expect(getPacks()[sample.sourceId]).toBeTruthy();
  expect(load(OUTBOX_KEY, [1])).toEqual([]);
  expect(getSync().last).toBe('2026-12-09T10:00:00Z');
  // next sync asks only for changes since then
  await syncStudio(fakeStudio(seen));
  expect(seen.filter((s) => s.path.startsWith('manifest')).at(-1)!.path).toContain('since=2026-12-09T09%3A50%3A00.000Z') // 10 minutes of overlap;
});

test('a newer pack format is refused with a clear message', async () => {
  setLink('http://10.0.0.5:4547/phone/#k=secret');
  await expect(syncStudio(fakeStudio([], '2.0.0'))).rejects.toThrow(/Update the app/);
  expect(getSync().err).toMatch(/Update the app/);
});

test('first-run setup: sign the pledge, pick defaults, finish', async () => {
  await render(<Onboarding />);
  await fireEvent.press(screen.getByText('Start'));
  // the exam comes first, before any question that names a paper
  expect(screen.getByText('3 stages, 11 papers, 1 rank')).toBeTruthy();
  expect(screen.getByLabelText(/CSAT.*200 marks/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Got it'));
  expect(screen.getByText('Hold the button above to sign')).toBeTruthy();
  await fireEvent(screen.getByLabelText('Hold to sign the pledge'), 'longPress');
  await fireEvent.press(screen.getByText('Continue'));
  await fireEvent.press(screen.getByText('Continue with PSIR + Statistics'));
  await fireEvent.press(screen.getByText('Keep Telugu'));
  await fireEvent.press(screen.getByLabelText('Less: Wake up'));
  await fireEvent.press(screen.getByText('10 hours from 05:15'));
  await fireEvent.press(screen.getByText('Continue'));
  expect(screen.getByText('Your plan is set.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Open today’s plan'));
  const p = getProfile();
  expect(p.onboarded).toBeTruthy();
  expect(p.startedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(p.pledge).toBeTruthy();
  expect(p.wake).toBe('05:15');
});
