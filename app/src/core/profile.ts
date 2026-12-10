/** Who the app is for. Defaults are Nikhil's choices; Settings edits them (stored under upsc-profile). */
import { isoDay, now } from '@/core/time';
import { load, save, useKV } from '@/data/kv';

export interface Profile {
  name: string;
  target: string; // 'CSE 2028'
  optionals: ('PSIR' | 'Statistics')[];
  lockIn: string; // ISO date the Optional must be chosen by
  chosenOptional: 'PSIR' | 'Statistics' | null;
  paperA: string; // Mains qualifying Indian language paper
  wake: string; // HH:MM
  hoursPerDay: number;
  studyDays: number; // per week; Sunday is the gap sweep
  why: string;
  /** Signed pledge time (ms), from first-run setup. */
  pledge?: number | null;
  /** Starting level per area: 0 new, 1 some, 2 strong. */
  level?: Record<string, 0 | 1 | 2>;
  /** First-run setup finished (ms). */
  onboarded?: number | null;
  /** ISO date the plan began: day 1. Set when setup finishes. */
  startedOn?: string | null;
}

export const DEFAULT_PROFILE: Profile = {
  name: 'Nikhil',
  target: 'CSE 2028',
  optionals: ['PSIR', 'Statistics'],
  lockIn: '2028-01-25',
  chosenOptional: null,
  paperA: 'Telugu',
  wake: '05:30',
  hoursPerDay: 10,
  studyDays: 6,
  why: '',
};

export const PROFILE_KEY = 'upsc-profile';

export function getProfile(): Profile {
  return { ...DEFAULT_PROFILE, ...load<Partial<Profile>>(PROFILE_KEY, {}) };
}

export function useProfile(): [Profile, (p: Partial<Profile>) => void] {
  const [stored, set] = useKV<Partial<Profile>>(PROFILE_KEY, {});
  const profile = { ...DEFAULT_PROFILE, ...stored };
  return [profile, (p) => set({ ...stored, ...p })];
}

export function updateProfile(p: Partial<Profile>) {
  save(PROFILE_KEY, { ...load<Partial<Profile>>(PROFILE_KEY, {}), ...p });
}

/** Day 1 of the plan: the day setup was finished, or today before setup. */
export function planStartIso(p: Profile = getProfile(), ms = now()): string {
  return p.startedOn || (p.onboarded ? isoDay(p.onboarded) : isoDay(ms));
}
