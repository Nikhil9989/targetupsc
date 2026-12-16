import { fireEvent, render, screen } from '@testing-library/react-native';

import FocusScreen from '@/app/focus';
import { ensureDeck } from '@/core/deck';
import { logDay } from '@/core/days';
import {
  activeLock,
  emergencyUnlock,
  FOCUS_KEY,
  getUnlocks,
  lockWindows,
  loosens,
  nextLock,
  policy,
  DEFAULT_FOCUS,
  startSession,
  unlocksInWeek,
  waitSeconds,
} from '@/core/focus';
import { mondayOf } from '@/core/progress';
import { dayPlan, today as todayOf } from '@/core/schedule';
import { at, dkey, hm, isoDay, setClock } from '@/core/time';
import { load, memoryBackend, save, setBackend } from '@/data/kv';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const T0 = at(2026, 12, 17, 9); // a Thursday, mid-morning
let clockMs = T0;
const plan = () => dayPlan(todayOf(T0), undefined, isoDay(T0));
const blockAt = (ms: number) => plan().findIndex((b) => hm(b.start) * 60000 <= ms - at(2026, 12, 17) && ms - at(2026, 12, 17) < hm(b.end) * 60000);

beforeEach(() => {
  setBackend(memoryBackend());
  clockMs = T0;
  setClock(() => clockMs);
  ensureDeck();
  save(FOCUS_KEY, { ...DEFAULT_FOCUS, on: true });
});

test('every study block locks until its end; ticking it done earns the phone back', () => {
  const i = blockAt(T0);
  expect(i).toBeGreaterThanOrEqual(0);
  const lock = activeLock(T0)!;
  expect(lock.kind).toBe('block');
  expect(lock.label).toBe(plan()[i].what);
  expect(lock.end).toBe(at(2026, 12, 17) + hm(plan()[i].end) * 60000);
  save('hub-plan-' + dkey(T0), [i]);
  expect(activeLock(T0)?.id).not.toBe(lock.id);
});

test('breaks between blocks are free', () => {
  const p = plan();
  const gapStart = at(2026, 12, 17) + hm(p[0].end) * 60000 + 60000; // a minute into the first break
  expect(activeLock(gapStart)).toBeNull();
  expect(nextLock(gapStart)?.label).toBe(p[1].what);
});

test('the evening round locks until it is done, then bedtime runs to the wake time', () => {
  const quiz = plan().find((b) => b.act === 'quiz')!;
  const quizStart = at(2026, 12, 17) + hm(quiz.start) * 60000;
  const ws = lockWindows(quizStart);
  const round = ws.find((w) => w.kind === 'round')!;
  const bed = ws.find((w) => w.kind === 'bed' && w.start > quizStart)!;
  expect(round.start).toBe(quizStart);
  expect(round.end).toBe(bed.start); // until lights-out if never done
  expect(bed.start).toBe(at(2026, 12, 17, 21, 30));
  expect(bed.end).toBe(at(2026, 12, 18, 5, 30));
  save('hub-qday-' + dkey(T0), 5); // round finished
  expect(lockWindows(quizStart).some((w) => w.kind === 'round' && w.day === dkey(T0))).toBe(false);
  expect(activeLock(at(2026, 12, 18, 2))?.kind).toBe('bed');
  expect(activeLock(at(2026, 12, 18, 5, 31))).toBeNull();
});

test('a light day turns the study locks off and keeps bedtime; a session still locks', () => {
  logDay('light', T0);
  const ws = lockWindows(T0).filter((w) => w.day === dkey(T0) || w.id === 'bed-' + dkey(T0));
  expect(ws.every((w) => w.kind === 'bed')).toBe(true);
  expect(activeLock(T0)).toBeNull();
  expect(waitSeconds(T0)).toBe(20);
  startSession(30, 'Light day, 30 minutes', T0);
  expect(activeLock(T0 + 60000)?.label).toBe('Light day, 30 minutes');
  expect(activeLock(T0 + 31 * 60000)).toBeNull();
});

test('an emergency unlock opens 15 minutes and is logged for the week', () => {
  expect(waitSeconds(T0)).toBe(60);
  emergencyUnlock('Hospital call about dad', 'Revision', T0);
  expect(activeLock(T0 + 60000)).toBeNull();
  expect(getUnlocks()).toHaveLength(1);
  expect(unlocksInWeek(mondayOf(T0))).toHaveLength(1);
  expect(policy(T0).unlockUntil).toBe(T0 + 15 * 60000);
});

test('the phone gets the most specific window first and never a done one', () => {
  startSession(25, 'Focus session', T0);
  const pol = policy(T0);
  expect(pol.on).toBe(true);
  expect(pol.windows[0].label).toBe('Focus session');
  const kinds = pol.windows.map((w) => w.id.split('-')[0]);
  expect(kinds.indexOf('bed')).toBeGreaterThan(kinds.lastIndexOf('b'));
});

test('loosening is recognised; tightening is not', () => {
  const base = { ...DEFAULT_FOCUS, on: true };
  expect(loosens(base, { ...base, bedtime: false })).toBe(true);
  expect(loosens(base, { ...base, allow: ['com.whatsapp'] })).toBe(true);
  expect(loosens({ ...base, allow: ['com.whatsapp'] }, base)).toBe(false);
  expect(loosens({ ...base, round: false }, base)).toBe(false);
});

test('the screen refuses to loosen during a lock', async () => {
  await render(<FocusScreen />);
  expect(screen.getByText('Locked now')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Bedtime'));
  expect(screen.getByText(/would loosen the lock/)).toBeTruthy();
  expect(load<{ bedtime: boolean }>(FOCUS_KEY, DEFAULT_FOCUS).bedtime).toBe(true);
});

test('off: the screen explains and asks for the Android app', async () => {
  save(FOCUS_KEY, { ...DEFAULT_FOCUS });
  await render(<FocusScreen />);
  expect(screen.getByText('Earn your phone back')).toBeTruthy();
  expect(screen.getByText('The lock needs the Android app.')).toBeTruthy();
  // with no lock on, choices can change freely
  await fireEvent.press(screen.getByLabelText('Study blocks'));
  expect(load<{ blocks: boolean }>(FOCUS_KEY, DEFAULT_FOCUS).blocks).toBe(false);
});
