import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, TextInput, View } from 'react-native';

import { Box, Button, Chip, Ring, Row, Screen, Section, Sheet, T, Why } from '@/components/ui';
import { hrefOf } from '@/core/block-nav';
import {
  activeLock,
  DEFAULT_FOCUS,
  dayMode,
  emergencyUnlock,
  FOCUS_KEY,
  lockWindows,
  loosens,
  nextLock,
  relock,
  SESSION_KEY,
  SLEEP_MIN,
  startSession,
  UNLOCK_MIN,
  UNLOCK_UNTIL_KEY,
  UNLOCKS_KEY,
  unlocksInWeek,
  waitSeconds,
  type FocusPrefs,
  type LockWindow,
  type Unlock,
} from '@/core/focus';
import { useProfile } from '@/core/profile';
import { mondayOf } from '@/core/progress';
import { dayPlan, today as todayOf } from '@/core/schedule';
import { dkey, fmt, fromMinutes, hm, isoDay, now, plural } from '@/core/time';
import { alwaysAllowed, listApps, lockSupported, openAccessibility, openAppInfo, serviceOn, type InstalledApp } from '@/data/focus-native';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

const clock = (ms: number) => fmt(ms, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const ORD = ['first', 'second', 'third', 'fourth', 'fifth'];

/** Focus lock: the phone opens when the work is done. */
export default function Focus() {
  const p = usePalette();
  const [profile] = useProfile();
  const [stored, setStored] = useKV<Partial<FocusPrefs>>(FOCUS_KEY, {});
  const prefs: FocusPrefs = { ...DEFAULT_FOCUS, ...stored };
  const [tick, setTick] = useState(now());
  const [svc, setSvc] = useState(serviceOn());
  // re-read whatever decides today's locks, so ticking a block elsewhere updates this screen
  const [done] = useKV<number[]>('hub-plan-' + dkey(tick), []);
  const [qday] = useKV<number>('hub-qday-' + dkey(tick), 0);
  const [rounds] = useKV('round-history', []);
  const [light] = useKV('light-' + dkey(tick), null);
  const [days] = useKV('study-days', {});
  const [session] = useKV(SESSION_KEY, null);
  const [until] = useKV<number>(UNLOCK_UNTIL_KEY, 0);
  const [unlocks] = useKV<Unlock[]>(UNLOCKS_KEY, []);
  const [note, setNote] = useState('');
  const [picker, setPicker] = useState(false);
  const [sos, setSos] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setTick(now()), 15000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        setSvc(serviceOn());
        setTick(now());
      }
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);

  const windows = useMemo(() => lockWindows(tick, { profile, prefs }), [tick, profile, stored, done, qday, rounds, light, days, session]); // eslint-disable-line react-hooks/exhaustive-deps
  const lock = useMemo(() => activeLock(tick, windows), [windows, tick, until, stored]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = nextLock(tick, windows);
  const plan = useMemo(() => dayPlan(todayOf(tick), profile, isoDay(tick)), [tick, profile]);
  const mode = dayMode(tick);
  const supported = lockSupported();
  const unlockedNow = prefs.on && until > tick;
  const weekUnlocks = unlocksInWeek(mondayOf(tick), unlocks);
  const todayEnd = tick + 24 * 3600e3;
  const upcoming = windows.filter((w) => w.start < todayEnd).slice(0, 8);
  const bedFrom = fromMinutes((hm(profile.wake) - SLEEP_MIN + 24 * 60) % (24 * 60));

  /** Tightening always goes through; loosening waits for the lock to end (precommitment). */
  const change = (patch: Partial<FocusPrefs>) => {
    const nextPrefs = { ...prefs, ...patch };
    if (lock && loosens(prefs, nextPrefs)) {
      setNote(`That would loosen the lock, so it waits until this one ends at ${clock(lock.end)}. A real emergency? Use Emergency unlock.`);
      return;
    }
    setNote('');
    setStored(nextPrefs);
  };
  const doIt = (w: LockWindow) => {
    if (w.kind === 'round') return router.push('/round');
    const b = w.block != null && w.day === dkey(tick) ? plan[w.block] : null;
    if (b?.act) router.push(hrefOf(b));
  };

  return (
    <Screen back="Today" title="Focus lock">
      {/* The one cover: what the phone is doing right now. */}
      <Box tone="band" style={{ marginTop: space.lg, borderRadius: radius.lg, padding: space.xl }}>
        {!prefs.on ? (
          <>
            <T v="label" color={p.onBand}>
              Off
            </T>
            <T v="h1" color={p.onBand} style={{ marginTop: 4 }}>
              Earn your phone back
            </T>
            <T v="body" color={p.onBand} style={{ marginTop: 6, opacity: 0.9 }}>
              During a study block every other app stays closed until you tick the block done or its time runs out. At night it rests until {profile.wake}. Calls always work.
            </T>
          </>
        ) : lock ? (
          <>
            <T v="label" color={p.sun}>
              {lock.kind === 'bed' ? 'Resting now' : 'Locked now'}
            </T>
            <T v="h1" color={p.onBand} style={{ marginTop: 4 }} numberOfLines={2}>
              {lock.label}
            </T>
            <T v="body" color={p.onBand} style={{ marginTop: 6, opacity: 0.9 }}>
              {lock.kind === 'bed' ? `Opens at ${clock(lock.end)}.` : lock.kind === 'session' ? `Opens at ${clock(lock.end)}.` : `Opens at ${clock(lock.end)}, or as soon as you finish it.`}
            </T>
            <Row style={{ marginTop: space.lg, flexWrap: 'wrap' }}>
              {lock.kind === 'block' || lock.kind === 'round' ? <Button kind="next" label="Do it now" onPress={() => doIt(lock)} /> : null}
              <Button kind="quiet" label="Emergency unlock" onPress={() => setSos(true)} />
            </Row>
          </>
        ) : unlockedNow ? (
          <>
            <T v="label" color={p.sun}>
              Emergency unlock
            </T>
            <T v="h1" color={p.onBand} style={{ marginTop: 4 }}>
              Open until {clock(until)}
            </T>
            <Button kind="quiet" label="Lock again now" onPress={relock} style={{ marginTop: space.lg, alignSelf: 'flex-start' }} />
          </>
        ) : (
          <>
            <T v="label" color={p.onBand}>
              Free now
            </T>
            <T v="h1" color={p.onBand} style={{ marginTop: 4 }} numberOfLines={2}>
              {next ? `${next.label} at ${clock(next.start)}` : 'No lock ahead'}
            </T>
            <T v="body" color={p.onBand} style={{ marginTop: 6, opacity: 0.9 }}>
              {next ? 'That’s the next lock. Breaks between blocks are yours.' : 'Every lock today is earned.'}
            </T>
          </>
        )}
      </Box>
      {note ? (
        <Box tone="amber" style={{ marginTop: space.md }}>
          <T v="body">{note}</T>
        </Box>
      ) : null}
      {prefs.on && mode !== 'full' ? (
        <Box tone="soft" style={{ marginTop: space.md }}>
          <T v="body">
            {mode === 'light' ? 'Light day: the study locks are off today. Bedtime stays, because sleep helps most on a hard day.' : 'Rest day: only bedtime stays on.'} An emergency unlock waits {waitSeconds(tick)} seconds today.
          </T>
        </Box>
      ) : null}

      {!supported ? (
        <Section title="Set it up" hint="The lock needs the Android app.">
          <Box tone="soft">
            <T v="body">Install the latest APK on your phone, then open this screen there. Your choices below are saved and carry over.</T>
          </Box>
        </Section>
      ) : !svc || !prefs.on ? (
        <Section title="Set it up" hint="Three steps, once. Android asks because the app isn’t from the Play Store.">
          <Step n={1} title="Allow restricted settings" hint="Android 13 and later: in App info, tap the ⋮ menu and choose Allow restricted settings. Skip it if there’s no such menu item.">
            <Button small kind="quiet" label="Open App info" onPress={() => openAppInfo()} />
          </Step>
          <Step n={2} title={svc ? 'Focus lock is allowed' : 'Switch on UPSC Prepare focus lock'} hint={svc ? 'Android lets the lock see which app opens. It never reads the screen.' : 'In Accessibility, find it under Downloaded apps (or Installed apps) and switch it on.'} done={svc}>
            {!svc ? <Button small kind="quiet" label="Open Accessibility" onPress={() => openAccessibility()} /> : null}
          </Step>
          <Step n={3} title="Start locking" hint="Pick what stays open below first. From now on, loosening the lock waits until no lock is on." done={prefs.on}>
            <Button small kind="next" label="Start locking" disabled={!svc} onPress={() => change({ on: true })} />
          </Step>
        </Section>
      ) : null}

      {prefs.on ? (
        <Section title="Next locks" hint="Tick a block done on Today and its lock drops off this list: that’s the phone earned back.">
          {upcoming.length ? (
            upcoming.map((w) => (
              <Row key={w.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: p.line }}>
                <T v="small" style={{ width: 96, fontFamily: fonts.head }}>
                  {clock(w.start)}–{clock(w.end)}
                </T>
                <View style={{ flex: 1 }}>
                  <T v="body" style={{ fontFamily: fonts.bodyBold }} numberOfLines={1}>
                    {w.label}
                  </T>
                </View>
                {lock?.id === w.id ? <Chip label="Now" color={p.sun} selected /> : null}
              </Row>
            ))
          ) : (
            <T v="body">Nothing locked in the next 24 hours.</T>
          )}
        </Section>
      ) : null}

      <Section title="When it locks" hint="Each one is a promise to your future self. Turning one off waits until no lock is on.">
        <Toggle label="Study blocks" hint="Every block of the day plan, until ticked done or its time is up" on={prefs.blocks} onPress={() => change({ blocks: !prefs.blocks })} />
        <Toggle label="Evening round" hint="From the quiz block until today’s round is done" on={prefs.round} onPress={() => change({ round: !prefs.round })} />
        <Toggle label="Bedtime" hint={`${bedFrom} to ${profile.wake}, eight hours of sleep`} on={prefs.bedtime} onPress={() => change({ bedtime: !prefs.bedtime })} />
        {prefs.on ? (
          <View style={{ marginTop: space.md }}>
            <T v="small">Lock now, on top of the plan</T>
            <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
              {[25, 50, 90].map((m) => (
                <Chip key={m} label={`${m} minutes`} onPress={() => startSession(m)} />
              ))}
            </Row>
          </View>
        ) : null}
      </Section>

      <Section title="Stays open" hint="Calls, alarms, the home screen, the keyboard and this app always work. Settings stays closed during a lock.">
        {prefs.allow.length ? (
          <Row style={{ flexWrap: 'wrap' }}>
            {prefs.allow.map((pkg) => (
              <Chip key={pkg} label={`${prefs.names[pkg] ?? pkg}  ✕`} onPress={() => change({ allow: prefs.allow.filter((x) => x !== pkg) })} />
            ))}
          </Row>
        ) : (
          <T v="body">No extra apps yet. Maps, a payments app or your calendar are the usual ones.</T>
        )}
        <Button small kind="quiet" label="Choose apps" onPress={() => setPicker(true)} style={{ marginTop: space.sm, alignSelf: 'flex-start' }} disabled={!supported} />
      </Section>

      <Contacts prefs={prefs} onChange={(contacts) => change({ contacts })} />

      <Section title="This week" hint="Emergency unlocks show up in the Sunday review, with your reasons.">
        <T v="body">{weekUnlocks.length ? `${plural(weekUnlocks.length, 'emergency unlock')} since Monday.` : 'No emergency unlocks since Monday.'}</T>
      </Section>

      <Why
        items={[
          ['Earned unlock', 'The phone opens when the block is done, so finishing is rewarded right away (Premack principle).'],
          ['Locks set in advance', 'Choices made calmly hold when the urge comes. Loosening waits for a lock to end (precommitment, Ulysses contract).'],
          ['A reason and a wait', 'Most urges pass within a minute. Writing why and waiting 60 seconds leaves real emergencies open and lets the rest fade (friction, cooling-off).'],
          ['Breaks stay free', 'Rest between blocks keeps the lock fair, so it doesn’t get switched off (reactance).'],
          ['Bedtime', 'Sleep is when the day’s learning settles (memory consolidation).'],
          ['Light days soften it', 'On a hard day the study locks step back and bedtime stays: bending beats breaking (what-the-hell effect).'],
          ['One saffron action', 'When locked, the only bright button is the task itself (salience).'],
        ]}
      />

      <AppPicker open={picker} onClose={() => setPicker(false)} prefs={prefs} onChange={(allow, names) => change({ allow, names })} />
      <EmergencySheet open={sos} onClose={() => setSos(false)} lock={lock} wait={waitSeconds(tick)} nth={weekUnlocks.length + 1} />
    </Screen>
  );
}

function Step({ n, title, hint, done, children }: { n: number; title: string; hint: string; done?: boolean; children?: React.ReactNode }) {
  const p = usePalette();
  return (
    <Row style={{ alignItems: 'flex-start', paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: p.line }} gap={space.md}>
      <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? p.done : p.soft }}>
        <T v="small" style={{ fontFamily: fonts.head }} color={done ? '#fff' : p.ink}>
          {done ? '✓' : n}
        </T>
      </View>
      <View style={{ flex: 1 }}>
        <T v="h3">{title}</T>
        <T v="small" style={{ marginTop: 2 }}>
          {hint}
        </T>
        {children ? <View style={{ marginTop: space.sm, alignItems: 'flex-start' }}>{children}</View> : null}
      </View>
    </Row>
  );
}

function Toggle({ label, hint, on, onPress }: { label: string; hint: string; on: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress}>
      <Row style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: p.line }}>
        <View style={{ flex: 1 }}>
          <T v="body" style={{ fontFamily: fonts.bodyBold }}>
            {label}
          </T>
          <T v="small">{hint}</T>
        </View>
        <View style={{ width: 46, height: 28, borderRadius: 14, padding: 3, backgroundColor: on ? p.done : p.line, alignItems: on ? 'flex-end' : 'flex-start' }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' }} />
        </View>
      </Row>
    </Pressable>
  );
}

function Contacts({ prefs, onChange }: { prefs: FocusPrefs; onChange: (c: FocusPrefs['contacts']) => void }) {
  const p = usePalette();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const input = { borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink, flex: 1 };
  return (
    <Section title="Emergency contacts" hint="One tap to call them from the lock screen. Any number can still be dialled.">
      {prefs.contacts.map((c, i) => (
        <Row key={c.phone + i} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: p.line }}>
          <View style={{ flex: 1 }}>
            <T v="body" style={{ fontFamily: fonts.bodyBold }}>
              {c.name}
            </T>
            <T v="small">{c.phone}</T>
          </View>
          <Button small kind="quiet" label="Remove" onPress={() => onChange(prefs.contacts.filter((_, j) => j !== i))} />
        </Row>
      ))}
      <Row style={{ marginTop: space.sm }}>
        <TextInput value={name} onChangeText={setName} placeholder="Name" placeholderTextColor={p.mute} style={input} accessibilityLabel="Contact name" />
        <TextInput value={phone} onChangeText={setPhone} placeholder="Number" placeholderTextColor={p.mute} keyboardType="phone-pad" style={input} accessibilityLabel="Contact number" />
      </Row>
      <Button
        small
        kind="quiet"
        label="Add contact"
        disabled={!phone.trim()}
        onPress={() => {
          onChange([...prefs.contacts, { name: name.trim() || phone.trim(), phone: phone.trim() }]);
          setName('');
          setPhone('');
        }}
        style={{ marginTop: space.sm, alignSelf: 'flex-start' }}
      />
    </Section>
  );
}

function AppPicker({ open, onClose, prefs, onChange }: { open: boolean; onClose: () => void; prefs: FocusPrefs; onChange: (allow: string[], names: Record<string, string>) => void }) {
  const p = usePalette();
  const [apps, setApps] = useState<InstalledApp[] | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => {
    if (!open || apps) return;
    const always = new Set(alwaysAllowed());
    listApps().then((list) => setApps(list.filter((a) => !always.has(a.pkg))));
  }, [open, apps]);
  const shown = (apps ?? []).filter((a) => a.label.toLowerCase().includes(q.toLowerCase()));
  return (
    <Sheet open={open} onClose={onClose} title="Apps that stay open">
      <TextInput value={q} onChangeText={setQ} placeholder="Search apps" placeholderTextColor={p.mute} style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink, marginBottom: space.sm }} />
      {apps == null ? <T v="body">Reading your apps…</T> : !shown.length ? <T v="body">No apps match.</T> : null}
      {shown.map((a) => {
        const on = prefs.allow.includes(a.pkg);
        return (
          <Pressable
            key={a.pkg}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(on ? prefs.allow.filter((x) => x !== a.pkg) : [...prefs.allow, a.pkg], { ...prefs.names, [a.pkg]: a.label })}>
            <Row style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: p.line }}>
              <T v="body" style={{ flex: 1 }}>
                {a.label}
              </T>
              <T v="h3" color={on ? p.done : p.line}>
                {on ? '✓' : '○'}
              </T>
            </Row>
          </Pressable>
        );
      })}
    </Sheet>
  );
}

function EmergencySheet({ open, onClose, lock, wait, nth }: { open: boolean; onClose: () => void; lock: LockWindow | null; wait: number; nth: number }) {
  const p = usePalette();
  const [reason, setReason] = useState('');
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!open) {
      setLeft(null);
      return;
    }
    if (left == null || left <= 0) return;
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [open, left]);
  const close = () => {
    setLeft(null);
    setReason('');
    onClose();
  };
  return (
    <Sheet open={open} onClose={close} title="Emergency unlock">
      {left == null ? (
        <>
          <T v="body">
            Opens every app for {UNLOCK_MIN} minutes. This would be your {ORD[nth - 1] ?? `${nth}th`} this week; it goes into your Sunday review with the reason.
          </T>
          <T v="label" style={{ marginTop: space.md }}>
            What’s the emergency?
          </T>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="In a few words"
            placeholderTextColor={p.mute}
            multiline
            accessibilityLabel="Reason"
            style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink, marginTop: 4, minHeight: 64 }}
          />
          <Button label={`Wait ${wait} seconds`} disabled={reason.trim().length < 8} onPress={() => setLeft(wait)} style={{ marginTop: space.md }} />
          <Button kind="ghost" label="Back to work" onPress={close} style={{ marginTop: space.sm }} />
        </>
      ) : left > 0 ? (
        <View style={{ alignItems: 'center' }}>
          <Ring value={1 - left / wait} size={140} color={p.sun}>
            <T v="num">{left}</T>
          </Ring>
          <T v="body" style={{ marginTop: space.md, textAlign: 'center' }}>
            Breathe. If it can wait until {lock ? clock(lock.end) : 'later'}, let it.
          </T>
          <Button kind="ghost" label="It can wait" onPress={close} style={{ marginTop: space.md }} />
        </View>
      ) : (
        <>
          <T v="body">The wait is over. Still needed?</T>
          <Button
            kind="next"
            label={`Unlock for ${UNLOCK_MIN} minutes`}
            onPress={() => {
              emergencyUnlock(reason, lock?.label ?? 'Lock');
              close();
            }}
            style={{ marginTop: space.md }}
          />
          <Button kind="ghost" label="No, back to work" onPress={close} style={{ marginTop: space.sm }} />
        </>
      )}
    </Sheet>
  );
}
