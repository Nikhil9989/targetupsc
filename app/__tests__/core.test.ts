import { addCard, ensureDeck, getDeck, interleave, NEW_CAP, queue, rate } from '@/core/deck';
import { coverageByPaper, markDepth, markLinked, sweepPicks } from '@/core/coverage';
import { dayPlan, today } from '@/core/schedule';
import { at, dayNo, setClock } from '@/core/time';
import { DEFAULT_PROFILE } from '@/core/profile';
import { checkPack, keepCard, pendingCards, storePack, type Pack } from '@/content/packs';
import { ANCHORS, TOPICS } from '@/content/syllabus';
import { load, memoryBackend, save, setBackend } from '@/data/kv';
import sample from '../../contracts/teachmebetter/sample-pack.json';

beforeEach(() => setBackend(memoryBackend()));

describe('offline store', () => {
  test('round-trips JSON and falls back', () => {
    expect(load('x', 5)).toBe(5);
    save('x', { a: 1 });
    expect(load('x', null)).toEqual({ a: 1 });
  });
  test('reads data written by the HTML prototypes', () => {
    setBackend(memoryBackend({ 'hub-deck': [{ id: 'old', q: 'Q', a: 'A', iv: 10, ef: 2.5, reps: 3, lapses: 0, due: 100 }] }));
    const d = ensureDeck(100);
    const old = d.find((c) => c.id === 'old')!;
    expect(old.s).toBe(10); // SM-2 card converted to FSRS
    expect(old.ef).toBeUndefined();
  });
});

describe('deck', () => {
  test('the deck starts empty, demo cards from older builds leave, new cards are capped per day', () => {
    const T = 20000;
    const demo = { id: 'c1', q: 'Which Article lets the President promulgate ordinances when Parliament is not in session?', a: 'Article 123.', iv: 0, due: T, seen: false };
    setBackend(memoryBackend({ 'hub-deck': [demo, { ...demo, id: 'c2', q: 'My own rewrite of an old card' }] }));
    expect(ensureDeck(T).map((c) => c.id)).toEqual(['c2']);
    setBackend(memoryBackend());
    expect(ensureDeck(T)).toEqual([]);
    for (let i = 0; i < 15; i++) addCard({ id: 'n' + i, q: 'q' + i, a: 'a' }, T);
    expect(queue(getDeck(), T).length).toBe(NEW_CAP);
    rate(queue(getDeck(), T)[0].id, 1, T);
    expect(queue(getDeck(), T).length).toBe(NEW_CAP - 1);
  });
  test('Again keeps a card due today; Good moves it out', () => {
    const T = 20000;
    addCard({ id: 'k', q: 'q?', a: 'a' }, T);
    rate('k', 0, T);
    expect(getDeck().find((c) => c.id === 'k')!.due).toBe(T);
    rate('k', 1, T);
    expect(getDeck().find((c) => c.id === 'k')!.due).toBeGreaterThan(T);
  });
  test('duplicates are refused', () => {
    expect(addCard({ id: 'a', q: 'Same?', a: '1' })).toBe(true);
    expect(addCard({ id: 'b', q: ' same? ', a: '2' })).toBe(false);
  });
  test('interleave avoids back-to-back papers', () => {
    const cs = ['GS1', 'GS1', 'GS2', 'GS2', 'PSIR'].map((p, i) => ({ id: String(i), q: '', a: '', paper: p }));
    const out = interleave(cs).map((c) => c.paper);
    for (let i = 1; i < out.length; i++) expect(out[i]).not.toBe(out[i - 1]);
  });
});

describe('schedule', () => {
  afterEach(() => setClock(() => Date.now()));
  test('setup week before the first anchor round', () => {
    expect(today(at(2026, 12, 9, 8)).kind).toBe('setup');
  });
  test('Monday 14 Dec 2026 is anchor 1; Saturday is 6; Sunday is the sweep; week 2 Monday is 7', () => {
    expect(today(at(2026, 12, 14, 8)).anchor.id).toBe(ANCHORS[0].id);
    expect(today(at(2026, 12, 19, 8)).anchorNo).toBe(6);
    expect(today(at(2026, 12, 20, 8)).kind).toBe('sweep');
    expect(today(at(2026, 12, 21, 8)).anchorNo).toBe(7);
  });
  test('round 2 works at ring 2', () => {
    expect(today(at(2027, 3, 16, 8)).ring).toBe(2);
  });
  test('plan starts 30 minutes after waking and drops the Optional not chosen after lock-in', () => {
    const t = today(at(2026, 12, 14, 8));
    expect(dayPlan(t, DEFAULT_PROFILE, '2026-12-14')[0].start).toBe('06:00');
    expect(dayPlan(t, { ...DEFAULT_PROFILE, wake: '06:00' }, '2026-12-14')[0].start).toBe('06:30');
    const after = dayPlan(t, { ...DEFAULT_PROFILE, chosenOptional: 'PSIR' }, '2028-02-01');
    expect(after.some((b) => b.kind === 'stat')).toBe(false);
    expect(after.some((b) => b.kind === 'psir')).toBe(true);
  });
});

describe('coverage', () => {
  test('linking and depth count by paper; sweep picks untouched topics', () => {
    const gs1 = TOPICS.filter((t) => t.paper === 'GS1').map((t) => t.id);
    markLinked(gs1.slice(0, 3));
    markDepth(gs1[0]);
    const row = coverageByPaper().find((r) => r.paper.id === 'GS1')!;
    expect(row.linked).toBe(3);
    expect(row.deep).toBe(1);
    const picks = sweepPicks();
    expect(picks).toHaveLength(6);
    expect(picks.some((id) => gs1.slice(0, 3).includes(id))).toBe(false);
  });
});

describe('content packs (contracts/teachmebetter)', () => {
  test('the contract sample pack is readable and its cards land in the inbox', () => {
    expect(checkPack(sample)).toBeNull();
    storePack(sample as unknown as Pack);
    const pend = pendingCards();
    expect(pend.length).toBe((sample as unknown as Pack).cards.length);
    keepCard(pend[0], dayNo());
    expect(pendingCards().length).toBe(pend.length - 1);
    expect(getDeck().some((c) => c.src === 'lecture')).toBe(true);
  });
  test('a newer major version is refused with a reason', () => {
    expect(checkPack({ ...sample, contract: '2.0.0' })).toMatch(/newer app/);
  });
  test('an older rev does not overwrite a newer one', () => {
    storePack({ ...(sample as unknown as Pack), rev: 3 });
    expect(storePack({ ...(sample as unknown as Pack), rev: 2 })).toBe(false);
  });
});
