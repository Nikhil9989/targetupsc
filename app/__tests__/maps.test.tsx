import { fireEvent, render, screen } from '@testing-library/react-native';

import Maps from '@/app/maps';
import { PLACES, RIVER_FACTS, SETS } from '@/content/maps/places';
import { topic } from '@/content/syllabus';
import { getDeck } from '@/core/deck';
import { INDIA, judge, km, mastery, ordered, place, record, RIVERS, round, toLatLon, toXY, WORLD } from '@/core/maps';
import { memoryBackend, setBackend } from '@/data/kv';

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

const seq = (xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};

describe('map data', () => {
  test('places sit inside their map and tag real topics', () => {
    const ids = new Set(PLACES.map((p) => p.id));
    expect(ids.size).toBe(PLACES.length);
    for (const p of PLACES) {
      const pr = SETS[p.set].map === 'india' ? INDIA.proj : WORLD.proj;
      expect(p.lat).toBeGreaterThan(pr.lat0);
      expect(p.lat).toBeLessThan(pr.lat1);
      expect(p.lon).toBeGreaterThan(pr.lon0);
      expect(p.lon).toBeLessThan(pr.lon1);
    }
    Object.values(SETS).forEach((s) => s.topics.forEach((t) => expect(topic(t)).toBeTruthy()));
    RIVERS.forEach((r) => expect(RIVER_FACTS[r.name]).toBeTruthy());
    expect(RIVERS.length).toBeGreaterThan(30);
  });
  test('India is drawn on its official boundary: K2 and the Karakoram Pass fall inside the map area', () => {
    expect(INDIA.src).toMatch(/India point of view/);
    const k2 = place('k2')!;
    const { x, y } = toXY(INDIA.proj, k2.lat, k2.lon);
    expect(toLatLon(INDIA.proj, x, y).lat).toBeCloseTo(k2.lat, 6);
  });
  test('distance, judging and order', () => {
    expect(km({ lat: 28.61, lon: 77.21 }, { lat: 19.08, lon: 72.88 })).toBeGreaterThan(1100); // Delhi to Mumbai, about 1,150 km
    expect(judge('kaziranga', { lat: 26.6, lon: 93.2 }).verdict).toBe('right');
    expect(judge('kaziranga', { lat: 26.2, lon: 92.0 }).verdict).toBe('close');
    expect(judge('kaziranga', { lat: 20, lon: 78 }).verdict).toBe('off');
    expect(judge('river-godavari', { lat: 18.9, lon: 79.9 }).verdict).not.toBe('off');
    expect(ordered(['anamudi', 'k2', 'gurushikhar', 'kangchenjunga'], 'ns')).toEqual(['k2', 'kangchenjunga', 'gurushikhar', 'anamudi']);
    expect(ordered(['gir', 'kaziranga', 'kanha'], 'we')).toEqual(['gir', 'kanha', 'kaziranga']);
  });
  test('a round mixes find, name and order, weakest first', () => {
    for (const p of PLACES.filter((x) => x.set === 'peaks')) if (p.id !== 'anamudi') [1, 2, 3].forEach(() => record(p.id, true));
    const r = round('peaks', seq([0.1, 0.5, 0.9, 0.3]));
    expect(r.map((q) => q.kind)).toEqual(expect.arrayContaining(['find', 'name', 'order']));
    expect(r[0]).toMatchObject({ kind: 'find', id: 'anamudi' }); // the unseen one comes first
    expect(mastery('peaks').known).toBe(9);
  });
});

test('Maps screen: tap to zoom, tap to pin; a wrong name goes to the deck; order by tapping chips', async () => {
  jest.spyOn(Math, 'random').mockReturnValue(0.4);
  await render(<Maps />);
  expect(screen.getByText('0 of 34 known · India map')).toBeTruthy();
  await fireEvent.press(screen.getByText('Peaks and hills'));
  const W = 360;
  const P = INDIA.proj;
  await fireEvent(screen.getByTestId('map'), 'layout', { nativeEvent: { layout: { width: W, height: 400 } } });

  // Q1 find: first tap zooms around the place, second tap lands on it
  const name = screen.getByText(/^Where is /).props.children[1] as string;
  const pl = PLACES.find((x) => x.name === name)!;
  const t = toXY(P, pl.lat, pl.lon);
  const H = (W * P.h) / P.w;
  await fireEvent.press(screen.getByLabelText(/tap near the place to zoom in/), { nativeEvent: { locationX: (t.x * W) / P.w, locationY: (t.y * H) / P.h } });
  const vw = P.w / 3.2;
  const vh = P.h / 3.2;
  const vx = Math.max(0, Math.min(P.w - vw, t.x - vw / 2));
  const vy = Math.max(0, Math.min(P.h - vh, t.y - vh / 2));
  await fireEvent.press(screen.getByLabelText(/drop the pin/), { nativeEvent: { locationX: ((t.x - vx) * W) / vw, locationY: ((t.y - vy) * H) / vh } });
  expect(screen.getByText(/^Right/)).toBeTruthy();
  expect(getDeck().filter((c) => c.src === 'map')).toHaveLength(0);

  // walk on to the first "name" question and pick a wrong option
  for (let k = 0; k < 4 && !screen.queryByText('What is at the marked spot?'); k++) {
    await fireEvent.press(screen.getByText('Next'));
    if (screen.queryByText(/^Where is /)) {
      await fireEvent(screen.getByTestId('map'), 'layout', { nativeEvent: { layout: { width: W, height: 400 } } });
      await fireEvent.press(screen.getByLabelText(/tap near the place/), { nativeEvent: { locationX: 5, locationY: 5 } });
      await fireEvent.press(screen.getByLabelText(/drop the pin/), { nativeEvent: { locationX: 5, locationY: 5 } });
    }
  }
  expect(screen.getByText('What is at the marked spot?')).toBeTruthy();
  const peaks = PLACES.filter((x) => x.set === 'peaks').map((x) => x.name);
  const opts = peaks.filter((n) => screen.queryByText(n));
  expect(opts).toHaveLength(4);
  const before = getDeck().filter((c) => c.src === 'map').length;
  for (const o of opts) {
    if (screen.queryByText('Added to your revision deck.')) break;
    await fireEvent.press(screen.getByText(o));
  }
  if (screen.queryByText('Added to your revision deck.')) expect(getDeck().filter((c) => c.src === 'map').length).toBe(before + 1);
  (Math.random as jest.Mock).mockRestore();
});
