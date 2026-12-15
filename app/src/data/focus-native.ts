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
