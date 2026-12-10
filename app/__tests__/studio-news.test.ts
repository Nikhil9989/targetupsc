/**
 * Indian Express articles captured in Chrome and mapped by Studio on the PC reach the news revision at sync.
 * The sample is Studio's own contract file (contracts/teachmebetter/sample-news.json).
 */
import { DECK_KEY, getDeck } from '@/core/deck';
import { byCourse, canon, getNotes, goodName, happenedAt, importStudioNote, repairLectureNames, materialCards, materialOn, reviewSet, saveArticle, STUDIO_DRILLS, videoIdOf, watchUrl, type StudioNewsNote } from '@/content/reading';
import { coverageLine, readTree, treeToMap, type ConceptTree } from '@/content/tree';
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
  expect(r.news).toBe(sampleNews.notes.length);
  expect(getSync().newsAt).toBe(sampleNews.at);
  const ids = getNotes()[note.id].cardIds;
  // Review one card; then Studio deletes the article.
  save(DECK_KEY, getDeck().map((c) => (c.id === ids[0] ? { ...c, reps: 1, seen: true } : c)));
  await syncStudio(fakeStudio(seen, { notes: [], deleted: [{ id: note.id }], at: '2026-12-10T00:00:00.000Z' }));
  expect(seen.at(-1)).toContain('news?since=2026-12-08T23%3A50%3A00.000Z') // 10 minutes of overlap;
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

/* ---------- Daily sources (contract 1.4.0): notes Studio made from followed YouTube channels and websites ---------- */

const sampleVideo = sampleNews.notes.find((n) => n.kind === 'video')!;
// Its own cards (the deck keeps one card per question, and the sample reuses the article's notes).
const video = { ...sampleVideo, map: sampleVideo.map && { ...sampleVideo.map, cards: sampleVideo.map.cards.map((c) => ({ q: 'Video: ' + c.q, a: c.a })), prelimsDrills: [] } };

test('a video note from a followed channel keeps its kind, length and key moments, and opens YouTube at a moment', () => {
  expect(sampleVideo).toBeDefined();
  expect(importStudioNote(video)).toBe(true);
  const n = getNotes()[video.id];
  expect(n.kind).toBe('video');
  expect(n.minutes).toBe(video.minutes);
  expect(n.moments).toEqual(video.moments);
  expect(n.src).toBe(video.src);
  expect(n.cardIds.length).toBeGreaterThan(0);
  expect(videoIdOf(n.url)).toBe('sampleVid01');
  expect(watchUrl(n.url!, 65)).toBe('https://youtu.be/sampleVid01?t=65');
  expect(watchUrl('https://www.youtube.com/watch?v=abcDEF12345&t=3', 0)).toBe('https://youtu.be/abcDEF12345');
  // A newer rev with new moments replaces them.
  expect(importStudioNote({ ...video, rev: video.rev + 1, moments: [{ t: 5, label: 'New' }] })).toBe(true);
  expect(getNotes()[video.id].moments).toEqual([{ t: 5, label: 'New' }]);
});

test("the day's material lists Studio notes of that day, and its cards due first", () => {
  const today = dayNo();
  importStudioNote(note, today);
  importStudioNote(video, today);
  saveArticle({ url: 'https://example.org/mine', title: 'Mapped in the app', map: { ...note.map!, partial: false }, keepCards: [0], keepDrills: [] });
  const day = materialOn(video.date);
  expect(day.map((n) => n.id).sort()).toEqual([note.id, video.id].sort());
  expect(materialOn('2001-01-01')).toEqual([]);
  // One card reviewed (due later) goes after the ones still due.
  const ids = getNotes()[video.id].cardIds;
  save(DECK_KEY, getDeck().map((c) => (c.id === ids[0] ? { ...c, due: today + 3, reps: 1, seen: true } : c)));
  const cs = materialCards(day, today);
  expect(cs.at(-1)!.id).toBe(ids[0]);
  expect(cs.length).toBe(getNotes()[note.id].cardIds.length + ids.length);
});

/* ---------- Lectures (contract 1.5.0): lessons captured from course sites ---------- */

const sampleLecture = sampleNews.notes.find((n) => n.kind === 'lecture')!;
const lecture = { ...sampleLecture, map: sampleLecture.map && { ...sampleLecture.map, cards: sampleLecture.map.cards.map((c) => ({ q: 'Lecture: ' + c.q, a: c.a })), prelimsDrills: [] } };

test('a lecture note keeps its course, lecture id and lesson tag, and groups by course', () => {
  expect(sampleLecture).toBeDefined();
  expect(canon(lecture.url)).toBe(lecture.url); // the ?tmb= lesson tag is kept, so lessons of one player page stay apart
  expect(importStudioNote(lecture)).toBe(true);
  const n = getNotes()[lecture.id];
  expect(n.kind).toBe('lecture');
  expect(n.course).toBe(lecture.section);
  expect(n.lectureId).toBe(lecture.lectureId);
  expect(n.src).toBe('SarkLabs');
  expect(n.moments).toEqual(lecture.moments);
  // With a concept tree (1.7.0) the lecture's cards come from the tree's leaves.
  expect(n.cardIds.length).toBe((lecture.tree as ConceptTree).nodes.filter((x) => x.card).length);
  const other = { ...lecture, id: 'x', title: 'Another lesson', section: 'Polity for Prelims and Mains' } as never;
  const groups = byCourse([n, { ...n, id: 'ie-other', title: 'Second lesson' }, { ...n, id: 'ie-yt', src: 'StudyIQ', course: 'History' }]);
  expect(groups.map((g) => [g.site, g.course, g.notes.length])).toEqual([
    ['SarkLabs', lecture.section, 2],
    ['StudyIQ', 'History', 1],
  ]);
  void other;
});

test('a lecture renamed or moved to another course in Studio takes its new name and course at the next sync, cards too', () => {
  importStudioNote(lecture);
  const before = getNotes()[lecture.id];
  // Same rev: nothing new.
  expect(importStudioNote({ ...lecture, title: 'Autodone' })).toBe(false);
  expect(importStudioNote({ ...lecture, rev: before.studio! + 1, title: 'Harappan town planning', section: 'Ancient History' })).toBe(true);
  const n = getNotes()[lecture.id];
  expect(n.title).toBe('Harappan town planning');
  expect(n.course).toBe('Ancient History');
  expect(n.cardIds).toEqual(before.cardIds); // no doubles
  const cards = getDeck().filter((c) => n.cardIds.includes(c.id));
  expect(cards.length).toBe(n.cardIds.length);
  expect(cards.every((c) => c.sj === 'News · Harappan town planning')).toBe(true);
});

/* ---------- Concept trees (contract 1.7.0) ---------- */

test('a lecture with a concept tree: the tree is kept, nested for the mind map, and its leaves become the cards', () => {
  const tree = lecture.tree as ConceptTree;
  expect(importStudioNote(lecture)).toBe(true);
  const n = getNotes()[lecture.id];
  expect(n.tree!.nodes.length).toBe(tree.nodes.length);
  // Leaves' cards in the deck, stable ids, the topic inherited from the main concept, linked to their minute.
  const leafCards = tree.nodes.filter((x) => x.card);
  const deck = getDeck().filter((c) => n.cardIds.includes(c.id));
  expect(deck.map((c) => c.id).sort()).toEqual(leafCards.map((x) => `${lecture.id}-k${x.card!.key}`).sort());
  expect(deck.map((c) => c.q).sort()).toEqual(leafCards.map((x) => x.card!.q).sort());
  const nabam = deck.find((c) => c.q.includes('2016'))!;
  expect(nabam.topics).toEqual(['GS2.STR.03']);
  expect(nabam.from).toEqual({ source: lecture.id, at: 1150 });
  expect(nabam.due).toBe(dayNo());
  // The map cards are left out (the leaves cover the lecture); a rebuilt tree adds no doubles.
  expect(deck.some((c) => c.q.startsWith('Lecture: '))).toBe(false);
  expect(importStudioNote({ ...lecture, rev: n.studio! + 1 })).toBe(true);
  expect(getNotes()[lecture.id].cardIds.length).toBe(leafCards.length);

  const map = treeToMap(n.tree!);
  expect(map.map((m) => m.k)).toEqual(['Office of the Governor', 'Discretionary powers', 'Assent to state bills']);
  expect(map[1].kids![0].k).toBe('Article 163');
  expect(map[1].kids![0].kids![0]).toMatchObject({ k: 'Nabam Rebia case (2016)', t: 1150, brief: true });
  expect(coverageLine(n.tree!.coverage)).toBe('48 of 49 minutes of teaching are in the tree; 1 min of greetings, ads or filler left out. Watch the minutes below: they are not in it yet.');
});

test('a tree from Studio is read defensively: bad nodes dropped, missing parents become main concepts', () => {
  expect(readTree({ v: 2, nodes: [] })).toBeNull();
  const t = readTree({ v: 1, root: 'R', builtAt: '', nodes: [{ id: 'a', parent: '', label: 'A', pts: ['x', 3], t: 5, topics: [] }, { id: 'a', label: 'dup' }, { id: 'b', parent: 'zz', label: 'B', t: -1 }, { id: 'c', label: '' }], coverage: { windows: 2, covered: 2 } })!;
  expect(t.nodes.map((n) => [n.id, n.parent, n.t, n.pts])).toEqual([
    ['a', '', 5, ['x']],
    ['b', '', 0, []],
  ]);
  expect(coverageLine(t.coverage)).toBe('Every minute of teaching is in the tree (2 min checked).');
});

test('lecture notes named after a player switch ("Autodone", course "Lecture 1") take the name of what they taught', () => {
  importStudioNote({ ...lecture, id: lecture.id, rev: 100, title: 'Autodone', section: 'Lecture 1' });
  const before = getNotes()[lecture.id];
  expect(before.title).toBe('Autodone');
  expect(repairLectureNames()).toBe(1);
  const n = getNotes()[lecture.id];
  expect(n.title).toBe(lecture.map!.staticConcept.title);
  expect(n.course).toBeUndefined();
  expect(getDeck().filter((c) => n.cardIds.includes(c.id)).every((c) => c.sj === 'News · ' + n.title)).toBe(true);
  expect(repairLectureNames()).toBe(0);
  expect(goodName('Autodone')).toBe(false);
  expect(goodName('Lecture 2')).toBe(false);
  expect(goodName('Indian Economy: Inflation')).toBe(true);
});

test('lectures are listed in the order they were watched, courses by their first lesson, even after a rename re-import', () => {
  const idOf = (url: string) => { let h = 2166136261; const c = canon(url); for (let i = 0; i < c.length; i++) h = Math.imul(h ^ c.charCodeAt(i), 16777619); return 'ie-' + (h >>> 0).toString(36); };
  const mk = (_id: string, lectureId: string, course: string, title: string) =>
    ({ ...lecture, id: idOf(`https://www.studyiq.com/p?tmb=${lectureId}`), url: `https://www.studyiq.com/p?tmb=${lectureId}`, lectureId, section: course, title, rev: 1, map: lecture.map && { ...lecture.map, cards: lecture.map.cards.map((c) => ({ q: `${lectureId} ${c.q}`, a: c.a })) } }) as StudioNewsNote;
  // Synced in a jumbled order.
  const third = mk('ie-ord3', '202612101030-c', 'Polity Foundation Batch', 'Third');
  const first = mk('ie-ord1', '202612100900-a', 'NCERT Courses by StudyIQ', 'First');
  const second = mk('ie-ord2', '202612100945-b', 'NCERT Courses by StudyIQ', 'Second');
  for (const n of [third, first, second]) expect(importStudioNote(n)).toBe(true);
  // The first one is renamed in Studio later: re-imported, it keeps its place.
  expect(importStudioNote({ ...first, rev: 2, title: 'First, renamed' })).toBe(true);
  const ids = [first.id, second.id, third.id];
  const notes = Object.values(getNotes()).filter((n) => ids.includes(n.id));
  const groups = byCourse(notes);
  expect(groups.map((g) => [g.course, g.notes.map((n) => n.title)])).toEqual([
    ['NCERT Courses by StudyIQ', ['First, renamed', 'Second']],
    ['Polity Foundation Batch', ['Third']],
  ]);
  expect(getNotes()[first.id].at).toBe(Date.UTC(2026, 11, 10, 9, 0));
  expect(happenedAt({ capturedAt: '2026-12-10T05:00:00.000Z' })).toBe(Date.UTC(2026, 11, 10, 5, 0));
});
