import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';

import { LinkRow, Row, Screen, T, Why } from '@/components/ui';
import { getDeck, queue, DECK_KEY } from '@/core/deck';
import { MOCK_DATES } from '@/core/mocks';
import { recommended, ROUND_LABEL } from '@/core/rounds';
import { DAY, fmt, isoDay, now } from '@/core/time';
import { useKV } from '@/data/kv';
import { allPapers } from '@/content/pyq';
import { milestone } from '@/core/exam';
import { radius, space, usePalette } from '@/theme/tokens';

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
  if (due > 0) pick = { t: `Revise ${due} due card${due === 1 ? '' : 's'}`, s: `About ${Math.max(1, Math.round(due * 0.2))} min. They fade if left.`, href: '/revise' };
  else if (nx && dIn(nx[0]) <= 2) pick = { t: nx[1] + (dIn(nx[0]) === 0 ? ' is today' : ` in ${dIn(nx[0])} day${dIn(nx[0]) === 1 ? '' : 's'}`), s: 'Check the hall rules and timings', href: '/mocks' };
  else {
    // the widest revision round that is due (month end, quarter end…), else tonight's end-of-day quiz
    const r = recommended();
    pick = r.w.kind !== 'daily' && r.state === 'due' ? { t: `${ROUND_LABEL[r.w.kind]} round is due`, s: `Everything from ${r.w.label}. Misses go back into revision.`, href: '/round' } : r.state === 'done' ? { t: 'Today’s quiz set', s: 'On today’s theme, about 10 min', href: '/quiz' } : { t: 'End-of-day quiz', s: 'What you studied today, Prelims and Mains, about 12 min', href: '/round' };
  }

  const doors: { t: string; s: string; n: string; href: Href }[] = [
    { t: 'Revise cards', s: 'Spaced repetition', n: `${due} due`, href: '/revise' },
    { t: 'Quiz & PYQs', s: 'Prelims, with negative marking', n: 'Today’s set', href: '/quiz' },
    { t: 'Write an answer', s: 'Mains, timed and reviewed', n: '7 or 11 min', href: '/answer' },
    { t: 'Mock tests', s: nx ? `Next: ${nx[1]}` : 'Full papers, exam hall', n: nx ? fd(nx[0]) : 'Series', href: '/mocks' },
  ];

  return (
    <Screen>
      <T v="h1" style={{ marginTop: space.lg }}>
        Practice
      </T>
      <T v="small">Recall it, test it, write it.</T>

      <Pressable
        onPress={() => router.push(pick.href)}
        accessibilityRole="button"
        accessibilityHint="The practice that matters most right now"
        style={({ pressed }) => ({ marginTop: space.lg, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ backgroundColor: p.bandBg, borderRadius: radius.lg, padding: space.xl }}>
          <T v="h1" color="#fff">
            {pick.t}
          </T>
          <T v="small" color="#c9d0ff" style={{ marginTop: 4 }}>
            {pick.s}
          </T>
          <View style={{ alignSelf: 'flex-start', marginTop: space.lg, backgroundColor: p.sun, borderRadius: radius.pill, paddingVertical: 10, paddingHorizontal: 20 }}>
            <T v="h3" color={p.onSun}>
              Start
            </T>
          </View>
        </View>
      </Pressable>

      <View style={{ marginTop: space.xl }}>
        {doors.map((d) => (
          <Door key={d.t} title={d.t} hint={d.s} count={d.n} onPress={() => router.push(d.href)} />
        ))}
      </View>

      <T v="h2" style={{ marginTop: space.xxl }}>
        Sharpen
      </T>
      <View style={{ marginTop: space.xs }}>
        <LinkRow label="Revision rounds" hint="Daily to yearly, and where marks are lost" href="/round" />
        {allPapers().length ? <LinkRow label="Past papers" hint="Every real Prelims and Mains question, by year, paper and topic" href="/pyq" /> : null}
        <LinkRow label="Maps" hint="Rivers, passes, parks, ports, straits: tap where it is" href="/maps" />
        <LinkRow label="Ethics case drills" hint="GS IV cases: stakeholders, values, options, your course of action" href="/ethics" />
      </View>

      {now() >= milestone('pres').t ? (
        <Pressable onPress={() => router.push('/interview')} accessibilityRole="link" style={{ marginTop: space.lg }}>
          <T v="h3" color={p.ink}>
            Interview prep
          </T>
          <T v="small">DAF, question bank and mock boards, for after Mains.</T>
        </Pressable>
      ) : null}

      <Why
        items={[
          ['One pick on top', 'The app chooses the practice that matters most right now (due cards first, since they decay), so starting costs no decision (default effect, Hick’s law).'],
          ['Four doors, never more', 'Recall, Prelims, Mains, full mocks: each a different exam skill, one tap away. The drills sit apart below, so the main choice stays at four (chunking).'],
          ['A number on each door', 'Due cards and the next mock date make each choice concrete and finite (goal-gradient).'],
          ['Only what is ready', 'Interview prep appears after the Prelims result, and past papers once the bank has them, so nothing on the list is a dead end (cognitive load).'],
        ]}
      />
    </Screen>
  );
}

/** One of the four doors: a ruled row with its number on the right, where the eye lands last (goal-gradient). */
function Door({ title, hint, count, onPress }: { title: string; hint: string; count: string; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${count}`}
      style={({ pressed }) => ({ paddingVertical: space.lg, borderBottomWidth: 1, borderBottomColor: p.line, opacity: pressed ? 0.7 : 1 })}>
      <Row style={{ alignItems: 'flex-start' }} gap={space.md}>
        <View style={{ flex: 1 }}>
          <T v="h2">{title}</T>
          <T v="small">{hint}</T>
        </View>
        <T v="h3" color={p.band} style={{ textAlign: 'right', maxWidth: 120, marginTop: 3 }}>
          {count}
        </T>
      </Row>
    </Pressable>
  );
}
