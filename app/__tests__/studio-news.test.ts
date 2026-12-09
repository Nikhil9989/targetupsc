/**
 * Indian Express articles captured in Chrome and mapped by Studio on the PC reach the news revision at sync.
 * The sample is Studio's own contract file (contracts/teachmebetter/sample-news.json).
 */
import { DECK_KEY, getDeck } from '@/core/deck';
import { canon, getNotes, importStudioNote, reviewSet, saveArticle, STUDIO_DRILLS, type StudioNewsNote } from '@/content/reading';
import { autoStudio, getSync, parseLink, setLink, syncStudio } from '@/content/studio';
import { memoryBackend, save, setBackend } from '@/data/kv';
import { dayNo } from '@/core/time';

jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));

const sampleNews = require('../../contracts/teachmebetter/sample-news.json') as { notes: StudioNewsNote[]; deleted: { id: string }[]; at: string };
const note = sampleNews.notes[0];

beforeEach(() => setBackend(memoryBackend()));

test('Studio uses the same id as the app for the same link', () => {
  let h = 2166136261;
  const s = canon(note.url);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  expect(note.id).toBe('ie-' + (h >>> 0).toString(36));
});

test('a Funnel link keeps its /studio path; a home link is just the origin', () => {
  expect(parseLink('https://pc.tail1234.ts.net/studio/phone/#k=abc')).toEqual({ base: 'https://pc.tail1234.ts.net/studio', key: 'abc' });
  expect(parseLink('http://192.168.1.20:4547/phone/#k=abc123')).toEqual({ base: 'http://192.168.1.20:4547', key: 'abc123' });
  expect(parseLink('https://pc.ts.net/studio/phone/?x=1#k=abc')!.base).toBe('https://pc.ts.net/studio');
});

test('import files the note on the day it was read, all cards and the first drills due today', () => {
  const today = dayNo();
  expect(importStudioNote(note, today)).toBe(true);
  const n = getNotes()[note.id];
  expect(n.date).toBe(note.date);
  expect(n.studio).toBe(note.rev);
  expect(n.topics).toEqual(note.topics);
  expect(n.src).toBe('Indian Express');
  const cards = getDeck().filter((c) => n.cardIds.includes(c.id));
  expect(cards.length).toBe(note.map!.cards.length + Math.min(STUDIO_DRILLS, note.map!.prelimsDrills.length));
  expect(cards.every((c) => c.src === 'news' && c.due === today)).toBe(true);
  expect(n.cardIds).toContain(`${note.id}-c0`);
  expect(n.cardIds).toContain(`${note.id}-d0`);
  expect(reviewSet('day', undefined, today).length).toBeGreaterThanOrEqual(cards.length);
  // The same rev again changes nothing; a newer rev is taken.
  expect(importStudioNote(note, today)).toBe(false);
  expect(importStudioNote({ ...note, rev: note.rev + 1 }, today)).toBe(true);
  expect(getNotes()[note.id].studio).toBe(note.rev + 1);
  // Not mapped yet, or a bad id: ignored.
  expect(importStudioNote({ ...note, id: 'ie-other1', status: 'mapping', map: null })).toBe(false);
  expect(importStudioNote({ ...note, id: '../x' })).toBe(false);
});

test('an article mapped in the app first keeps your own notes and picks', () => {
  saveArticle({ url: note.url, title: 'Mine', map: { ...note.map!, partial: false }, keepCards: [0], keepDrills: [] });
  expect(importStudioNote(note)).toBe(false);
  expect(getNotes()[note.id].title).toBe('Mine');
  expect(getNotes()[note.id].cardIds).toEqual([`${note.id}-c0`]);
});

function fakeStudio(seen: string[], news: unknown, newsStatus = 200) {
  return (async (url: string) => {
    seen.push(url);
    const json = (j: unknown, status = 200) => ({ ok: status < 400, status, json: async () => j }) as Response;
    if (url.includes('/upsc/manifest')) return json({ contract: '1.3.0', packs: [], deleted: [], lessons: [] });
    if (url.includes('/upsc/news')) return json(news, newsStatus);
    return json({ error: 'nope' }, 404);
  }) as unknown as typeof fetch;
}

test('sync brings news notes over the Funnel address, then only changes since Studio’s time; deletions drop unreviewed cards', async () => {
  setLink('https://pc.tail1234.ts.net/studio/phone/#k=secret');
  const seen: string[] = [];
  const r = await syncStudio(fakeStudio(seen, sampleNews));
  expect(seen[0]).toBe('https://pc.tail1234.ts.net/studio/phone/api/upsc/manifest');
  expect(seen.at(-1)).toBe('https://pc.tail1234.ts.net/studio/phone/api/upsc/news');
  expect(r.news).toBe(1);
  expect(getSync().newsAt).toBe(sampleNews.at);
  const ids = getNotes()[note.id].cardIds;
  // Review one card; then Studio deletes the article.
  save(DECK_KEY, getDeck().map((c) => (c.id === ids[0] ? { ...c, reps: 1, seen: true } : c)));
  await syncStudio(fakeStudio(seen, { notes: [], deleted: [{ id: note.id }], at: '2026-12-10T00:00:00.000Z' }));
  expect(seen.at(-1)).toContain('news?since=2026-12-09T00%3A00%3A00.000Z');
  expect(getNotes()[note.id]).toBeUndefined();
  expect(getDeck().filter((c) => ids.includes(c.id)).map((c) => c.id)).toEqual([ids[0]]);
});

test('an older Studio without news still syncs packs', async () => {
  setLink('http://10.0.0.5:4547/phone/#k=secret');
  const r = await syncStudio(fakeStudio([], { error: 'Not available on the phone' }, 404));
  expect(r.news).toBe(0);
  expect(getSync().err).toBe('');
});

test('quiet sync runs only with a link and at most every 10 minutes', async () => {
  const seen: string[] = [];
  expect(await autoStudio(Date.now(), fakeStudio(seen, sampleNews))).toBeNull();
  setLink('http://10.0.0.5:4547/phone/#k=secret');
  expect(await autoStudio(Date.now(), fakeStudio(seen, sampleNews))).not.toBeNull();
  const n = seen.length;
  expect(await autoStudio(Date.now() + 60_000, fakeStudio(seen, sampleNews))).toBeNull();
  expect(seen.length).toBe(n);
});
