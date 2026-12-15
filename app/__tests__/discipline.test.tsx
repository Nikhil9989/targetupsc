import { fireEvent, render, screen } from '@testing-library/react-native';

import Wake from '@/app/wake';
import { IfThenCard } from '@/components/discipline';
import { ensureDeck } from '@/core/deck';
import { DEBT_SINCE, debtWeek, repay } from '@/core/debt';
import { logDay } from '@/core/days';
import {
  activeLock,
  addUrges,
  DEFAULT_FOCUS,
  dayProgress,
  FOCUS_KEY,
  getWakeLog,
  ifThenKey,
  leisureUntil,
  lockWindows,
  loosens,
  policy,
  startLeisure,
  urgeStats,
} from '@/core/focus';
import { reportDue, weekReport, whatsappUrl, waNumber } from '@/core/partner';
import { mondayOf } from '@/core/progress';
import { dayPlan, today as todayOf } from '@/core/schedule';
import { at, DAY, dayNo, dkey, hm, isoDay, setClock } from '@/core/time';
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

const THU = at(2026, 12, 17, 9);
let clockMs = THU;
beforeEach(() => {
  setBackend(memoryBackend());
  clockMs = THU;
  setClock(() => clockMs);
  ensureDeck();
  save(FOCUS_KEY, { ...DEFAULT_FOCUS, on: true });
  save('upsc-profile', { onboarded: at(2026, 12, 7), startedOn: '2026-12-07' });
});

const planOn = (ms: number) => dayPlan(todayOf(ms), undefined, isoDay(ms));
const minutesOf = (ms: number) => planOn(ms).reduce((a, b) => a + ((hm(b.end) - hm(b.start) + 1440) % 1440), 0);

test('study debt: skipped minutes of past full days, never before the feature, light days owe nothing', () => {
  save(DEBT_SINCE, dayNo(at(2026, 12, 15)));
  const tue = at(2026, 12, 15, 12);
  const wed = at(2026, 12, 16, 12);
  save('hub-plan-' + dkey(tue), planOn(tue).map((_, i) => i)); // Tuesday all done
  save('hub-plan-' + dkey(wed), [0]); // Wednesday only the first block
  const d = debtWeek(THU);
  const first = planOn(wed)[0];
  expect(d.owed).toBe(minutesOf(wed) - ((hm(first.end) - hm(first.start) + 1440) % 1440));
  expect(d.days.map((x) => x.dn)).toEqual([dayNo(tue), dayNo(wed)]); // Monday is before the feature
  logDay('light', wed);
  expect(debtWeek(THU).owed).toBe(0);
});

test('paying back debt locks the phone and counts when the session ends', () => {
  save(DEBT_SINCE, dayNo(at(2026, 12, 15)));
  const before = debtWeek(THU).left;
  expect(before).toBeGreaterThan(60);
  repay(60, THU);
  expect(activeLock(THU + 60000)?.label).toBe('Paying back study debt');
  expect(debtWeek(THU + 30 * 60000).left).toBe(before);
  clockMs = THU + 61 * 60000;
  expect(debtWeek(clockMs).left).toBe(before - 60);
});

test('earned leisure opens only after every block is done, once a day, for the chosen minutes', () => {
  save(FOCUS_KEY, { ...DEFAULT_FOCUS, on: true, leisure: ['com.google.android.youtube'], leisureMin: 45 });
  expect(dayProgress(THU).earned).toBe(false);
  expect(startLeisure(THU)).toBe(false);
  expect(policy(THU).leisureUntil).toBe(0);
  expect(policy(THU).leisureLine).toMatch(/once all \d+ of today’s blocks are done/);
  save('hub-plan-' + dkey(THU), planOn(THU).map((_, i) => i));
  expect(dayProgress(THU).earned).toBe(true);
  expect(startLeisure(THU)).toBe(true);
  expect(startLeisure(THU + 1000)).toBe(false);
  expect(leisureUntil(THU)).toBe(THU + 45 * 60000);
  expect(policy(THU).leisure).toEqual(['com.google.android.youtube']);
});

test('mock days lock the real exam hours', () => {
  const sun = at(2027, 1, 31, 10); // Monthly mock 1
  const ws = lockWindows(sun).filter((w) => w.kind === 'exam');
  expect(ws.map((w) => [w.start, w.end])).toEqual([
    [at(2027, 1, 31, 9, 30), at(2027, 1, 31, 11, 30)],
    [at(2027, 1, 31, 14, 30), at(2027, 1, 31, 16, 30)],
  ]);
  expect(activeLock(sun)?.kind).toBe('exam');
  save(FOCUS_KEY, { ...DEFAULT_FOCUS, on: true, exam: false });
  expect(lockWindows(sun).some((w) => w.kind === 'exam')).toBe(false);
  expect(loosens({ ...DEFAULT_FOCUS, exam: true }, { ...DEFAULT_FOCUS, exam: false })).toBe(true);
});

test('urge log: merged without repeats, counted by week and app', () => {
  const mon = mondayOf(THU);
  addUrges([
    { t: THU, p: 'com.instagram.android', a: 'Instagram', l: 'Revision' },
    { t: THU + 1000, p: 'com.instagram.android', a: 'Instagram', l: 'Revision' },
    { t: THU - 7 * DAY, p: 'com.whatsapp', a: 'WhatsApp', l: 'Bedtime' },
  ]);
  addUrges([{ t: THU, p: 'com.instagram.android', a: 'Instagram', l: 'Revision' }]);
  const s = urgeStats(mon);
  expect(s.week).toBe(2);
  expect(s.last).toBe(1);
  expect(s.top[0]).toEqual(['Instagram', 2]);
  expect(s.days[3]).toBe(2);
});

test('the if-then plan is set on the hub and travels to the lock screen', async () => {
  await render(<IfThenCard tick={THU} />);
  await fireEvent.press(screen.getByText('Phone'));
  await fireEvent.press(screen.getByText('Set for today'));
  expect(screen.getByText(/If I reach for my phone before noon, then I put it in another room until lunch\./)).toBeTruthy();
  expect(policy(THU).ifThen).toBe('If I reach for my phone before noon, then I put it in another room until lunch.');
  expect(ifThenKey(THU)).toBe('ifthen-' + dkey(THU));
});

test('partner report: plain facts, due Sunday evening and Monday until sent', () => {
  save(FOCUS_KEY, { ...DEFAULT_FOCUS, on: true, partner: { name: 'Amma', phone: '98480 12345' } });
  const sunEve = at(2026, 12, 20, 18);
  expect(reportDue(at(2026, 12, 20, 10))).toBe(false); // Sunday morning: this week isn't over
  expect(reportDue(sunEve)).toBe(true);
  const text = weekReport(mondayOf(sunEve), sunEve);
  expect(text).toMatch(/Blocks done: 0 of \d+/);
  expect(text).toMatch(/Emergency unlocks: 0/);
  expect(waNumber('98480 12345')).toBe('919848012345');
  expect(whatsappUrl('98480 12345', 'hi')).toBe('https://wa.me/919848012345?text=hi');
});

test('wake-up proof: three answers stop the alarm and log the morning', async () => {
  await render(<Wake />);
  for (let k = 0; k < 3; k++) {
    if (screen.queryByText('Show the answer')) {
      await fireEvent.press(screen.getByText('Show the answer'));
      await fireEvent.press(screen.getByText('Got it'));
    } else {
      const opts = screen.getAllByRole('button').filter((b) => b.props.accessibilityLabel && !['Show the answer', 'Next'].includes(b.props.accessibilityLabel));
      await fireEvent.press(opts[0]);
      await fireEvent.press(screen.getByText('Next'));
    }
  }
  expect(screen.getByText('Alarm off')).toBeTruthy();
  expect(getWakeLog()[dkey(THU)]).toBe(THU);
});
