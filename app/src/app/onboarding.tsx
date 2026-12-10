import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Animated, Pressable, TextInput, View } from 'react-native';

import { Tag } from '@/components/paper-role';
import { Box, Button, Chip, Row, Screen, T } from '@/components/ui';
import { GUIDES, TOTALS } from '@/content/exam-structure';
import { PRELIMS } from '@/core/exam';
import { useProfile, type Profile } from '@/core/profile';
import { firstRoundStart, today } from '@/core/schedule';
import { DAY, fmt, fromMinutes, hm, isoDay, now } from '@/core/time';
import { save } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

const AREAS: [string, string, string][] = [
  ['his', 'History & culture', 'GS I, Prelims'],
  ['geo', 'Geography', 'GS I, Prelims'],
  ['pol', 'Polity & governance', 'GS II, Prelims'],
  ['eco', 'Economy', 'GS III, Prelims'],
  ['env', 'Environment, science & tech', 'GS III, Prelims'],
  ['eth', 'Ethics', 'GS IV'],
  ['csat', 'CSAT maths & reasoning', 'Prelims Paper II'],
];
const LEVELS = ['New', 'Some', 'Strong'] as const;
const LANGS = ['Telugu', 'Hindi', 'Tamil', 'Kannada', 'Marathi', 'Bengali', 'Exempt'];
const STEPS = ['Welcome', 'The exam', 'Commitment', 'Optional', 'Paper A', 'Your day', 'Starting level', 'Done'] as const;
const PAPER_OF_AREA: Record<string, string> = { his: 'GS1', geo: 'GS1', pol: 'GS2', eco: 'GS3', env: 'GS3', eth: 'GS4', csat: 'CSAT' };
const openPaper = (id: string) => router.push({ pathname: '/paper/[id]', params: { id } });

/** First-run setup: a short guided path that fills the profile. Most answers are already decided, so one tap each. */
export default function Onboarding() {
  const p = usePalette();
  const [profile, setProfile] = useProfile();
  const [si, setSi] = useState(0);
  const [d, setD] = useState<Profile>({ ...profile, level: profile.level ?? {} });
  const set = (patch: Partial<Profile>) => setD({ ...d, ...patch });
  const step = STEPS[si];
  const daysToPre = Math.round((PRELIMS - now()) / DAY);
  const areas = [...AREAS, ...d.optionals.map((o) => [`opt-${o}`, o, 'Optional'] as [string, string, string]), ...(d.paperA === 'Exempt' ? [] : [['lang', `${d.paperA} writing`, 'Paper A, qualifying'] as [string, string, string]])];

  const next = () => {
    if (step === 'Done') {
      setProfile({ ...d, onboarded: d.onboarded ?? now(), startedOn: d.startedOn ?? isoDay() });
      if (d.why) save('upsc-why', d.why);
      router.replace('/');
      return;
    }
    setSi(si + 1);
  };
  const cta: Record<(typeof STEPS)[number], string> = {
    Welcome: 'Start',
    'The exam': 'Got it',
    Commitment: d.pledge ? 'Continue' : 'Hold the button above to sign',
    Optional: `Continue with ${d.optionals.join(' + ')}`,
    'Paper A': d.paperA === 'Exempt' ? 'Continue' : `Keep ${d.paperA}`,
    'Your day': `${d.hoursPerDay} hours from ${d.wake}`,
    'Starting level': 'Continue',
    Done: 'Open today’s plan',
  };
  const ok = step === 'Commitment' ? !!d.pledge : step === 'Optional' ? d.optionals.length > 0 : true;

  return (
    <Screen title={si === 0 || step === 'Done' ? undefined : `${si} of ${STEPS.length - 2}`} onBack={si > 0 && step !== 'Done' ? () => setSi(si - 1) : undefined}>
      <Row style={{ marginTop: space.lg, gap: 4 }}>
        {STEPS.map((_, j) => (
          <View key={j} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: j <= si ? p.band : p.line }} />
        ))}
      </Row>

      {step === 'Welcome' ? (
        <>
          <T v="label" style={{ marginTop: space.xl }}>
            UPSC Prepare
          </T>
          <T v="h1">One attempt. Let’s set it up right.</T>
          <T v="body" style={{ marginTop: space.sm }}>
            First a one-minute picture of the exam, then five short questions build your daily plan. Your answers are already filled in from what you’ve decided, so most are one tap.
          </T>
          <Summary
            rows={[
              ['Target', `${d.target}, one attempt`],
              ['Optionals', d.optionals.join(' + ')],
              ['Paper A', d.paperA],
              ['Day', `${d.hoursPerDay} h from ${d.wake}`],
            ]}
          />
          <T v="small" style={{ marginTop: space.sm }}>
            About 3 minutes.
          </T>
        </>
      ) : step === 'The exam' ? (
        <>
          <Head k="The exam" q="3 stages, 11 papers, 1 rank" h={`Only the papers marked “Counts for rank” make your score, out of ${TOTALS.final.toLocaleString('en-IN')}. Tap any paper for what it is and how to prepare.`} />
          {(['Prelims', 'Mains', 'Interview'] as const).map((st, i) => (
            <View key={st} style={{ marginTop: space.md }}>
              <T v="h3">
                {i + 1}. {st}
                <T v="small">{st === 'Prelims' ? ', about May 2028: gets you into Mains' : st === 'Mains' ? ', about Aug 2028: written, decides most of the rank' : ', Dec 2028 to Feb 2029'}</T>
              </T>
              {GUIDES.filter((g) => g.stage === st).map((g) => (
                <Pressable key={g.id} accessibilityRole="link" accessibilityLabel={`${g.short}, ${g.marks} marks`} onPress={() => openPaper(g.id)} style={({ pressed }) => ({ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: p.line, opacity: pressed ? 0.7 : 1 })}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T v="body" style={{ flex: 1 }}>
                      {g.id === 'LANG' ? `Paper A: ${d.paperA === 'Exempt' ? 'Indian language' : d.paperA}` : g.short}
                    </T>
                    <Tag role={g.role} />
                    <T v="small" style={{ width: 40, textAlign: 'right' }}>
                      {g.marks}
                    </T>
                  </Row>
                </Pressable>
              ))}
            </View>
          ))}
          <T v="small" style={{ marginTop: space.md }}>
            The next questions use these names: GS I to IV are the four General Studies papers, CSAT is Prelims Paper II.
          </T>
        </>
      ) : step === 'Commitment' ? (
        <>
          <Head k="Commitment" q="Sign your pledge" h="A promise about the daily work, which is yours to control. Not the rank, which isn’t." />
          <View style={{ backgroundColor: p.bandBg, borderRadius: radius.lg, padding: space.xl, marginTop: space.md }}>
            <T v="h2" color="#fff">
              One attempt: {d.target}. No fallback.
            </T>
            <T v="body" color="#c9d0ff" style={{ marginTop: 6 }}>
              I will show up every day and do the work in front of me. The rank follows the work.
            </T>
            {d.pledge ? (
              <T v="h3" color={p.sun} style={{ marginTop: space.md }}>
                ✓ Signed {new Date(d.pledge).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </T>
            ) : (
              <HoldToSign onSigned={() => set({ pledge: now() })} />
            )}
          </View>
          <T v="label" style={{ marginTop: space.lg }}>
            Why are you doing this? (optional)
          </T>
          <TextInput
            multiline
            value={d.why}
            onChangeText={(why) => set({ why })}
            placeholder="In your words. Shown on the countdown on hard days."
            placeholderTextColor={p.mute}
            accessibilityLabel="Why I’m doing this"
            style={{ minHeight: 80, borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, marginTop: 4, fontFamily: fonts.body, fontSize: 16, color: p.ink, textAlignVertical: 'top' }}
          />
        </>
      ) : step === 'Optional' ? (
        <>
          <Head k="Optional" q="Your Optional subject" h="Two Mains papers, 500 marks of the rank. Prepare two side by side, then keep the stronger one by 25 Jan 2028, before the application." />
          <LinkText label="What the Optional papers are" onPress={() => openPaper('OPT')} />
          {(['PSIR', 'Statistics'] as const).map((o) => {
            const on = d.optionals.includes(o);
            return (
              <Pressable key={o} onPress={() => set({ optionals: on ? d.optionals.filter((x) => x !== o) : [...d.optionals, o] })} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                <Box style={{ marginTop: space.sm, borderColor: on ? (o === 'PSIR' ? p.psir : p.stat) : p.line, borderWidth: on ? 2 : 1 }}>
                  <T v="h3">
                    {on ? '✓ ' : ''}
                    {o === 'PSIR' ? 'Political Science & International Relations' : 'Statistics'}
                  </T>
                  <T v="small">{o === 'PSIR' ? 'Overlaps GS II and Essay; writing-heavy.' : 'Scoring when strong; numbers and derivations. Also useful for an AI career.'}</T>
                </Box>
              </Pressable>
            );
          })}
        </>
      ) : step === 'Paper A' ? (
        <>
          <Head k="Paper A" q="Your Paper A language" h="The qualifying Indian-language paper in Mains. 25% is enough, but it can end an attempt." />
          <LinkText label="What Paper A is" onPress={() => openPaper('LANG')} />
          <Row style={{ flexWrap: 'wrap', marginTop: space.md }}>
            {LANGS.map((l) => (
              <Chip key={l} label={l} selected={d.paperA === l} onPress={() => set({ paperA: l })} />
            ))}
          </Row>
          <T v="small" style={{ marginTop: space.sm }}>
            Exempt: only for candidates from Arunachal Pradesh, Manipur, Meghalaya, Mizoram, Nagaland or Sikkim, and some candidates with a hearing disability.
          </T>
        </>
      ) : step === 'Your day' ? (
        <>
          <Head k="Your day" q="How does your day run?" h="Hours of real study, not hours at the desk. The plan starts 30 minutes after you wake and fits these hours: the Optionals keep 2½ hours, the rest scales." />
          <Stepper label="Study hours a day" value={`${d.hoursPerDay} h`} onMinus={() => set({ hoursPerDay: Math.max(4, d.hoursPerDay - 1) })} onPlus={() => set({ hoursPerDay: Math.min(12, d.hoursPerDay + 1) })} />
          <Stepper label="Wake up" value={d.wake} onMinus={() => set({ wake: fromMinutes(Math.max(hm('04:00'), hm(d.wake) - 15)) })} onPlus={() => set({ wake: fromMinutes(Math.min(hm('09:00'), hm(d.wake) + 15)) })} />
          <T v="small" style={{ marginTop: space.md }}>
            First block at {fromMinutes(hm(d.wake) + 30)}. Lights out around {fromMinutes((hm(d.wake) + 24 * 60 - 7.5 * 60) % (24 * 60))} for 7½ hours of sleep.
          </T>
        </>
      ) : step === 'Starting level' ? (
        <>
          <Head k="Starting level" q="Where are you starting from?" h="One tap per area. Leave it on New if unsure; strong areas start a ring higher." />
          {areas.map(([k, n, s]) => (
            <View key={k} style={{ marginTop: space.md }}>
              <T v="h3">{n}</T>
              {PAPER_OF_AREA[k] ? (
                <Pressable accessibilityRole="link" onPress={() => openPaper(PAPER_OF_AREA[k])} hitSlop={4}>
                  <T v="small" color={p.band}>
                    {s}
                  </T>
                </Pressable>
              ) : (
                <T v="small">{s}</T>
              )}
              <Row style={{ marginTop: 4 }}>
                {LEVELS.map((l, v) => (
                  <Chip key={l} label={l} selected={(d.level?.[k] ?? 0) === v} onPress={() => set({ level: { ...d.level, [k]: v as 0 | 1 | 2 } })} />
                ))}
              </Row>
            </View>
          ))}
        </>
      ) : (
        <>
          <T v="hero" color={p.done} style={{ marginTop: space.xl }}>
            ✓
          </T>
          <T v="h1">Your plan is set.</T>
          <T v="body">{daysToPre.toLocaleString('en-IN')} days to Prelims. {today().kind === 'setup' ? `Today is day 1. Until round 1 starts on ${fmt(Date.parse(firstRoundStart() + 'T00:00:00+05:30'), { weekday: 'short', day: 'numeric', month: 'short' })}, the setup days get you used to the day on one theme.` : 'Today is day 1 and starts with today’s theme.'}</T>
          <Summary
            rows={[
              ['Target', `${d.target}, one attempt`],
              ['Optionals', d.optionals.join(' + ') + (d.optionals.length === 2 ? ', lock by 25 Jan 2028' : '')],
              ['Paper A', d.paperA],
              ['Each day', `${d.hoursPerDay} h from ${d.wake}`],
              ['Start', `${areas.filter(([k]) => (d.level?.[k] ?? 0) === 0).length} new, ${areas.filter(([k]) => d.level?.[k] === 1).length} some, ${areas.filter(([k]) => d.level?.[k] === 2).length} strong`],
            ]}
          />
          {d.why ? (
            <T v="body" style={{ marginTop: space.md, fontStyle: 'italic' }}>
              “{d.why}”
            </T>
          ) : null}
        </>
      )}

      <View style={{ marginTop: space.xl, gap: space.sm }}>
        <Button kind="next" label={cta[step]} disabled={!ok} onPress={next} />
        {step !== 'Done' && step !== 'Welcome' ? <Button kind="quiet" label="Finish later" onPress={() => (setProfile({ ...d, onboarded: d.onboarded ?? now(), startedOn: d.startedOn ?? isoDay() }), router.replace('/'))} /> : null}
      </View>
    </Screen>
  );
}

function Head({ k, q, h }: { k: string; q: string; h: string }) {
  return (
    <>
      <T v="label" style={{ marginTop: space.xl }}>
        {k}
      </T>
      <T v="h1">{q}</T>
      <T v="body" style={{ marginTop: 4 }}>
        {h}
      </T>
    </>
  );
}

function LinkText({ label, onPress }: { label: string; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={6} style={{ marginTop: space.sm }}>
      <T v="small" color={p.band} style={{ fontFamily: fonts.bodyBold }}>
        {label}
      </T>
    </Pressable>
  );
}

function Summary({ rows }: { rows: [string, string][] }) {
  return (
    <Box tone="soft" style={{ marginTop: space.lg }}>
      {rows.map(([k, v]) => (
        <Row key={k} style={{ justifyContent: 'space-between', marginTop: 4 }}>
          <T v="small">{k}</T>
          <T v="h3" style={{ flex: 1, textAlign: 'right' }}>
            {v}
          </T>
        </Row>
      ))}
    </Box>
  );
}

function Stepper({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  const p = usePalette();
  return (
    <Box style={{ marginTop: space.md }}>
      <T v="label">{label}</T>
      <Row style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
        <Button kind="quiet" label="−" accessibilityLabel={`Less: ${label}`} onPress={onMinus} style={{ width: 52 }} />
        <T v="hero" style={{ fontSize: 40, lineHeight: 44 }} color={p.ink}>
          {value}
        </T>
        <Button kind="quiet" label="+" accessibilityLabel={`More: ${label}`} onPress={onPlus} style={{ width: 52 }} />
      </Row>
    </Box>
  );
}

/** Press and hold for one second: a small physical act makes the commitment feel real. */
function HoldToSign({ onSigned }: { onSigned: () => void }) {
  const p = usePalette();
  const prog = useRef(new Animated.Value(0)).current;
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  const start = () => {
    anim.current = Animated.timing(prog, { toValue: 1, duration: 1000, useNativeDriver: false });
    anim.current.start(({ finished }) => finished && onSigned());
  };
  const stop = () => {
    anim.current?.stop();
    Animated.timing(prog, { toValue: 0, duration: 150, useNativeDriver: false }).start();
  };
  return (
    <Pressable onPressIn={start} onPressOut={stop} onLongPress={onSigned} delayLongPress={1000} accessibilityRole="button" accessibilityLabel="Hold to sign the pledge" accessibilityHint="Press and hold for one second" style={{ marginTop: space.lg, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.15)' }}>
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: p.sun, width: prog.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
      <T v="h3" color="#fff" style={{ textAlign: 'center', paddingVertical: 14 }}>
        Hold to sign
      </T>
    </Pressable>
  );
}
