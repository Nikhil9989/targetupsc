import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Bar, Box, Row, Screen, Section, T, Why } from '@/components/ui';
import { GOALS, MILESTONES, type Goal } from '@/core/exam';
import { useProfile } from '@/core/profile';
import { DAY, dayNo, fmt, now, plural } from '@/core/time';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

const GOAL_ID: Record<Goal, string> = { pre: 'pre', mains: 'mains', final: 'final' };

/** Screen 1: one big number, the whole cycle in weeks, and your reason in your own words. */
export default function Countdown() {
  const p = usePalette();
  const [goal, setGoal] = useKV<Goal>('upsc-goal-2028', 'pre');
  const [profile, setProfile] = useProfile();
  const [why, setWhy] = useKV<string>('upsc-why', profile.why);
  const [t, setT] = useState(now());
  useEffect(() => {
    const id = setInterval(() => setT(now()), 1000);
    return () => clearInterval(id);
  }, []);

  const g = MILESTONES.find((m) => m.id === GOAL_ID[goal])!;
  let ms = Math.max(0, g.t - t);
  const d = Math.floor(ms / DAY);
  ms -= d * DAY;
  const h = Math.floor(ms / 3600000);
  ms -= h * 3600000;
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms - m * 60000) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');

  // week grid
  const t0 = dayNo(t);
  const t1 = dayNo(g.t);
  const dow = new Date(t0 * DAY).getUTCDay();
  const start = t0 - dow;
  const weeks = Math.floor((t1 - start) / 7) + 1;
  const marks: Record<number, string> = {};
  MILESTONES.forEach((x) => {
    if (x.mark && x.t <= g.t + DAY) {
      const w = Math.floor((dayNo(x.t) - start) / 7);
      if (w >= 0 && marks[w] !== 'x') marks[w] = x.mark;
    }
  });
  const left = Math.max(0, t1 - t0);
  let sundays = 0;
  for (let k = t0 + 1; k < t1; k++) if (new Date(k * DAY).getUTCDay() === 0) sundays++;

  const done = MILESTONES.filter((x) => x.done || dayNo(x.t) < t0 || (x.id === 'start' && dayNo(x.t) <= t0)).length;
  let nextSet = false;
  let phase = '';

  return (
    <Screen>
      <View style={{ marginTop: space.lg, backgroundColor: p.bandBg, borderRadius: radius.lg, padding: space.xl }}>
        <Row style={{ justifyContent: 'center' }}>
          {(Object.keys(GOALS) as Goal[]).map((k) => (
            <Pressable
              key={k}
              onPress={() => setGoal(k)}
              accessibilityRole="button"
              accessibilityState={{ selected: goal === k }}
              style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: goal === k ? 'rgba(255,255,255,0.18)' : 'transparent' }}>
              <T v="h3" color="#fff">
                {k === 'pre' ? 'Prelims' : k === 'mains' ? 'Mains' : 'Final result'}
              </T>
            </Pressable>
          ))}
        </Row>
        <T v="label" color="#c9d0ff" style={{ textAlign: 'center', marginTop: space.lg }}>
          One attempt. {profile.target}. No fallback.
        </T>
        <T v="h2" color="#fff" style={{ textAlign: 'center', marginTop: 4 }}>
          {GOALS[goal].title}
        </T>
        <T v="hero" color="#fff" style={{ textAlign: 'center', marginTop: space.md }} accessibilityLabel={`${d} days to go`}>
          {d.toLocaleString('en-IN')}
        </T>
        <T v="h3" color="#c9d0ff" style={{ textAlign: 'center' }}>
          {d === 1 ? 'day to go' : 'days to go'}
        </T>
        <Row style={{ justifyContent: 'center', marginTop: space.md }} gap={space.lg}>
          {[
            [h, 'hours'],
            [m, 'minutes'],
            [s, 'seconds'],
          ].map(([n, l]) => (
            <View key={l as string} style={{ alignItems: 'center' }}>
              <T v="num" color="#fff">
                {pad(n as number)}
              </T>
              <T v="small" color="#c9d0ff">
                {l}
              </T>
            </View>
          ))}
        </Row>
        <View style={{ alignItems: 'center', marginTop: space.md }}>
          <T v="small" color="#ffd2a8">
            {GOALS[goal].sub} (estimate)
          </T>
        </View>
      </View>

      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Know the exam: 3 stages, 11 papers, 1 rank"
        onPress={() => router.push('/exam')}
        style={({ pressed }) => ({ marginTop: space.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: p.sun, padding: space.lg, opacity: pressed ? 0.7 : 1 })}>
        <T v="label" color={p.sun}>
          Next: know the exam
        </T>
        <Row style={{ marginTop: 4, justifyContent: 'space-between' }}>
          <T v="h2" style={{ flex: 1 }}>
            3 stages · 11 papers · 1 rank
          </T>
          <T v="h2" color={p.sun}>
            ›
          </T>
        </Row>
        <T v="small">What each paper is, what it tests, how to prepare, and its topics.</T>
      </Pressable>

      <Section title="Road to the merit list" hint="Every square is one week. Make this one count.">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }} accessibilityLabel={`${weeks} weeks to ${GOALS[goal].title}`}>
          {Array.from({ length: weeks }, (_, w) => (
            <View
              key={w}
              style={{
                width: 14,
                height: 14,
                borderRadius: 3,
                backgroundColor: w === 0 ? p.sun : marks[w] === 'x' ? p.bandBg : marks[w] === 'd' ? p.done : marks[w] === 'm' ? p.rec : p.soft,
              }}
            />
          ))}
        </View>
        <Row style={{ marginTop: space.sm, flexWrap: 'wrap' }} gap={space.md}>
          <Legend color={p.sun} label="This week" />
          <Legend color={p.done} label="2027 paper at home" />
          <Legend color={p.rec} label="Calendar, deadline" />
          <Legend color={p.bandBg} label="Exam days" />
        </Row>
        <Row style={{ marginTop: space.lg, justifyContent: 'space-between' }}>
          <Stat n={Math.floor(left / 7)} l="weeks left" />
          <Stat n={sundays} l="Sundays left" />
          <Stat n={left * profile.hoursPerDay} l={`study hours, at ${profile.hoursPerDay} a day`} />
        </Row>
      </Section>

      <Section title="The whole CSE 2028 cycle" hint="2028 dates are estimates from the last three cycles until UPSC publishes the calendar.">
        <T v="small" style={{ marginBottom: 6 }}>
          {done} of {MILESTONES.length} milestones done
        </T>
        <Bar value={done / MILESTONES.length} />
        <View style={{ marginTop: space.md }}>
          {MILESTONES.map((x) => {
            const dd = dayNo(x.t) - t0;
            const past = x.done || dd < 0 || (x.id === 'start' && dd <= 0);
            let isNext = false;
            if (!past && !nextSet) {
              isNext = true;
              nextSet = true;
            }
            const head = x.phase && x.phase !== phase ? (phase = x.phase) : null;
            const label = x.done ? 'Done' : x.id === 'start' ? (dd < 0 ? 'Underway' : 'Today') : past ? 'Done' : (x.official ? '' : '~') + plural(dd, 'day');
            return (
              <View key={x.id}>
                {head ? (
                  <T v="label" style={{ marginTop: space.lg, marginBottom: 4 }}>
                    {head}
                  </T>
                ) : null}
                <Row
                  style={{
                    paddingVertical: 10,
                    borderBottomWidth: 1,
                    borderBottomColor: p.line,
                    alignItems: 'flex-start',
                    opacity: past ? 0.6 : 1,
                    backgroundColor: isNext ? p.soft : 'transparent',
                    borderLeftWidth: isNext ? 3 : 0,
                    borderLeftColor: p.sun,
                    paddingLeft: isNext ? 8 : 0,
                  }}>
                  <View style={{ width: 70 }}>
                    <T v="h3" style={{ fontSize: 14 }}>
                      {x.official ? fmt(x.t, { day: 'numeric', month: 'short' }) : (x.date ?? '').replace(/ \d{4}.*$/, '')}
                    </T>
                    <T v="small" style={{ fontSize: 12 }}>
                      {x.official ? fmt(x.t, { year: 'numeric' }) : (x.date ?? '').match(/\d{4}\S*$/)?.[0]}
                    </T>
                  </View>
                  <View style={{ flex: 1 }}>
                    <T v="body" style={{ fontFamily: fonts.bodyBold }}>
                      {x.name}{' '}
                      {x.id !== 'start' && x.id !== 'lock' ? (
                        <T v="small" color={x.official ? p.done : p.est}>
                          {x.official ? 'Official' : 'Estimate'}
                        </T>
                      ) : null}
                    </T>
                    <T v="small">{x.note}</T>
                  </View>
                  <T v="small" style={{ width: 78, textAlign: 'right', fontFamily: fonts.head, color: isNext ? p.sun : p.mute }}>
                    {label}
                  </T>
                </Row>
              </View>
            );
          })}
        </View>
      </Section>

      <Section title="Why I'm doing this" hint="In your own words. The hub shows it every morning.">
        <Box tone="soft">
          <TextInput
            multiline
            value={why}
            onChangeText={(v) => {
              setWhy(v);
              setProfile({ why: v });
            }}
            placeholder="Write the reason you'll read on a hard day."
            placeholderTextColor={p.mute}
            style={{ minHeight: 90, fontFamily: fonts.body, fontSize: 16, color: p.ink, textAlignVertical: 'top' }}
          />
        </Box>
        <T v="small" style={{ marginTop: 4 }}>
          Saved on this phone.
        </T>
      </Section>

      <Why
        items={[
          ['Blue ground, saffron accent', 'Deep blue reads as calm and steady. Saffron is kept for exam days and the next step. No red: alarm colours raise stress, and too much stress hurts recall (Yerkes–Dodson).'],
          ['One big number', 'Days to the exam is the biggest thing on screen; the rest is secondary (visual hierarchy, cognitive load).'],
          ['Three choices only', 'Prelims, Mains or Final result (Hick’s law).'],
          ['Weeks, not days', 'Fewer than 80 squares can be taken in at a glance, and each week is a fresh start (fresh-start effect).'],
          ['Two milestones already ticked', 'Locking the target and starting count as progress (endowed progress, goal-gradient).'],
          ['Study hours left', 'Time shown as a resource that runs out (loss aversion).'],
          ['Know the exam, right after the number', 'The date gives urgency; the next card gives the map of what is being tested, so urgency turns into a plan (advance organiser).'],
          ['Your reason, in your words', 'A written commitment, seen daily, keeps behaviour consistent with it (commitment and consistency).'],
        ]}
      />
    </Screen>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <Row gap={5}>
      <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: color }} />
      <T v="small" style={{ fontSize: 12.5 }}>
        {label}
      </T>
    </Row>
  );
}

function Stat({ n, l }: { n: number; l: string }) {
  return (
    <View style={{ flex: 1 }}>
      <T v="num">{n.toLocaleString('en-IN')}</T>
      <T v="small" style={{ fontSize: 12.5 }}>
        {l}
      </T>
    </View>
  );
}
