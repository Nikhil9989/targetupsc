import fs from 'fs';
import path from 'path';

import * as F from '@/core/fsrs';

const G = JSON.parse(fs.readFileSync(path.join(__dirname, '../../scripts/fsrs_golden.json'), 'utf8'));
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(1e-5 * Math.max(1, Math.abs(b)));

describe('FSRS port matches ts-fsrs and the prototype rules', () => {
  test.each(G.cases.map((c: any, i: number) => [i, c]) as [number, any][])('golden case %i', (_i, c) => {
    const n = F.step(c.m, c.t, c.g);
    near(n.s, c.s);
    near(n.d, c.d);
    expect(F.gap(n.s)).toBe(Math.min(c.iv, 540));
  });

  const T = 1000;
  test('new card: Again today, Good 2 days, Easy 8 days', () => {
    expect([0, 1, 2].map((r) => F.next({ iv: 0, due: T }, r as F.Rating, T).iv)).toEqual([0, 2, 8]);
  });

  test('SM-2 cards migrate and lapses count only for seen cards', () => {
    const old = F.migrate({ iv: 30, ef: 2.5, reps: 4, lapses: 0, due: T });
    expect(old.s).toBe(30);
    expect(old.last).toBe(T - 30);
    expect(old.ef).toBeUndefined();
    const lap = F.next({ ...old }, 0, T);
    expect(lap.lapses).toBe(1);
    expect(lap.due).toBe(T);
    expect(F.next({ iv: 0, due: T }, 0, T).lapses).toBe(0);
    near(F.chance(old, T)!, 0.9);
    expect(F.next({ ...old }, 1, T).iv).toBeGreaterThan(30);
    expect(F.migrate({ iv: 10, ef: 1.3, due: T }).d!).toBeGreaterThan(F.migrate({ iv: 10, ef: 2.8, due: T }).d!);
  });

  test('Good every time keeps growing under the cap', () => {
    let c: F.Sched = { iv: 0, due: T };
    let t = T;
    let prev = 0;
    for (let i = 0; i < 12; i++) {
      c = { ...c, ...F.next(c, 1, t) };
      expect(c.iv!).toBeGreaterThanOrEqual(prev);
      expect(c.iv!).toBeLessThanOrEqual(540);
      prev = c.iv!;
      t = c.due!;
    }
  });
});
