/**
 * Puts the reminders from core/reminders.ts on the phone as local notifications (no server, no push token).
 * The set covers the next DAYS_AHEAD days with each day's own theme, and is rebuilt whenever the app opens or
 * goes to the background, so it follows changes to the wake time, the plan and today's quiz.
 * On the web this does nothing.
 */
import { Platform } from 'react-native';

import { getProfile } from '@/core/profile';
import { DEFAULT_PREFS, REMINDERS_KEY, upcoming, type ReminderPrefs } from '@/core/reminders';
import { dayNo } from '@/core/time';
import { load, save } from './kv';

const CHANNEL = 'daily-plan';
const supported = Platform.OS !== 'web';

// Loaded lazily so the web bundle and tests never touch the native module unless asked.
const N = () => require('expo-notifications') as typeof import('expo-notifications');

export const getPrefs = (): ReminderPrefs => {
  const p = load<Partial<ReminderPrefs>>(REMINDERS_KEY, {});
  return { ...DEFAULT_PREFS, ...p, on: { ...DEFAULT_PREFS.on, ...(p.on ?? {}) } };
};

export async function permission(): Promise<'granted' | 'denied' | 'undetermined' | 'unsupported'> {
  if (!supported) return 'unsupported';
  const s = await N().getPermissionsAsync();
  return s.granted ? 'granted' : s.canAskAgain ? 'undetermined' : 'denied';
}

/** Ask once, from a tap (never on launch). Returns whether reminders can be shown. */
export async function enable(): Promise<boolean> {
  if (!supported) return false;
  const n = N();
  if (Platform.OS === 'android')
    await n.setNotificationChannelAsync(CHANNEL, { name: 'Daily plan', importance: n.AndroidImportance.DEFAULT, description: 'Morning plan, evening quiz and lights out' });
  const s = await n.requestPermissionsAsync();
  save(REMINDERS_KEY, { ...getPrefs(), decided: true });
  await reschedule();
  return s.granted;
}

export function decline() {
  save(REMINDERS_KEY, { ...getPrefs(), decided: true });
}

export function setKind(kind: keyof ReminderPrefs['on'], on: boolean) {
  const p = getPrefs();
  save(REMINDERS_KEY, { ...p, on: { ...p.on, [kind]: on } });
  return reschedule();
}

const quizDoneToday = () => load<{ at: number }[]>('quiz-history', []).some((q) => dayNo(q.at) === dayNo());

/** Replace every scheduled reminder with a fresh set. Safe to call often. */
export async function reschedule(): Promise<number> {
  if (!supported) return 0;
  const n = N();
  if (!(await n.getPermissionsAsync()).granted) return 0;
  await n.cancelAllScheduledNotificationsAsync();
  const list = upcoming(getProfile(), getPrefs(), { quizDoneToday: quizDoneToday() });
  for (const r of list)
    await n.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, data: { url: r.url, kind: r.kind } },
      trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
  return list.length;
}

/** Show reminders while the app is open too, and open the right screen when one is tapped. */
export function listen(open: (url: string) => void): () => void {
  if (!supported) return () => {};
  const n = N();
  n.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
  const go = (r: import('expo-notifications').NotificationResponse | null) => {
    const url = r?.notification.request.content.data?.url;
    if (typeof url !== 'string') return;
    n.clearLastNotificationResponseAsync().catch(() => {});
    open(url);
  };
  n.getLastNotificationResponseAsync().then(go, () => {}); // the tap that started the app
  const sub = n.addNotificationResponseReceivedListener(go);
  return () => sub.remove();
}
