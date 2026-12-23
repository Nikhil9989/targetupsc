/**
 * Today hub cards for the commitment features: the morning if-then plan, study debt and the Sunday report
 * to the accountability partner. Each shows only when it has something to ask.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, TextInput, View } from 'react-native';

import { Box, Button, Chip, LinkRow, Row, T, useSheetClose } from '@/components/ui';
import { debtWeek, fmtMin, REPAYS_KEY } from '@/core/debt';
import { FOCUS_KEY, ifThenKey, type FocusPrefs, type IfThen } from '@/core/focus';
import { markSent, reportDue, reportWeek, SENT_KEY, smsUrl, weekReport, whatsappUrl } from '@/core/partner';
import { OBSTACLES } from '@/core/progress';
import { now } from '@/core/time';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/**
 * Implementation intentions: one line each morning naming what could derail today and the response, written
 * before it happens. Plans in this if-then form roughly double follow-through (Gollwitzer).
 */
export function IfThenCard({ tick }: { tick: number }) {
  const p = usePalette();
  const [plan, setPlan] = useKV<IfThen | null>(ifThenKey(tick), null);
  const [pick, setPick] = useState<number | null>(null);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [edit, setEdit] = useState(false);
  const input = { borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink, marginTop: 4, backgroundColor: p.bg };
  if (plan && !edit)
    return (
      <Box tone="soft" style={{ marginTop: space.md, padding: space.md }}>
        <T v="label">Today’s if-then</T>
        <T v="body">
          If {plan.if}, then {plan.then}.
        </T>
        <Button small kind="ghost" label="Change" onPress={() => (setA(plan.if), setB(plan.then), setEdit(true))} style={{ marginTop: 6, alignSelf: 'flex-start' }} />
      </Box>
    );
  const choices = OBSTACLES.filter(([k]) => k !== 'Nothing');
  return (
    <Box tone="soft" style={{ marginTop: space.md }}>
      <T v="h3">What could derail today?</T>
      <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
        {choices.map(([k, i, t], j) => (
          <Chip key={k} label={k} selected={pick === j} onPress={() => (setPick(j), setA(i), setB(t))} />
        ))}
      </Row>
      {pick != null || edit ? (
        <>
          <T v="small" style={{ marginTop: space.sm }}>
            If…
          </T>
          <TextInput value={a} onChangeText={setA} style={input} accessibilityLabel="If" placeholderTextColor={p.mute} />
          <T v="small" style={{ marginTop: space.sm }}>
            then I will…
          </T>
          <TextInput value={b} onChangeText={setB} style={input} accessibilityLabel="Then" placeholderTextColor={p.mute} />
          <Button
            small
            label="Set for today"
            disabled={!a.trim() || !b.trim()}
            onPress={() => {
              setPlan({ if: a.trim(), then: b.trim(), at: now() });
              setEdit(false);
            }}
            style={{ marginTop: space.sm, alignSelf: 'flex-start' }}
          />
        </>
      ) : (
        <T v="small" style={{ marginTop: 4 }}>
          Pick one, then say what you’ll do about it.
        </T>
      )}
    </Box>
  );
}

/**
 * The closed Commitments row on Today: what it says, and what is due in it. Something waiting for you is named on
 * the row itself, never only inside the sheet (out of sight, out of mind).
 */
export function usePromises(tick: number, focusLine?: string): { hint: string; due?: string } {
  const [plan] = useKV<IfThen | null>(ifThenKey(tick), null);
  const [repays] = useKV(REPAYS_KEY, []);
  const [days] = useKV('study-days', {});
  const [prefs] = useKV<Partial<FocusPrefs>>(FOCUS_KEY, {});
  const [sent] = useKV(SENT_KEY, {});
  const debt = useMemo(() => debtWeek(tick), [tick, repays, days]); // eslint-disable-line react-hooks/exhaustive-deps
  const report = useMemo(() => reportDue(tick), [tick, prefs, sent]); // eslint-disable-line react-hooks/exhaustive-deps
  const hint = focusLine ?? (plan ? `If ${plan.if}, then ${plan.then}` : 'What could derail today?');
  if (report && prefs.partner) return { hint, due: `Send your week to ${prefs.partner.name}` };
  if (debt.paying || debt.left) return { hint, due: `${fmtMin(debt.left)} to repay` };
  if (!plan) return { hint, due: 'Not set today' };
  return { hint };
}

/** Study debt on the hub, only while there is some (loss aversion, Zeigarnik effect). */
export function DebtRow({ tick }: { tick: number }) {
  const [repays] = useKV(REPAYS_KEY, []);
  const [days] = useKV('study-days', {});
  const d = useMemo(() => debtWeek(tick), [tick, repays, days]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d.left && !d.paying) return null;
  const sunday = new Date(tick + 330 * 60000).getUTCDay() === 0;
  return (
    <View style={{ marginTop: space.md }}>
      <LinkRow
        label={`Study debt: ${fmtMin(d.left)}`}
        hint={d.paying ? 'Paying it back now, phone locked' : sunday ? 'Sunday: pay it back today, phone locked' : 'Skipped block minutes this week. Pay them back by Sunday.'}
        href="/focus"
      />
    </View>
  );
}

/** Sunday evening and Monday: send the week to the accountability partner, one tap. */
export function PartnerCard({ tick }: { tick: number }) {
  const [prefs] = useKV<Partial<FocusPrefs>>(FOCUS_KEY, {});
  const [sent] = useKV(SENT_KEY, {});
  const closeSheet = useSheetClose();
  const due = useMemo(() => reportDue(tick), [tick, prefs, sent]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!due || !prefs.partner) return null;
  const mon = reportWeek(tick);
  const go = (url: string) => {
    Linking.openURL(url).catch(() => {});
    markSent(mon, tick);
  };
  const partner = prefs.partner;
  return (
    <Box tone="band" style={{ marginTop: space.md }}>
      <T v="h3" color="#fff">
        Send your week to {partner.name}
      </T>
      <T v="small" color="#fff" style={{ opacity: 0.9 }}>
        Days, blocks, debt and unlocks, as they were. You promised.
      </T>
      <Row style={{ marginTop: space.sm }}>
        <Button small kind="next" label="WhatsApp" onPress={() => go(whatsappUrl(partner.phone, weekReport(mon, tick)))} />
        <Button small kind="quiet" label="SMS" onPress={() => go(smsUrl(partner.phone, weekReport(mon, tick)))} />
        <Button small kind="quiet" label="See it" onPress={() => (closeSheet(), router.push('/focus'))} />
      </Row>
    </Box>
  );
}

