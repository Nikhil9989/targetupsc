/**
 * Keeps the Android focus lock's schedule current. Whenever something that decides a lock changes (a block
 * ticked, the evening round finished, a light day, settings, an emergency unlock), the new schedule goes to
 * the service at once, so the phone opens the moment a task is done.
 */
import { FOCUS_KEY, SESSION_KEY, UNLOCK_UNTIL_KEY, policy } from '@/core/focus';
import { PROFILE_KEY } from '@/core/profile';
import { ROUND_HISTORY } from '@/core/rounds';
import { DAYS_KEY } from '@/core/days';
import { dkey, now } from '@/core/time';

import { lockSupported, pushPolicy } from './focus-native';
import { subscribe } from './kv';

export function startFocusSync(): () => void {
  if (!lockSupported()) return () => {};
  let timer: ReturnType<typeof setTimeout> | null = null;
  const push = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => pushPolicy(policy()), 300);
  };
  const fixed = [FOCUS_KEY, SESSION_KEY, UNLOCK_UNTIL_KEY, PROFILE_KEY, ROUND_HISTORY, DAYS_KEY].map((k) => subscribe(k, push));
  let day = '';
  let daily: (() => void)[] = [];
  const watchDay = () => {
    const k = dkey(now());
    if (k === day) return;
    day = k;
    daily.forEach((u) => u());
    daily = ['hub-plan-', 'hub-qday-', 'light-'].map((p) => subscribe(p + k, push));
    push();
  };
  watchDay();
  // the day rolls over, and an emergency unlock runs out: refresh every minute
  const tick = setInterval(() => {
    watchDay();
    push();
  }, 60000);
  pushPolicy(policy());
  return () => {
    if (timer) clearTimeout(timer);
    clearInterval(tick);
    fixed.forEach((u) => u());
    daily.forEach((u) => u());
  };
}
