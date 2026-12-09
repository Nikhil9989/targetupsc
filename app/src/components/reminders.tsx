/**
 * Reminders: Settings section and the one-time offer on Today. Design choices:
 * - Ask in context, from a tap, once: the offer explains the three reminders before Android's own prompt,
 *   so the yes is informed (a cold permission prompt on launch is the most-declined kind).
 * - Show the exact times. A concrete "06:00 · 20:00 · 21:30" is an implementation intention, not a vague nudge.
 * - Each reminder can be switched off on its own; fewer, wanted reminders beat many ignored ones.
 */
import { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';

import { Box, Button, Row, Section, T } from '@/components/ui';
import { useProfile } from '@/core/profile';
import { DEFAULT_PREFS, REMINDERS_KEY, reminderTimes, type ReminderKind, type ReminderPrefs } from '@/core/reminders';
import { fromMinutes } from '@/core/time';
import { useKV } from '@/data/kv';
import { decline, enable, permission, setKind } from '@/data/notify';
import { space } from '@/theme/tokens';

const ROWS: { k: ReminderKind; t: string; d: string }[] = [
  { k: 'morning', t: 'Morning plan', d: 'The first block and today’s theme' },
  { k: 'quiz', t: 'Evening quiz', d: 'Five questions; skipped if done' },
  { k: 'lights', t: 'Lights out', d: 'Eight hours before you wake' },
];

function usePrefs(): ReminderPrefs {
  const [p] = useKV<Partial<ReminderPrefs>>(REMINDERS_KEY, {});
  return { ...DEFAULT_PREFS, ...p, on: { ...DEFAULT_PREFS.on, ...(p.on ?? {}) } };
}

function usePermission() {
  const [perm, setPerm] = useState<Awaited<ReturnType<typeof permission>>>('undetermined');
  useEffect(() => {
    permission().then(setPerm, () => setPerm('unsupported'));
  }, []);
  return [perm, setPerm] as const;
}

export function RemindersSection() {
  const [profile] = useProfile();
  const prefs = usePrefs();
  const [perm, setPerm] = usePermission();
  const times = reminderTimes(profile);
  if (Platform.OS === 'web') return null;
  return (
    <Section title="Reminders" hint={`Three a day, timed from your ${profile.wake} wake-up. They name the first step, so starting is easy.`}>
      {ROWS.map((r) => (
        <Row key={r.k} style={{ justifyContent: 'space-between', marginTop: space.sm }}>
          <View style={{ flex: 1 }}>
            <T v="h3">
              {fromMinutes(times[r.k])} · {r.t}
            </T>
            <T v="small">{r.d}</T>
          </View>
          <Button small kind={prefs.on[r.k] ? 'done' : 'quiet'} label={prefs.on[r.k] ? 'On' : 'Off'} disabled={perm !== 'granted'} onPress={() => setKind(r.k, !prefs.on[r.k])} />
        </Row>
      ))}
      {perm === 'granted' ? null : perm === 'denied' ? (
        <Box tone="amber" style={{ marginTop: space.md }}>
          <T v="small">Notifications are off for this app in Android settings.</T>
          <Button small kind="ghost" style={{ marginTop: space.sm, alignSelf: 'flex-start' }} label="Open app settings" onPress={() => Linking.openSettings()} />
        </Box>
      ) : (
        <Button style={{ marginTop: space.md }} label="Turn on reminders" onPress={() => enable().then((ok) => setPerm(ok ? 'granted' : 'denied'))} />
      )}
    </Section>
  );
}

/** Shown on Today until the person says yes or not now. */
export function RemindersOffer() {
  const [profile] = useProfile();
  const prefs = usePrefs();
  const [perm, setPerm] = usePermission();
  if (Platform.OS === 'web' || prefs.decided || perm === 'granted' || perm === 'unsupported') return null;
  const t = reminderTimes(profile);
  return (
    <Box tone="soft" style={{ marginTop: space.lg }}>
      <T v="label">Reminders</T>
      <T v="body" style={{ marginTop: 4 }}>
        {fromMinutes(t.morning)} your plan, {fromMinutes(t.quiz)} a five-question quiz, {fromMinutes(t.lights)} lights out. Nothing else.
      </T>
      <Row style={{ marginTop: space.sm }}>
        <Button small label="Turn on" onPress={() => enable().then((ok) => setPerm(ok ? 'granted' : 'denied'))} />
        <Button small kind="quiet" label="Not now" onPress={() => decline()} />
      </Row>
    </Box>
  );
}
