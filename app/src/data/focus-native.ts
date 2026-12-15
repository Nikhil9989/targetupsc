/**
 * The Android side of the focus lock (modules/focus-lock): an Accessibility Service that keeps other apps
 * closed during lock windows. On web and in tests the module is absent and every call is a no-op.
 */
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

export interface InstalledApp {
  pkg: string;
  label: string;
}
interface FocusLockNative {
  isEnabled(): boolean;
  setPolicy(json: string): void;
  openAccessibilitySettings(): void;
  openAppInfo(): void;
  alwaysAllowed(): string[];
  listApps(): Promise<InstalledApp[]>;
  drainUrges(): string;
  setWakeAlarm(on: boolean, hour: number, minute: number): void;
  stopWakeAlarm(): void;
  isRinging(): boolean;
  canFullScreen(): boolean;
  openFullScreenSettings(): void;
}

let mod: FocusLockNative | null | undefined;
function native(): FocusLockNative | null {
  if (mod === undefined) {
    try {
      mod = Platform.OS === 'android' ? requireOptionalNativeModule<FocusLockNative>('FocusLock') : null;
    } catch {
      mod = null;
    }
  }
  return mod ?? null;
}

/** True when this build can lock apps (the Android APK). */
export const lockSupported = () => !!native();
export const serviceOn = () => {
  try {
    return native()?.isEnabled() ?? false;
  } catch {
    return false;
  }
};
export function pushPolicy(policy: object) {
  try {
    native()?.setPolicy(JSON.stringify(policy));
  } catch {
    /* the lock keeps its last schedule */
  }
}
export const openAccessibility = () => native()?.openAccessibilitySettings();
export const openAppInfo = () => native()?.openAppInfo();
export const alwaysAllowed = () => {
  try {
    return native()?.alwaysAllowed() ?? [];
  } catch {
    return [];
  }
};
export async function listApps(): Promise<InstalledApp[]> {
  try {
    return (await native()?.listApps()) ?? [];
  } catch {
    return [];
  }
}

const safe = <T,>(f: () => T | undefined, fb: T): T => {
  try {
    return f() ?? fb;
  } catch {
    return fb;
  }
};

/** Locked apps opened since the last call: { t: ms, p: package, a: app name, l: the lock }. */
export interface RawUrge {
  t: number;
  p: string;
  a: string;
  l: string;
}
export const drainUrges = (): RawUrge[] => safe(() => JSON.parse(native()?.drainUrges() ?? '[]') as RawUrge[], []);
export const setWakeAlarm = (on: boolean, hour: number, minute: number) => safe(() => native()?.setWakeAlarm(on, hour, minute), undefined);
export const stopWakeAlarm = () => safe(() => native()?.stopWakeAlarm(), undefined);
export const isRinging = () => safe(() => native()?.isRinging(), false);
export const canFullScreen = () => safe(() => native()?.canFullScreen(), true);
export const openFullScreenSettings = () => safe(() => native()?.openFullScreenSettings(), undefined);
