import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { getAiServer, parsePair, parsePairLink, setAiServer } from '@/ai/client';
import Pair from '@/app/pair';
import { addCard, capDue, ensureDeck, getDeck, reviewLoad, setDeckMaxGap, type Card } from '@/core/deck';
import * as FSRS from '@/core/fsrs';
import { load, memoryBackend, setBackend } from '@/data/kv';

const params: { u?: string; k?: string } = {};
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => params,
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const KEY = 'a'.repeat(64);
beforeEach(() => {
  setBackend(memoryBackend());
  FSRS.setMaxGap(FSRS.MAX_GAP_DEFAULT);
  delete params.u;
  delete params.k;
});

describe('pairing with the PC', () => {
  test('accepts only an https address with no path, and a plain key', () => {
    expect(parsePair('https://Desk.tail1234.ts.net/', KEY)).toEqual({ url: 'https://desk.tail1234.ts.net', key: KEY });
    expect(parsePair('http://desk.tail1234.ts.net', KEY)).toBeNull();
    expect(parsePair('https://desk.tail1234.ts.net/studio', KEY)).toBeNull();
    expect(parsePair('https://evil.example.com@desk.ts.net', KEY)).toBeNull();
    expect(parsePair('https://desk.tail1234.ts.net', 'short')).toBeNull();
    expect(parsePair('https://desk.tail1234.ts.net', undefined)).toBeNull();
  });

  test('the whole pairing link can be pasted (app link or the PC page)', () => {
    const want = { url: 'https://desk.tail1234.ts.net', key: KEY };
    expect(parsePairLink(` targetupsc://pair?u=https%3A%2F%2Fdesk.tail1234.ts.net&k=${KEY} `)).toEqual(want);
    expect(parsePairLink(`https://desk.tail1234.ts.net/pair#u=https%3A%2F%2Fdesk.tail1234.ts.net&k=${KEY}`)).toEqual(want);
    expect(parsePairLink('https://desk.tail1234.ts.net')).toBeNull();
    expect(parsePairLink('targetupsc://pair?u=http%3A%2F%2Fdesk.ts.net&k=' + KEY)).toBeNull();
    expect(parsePairLink('targetupsc://pair?u=%E0%A4%A&k=' + KEY)).toBeNull();
  });

  test('a scanned code asks first, then saves and tests the connection', async () => {
    setAiServer({ url: 'https://old.example.com', key: 'x'.repeat(20) });
    params.u = 'https://desk.tail1234.ts.net';
    params.k = KEY;
    const fetchMock = jest.fn(async () => ({ ok: true, json: async () => ({ ok: true, model: 'claude-opus-5-5', ai: true }) }));
    (globalThis as { fetch: unknown }).fetch = fetchMock;
    await render(<Pair />);
    expect(screen.getByText('Use this PC for Claude?')).toBeTruthy();
    expect(screen.getByText('Replaces old.example.com')).toBeTruthy();
    expect(getAiServer().url).toBe('https://old.example.com'); // nothing changes before Connect
    await fireEvent.press(screen.getByText('Connect'));
    await waitFor(() => expect(screen.getByText('Connected to your PC · claude-opus-5-5')).toBeTruthy());
    expect(getAiServer()).toEqual({ url: 'https://desk.tail1234.ts.net', key: KEY });
    expect(fetchMock).toHaveBeenCalledWith('https://desk.tail1234.ts.net/v1/ping', expect.objectContaining({ headers: expect.objectContaining({ 'x-app-key': KEY }) }));
  });

  test('a PC without a Claude sign-in says how to fix it', async () => {
    params.u = 'https://desk.tail1234.ts.net';
    params.k = KEY;
    (globalThis as { fetch: unknown }).fetch = jest.fn(async () => ({ ok: true, json: async () => ({ ok: true, model: 'm', ai: false }) }));
    await render(<Pair />);
    await fireEvent.press(screen.getByText('Connect'));
    await waitFor(() => expect(screen.getByText(/On the PC run: ant auth login/)).toBeTruthy());
  });

  test('a code that is not a pairing code changes nothing', async () => {
    params.u = 'https://example.com/phish';
    params.k = KEY;
    await render(<Pair />);
    expect(screen.getByText('This code is not a pairing code')).toBeTruthy();
    expect(getAiServer().url).toBe('');
  });
});

describe('longest gap between reviews', () => {
  const card = (id: string, last: number, due: number): Card => ({ id, q: id, a: id, s: 300, d: 3, last, due, iv: due - last, seen: true });

  test('far-off cards are pulled in; overdue ones are spread, not piled on today', () => {
    const out = capDue([card('a', 100, 400), card('b', 100, 120), card('c', 50, 500), card('d', 40, 500), card('e', 290, 600)], 300, 30);
    expect(out.find((c) => c.id === 'b')!.due).toBe(120); // within the cap: untouched
    expect(out.find((c) => c.id === 'e')!.due).toBe(320); // last + 30, still ahead
    const late = ['a', 'c', 'd'].map((id) => out.find((c) => c.id === id)!.due);
    expect(late).toEqual([300, 301, 302]);
  });

  test('Settings choice is saved, applied on start, and estimates the daily load', () => {
    ensureDeck(300);
    for (let i = 0; i < 70; i++) addCard({ id: 'k' + i, q: 'q' + i, a: 'a', s: 200, d: 4, last: 250, iv: 200, seen: true, due: 450 } as Card, 300);
    setDeckMaxGap(14, 300);
    expect(load(FSRS.MAX_GAP_KEY, 0)).toBe(14);
    expect(Math.max(...getDeck().filter((c) => c.id.startsWith('k')).map((c) => c.due!))).toBeLessThanOrEqual(306);
    FSRS.setMaxGap(FSRS.MAX_GAP_DEFAULT);
    ensureDeck(300);
    expect(FSRS.getMaxGap()).toBe(14);
    expect(reviewLoad(getDeck(), 7)).toBeGreaterThan(reviewLoad(getDeck(), 30));
  });
});
