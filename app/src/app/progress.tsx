import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { GapCard } from '@/components/gap-card';
import { Bar, Box, Button, Chip, LinkRow, Row, Screen, Section, Sheet, T } from '@/components/ui';
import { finishedCount, finishedIn, nextStep, PATH } from '@/core/book-plan';
import { coverageByPaper, getCov, markLinked } from '@/core/coverage';
import { sweepFor, sweepRank } from '@/core/radar';
import { PRELIMS } from '@/core/exam';
import { mainsReview, prelimsReview } from '@/core/gaps';
import { debtWeek, fmtMin } from '@/core/debt';
import { FOCUS_KEY, UNLOCKS_KEY, unlocksInWeek, URGES_KEY, urgeStats, WAKE_LOG, type Unlock, type Urge } from '@/core/focus';
import { useProfile } from '@/core/profile';
import { COMMIT_KEY, deckHealth, mondayOf, OBSTACLES, optionalEvidence, weekStats, type Commit } from '@/core/progress';
import { today as todayOf } from '@/core/schedule';
import { DAY, dayNo, dayNoOfIso, fmt, isoDay, now, plural } from '@/core/time';
import { ANCHORS, paperShort, topic } from '@/content/syllabus';
import { load, save, useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

const DN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const fdn = (d: number) => fmt(d * DAY + 6 * 3600e3, { day: 'numeric', month: 'short' });
interface ReviewState {
  sw: string[];
  win: string;
  obs: string[];
  int: { psir?: number; stat?: number };
  days: number[];
  focus: string | null;
  if1: string;
  if2: string;
  edited?: boolean;
}

/**
 * Progress and the Sunday review. The week's three numbers and the biggest gap stay on screen; each trend and each
 * review step (Sweep, Reflect, Commit) opens as a sheet from a row that shows where it stands.
 */
export default function Progress() {
  const p = usePalette();
  const [profile] = useProfile();
  const mon = mondayOf();
  const [st, setSt] = useKV<ReviewState>('review-' + mon, { sw: [], win: '', obs: [], int: {}, days: [1, 1, 1, 1, 1, 1, 0], focus: null, if1: '', if2: '' });
  const [commit, setCommit] = useKV<Commit | null>(COMMIT_KEY, null);
  const [paperSheet, setPaperSheet] = useState<string | null>(null);
  const [sheet, show] = useState<'syllabus' | 'trends' | 'optional' | 'focus' | 'sweep' | 'reflect' | 'commit' | null>(null);
  const hide = () => {
    show(null);
    setPaperSheet(null);
  };
  const set = (patch: Partial<ReviewState>) => setSt({ ...st, ...patch });

  const W = useMemo(() => weekStats(8), []);
  const cur = W[W.length - 1];
  const cov = getCov();
  const opts = profile.chosenOptional ? [profile.chosenOptional] : profile.optionals;
  const byPaper = coverageByPaper(cov, opts);
  const total = byPaper.reduce((s, b) => s + b.total, 0);
  const linked = byPaper.reduce((s, b) => s + b.linked, 0);
  const deck = deckHealth();
  const ev = optionalEvidence();
  const t = todayOf();
  const sweep = useMemo(() => (t.kind === 'sweep' ? sweepFor(isoDay()) : sweepRank(cov)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const closed = Object.keys(load<Record<string, number>>('themes-closed', {})).length;
  const planned = t.round ? Math.min(ANCHORS.length, Math.max(0, Math.round(((dayNo() - dayNoOfIso(t.round.start)) / 7) * 6))) : 0;
  const behind = planned - closed;
  // The book sets the pace now: units finished, this week and in all. The themes' own pace shows only once the book is done.
  const onBook = !!nextStep();
  const unitsDone = finishedCount();
  const unitsWeek = finishedIn(mon, mon + 6);
  const lockDays = dayNoOfIso(profile.lockIn) - dayNo();
  const preDays = Math.max(0, Math.floor((PRELIMS - now()) / DAY)); // same count as Today and Countdown
  const low = byPaper.filter((b) => b.total).sort((a, b) => a.linked / a.total - b.linked / b.total)[0];
  // the review's biggest gap in each exam stage feeds the Look step and the weekly focus
  const pre = useMemo(() => prelimsReview(), []);
  const mains = useMemo(() => mainsReview(), []);
  const topGaps = [pre.gaps.find((g) => !g.early), mains.gaps.find((g) => !g.early)].filter((g): g is NonNullable<typeof g> => !!g);
  const FOCUS: [string, string, string][] = [
    onBook ? ['catch', 'Finish three book units', 'Two sittings each: learn and see it, then go deeper and test yourself'] : ['catch', behind > 0 ? `Catch up ${behind} theme${behind === 1 ? '' : 's'}` : 'Keep the theme pace', behind > 0 ? 'Add one theme on Saturdays until you are back on plan' : 'One theme a day, Monday to Saturday'],
    topGaps[0]
      ? ['gap', `Fix: ${topGaps[0].label}`, topGaps[0].why]
      : ['gap', `Close ${low ? paperShort(low.paper.id) : 'paper'} gaps`, low ? `Lowest coverage: ${Math.round((low.linked / low.total) * 100)}%` : ''],
    ['ans', 'Seven answers, one a day', 'The habit that moves Mains marks most'],
  ];
  const swept = sweep.filter((id) => st.sw.includes(id) || cov[id]?.l != null).length;
  const steps = { sweep: swept === sweep.length, reflect: !!(st.win.trim() && st.obs.length && (opts.length < 2 || (st.int.psir && st.int.stat))), commit: commit?.week === mon + 7 };
  const canSign = !!(st.focus && st.if1.trim() && st.if2.trim() && st.days.some(Boolean));

  const sign = () => {
    const f = FOCUS.find((x) => x[0] === st.focus);
    const c: Commit = { week: mon + 7, days: st.days, focus: f ? f[1] : '', ifThen: [st.if1, st.if2], signed: now() };
    setCommit(c);
    if (st.int.psir || st.int.stat) save('opt-interest', { ...load<Record<string, unknown>>('opt-interest', {}), [mon]: st.int });
  };

  const Trend = ({ title, vals, max, fmt: f, hint }: { title: string; vals: (number | null)[]; max: number; fmt: (v: number) => string; hint?: string }) => (
    <Section title={title} hint={hint}>
      <Row style={{ alignItems: 'flex-end', height: 90, gap: 6 }}>
        {vals.map((v, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
            {v != null ? (
              <T v="small" style={{ fontSize: 11 }}>
                {f(v)}
              </T>
            ) : null}
            <View style={{ width: '70%', height: v != null ? Math.max(3, (v / max) * 64) : 3, borderRadius: 4, backgroundColor: v == null ? p.line : i === vals.length - 1 ? p.sun : p.band }} />
            <T v="small" style={{ fontSize: 10 }}>
              {fdn(W[i].mon)}
            </T>
          </View>
        ))}
      </Row>
    </Section>
  );

  return (
    <Screen back="Today" title="Progress">
      <T v="label" style={{ marginTop: space.lg }}>
        Week of {fdn(mon)} to {fdn(mon + 6)}
        {t.round ? `, ${t.round.name}` : ', before Round 1'}
      </T>
      <T v="h1">{new Date(now() + 330 * 60e3).getUTCDay() === 0 ? 'Sunday review' : 'This week so far'}</T>
      {/* LOOK */}
      <Row style={{ marginTop: space.lg }}>
        {[
          [`${cur.days} of 7`, 'study days'],
          onBook ? [String(unitsWeek), unitsWeek === 1 ? 'unit finished' : 'units finished'] : [String(cur.themes), 'themes closed'],
          [cur.ret != null ? `${cur.ret}%` : '–', 'cards recalled'],
        ].map(([v, l]) => (
          <Box key={l} style={{ flex: 1, alignItems: 'center', padding: space.md }}>
            <T v="h1">{v}</T>
            <T v="small">{l}</T>
          </Box>
        ))}
      </Row>

      {onBook ? (
        <Box style={{ marginTop: space.lg }}>
          <T v="h3">
            {unitsDone} of {PATH.length} book units finished
          </T>
          <View style={{ marginVertical: space.sm }}>
            <Bar value={unitsDone / PATH.length} track={p.line} />
          </View>
          <T v="small">{preDays} days to Prelims.</T>
        </Box>
      ) : (
      <Box tone={behind > 0 ? 'amber' : 'done'} style={{ marginTop: space.lg }}>
        <T v="h3">{t.round ? (behind > 0 ? `${behind} theme${behind === 1 ? '' : 's'} behind plan` : 'On pace') : 'Round 1 starts Mon 14 Dec'}</T>
        <T v="body">
          {t.round ? `${closed} of ${ANCHORS.length} themes closed; the plan expects ${planned} by now.${behind > 0 ? ` One extra theme on the next ${behind} Saturday${behind === 1 ? '' : 's'} closes it.` : ''}` : 'This week is the setup week. The review starts counting from round 1.'}
          {` ${preDays} days to Prelims.`}
        </T>
      </Box>
      )}

      <Section title="Where marks are lost" hint="From every quiz, round, mock and reviewed answer.">
        {topGaps.length ? topGaps.map((g) => <GapCard key={g.id} g={g} />) : <T v="body">No clear gap yet. The evening rounds build the picture.</T>}
        <LinkRow label="Prelims and Mains review" hint="Subjects, question types, skills, pace, this week’s plan mix" href="/review" />
      </Section>

      {/* The numbers behind the week, one tap away, each row carrying its headline. */}
      <Section title="The numbers">
        <LinkRow label="Syllabus reached" right={`${linked} of ${plural(total, 'topic')}`} onPress={() => show('syllabus')} />
        <LinkRow label="Week by week" hint="Study days, accuracy, answers, cards" onPress={() => show('trends')} />
        {opts.length > 1 ? <LinkRow label="PSIR or Statistics?" right={`${plural(lockDays, 'day')} to choose`} onPress={() => show('optional')} /> : null}
        <LinkRow label="Focus lock" hint="Unlocks, apps tried, study debt" onPress={() => show('focus')} />
      </Section>

      <Section title="Weekly review">
        <LinkRow label="1. Sweep the gaps" hint="Topics nothing has reached yet" right={steps.sweep ? 'Done' : `${swept} of ${sweep.length}`} onPress={() => show('sweep')} />
        <LinkRow label="2. Reflect" hint="One win, and what got in the way" right={steps.reflect ? 'Done' : 'To do'} onPress={() => show('reflect')} />
        <LinkRow label="3. Commit to next week" hint={`Week of ${fdn(mon + 7)}`} right={steps.commit ? 'Signed' : 'To do'} onPress={() => show('commit')} />
      </Section>

      <Sheet open={sheet === 'trends'} onClose={hide} title="Week by week">
      <Trend title="Study days" vals={W.map((w) => w.days)} max={7} fmt={(v) => String(v)} hint="Light days count. Aim for six." />
      <Trend title="Quiz and mock accuracy" vals={W.map((w) => w.quiz)} max={100} fmt={(v) => `${v}%`} hint="Share of marks, negatives included." />
      <Trend title="Answers" vals={W.map((w) => (w.ans != null ? +w.ans.toFixed(1) : null))} max={7} fmt={(v) => v.toFixed(1)} hint={`Rubric marks out of 10; toppers’ band 4.5 to 5.5, ${cur.ansN} this week`} />
      <Trend title="Cards recalled on time" vals={W.map((w) => w.ret)} max={100} fmt={(v) => `${v}%`} hint={`${deck.size} cards, ${deck.leeches} stubborn, ${deck.dueTomorrow} due by tomorrow`} />

      </Sheet>

      <Sheet open={sheet === 'optional'} onClose={hide} title="PSIR or Statistics?">
        <T v="note" style={{ marginBottom: space.md }}>
          Lock-in in {lockDays} days (25 Jan 2028). Evidence builds each week.
        </T>
          <Row>
            {(['psir', 'stat'] as const).map((k) => (
              <Box key={k} style={{ flex: 1 }}>
                <T v="label" color={k === 'psir' ? p.psir : p.stat}>
                  {k === 'psir' ? 'PSIR' : 'Statistics'}
                </T>
                <T v="body">Quiz: {ev[k].quiz != null ? `${ev[k].quiz}%` : '–'}</T>
                <T v="body">Answers: {ev[k].ans != null ? ev[k].ans!.toFixed(1) : '–'}</T>
                <T v="body">Interest: {ev[k].interest != null ? `${ev[k].interest!.toFixed(1)}/5` : '–'}</T>
              </Box>
            ))}
          </Row>
      </Sheet>

      <Sheet open={sheet === 'focus'} onClose={hide}>
        <FocusWeek mon={mon} />
      </Sheet>

      <Sheet open={sheet === 'sweep'} onClose={hide} title="Gap sweep">
        <T v="note" style={{ marginBottom: space.md }}>
          Topics nothing has reached yet. Ten minutes each, then tick.
        </T>
        {sweep.map((id) => {
          const tp = topic(id);
          const done = st.sw.includes(id) || cov[id]?.l != null;
          return (
            <Row key={id} style={{ marginTop: space.sm, alignItems: 'center' }}>
              <Pressable style={{ flex: 1 }} onPress={() => (hide(), router.push({ pathname: '/topic/[id]', params: { id } }))} accessibilityRole="link">
                <T v="h3">{tp?.title}</T>
                <T v="small">
                  {paperShort(tp?.paper ?? '')}, {id}
                </T>
              </Pressable>
              <Button
                small
                kind={done ? 'done' : 'quiet'}
                label={done ? '✓' : 'Done'}
                accessibilityLabel={`Done: ${tp?.title}`}
                onPress={() => {
                  if (done) return;
                  markLinked([id]);
                  set({ sw: [...st.sw, id] });
                }}
              />
            </Row>
          );
        })}
      </Sheet>

      <Sheet open={sheet === 'reflect'} onClose={hide} title="Reflect">
        <T v="label">One win this week</T>
        <TextInput value={st.win} onChangeText={(win) => set({ win })} placeholder="Something that went right, however small" placeholderTextColor={p.mute} accessibilityLabel="One win this week" style={inputStyle(p)} />
        <T v="label" style={{ marginTop: space.md }}>
          What got in the way?
        </T>
        <Row style={{ flexWrap: 'wrap', marginTop: 4 }}>
          {OBSTACLES.map(([k, a, b]) => (
            <Chip
              key={k}
              label={k}
              selected={st.obs.includes(k)}
              onPress={() => {
                const on = st.obs.includes(k);
                set({ obs: on ? st.obs.filter((x) => x !== k) : [...st.obs, k], ...(!on && !st.edited ? { if1: a, if2: b } : {}) });
              }}
            />
          ))}
        </Row>
        {opts.length > 1 ? (
          <>
            <T v="label" style={{ marginTop: space.md }}>
              How much did you enjoy each Optional this week?
            </T>
            {(['psir', 'stat'] as const).map((k) => (
              <Row key={k} style={{ marginTop: 6, alignItems: 'center' }}>
                <T v="body" style={{ width: 90 }}>
                  {k === 'psir' ? 'PSIR' : 'Statistics'}
                </T>
                {[1, 2, 3, 4, 5].map((v) => (
                  <Pressable key={v} onPress={() => set({ int: { ...st.int, [k]: v } })} accessibilityLabel={`${v} of 5`} accessibilityState={{ selected: st.int[k] === v }} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 6, backgroundColor: (st.int[k] ?? 0) >= v ? (k === 'psir' ? p.psir : p.stat) : p.soft }}>
                    <T v="h3" color={(st.int[k] ?? 0) >= v ? '#fff' : p.mute}>
                      {v}
                    </T>
                  </Pressable>
                ))}
              </Row>
            ))}
          </>
        ) : null}
      </Sheet>

      <Sheet open={sheet === 'commit'} onClose={hide} title={`Commit, week of ${fdn(mon + 7)}`}>
        {commit?.week === mon + 7 ? (
          <Box tone="done">
            <T v="label">This week closed</T>
            <T v="h3">Next week starts Monday, fresh.</T>
            <T v="body">
              {commit.days.filter(Boolean).length} days: {DN.filter((_, i) => commit.days[i]).join(', ')}
            </T>
            <T v="body">Focus: {commit.focus}</T>
            <T v="body">
              If {commit.ifThen[0]}, then {commit.ifThen[1]}.
            </T>
            <T v="small">Shown on Today each morning next week.</T>
            <Button small kind="quiet" label="Change it" onPress={() => setCommit(null)} style={{ marginTop: space.sm, alignSelf: 'flex-start' }} />
          </Box>
        ) : (
          <>
            <T v="label">Study days</T>
            <Row style={{ flexWrap: 'wrap', marginTop: 4 }}>
              {DN.map((d, i) => (
                <Chip key={d} label={d} selected={!!st.days[i]} onPress={() => set({ days: st.days.map((x, j) => (j === i ? (x ? 0 : 1) : x)) })} />
              ))}
            </Row>
            <T v="label" style={{ marginTop: space.md }}>
              One focus
            </T>
            {FOCUS.map(([k, h, s]) => (
              <Pressable key={k} onPress={() => set({ focus: k })} accessibilityRole="radio" accessibilityState={{ selected: st.focus === k }}>
                <Box style={{ marginTop: 6, borderColor: st.focus === k ? p.band : p.line, borderWidth: st.focus === k ? 2 : 1 }}>
                  <T v="h3">{h}</T>
                  <T v="small">{s}</T>
                </Box>
              </Pressable>
            ))}
            <T v="label" style={{ marginTop: space.md }}>
              If…
            </T>
            <TextInput value={st.if1} onChangeText={(if1) => set({ if1, edited: true })} accessibilityLabel="If" style={inputStyle(p)} />
            <T v="label" style={{ marginTop: 6 }}>
              then I…
            </T>
            <TextInput value={st.if2} onChangeText={(if2) => set({ if2, edited: true })} accessibilityLabel="Then" style={inputStyle(p)} />
            <Button kind="next" label={canSign ? 'Sign next week' : 'Pick a focus and an if-then to sign'} disabled={!canSign} onPress={sign} style={{ marginTop: space.lg }} />
          </>
        )}
      </Sheet>

      <Sheet open={sheet === 'syllabus'} onClose={hide} title={paperSheet ? paperShort(paperSheet) : 'Syllabus reached'}>
        {paperSheet
          ? (() => {
              const b = byPaper.find((x) => x.paper.id === paperSheet)!;
              const left = b.ids.filter((id) => cov[id]?.l == null);
              return (
                <>
                  <Button small kind="quiet" label="All papers" onPress={() => setPaperSheet(null)} style={{ alignSelf: 'flex-start', marginBottom: space.sm }} />
                  <T v="small">{b.paper.name}</T>
                  <T v="label" style={{ marginTop: space.md }}>
                    Not yet, {left.length}
                  </T>
                  {left.map((id) => (
                    <Pressable key={id} onPress={() => (hide(), router.push({ pathname: '/topic/[id]', params: { id } }))}>
                      <Row style={{ marginTop: 6, justifyContent: 'space-between' }}>
                        <T v="body" style={{ flex: 1 }}>
                          {topic(id)?.title}
                        </T>
                        <T v="small">›</T>
                      </Row>
                    </Pressable>
                  ))}
                  {!left.length ? <T v="body">Every topic reached at this ring.</T> : null}
                </>
              );
            })()
          : (
            <>
        <T v="note" style={{ marginBottom: space.md }}>
          {linked} of {total} topics at Ring {t.ring}. Tap a paper for what’s left.
        </T>
        {byPaper.map((b) => (
          <Pressable key={b.paper.id} onPress={() => setPaperSheet(b.paper.id)} accessibilityRole="button" accessibilityLabel={`${b.paper.name}: ${b.linked} of ${b.total} topics`}>
            <Row style={{ marginTop: 6, alignItems: 'center' }}>
              <T v="small" style={{ width: 78 }}>
                {paperShort(b.paper.id)}
              </T>
              <View style={{ flex: 1 }}>
                <Bar value={b.total ? b.linked / b.total : 0} color={b.paper.id.startsWith('PSIR') ? p.psir : b.paper.id.startsWith('STAT') ? p.stat : p.band} />
              </View>
              <T v="h3" style={{ width: 48, textAlign: 'right' }}>
                {b.total ? Math.floor((b.linked / b.total) * 100) : 0}%
              </T>
            </Row>
          </Pressable>
        ))}
        <T v="small" style={{ marginTop: space.sm }}>
          A paper opens its next ring at 70%.
        </T>
            </>
          )}
      </Sheet>
    </Screen>
  );
}

const inputStyle = (p: ReturnType<typeof usePalette>) => ({ borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.sm, marginTop: 4, fontFamily: fonts.body, fontSize: 15, color: p.ink });

/** Focus lock in the weekly review: every emergency unlock, with the reason given at the time (self-monitoring). */
function FocusWeek({ mon }: { mon: number }) {
  const p = usePalette();
  const [prefs] = useKV<{ on?: boolean; wake?: boolean }>(FOCUS_KEY, {});
  const [all] = useKV<Unlock[]>(UNLOCKS_KEY, []);
  const [urgeList] = useKV<Urge[]>(URGES_KEY, []);
  const [wakes] = useKV<Record<string, number>>(WAKE_LOG, {});
  const list = unlocksInWeek(mon, all);
  const last = unlocksInWeek(mon - 7, all).length;
  const u = urgeStats(mon, urgeList);
  // the week's debt as it stands at its end (or now, mid-week)
  const debt = debtWeek(Math.min(now(), (mon + 7) * DAY - 330 * 60000 - 1));
  const up = Object.keys(wakes).filter((k) => {
    const [y, m, d] = k.split('-').map(Number);
    const dn = Math.floor(Date.UTC(y, m - 1, d) / DAY);
    return dn >= mon && dn < mon + 7;
  }).length;
  if (!prefs.on && !all.length)
    return (
      <Section title="Focus lock" hint="Off. It keeps other apps closed until the day’s work is done.">
        <LinkRow label="Set up the focus lock" href="/focus" />
      </Section>
    );
  return (
    <Section title="Focus" hint="What the lock saw this week. Read it as data, not a verdict.">
      <Row>
        {[
          [String(u.week), `locked apps tried (last week ${u.last})`],
          [String(list.length), `emergency unlocks (last week ${last})`],
          [debt.left ? fmtMin(debt.left) : '0', 'study debt left'],
        ].map(([v, l]) => (
          <Box key={l} style={{ flex: 1, padding: space.md }}>
            <T v="h2">{v}</T>
            <T v="small">{l}</T>
          </Box>
        ))}
      </Row>
      {u.top.length ? (
        <T v="small" style={{ marginTop: space.sm }}>
          Reached for most: {u.top.map(([a, n]) => `${a} (${n})`).join(', ')}.
        </T>
      ) : null}
      {prefs.wake ? (
        <T v="small" style={{ marginTop: 4 }}>
          Up with the wake-up cards on {up} of 7 days.
        </T>
      ) : null}
      {list.map((x) => (
        <Row key={x.at} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: p.line, alignItems: 'flex-start' }}>
          <T v="small" style={{ width: 88, fontFamily: fonts.head }}>
            {fmt(x.at, { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}
          </T>
          <View style={{ flex: 1 }}>
            <T v="body">{x.reason}</T>
            <T v="small">During {x.label}</T>
          </View>
        </Row>
      ))}
      <LinkRow label="Focus lock and partner report" href="/focus" />
    </Section>
  );
}
