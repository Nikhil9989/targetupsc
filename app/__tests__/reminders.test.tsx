import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { RemindersOffer, RemindersSection } from '@/components/reminders';
import { DEFAULT_PROFILE } from '@/core/profile';
import { DEFAULT_PREFS, reminderTimes, upcoming } from '@/core/reminders';
import { at, fromMinutes, setClock } from '@/core/time';
import { load, memoryBackend, save, setBackend } from '@/data/kv';
import { reschedule } from '@/data/notify';

type Sched = { identifier: string; trigger: { date: number }; content: { title: string } };
const mockState: { granted: boolean; scheduled: Sched[] } = { granted: true, scheduled: [] };
const mockN = {
  get granted() {
    return mockState.granted;
  },
  set granted(v: boolean) {
    mockState.granted = v;
  },
  get scheduled() {
    return mockState.scheduled;
  },
  set scheduled(v: Sched[]) {
    mockState.scheduled = v;
  },
  getPermissionsAsync: jest.fn(async () => ({ granted: mockState.granted, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setNotificationChannelAsync: jest.fn(async () => null),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {
    mockState.scheduled = [];
  }),
  scheduleNotificationAsync: jest.fn(async (r: Sched) => {
    mockState.scheduled.push(r);
    return r.identifier;
  }),
  SchedulableTriggerInputTypes: { DATE: 'date' },
  AndroidImportance: { DEFAULT: 3 },
};
jest.mock('expo-notifications', () => mockN);
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() }, useLocalSearchParams: () => ({}) }));

beforeEach(() => {
  setBackend(memoryBackend());
  mockN.granted = true;
  mockN.scheduled = [];
  setClock(() => at(2026, 12, 15, 9, 0)); // Tuesday, round 1 under way
});
afterAll(() => setClock(() => Date.now()));

describe('reminder plan', () => {
  test('default 05:30 wake: plan at 06:00, quiz at 20:00, lights out at 21:30', () => {
    const t = reminderTimes(DEFAULT_PROFILE);
    expect([t.morning, t.quiz, t.lights].map(fromMinutes)).toEqual(['06:00', '20:00', '21:30']);
    const list = upcoming(DEFAULT_PROFILE, DEFAULT_PREFS, { days: 2 });
    // 09:00 now: today's morning is past, so quiz + lights today, then all three tomorrow
    expect(list.map((r) => r.kind)).toEqual(['quiz', 'lights', 'morning', 'quiz', 'lights']);
    expect(list[0].at).toBe(at(2026, 12, 15, 20, 0));
    expect(list[1].at).toBe(at(2026, 12, 15, 21, 30));
    expect(list[1].body).toMatch(/Tomorrow starts at 06:00 with \w/);
    expect(list[2].title).toBe('06:00 · Revision first');
    expect(list[2].url).toBe('/revise');
  });
  test('a quiz already done today is not reminded; switched-off kinds are left out', () => {
    const list = upcoming(DEFAULT_PROFILE, { ...DEFAULT_PREFS, on: { morning: true, quiz: true, lights: false } }, { days: 2, quizDoneToday: true });
    expect(list.map((r) => r.id.split('-')[0])).toEqual(['morning', 'quiz']);
  });
  test('a late wake moves lights out past midnight onto the right day', () => {
    const p = { ...DEFAULT_PROFILE, wake: '09:00' };
    const t = reminderTimes(p);
    expect(fromMinutes(t.lights)).toBe('01:00');
    const lights = upcoming(p, DEFAULT_PREFS, { days: 1 }).find((r) => r.kind === 'lights')!;
    expect(lights.at).toBe(at(2026, 12, 16, 1, 0));
  });
  test('Sunday names the gap sweep', () => {
    setClock(() => at(2026, 12, 20, 5, 0));
    const m = upcoming(DEFAULT_PROFILE, DEFAULT_PREFS, { days: 1 }).find((r) => r.kind === 'morning')!;
    expect(m.body).toMatch(/gap sweep/);
  });
});

describe('on the phone', () => {
  test('reschedule replaces the set with ten days of dated reminders', async () => {
    expect(await reschedule()).toBe(29); // today: quiz + lights; then 9 days x 3
    expect(mockN.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    expect(mockN.scheduled[0].identifier).toMatch(/^quiz-/);
    expect(new Set(mockN.scheduled.map((s) => s.identifier)).size).toBe(29);
  });
  test('nothing is scheduled without permission', async () => {
    mockN.granted = false;
    expect(await reschedule()).toBe(0);
  });
  test('Settings shows the times and switches one off', async () => {
    await render(<RemindersSection />);
    await waitFor(() => expect(screen.getAllByText('On')).toHaveLength(3));
    expect(screen.getByText('21:30 · Lights out')).toBeTruthy();
    await fireEvent.press(screen.getAllByText('On')[2]);
    expect(load<{ on: { lights: boolean } }>('reminders', {} as never).on.lights).toBe(false);
  });
  test('Today offers reminders once, and Not now hides it for good', async () => {
    mockN.granted = false;
    const r = await render(<RemindersOffer />);
    await waitFor(() => expect(screen.getByText(/06:00 your plan, 20:00 a five-question quiz, 21:30 lights out/)).toBeTruthy());
    await fireEvent.press(screen.getByText('Not now'));
    expect(load<{ decided: boolean }>('reminders', {} as never).decided).toBe(true);
    r.unmount();
    save('reminders', { decided: true });
    await render(<RemindersOffer />);
    expect(screen.queryByText('Turn on')).toBeNull();
  });
});
