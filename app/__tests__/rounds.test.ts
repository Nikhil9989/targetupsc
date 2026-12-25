import { stepOn } from '@/core/book-plan';
import { attemptsOf, getAttempts, logAttempts, qType, type Attempt } from '@/core/attempts';
import { getDeck, addCard } from '@/core/deck';
import { mainsReview, prelimsReview, weakTopics } from '@/core/gaps';
import { mondayOfDay, repairTopic, weeklyMix } from '@/core/mix';
import { buildDrill, buildRound, finishRound, recommended, slots, studied, windowOf, autoTick, type Item } from '@/core/rounds';
import { dayPlan, today } from '@/core/schedule';
import { at, dayNo, dayNoOfIso, setClock } from '@/core/time';
import { BANK } from '@/content/quiz';
import { load, memoryBackend, save, setBackend } from '@/data/kv';

jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));

const TUE = at(2027, 1, 12, 20); // Tuesday 12 Jan 2027, anchor round 1
const D = dayNo(TUE);
beforeEach(() => {
  setBackend(memoryBackend());
  setClock(() => TUE);
});

const q = (id: string) => BANK.find((x) => x.id === id)!;
const att = (over: Partial<Attempt>): Attempt => ({ d: D - 5, src: 'quiz', qid: 'x', p: 'GS', t: ['GS1.GEO.07'], ty: 'direct', res: 'right', cf: 'sure', cut: 0, ...over });

describe('windows and due rounds', () => {
  test('monthly, quarterly and yearly windows follow the calendar (IST)', () => {
    const m = windowOf('monthly', dayNoOfIso('2027-02-14'));
    expect(m.key).toBe('M-2027-2');
    expect(m.from).toBe(dayNoOfIso('2027-02-01'));
    expect(m.to).toBe(dayNoOfIso('2027-02-28'));
    const qw = windowOf('quarterly', dayNoOfIso('2027-05-01'));
    expect(qw.key).toBe('Q-2027-2');
    expect(qw.from).toBe(dayNoOfIso('2027-04-01'));
    expect(qw.to).toBe(dayNoOfIso('2027-06-30'));
    expect(windowOf('yearly', D).to).toBe(dayNoOfIso('2027-12-31'));
    expect(windowOf('daily', D).from).toBe(D);
  });

  test('the month-end round is due on the last day, and stays due for a week if missed', () => {
    const last = dayNoOfIso('2027-01-31');
    // with nothing studied in a month there is nothing to sweep up
    expect(slots(last).find((s) => s.w.kind === 'monthly')!.state).toBe('open');
    save('themes-closed', { A01: dayNoOfIso('2027-01-20') });
    expect(slots(last).find((s) => s.w.kind === 'monthly')!.state).toBe('due');
    expect(recommended(last).w.kind).toBe('monthly');
    const s = slots(dayNoOfIso('2027-02-05')).find((x) => x.w.kind === 'monthly')!;
    expect(s.w.key).toBe('M-2027-1');
    expect(s.state).toBe('due');
    // past the grace days the new month's round is shown, not yet due
    const later = slots(dayNoOfIso('2027-02-10')).find((x) => x.w.kind === 'monthly')!;
    expect(later.w.key).toBe('M-2027-2');
    expect(later.state).toBe('open');
    expect(recommended(dayNoOfIso('2027-02-10')).w.kind).toBe('daily');
  });

  test('a done round is marked done', () => {
    save('round-history', [{ key: windowOf('daily', D).key, kind: 'daily', at: TUE, label: 'x', mcq: { n: 5, right: 4, marks: 7.3, max: 10 }, cards: { n: 0, ok: 0 }, mains: { n: 0, cov: null }, sent: 0 }]);
    expect(slots(D)[0].state).toBe('done');
  });
});

describe('what a round covers', () => {
  test('topics come from coverage, closed themes, attempts and cards made in the window', () => {
    save('syl-cov', { 'GS2.CON.03': { l: D }, 'GS1.MOD.08': { l: D - 40 } });
    save('themes-closed', { A01: D });
    addCard({ id: 'c1', q: 'Who led the salt march on the Tanjore coast?', a: 'C. Rajagopalachari', topics: ['GS1.MOD.08'] }, D);
    const s = studied(windowOf('daily', D), D);
    expect(s.fallback).toBe(false);
    expect(s.topics).toEqual(expect.arrayContaining(['GS2.CON.03', 'GS1.GEO.07', 'GS1.MOD.08']));
    expect(s.cards.map((c) => c.id)).toEqual(['c1']);
    // the old topic is outside today's window but inside the year
    const y = studied(windowOf('yearly', D), D);
    expect(y.topics).toContain('GS1.MOD.08');
  });

  test('with nothing logged, today’s book unit stands in', () => {
    const s = studied(windowOf('daily', D), D);
    expect(s.fallback).toBe(true);
    expect(s.topics).toEqual(stepOn(D)!.unit.syllabus);
    // the evening quiz is never empty, even on day one
    const r = buildRound(windowOf('daily', D), D);
    expect(r.items.filter((i) => i.k === 'mcq')).toHaveLength(5);
  });

  test('a round has Prelims, recall and Mains parts, is stable when reopened, and favours past misses', () => {
    save('themes-closed', { A01: D });
    addCard({ id: 'c1', q: 'Monsoon trough?', a: 'Low-pressure belt', topics: ['GS1.GEO.07'] }, D);
    logAttempts([{ src: 'quiz', qid: 'pr-break', p: 'GS', t: ['GS1.GEO.07'], ty: 'direct', res: 'wrong', cf: 'sure', cut: 0 }], D - 2);
    const w = windowOf('monthly', D);
    const r = buildRound(w, D);
    const kinds = r.items.map((i) => i.k);
    expect(kinds).toContain('mcq');
    expect(kinds).toContain('card');
    expect(kinds).toContain('mains');
    expect(r.items.filter((i) => i.k === 'mcq').length).toBeLessThanOrEqual(12);
    expect(buildRound(w, D).items.map((i) => (i.k === 'mcq' ? i.q.id : i.k))).toEqual(r.items.map((i) => (i.k === 'mcq' ? i.q.id : i.k)));
    const missed = r.items.find((i) => i.k === 'mcq' && i.q.id === 'pr-break') as Extract<Item, { k: 'mcq' }>;
    expect(missed?.why).toBe('missed');
    const mains = r.items.find((i) => i.k === 'mains') as Extract<Item, { k: 'mains' }>;
    expect(mains.q.length).toBeGreaterThan(10);
  });

  test('drills pick by topic or by question type', () => {
    const byTopic = buildDrill({ topics: ['GS1.GEO.16'], label: 'Drill' });
    expect(byTopic.items.every((i) => i.k === 'mcq' && i.q.t.includes('GS1.GEO.16'))).toBe(true);
    expect(byTopic.items.length).toBe(Math.min(10, BANK.filter((q) => q.t.includes('GS1.GEO.16')).length));
    const byType = buildDrill({ ty: 'data', label: 'Data' });
    expect(byType.items.length).toBeGreaterThan(0);
    expect(byType.items.every((i) => i.k === 'mcq' && qType(i.q) === 'data')).toBe(true);
  });
});

describe('finishing a round feeds the deck and the logs', () => {
  test('misses become cards, a missed recall goes back to tomorrow, outlines are logged', () => {
    addCard({ id: 'c1', q: 'Monsoon trough?', a: 'Low-pressure belt', topics: ['GS1.GEO.07'] }, D - 30);
    const card = getDeck().find((c) => c.id === 'c1')!;
    const right = q('pr-break');
    const wrong = q('p20-omt');
    const r = {
      key: 'D-test',
      kind: 'daily' as const,
      label: 'Daily round, Today',
      topics: ['GS1.GEO.07'],
      fallback: false,
      items: [
        { k: 'mcq' as const, q: right, why: 'new' as const },
        { k: 'mcq' as const, q: wrong, why: 'new' as const },
        { k: 'card' as const, card },
        { k: 'mains' as const, id: 'q01', q: 'Budget and rains', t: 'gs' as const, topics: ['GS3.AGR.01'], points: ['Half of sown area is rainfed', 'Food inflation', 'Rural demand'] },
      ] as Item[],
    };
    const rec = finishRound(
      r,
      { [right.id]: { pick: right.a, conf: 'sure', struck: [] }, [wrong.id]: { pick: (wrong.a + 1) % 4, conf: 'sure', struck: [] } },
      { c1: false },
      { q01: { text: 'rainfed farms; food inflation', got: [true, true, false] } },
      { [right.id]: 40 },
      D,
    );
    expect(rec.mcq).toMatchObject({ n: 2, right: 1 });
    expect(getDeck().some((c) => c.id === 'pyq-' + wrong.id)).toBe(true);
    expect(getDeck().some((c) => c.id === 'pyq-' + right.id)).toBe(false);
    const c1 = getDeck().find((c) => c.id === 'c1')!;
    expect(c1.due).toBeLessThanOrEqual(D + 1);
    expect(c1.lapses ?? 0).toBeGreaterThanOrEqual(0);
    expect(getDeck().some((c) => c.id === 'outline-q01')).toBe(true);
    const log = getAttempts();
    expect(log).toHaveLength(2);
    expect(log[0]).toMatchObject({ src: 'round', qid: right.id, res: 'right', secs: 40, d: D });
    expect(load<{ cov: number }[]>('outline-log', [])[0].cov).toBeCloseTo(2 / 3);
    expect(load<unknown[]>('quiz-history', [])).toHaveLength(1);
    expect(load<{ key: string }[]>('round-history', [])[0].key).toBe('D-test');
  });

  test('outline key points are ticked from the typed words', () => {
    expect(autoTick('Half the area is rainfed; CPI food inflation rises', ['About half of net sown area is rainfed', 'Food prices drive inflation', 'Services share of GDP'])).toEqual([true, true, false]);
  });
});

describe('the review finds gaps', () => {
  test('Prelims: a weak topic, a weak question type, sure-but-wrong; small samples are early signals', () => {
    const rows: Attempt[] = [];
    for (let i = 0; i < 12; i++) rows.push(att({ qid: 'g' + i, t: ['GS2.CON.03'], ty: 'direct', res: 'right' }));
    for (let i = 0; i < 8; i++) rows.push(att({ qid: 'w' + i, t: ['GS1.GEO.16'], ty: 'statements', res: i < 6 ? 'wrong' : 'right', cf: 'sure' }));
    rows.push(att({ qid: 'e1', t: ['GS3.ECO.05'], ty: 'direct', res: 'wrong' }));
    rows.push(att({ qid: 'e2', t: ['GS3.ECO.05'], ty: 'direct', res: 'wrong' }));
    save('q-attempts', rows);
    const r = prelimsReview(D);
    expect(r.n).toBe(22);
    const ids = r.gaps.map((g) => g.id);
    expect(ids).toContain('topic:GS1.GEO.16');
    expect(ids).toContain('type:statements');
    expect(ids).toContain('skill:calib');
    const eco = r.gaps.find((g) => g.id === 'topic:GS3.ECO.05')!;
    expect(eco.early).toBe(true);
    // early signals sort after clear gaps
    expect(r.gaps.findIndex((g) => g.early)).toBeGreaterThan(r.gaps.findIndex((g) => g.id === 'topic:GS1.GEO.16'));
    expect(r.gaps.find((g) => g.id === 'topic:GS1.GEO.16')!.fixes.map((f) => f.k)).toEqual(['drill', 'tutor', 'topic']);
    expect(weakTopics(r, mainsReview(D, [], []), 3)[0]).toBe('GS1.GEO.16');
  });

  test('Prelims: slow pace shows as a time gap', () => {
    save('q-attempts', Array.from({ length: 8 }, (_, i) => att({ qid: 's' + i, secs: 130, res: i % 2 ? 'right' : 'wrong' })));
    expect(prelimsReview(D).gaps.some((g) => g.id === 'time')).toBe(true);
  });

  test('Mains: a weak rubric row in several answer types becomes one skill gap with an answer to write', () => {
    const r = (ev: number) => [2, 2, 2, ev, 2, 2];
    save('aw-hist', [
      { day: D - 3, id: 'q01', t: 'gs', r: r(0), s10: 6 },
      { day: D - 2, id: 'q02', t: 'gs', r: r(0), s10: 6 },
      { day: D - 2, id: 'q04', t: 'eth', r: r(0), s10: 6 },
      { day: D - 1, id: 'q07', t: 'psir', r: r(1), s10: 6.5 },
    ]);
    const m = mainsReview(D);
    expect(m.avg).toBeCloseTo(6.1, 1);
    const fam = m.gaps.find((g) => g.id === 'fam:3')!;
    expect(fam.label).toBe('Examples and data');
    const fix = fam.fixes[0];
    expect(fix.k).toBe('answer');
    if (fix.k === 'answer') expect(fix.focus.i).toBe(3);
  });
});

describe('dynamic subject composition', () => {
  const weakStats = () => {
    const rows: Attempt[] = [];
    for (let i = 0; i < 6; i++) rows.push(att({ qid: 'p' + i, t: ['PSIR1.A.01'], res: 'right' }));
    for (let i = 0; i < 6; i++) rows.push(att({ qid: 's' + i, t: ['STAT1.PRB.01'], res: i < 5 ? 'wrong' : 'right' }));
    for (let i = 0; i < 8; i++) rows.push(att({ qid: 'g' + i, t: ['GS1.GEO.16'], res: i < 6 ? 'wrong' : 'right' }));
    for (let i = 0; i < 10; i++) rows.push(att({ qid: 'h' + i, t: ['GS2.CON.03'], res: 'right' }));
    save('q-attempts', rows);
  };

  test('the weaker Optional gets up to 15 more minutes; the total stays 150', () => {
    weakStats();
    const mix = weeklyMix(D);
    expect(mix.opt).toEqual({ PSIR: 60, Statistics: 90 });
    expect(mix.optWhy).toMatch(/Statistics/);
    const plan = dayPlan(today(TUE));
    const psir = plan.find((b) => b.kind === 'psir')!;
    const stat = plan.find((b) => b.kind === 'stat')!;
    const mins = (b: { start: string; end: string }) => {
      const [a, c] = [b.start, b.end].map((t) => +t.split(':')[0] * 60 + +t.split(':')[1]);
      return c - a;
    };
    expect(mins(psir)).toBe(60);
    expect(mins(stat)).toBe(90);
    expect(stat.detail).toMatch(/more this week/);
  });

  test('repair days put the weakest topic in the depth slot', () => {
    weakStats();
    expect(weeklyMix(D).repair).toEqual(expect.arrayContaining(['STAT1.PRB.01', 'GS1.GEO.16']));
    expect(repairTopic(D)).toBe(weeklyMix(D).repair[0]); // Tuesday
    expect(repairTopic(D - 1)).toBeNull(); // Monday
    const t = today(TUE);
    expect(t.depthTopic).toBe(weeklyMix(D).repair[0]);
    expect(dayPlan(t).find((b) => b.act === 'topic')!.what).toMatch(/^Repair: /);
  });

  test('this week’s answers do not move this week’s plan (fixed until Monday)', () => {
    save('q-attempts', Array.from({ length: 10 }, (_, i) => att({ d: D, qid: 'n' + i, t: ['STAT1.PRB.01'], res: 'wrong' })));
    expect(mondayOfDay(D)).toBe(D - 1);
    const mix = weeklyMix(D);
    expect(mix.opt).toEqual({ PSIR: 75, Statistics: 75 });
    expect(mix.repair).toEqual([]);
  });

  test('after the Optional is locked, there is nothing to split', () => {
    weakStats();
    save('upsc-profile', { ...load('upsc-profile', {}), optionals: ['PSIR'], chosenOptional: 'PSIR' });
    expect(weeklyMix(D).opt).toBeNull();
  });

  test('a daily round carries repair questions from the weak topics', () => {
    weakStats();
    save('themes-closed', { A02: D });
    const r = buildRound(windowOf('daily', D), D);
    const rep = r.items.filter((i) => i.k === 'mcq' && i.why === 'repair');
    expect(rep.length).toBeGreaterThan(0);
  });
});

test('quiz answers become attempts with the question type', () => {
  const x = q('p17-teesta');
  const rows = attemptsOf([x], { [x.id]: { pick: x.a, conf: 'half', struck: [0, 1] } }, 'quiz', { [x.id]: 33.4 });
  expect(rows[0]).toMatchObject({ res: 'right', ty: 'statements', cut: 2, cf: 'half', secs: 33 });
  expect(qType(q('c-rain1'))).toBe('data');
});
