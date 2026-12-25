/** Picture cards: maps, art drawings, unit trees, boards and own photos in the revision deck, and photos in the backup. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import Pictures, { boxFrom } from '@/app/pictures';
import Revise from '@/app/revise';
import { CardPicture } from '@/components/card-picture';
import { ART, ART_H, ART_W } from '@/content/art';
import { unitOfCard, UNITS } from '@/content/books';
import type { Diagram } from '@/content/diagrams';
import { topic } from '@/content/syllabus';
import { addCard, getDeck, queue, type Card } from '@/core/deck';
import { placesOf, SET_ORDER } from '@/core/maps';
import { addPhoto, artCards, boardCard, mapCard, mapCards, picOf, pictureWords, removePhoto, treeCards } from '@/core/pictures';
import { exportAll, isStored, load, memoryBackend, setBackend } from '@/data/kv';
import { dataKey, getPictures, pictureData, SENT_KEY } from '@/data/pictures';
import { fetchPicture, link, newRecoveryCode, restoreVersion, listVersions, snapshot, syncNow, unlink } from '@/data/sync';

const PAGE = { uri: 'x', data: 'QUJD', w: 1000, h: 500 };
jest.mock('@/ai/pages', () => ({ addPages: jest.fn(async () => [{ uri: 'x', data: 'QUJD', w: 1000, h: 500 }]) }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => require('crypto').randomBytes(n) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const cloud = new Map<string, string[]>();
beforeEach(() => {
  setBackend(memoryBackend({ 'ai-server': { url: 'https://s', key: 'k' } }));
  cloud.clear();
  (global as any).fetch = jest.fn(async (url: string, init: { body: string }) => {
    const b = JSON.parse(init.body);
    const list = cloud.get(b.vault) ?? [];
    let out: unknown = { ok: true };
    if (url.endsWith('/put')) cloud.set(b.vault, [...list, b.blob]);
    else if (url.endsWith('/delete')) cloud.delete(b.vault);
    else if (url.endsWith('/list')) out = { versions: list.map((x, i) => ({ id: String(i), savedAt: '', device: '', bytes: x.length })) };
    else {
      const blob = b.id ? list[+b.id] : list[list.length - 1];
      out = blob ? { found: true, id: '0', savedAt: '', device: '', blob } : { found: false };
    }
    return { ok: true, status: 200, json: async () => out };
  });
});
const only = (c: Parameters<typeof addCard>[0]) => (addCard(c), getDeck()[0]);

describe('making cards', () => {
  test('every drawing has real topics, unique parts and labels inside the canvas', () => {
    for (const a of ART) {
      expect(topic(a.topic)).toBeTruthy();
      expect(new Set(a.parts.map((x) => x.id)).size).toBe(a.parts.length);
      for (const x of a.parts) {
        expect(x.at[0]).toBeGreaterThanOrEqual(10);
        expect(x.at[0]).toBeLessThanOrEqual(ART_W - 10);
        expect(x.at[1]).toBeGreaterThanOrEqual(10);
        expect(x.at[1]).toBeLessThanOrEqual(ART_H - 5);
        expect(x.d).not.toMatch(/NaN|undefined/);
      }
      // the question never gives the answer away
      for (const c of artCards(a)) if (c.pic?.k === 'art' && c.pic.part) expect(c.q).not.toContain(a.parts.find((x) => x.id === (c.pic as { part: string }).part)!.name);
    }
  });
  test('cards that share their words but not their picture all join; the same card never joins twice', () => {
    const cs = artCards(ART[0]);
    expect(cs.map((c) => addCard(c)).every(Boolean)).toBe(true);
    expect(addCard(cs[0])).toBe(false);
    expect(getDeck()).toHaveLength(cs.length);
    expect(addCard({ id: 'a', q: 'Same?', a: '1' })).toBe(true);
    expect(addCard({ id: 'b', q: 'same? ', a: '1' })).toBe(false);
  });
  test('every map set makes cards, and an old map miss gets its picture', () => {
    SET_ORDER.forEach((s) => expect(mapCards(s)).toHaveLength(placesOf(s).length));
    expect(picOf({ id: 'map-river-godavari' })).toEqual({ k: 'map', id: 'river-godavari' });
    expect(picOf({ id: 'map-nowhere' })).toBeNull();
    expect(picOf({ id: 'book-eco-01a-c1' })).toBeNull();
  });
  test('tree cards name the branch, hold its points and belong to their unit', () => {
    for (const u of UNITS) for (const c of treeCards(u)) expect(unitOfCard(c.id)).toBe(u);
    const c = treeCards(UNITS.find((u) => u.id === 'eco-01a')!)[0];
    expect(c.q).toContain('The basic problem');
    expect(c.a).toContain('Opportunity cost: the next best given up');
  });
  test('Claude is told what the picture is', () => {
    expect(pictureWords(mapCard('hampi') as Card)).toMatch(/map of India/);
    expect(pictureWords({ id: 'x', q: '', a: '' } as Card)).toBe('');
  });
});

describe('on the card', () => {
  const lay = () => fireEvent(screen.getByTestId('map'), 'layout', { nativeEvent: { layout: { width: 360, height: 400 } } });
  test('a map card: the pin is judged only once the answer shows', async () => {
    addCard(mapCard('hampi'));
    await render(<Revise />);
    await lay();
    await fireEvent.press(screen.getByLabelText(/tap near the place/), { nativeEvent: { locationX: 5, locationY: 5 } });
    await fireEvent.press(screen.getByLabelText(/drop the pin/), { nativeEvent: { locationX: 5, locationY: 5 } });
    expect(screen.getByText(/Pin dropped/)).toBeTruthy();
    expect(screen.queryByText(/km off/)).toBeNull();
    await fireEvent.press(screen.getByText('Show answer'));
    expect(screen.getByText(/Your pin is .* km off/)).toBeTruthy();
    expect(screen.getByText(/Vijayanagara capital/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Good/));
    expect(getDeck()[0].seen).toBe(true);
  });
  test('an art card hides the name until it is shown', async () => {
    const card = only(artCards(ART[0]).find((c) => c.id.endsWith('harmika'))!);
    const { rerender } = await render(<CardPicture card={card} shown={false} />);
    expect(screen.getByLabelText('Stupa, one part marked')).toBeTruthy();
    await rerender(<CardPicture card={card} shown />);
    expect(screen.getByLabelText('Stupa, Harmika marked')).toBeTruthy();
  });
  test('a tree card covers its branch; a board card shows only the first element', async () => {
    const t = only(treeCards(UNITS.find((u) => u.id === 'eco-01a')!)[0]);
    const { rerender } = await render(<CardPicture card={t} shown={false} />);
    expect(screen.getByText('3 to recall')).toBeTruthy();
    expect(screen.queryByText(/next best given up/)).toBeNull();
    await rerender(<CardPicture card={t} shown />);
    expect(screen.getByText(/next best given up/)).toBeTruthy();
    const d: Diagram = { id: 'd1', type: 'flow', title: 'Winds', look: 'Heat first', place: 'theme', topicIds: ['GS1.GEO.04'], refs: [], steps: [{ label: 'Land heats', note: '' }, { label: 'Low pressure', note: '' }] };
    const b = { ...boardCard(d), due: 0 } as Card;
    await rerender(<CardPicture card={b} shown={false} />);
    expect(screen.getByText('Land heats')).toBeTruthy();
    expect(screen.queryByText('Low pressure')).toBeNull();
    expect(screen.getByText('1 more to draw')).toBeTruthy();
  });
});

describe('the Picture cards screen', () => {
  test('add a monument, then take the unseen cards out again', async () => {
    await render(<Pictures />);
    await fireEvent.press(screen.getByText('Stupa'));
    await fireEvent.press(screen.getByText('Add 7 cards to revision'));
    expect(queue(getDeck())).toHaveLength(7);
    await fireEvent.press(screen.getByText('Take out the 7 not seen yet'));
    expect(getDeck()).toHaveLength(0);
  });
  test('choose a picture, cover one label by tapping and one by dragging, and both become cards', async () => {
    await render(<Pictures />);
    await fireEvent.press(screen.getByText('Choose a picture'));
    await waitFor(() => screen.getByTestId('photo-editor'));
    const ed = screen.getByTestId('photo-editor');
    await fireEvent(ed, 'layout', { nativeEvent: { layout: { width: 400, height: 200 } } });
    const ev = (x: number, y: number) => ({ nativeEvent: { locationX: x, locationY: y } });
    await fireEvent(ed, 'responderGrant', ev(100, 100));
    await fireEvent(ed, 'responderRelease', ev(100, 100));
    await fireEvent(ed, 'responderGrant', ev(200, 20));
    await fireEvent(ed, 'responderMove', ev(300, 80));
    await fireEvent(ed, 'responderRelease', ev(300, 80));
    expect(screen.getByText('Name the picture first')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Picture name'), 'Miniature schools');
    await fireEvent.changeText(screen.getByLabelText('Under cover 2'), 'Kishangarh');
    await fireEvent.press(screen.getByText('Add 2 cards to revision'));
    const pic = Object.values(getPictures())[0];
    expect(pic.boxes[1]).toEqual({ x: 0.5, y: 0.1, w: 0.25, h: expect.closeTo(0.3), name: 'Kishangarh' });
    expect(getDeck().map((c) => c.a)).toEqual(['Check the picture.', 'Kishangarh']);
    expect(screen.getByText('Miniature schools')).toBeTruthy();
  });
  test('a tap near the edge keeps the cover inside the picture', () => {
    const b = boxFrom({ x: 0.99, y: 0.01 }, { x: 0.99, y: 0.01 });
    expect(b.x + b.w).toBeLessThanOrEqual(1);
    expect(b.y).toBe(0);
  });
});

describe('photos and the backup', () => {
  const add = () => addPhoto({ title: 'T', w: 10, h: 10, boxes: [] }, PAGE.data, 'Ans');
  test('a full phone refuses the photo and makes no card', () => {
    const b = memoryBackend();
    setBackend({ ...b, set: (k, v) => { if (k.startsWith('picture-data:')) throw new Error('full'); b.set(k, v); } });
    expect(add).toThrow(/no room/);
    expect(getDeck()).toHaveLength(0);
    expect(getPictures()).toEqual({});
  });
  test('photo data stays out of the main backup, goes up once by itself, and comes back on another phone', async () => {
    const id = add();
    expect(snapshot('p').data).not.toHaveProperty([dataKey(id)]);
    expect(exportAll()).not.toHaveProperty([dataKey(id)]);
    const code = newRecoveryCode();
    await link(code, 'one');
    await syncNow();
    expect(cloud.size).toBe(2);
    await syncNow();
    expect([...cloud.values()].map((x) => x.length).sort()).toEqual([1, 3]);
    expect(JSON.stringify([...cloud.values()])).not.toContain('QUJD');

    setBackend(memoryBackend({ 'ai-server': { url: 'https://s', key: 'k' } }));
    await link(code, 'two');
    expect(getDeck()).toHaveLength(1);
    expect(pictureData(id)).toBeNull();
    expect(await fetchPicture(id)).toBe(true);
    expect(pictureData(id)).toBe('QUJD');
    // restoring an older version leaves the photo in place
    await restoreVersion((await listVersions())[0].id);
    expect(pictureData(id)).toBe('QUJD');
  });
  test('removing a photo takes its cards and cloud copy; turning backup off with delete takes them all', async () => {
    const id = add();
    await link(newRecoveryCode(), 'one');
    await syncNow();
    expect(cloud.size).toBe(2);
    removePhoto(id);
    await waitFor(() => expect(cloud.size).toBe(1));
    expect(getDeck()).toHaveLength(0);
    expect(isStored(dataKey(id))).toBe(false);
    add();
    await syncNow();
    expect(cloud.size).toBe(2);
    await unlink(true);
    expect(cloud.size).toBe(0);
    expect(load(SENT_KEY, {})).toEqual({});
  });
});
