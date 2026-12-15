/**
 * Keeps the Android focus lock's schedule current. Whenever something that decides a lock changes (a block
 * ticked, the evening round finished, a light day, settings, an emergency unlock), the new schedule goes to
 * the service at once, so the phone opens the moment a task is done.
 */
import { addUrges, FOCUS_KEY, getFocus, SESSION_KEY, UNLOCK_UNTIL_KEY, policy } from '@/core/focus';
import { getProfile, PROFILE_KEY } from '@/core/profile';
import { ROUND_HISTORY } from '@/core/rounds';
import { DAYS_KEY } from '@/core/days';
import { dkey, now } from '@/core/time';

import { drainUrges, lockSupported, pushPolicy, setWakeAlarm } from './focus-native';
import { subscribe } from './kv';

export function startFocusSync(): () => void {
  if (!lockSupported()) return () => {};
  let timer: ReturnType<typeof setTimeout> | null = null;
  let wakeSig = '';
  const push = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      pushPolicy(policy());
      // the wake-up alarm follows the switch and the wake time in Settings
      const f = getFocus();
      const [h, m] = getProfile().wake.split(':').map(Number);
      const sig = `${f.wake}-${h}-${m}`;
      if (sig !== wakeSig) {
        wakeSig = sig;
        setWakeAlarm(f.wake, h, m);
      }
    }, 300);
  };
  // the urge log: what the phone recorded since last time
  const urges = () => addUrges(drainUrges());
  const fixed = ['debt-repays', FOCUS_KEY, SESSION_KEY, UNLOCK_UNTIL_KEY, PROFILE_KEY, ROUND_HISTORY, DAYS_KEY].map((k) => subscribe(k, push));
  let day = '';
  let daily: (() => void)[] = [];
  const watchDay = () => {
    const k = dkey(now());
    if (k === day) return;
    day = k;
    daily.forEach((u) => u());
    daily = ['hub-plan-', 'hub-qday-', 'light-', 'leisure-', 'ifthen-'].map((p) => subscribe(p + k, push));
    push();
  };
  watchDay();
  // the day rolls over, and an emergency unlock runs out: refresh every minute
  const tick = setInterval(() => {
    watchDay();
    push();
    urges();
  }, 60000);
  pushPolicy(policy());
  urges();
  return () => {
    if (timer) clearTimeout(timer);
    clearInterval(tick);
    fixed.forEach((u) => u());
    daily.forEach((u) => u());
  };
}
