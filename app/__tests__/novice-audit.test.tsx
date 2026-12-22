/** The fixes from the first-time-user audit: plan start, hours, one minutes table, lessons, Optional, NCERT links. */
import { fireEvent, render, screen } from '@testing-library/react-native';

import Learn from '@/app/theme';
import OptionalScreen from '@/app/optional';
import { setAiServer } from '@/ai/client';
import { READ_KEY, UNITS } from '@/content/books';
import { getWritten, problems, requestFor, toStorage, writeLesson } from '@/content/lesson-writer';
import { lessonFor, lessonSource } from '@/content/lessons';
import { anchor, ncertChapter, ncertRow } from '@/content/syllabus';
import { hrefOf } from '@/core/block-nav';
import { dateCols, milestones } from '@/core/exam';
import { finishOptTopic, optToday, optTopics } from '@/core/optional';
import { DEFAULT_PROFILE, PROFILE_KEY } from '@/core/profile';
import { weekStats } from '@/core/progress';
import { tooShort, windowOf } from '@/core/rounds';
import { dayPlan, planMinutes, stepMinutes, today } from '@/core/schedule';
import { at, dayNoOfIso, fmt, setClock } from '@/core/time';
import { memoryBackend, save, setBackend } from '@/data/kv';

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
afterEach(() => setClock(() => Date.now()));

/** Every unit read: the themes lead the day again. */
const finishBook = () => save(READ_KEY, Object.fromEntries(UNITS.map((u) => [u.id, u.sections.map((s) => s.id)])));

const span = (b: { start: string; end: string }) => {
  const m = (s: string) => +s.slice(0, 2) * 60 + +s.slice(3);
  return m(b.end) - m(b.start);
};

describe('the plan starts the day setup finished', () => {
  test('install on 10 Dec is day 1, not day 2', () => {
    save(PROFILE_KEY, { startedOn: '2026-12-10' });
    expect(today(at(2026, 12, 10, 8)).planDay).toBe(1);
    expect(today(at(2026, 12, 14, 8)).planDay).toBe(5);
  });
  test('the countdown dates day 1 and the lock-in from your plan, and tags them as yours', () => {
    const ms = milestones('2026-12-10', '2028-01-25');
    const start = ms.find((x) => x.id === 'start')!;
    expect(fmt(start.t, { day: 'numeric', month: 'short', year: 'numeric' })).toMatch(/10 Dec 2026/);
    expect(ms.find((x) => x.id === 'lockin')!.mine).toBe(true);
    // the interview reads Dec 2028, not Dec 2029, and sits before the March 2029 result
    const pt = ms.find((x) => x.id === 'pt')!;
    expect(dateCols(pt, fmt)).toEqual(['~Dec', '2028']);
    expect(pt.t).toBeLessThan(ms.find((x) => x.id === 'final')!.t);
  });
});

describe('the day fits the hours you set', () => {
  const t = () => today(at(2026, 12, 15, 8));
  test('10 hours is the template; 8 hours shrinks GS blocks but keeps the Optionals at 75 minutes each', () => {
    const ten = dayPlan(t(), { ...DEFAULT_PROFILE, hoursPerDay: 10 }, '2026-12-15');
    const eight = dayPlan(t(), { ...DEFAULT_PROFILE, hoursPerDay: 8 }, '2026-12-15');
    expect(Math.abs(planMinutes(ten) - 600)).toBeLessThanOrEqual(15);
    expect(Math.abs(planMinutes(eight) - 480)).toBeLessThanOrEqual(25);
    for (const k of ['psir', 'stat'] as const) expect(span(eight.find((b) => b.kind === k)!)).toBe(75);
    expect(ten[0].start).toBe('06:00');
  });
  test('Learn shows the same minutes as Today', () => {
    const plan = dayPlan(t(), { ...DEFAULT_PROFILE, hoursPerDay: 8 }, '2026-12-15');
    const m = stepMinutes(plan);
    expect(m.depth).toBe(span(plan.find((b) => b.act === 'topic')!));
    expect(m.ncert).toBe(span(plan.find((b) => b.act === 'ncert')!));
    expect(m.ask + m.papers + m.explain).toBe(span(plan.find((b) => b.act === 'book')!));
  });
  test('ring 1 is a first read of NCERT; later rings skim', () => {
    expect(dayPlan(t()).find((b) => b.act === 'ncert')!.what).toBe('NCERT first read');
    expect(dayPlan(today(at(2027, 3, 16, 8))).find((b) => b.act === 'ncert')!.what).toBe('NCERT reread');
  });
  test('the evening block looks ahead in the book; off the book, at tomorrow’s theme, in Studio when paired', () => {
    expect(dayPlan(t()).at(-1)!.what).toBe('Look ahead');
    finishBook();
    expect(dayPlan(t()).at(-1)!.what).toBe('Look at tomorrow');
    save('tmb-sync', { link: 'http://pc/studio/phone/#k=x' });
    expect(dayPlan(t()).at(-1)!.what).toBe('Prepare tomorrow');
  });
  test('each block opens its own place: Optionals their subject, the book its unit, Depth its topic', () => {
    const plan = dayPlan(t());
    expect(hrefOf(plan.find((b) => b.kind === 'stat')!)).toEqual({ pathname: '/optional', params: { o: 'Statistics' } });
    expect(hrefOf(plan.find((b) => b.act === 'book')!)).toEqual({ pathname: '/unit/[id]', params: { id: 'eco-01a' } });
    expect(hrefOf(plan.find((b) => b.act === 'close')!)).toEqual({ pathname: '/unit/[id]', params: { id: 'eco-01a', g: 'test' } });
    expect(hrefOf(plan.find((b) => b.act === 'topic')!)).toEqual({ pathname: '/topic/[id]', params: { id: t().depthTopic } });
    finishBook();
    expect(hrefOf(dayPlan(t()).find((b) => b.act === 'depth')!)).toEqual({ pathname: '/theme', params: { step: 'depth' } });
  });
});

describe('no empty history from before the plan', () => {
  test('progress starts at the setup week; a year begun in December has no yearly round', () => {
    save(PROFILE_KEY, { startedOn: '2026-12-10' });
    expect(weekStats(8, at(2026, 12, 12, 9))).toHaveLength(1);
    expect(tooShort(windowOf('yearly', dayNoOfIso('2026-12-20')), dayNoOfIso('2026-12-10'))).toBe(true);
    expect(tooShort(windowOf('yearly', dayNoOfIso('2027-12-20')), dayNoOfIso('2026-12-10'))).toBe(false);
    expect(tooShort(windowOf('monthly', dayNoOfIso('2026-12-20')), dayNoOfIso('2026-12-10'))).toBe(false);
  });
});

describe('NCERT links', () => {
  test('a chapter knows its book on ncert.nic.in and its number', () => {
    const c = ncertChapter('G11I:Climate');
    expect(c.url).toMatch(/^https:\/\/ncert\.nic\.in\/textbook\.php\?kegy1=0-\d+$/);
    expect(ncertRow('Fundamentals of Physical Geography', 'Solar Radiation, Heat Balance and Temperature').url).toContain('kegy2');
    expect(ncertChapter('OBC:x').url).toBeNull();
  });
});

/** A server answer for any anchor, shaped like /v1/lesson/write's. */
function fakeOut(id: string) {
  const a = anchor(id)!;
  const key = (k: string) => ({ k, re: k.toLowerCase(), card: { q: `What is ${k}?`, a: k } });
  const model = 'word '.repeat(60).trim();
  const concept = (cid: string) => ({ id: cid, t: 'A concept', home: 'GS I', prompt: 'Explain it.', topicIds: a.topics.slice(0, 1), keys: ['alpha', 'beta', 'gamma'].map(key), mis: [{ re: 'wrong idea', fix: 'The right idea.' }], model });
  return {
    answerQ: `${a.question} (150 words)`,
    guess: [{ k: 'a', t: 'One', e: '1' }, { k: 'b', t: 'Two', e: '2' }, { k: 'c', t: 'Three', e: '3' }],
    chain: [{ e: '1', t: 'Step one', s: 'First.', k: 'a' }, { e: '2', t: 'Step two', s: 'Second.', k: '' }, { e: '3', t: 'Step three', s: 'Third.', k: 'c' }],
    angles: Object.keys(a.by_paper).map((p) => ({ p, ids: a.by_paper[p], str: [], pts: ['A point.'], sq: 'Q?', sa: 'A.', di: false })),
    di: { title: 'Table', cols: ['A', 'B'], rows: [{ label: 'x', a: 1, b: 2 }, { label: 'y', a: 3, b: 4 }], q: 'Which?', a: 1, why: 'Because.' },
    facts: [1, 2, 3, 4, 5].map((i) => ({ q: `Fact ${i}?`, a: `Answer ${i}` })),
    depthCps: ['one', 'two', 'three'],
    map: ['a', 'b', 'c', 'd', 'e'].map((k) => ({ k, a: 'branch' })),
    cards: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ q: `Card ${i}?`, a: `Back ${i}` })),
    links: Object.keys(a.by_paper).map((p) => ({ p, re: 'link' })),
    explain: [concept('c1'), concept('c2'), concept('c3')],
    teach: concept('whole'),
  };
}

describe('lessons beyond the monsoon, written by Claude on the PC', () => {
  test('the request carries the anchor’s own topics and A01 as the example; the answer passes the same checks as the build script', () => {
    const a = anchor('A02')!;
    const req = requestFor(a);
    expect(req.topics.map((t) => t.id)).toEqual(a.topics);
    expect(JSON.parse(req.exemplar).ANCHOR.id).toBe('A01');
    const L = toStorage(a, fakeOut('A02'));
    expect(problems(a, L)).toEqual([]);
    const bad = toStorage(a, { ...fakeOut('A02'), links: [{ p: 'x', re: 'Upper' }] });
    expect(problems(a, bad).join()).toMatch(/uppercase/);
  });
  test('a written lesson replaces the outline in Learn and in Prepare', async () => {
    setAiServer({ url: 'https://pc.example.ts.net', key: 'k'.repeat(20) });
    global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => fakeOut('A02') })) as unknown as typeof fetch;
    expect(lessonSource('A02')).toBe('outline');
    expect(lessonFor('A02').written).toBe(false);
    const r = await writeLesson('A02');
    expect(r).toEqual({ ok: true, problems: [] });
    expect(getWritten().A02.meta.src).toBe('claude');
    expect(lessonSource('A02')).toBe('written');
    expect(lessonFor('A02').written).toBe(true);
    expect(lessonFor('A02').cards).toHaveLength(8);
  });
  test('Learn on an outline-only theme says so and offers the way to a lesson', async () => {
    setClock(() => at(2026, 12, 15, 9)); // A02
    await render(<Learn />);
    expect(screen.getByText('Outline only: no lesson for this theme yet')).toBeTruthy();
    expect(screen.getByText('How to connect your PC')).toBeTruthy();
  });
});

describe('the Optional block has its own screen', () => {
  test('one topic a day, in syllabus order; finishing marks it and moves on', async () => {
    const ts = optTopics('PSIR');
    expect(ts[0].id).toBe('PSIR1.A.01');
    expect(optToday('PSIR').topic!.id).toBe(ts[0].id);
    finishOptTopic(ts[0].id, 'recall');
    expect(optToday('PSIR')).toMatchObject({ doneToday: true, index: 0 });
    expect(optToday('PSIR', undefined, 99999).topic!.id).toBe(ts[1].id);
  });
  test('the screen shows today’s topic, the books and a recall box', async () => {
    await render(<OptionalScreen />);
    expect(screen.getByText('Political theory: meaning and approaches')).toBeTruthy();
    expect(screen.getByText(/OP Gauba/)).toBeTruthy();
    expect(screen.getByText('Write at least 30 words to finish')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('What I remember'), 'word '.repeat(35));
    await fireEvent.press(screen.getByText('Done: mark this topic'));
    expect(screen.getByText('Done today')).toBeTruthy();
  });
});
