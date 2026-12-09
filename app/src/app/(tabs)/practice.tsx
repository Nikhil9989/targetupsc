import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Box, Row, Screen, T, Why } from '@/components/ui';
import { getDeck, queue, DECK_KEY } from '@/core/deck';
import { MOCK_DATES } from '@/core/mocks';
import { recommended, ROUND_LABEL } from '@/core/rounds';
import { DAY, fmt, isoDay } from '@/core/time';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/** Practice: one recommended pick, then four doors (default effect, Hick's law). */
export default function Practice() {
  const p = usePalette();
  const [deck] = useKV(DECK_KEY, getDeck());
  const due = queue(deck).length;
  const today = isoDay();
  const nx = MOCK_DATES.find((m) => m[0] >= today);
  const dIn = (s: string) => Math.round((Date.parse(s) - Date.parse(today)) / DAY);
  const fd = (s: string) => fmt(Date.parse(s + 'T00:00:00+05:30'), { weekday: 'short', day: 'numeric', month: 'short' });

  let pick: { t: string; s: string; href: Href };
  if (due > 0) pick = { t: `Revise ${due} due card${due === 1 ? '' : 's'}`, s: `About ${Math.max(1, Math.round(due * 0.2))} min · they fade if left`, href: '/revise' };
  else if (nx && dIn(nx[0]) <= 2) pick = { t: nx[1] + (dIn(nx[0]) === 0 ? ' is today' : ` in ${dIn(nx[0])} day${dIn(nx[0]) === 1 ? '' : 's'}`), s: 'Check the hall rules and timings', href: '/mocks' };
  else {
    // the widest revision round that is due (month end, quarter end…), else tonight's end-of-day quiz
    const r = recommended();
    pick = r.w.kind !== 'daily' && r.state === 'due' ? { t: `${ROUND_LABEL[r.w.kind]} round is due`, s: `Everything from ${r.w.label} · misses go back into revision`, href: '/round' } : r.state === 'done' ? { t: 'Today’s quiz set', s: 'On today’s theme · about 10 min', href: '/quiz' } : { t: 'End-of-day quiz', s: 'What you studied today, Prelims and Mains · about 12 min', href: '/round' };
  }

  const doors: { t: string; s: string; n: string; href: Href }[] = [
    { t: 'Revise cards', s: 'Spaced repetition', n: `${due} due`, href: '/revise' },
    { t: 'Quiz & PYQs', s: 'Prelims, with negative marking', n: 'Today’s set', href: '/quiz' },
    { t: 'Write an answer', s: 'Mains, timed and reviewed', n: '7 or 11 min', href: '/answer' },
    { t: 'Mock tests', s: 'Full papers, exam hall', n: nx ? `${nx[1]} · ${fd(nx[0])}` : 'Series', href: '/mocks' },
  ];

  return (
    <Screen>
      <T v="h1" style={{ marginTop: space.lg }}>
        Practice
      </T>
      <T v="small">Recall it, test it, write it.</T>

      <Pressable onPress={() => router.push(pick.href)} accessibilityRole="button" style={({ pressed }) => ({ marginTop: space.lg, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ backgroundColor: p.bandBg, borderRadius: radius.lg, padding: space.xl }}>
          <T v="label" color={p.sun}>
            Start here
          </T>
          <T v="h1" color="#fff" style={{ marginTop: 4 }}>
            {pick.t}
          </T>
          <T v="small" color="#c9d0ff">
            {pick.s} ›
          </T>
        </View>
      </Pressable>

      <T v="label" style={{ marginTop: space.xl, marginBottom: space.sm }}>
        Or choose
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {doors.map((d) => (
          <Pressable key={d.t} onPress={() => router.push(d.href)} accessibilityRole="button" style={({ pressed }) => ({ width: '48.5%', opacity: pressed ? 0.8 : 1 })}>
            <Box style={{ minHeight: 120 }}>
              <T v="h3">{d.t}</T>
              <T v="small" style={{ fontSize: 13 }}>
                {d.s}
              </T>
              <T v="small" style={{ marginTop: 'auto', fontFamily: fonts.head, color: p.band }}>
                {d.n}
              </T>
            </Box>
          </Pressable>
        ))}
      </View>

      <Pressable onPress={() => router.push('/round')} accessibilityRole="button">
        <Row style={{ marginTop: space.lg, padding: space.lg, borderRadius: radius.md, backgroundColor: p.soft }}>
          <View style={{ flex: 1 }}>
            <T v="h3">Revision rounds</T>
            <T v="small">Daily to yearly · where marks are lost</T>
          </View>
          <T v="h3" color={p.band}>
            ›
          </T>
        </Row>
      </Pressable>

      <Pressable onPress={() => router.push('/pyq')} accessibilityRole="button">
        <Row style={{ marginTop: space.lg, padding: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: p.line }}>
          <View style={{ flex: 1 }}>
            <T v="h3">Past papers</T>
            <T v="small">Every real Prelims and Mains question, by year, paper and topic</T>
          </View>
          <T v="h3" color={p.band}>
            ›
          </T>
        </Row>
      </Pressable>

      <Pressable onPress={() => router.push('/maps')} accessibilityRole="button">
        <Row style={{ marginTop: space.sm, padding: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: p.line }}>
          <View style={{ flex: 1 }}>
            <T v="h3">Maps</T>
            <T v="small">Rivers, passes, parks, ports, straits: tap where it is</T>
          </View>
          <T v="h3" color={p.band}>
            ›
          </T>
        </Row>
      </Pressable>

      <Pressable onPress={() => router.push('/ethics')} accessibilityRole="button">
        <Row style={{ marginTop: space.sm, padding: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: p.line }}>
          <View style={{ flex: 1 }}>
            <T v="h3">Ethics case drills</T>
            <T v="small">GS IV cases: stakeholders, values, options, your course of action</T>
          </View>
          <T v="h3" color={p.band}>
            ›
          </T>
        </Row>
      </Pressable>

      <Pressable onPress={() => router.push('/interview')} accessibilityRole="button">
        <Row style={{ marginTop: space.lg, padding: space.lg, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: p.line }}>
          <View style={{ flex: 1 }}>
            <T v="h3" color={p.mute}>
              Interview prep
            </T>
            <T v="small">Opens after the Mains result</T>
          </View>
          <T v="h3" color={p.mute}>
            ›
          </T>
        </Row>
      </Pressable>

      <Why
        items={[
          ['One pick on top', 'The app chooses the practice that matters most right now (due cards first, since they decay), so starting costs no decision (default effect, Hick’s law).'],
          ['Four doors, never more', 'Recall, Prelims, Mains, full mocks: each a different exam skill, one tap away (chunking).'],
          ['A number on each door', 'Due cards and the next mock date make each choice concrete and finite (goal-gradient).'],
          ['Interview shown but locked', 'The last stage stays in sight as the goal, without adding a choice today (goal visibility).'],
        ]}
      />
    </Screen>
  );
}
