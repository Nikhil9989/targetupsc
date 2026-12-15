import { markFull, yesterday } from '@/core/days';
import { COMMIT_KEY, type Commit } from '@/core/progress';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { DebtRow, IfThenCard, PartnerCard } from '@/components/discipline';
import { Orbit } from '@/components/orbit';
import { RemindersOffer } from '@/components/reminders';
import { ThemeWeb } from '@/components/theme-web';
import { Bar, Box, Button, Chip, LinkRow, Row, Screen, Section, Sheet, T, Why } from '@/components/ui';
import { coverageByPaper, getCov } from '@/core/coverage';
import { sweepFor } from '@/core/radar';
import { getDeck, queue, DECK_KEY } from '@/core/deck';
import { PRELIMS } from '@/core/exam';
import { useProfile } from '@/core/profile';
import { hrefOf } from '@/core/block-nav';
import { dayPlan, firstRoundStart, today as todayInfo } from '@/core/schedule';
import { dayReady, readyLine } from '@/core/prepare';
import { activeLock, FOCUS_KEY, lockWindows, nextLock, UNLOCK_UNTIL_KEY } from '@/core/focus';
import { DAY, dkey, fmt, greeting, hm, now, nowMinutes, dayNo, isoDay, plural } from '@/core/time';
import { paperShort, topic } from '@/content/syllabus';
import { materialCards, materialOn } from '@/content/reading';
import { getSync, parseLink, SYNC_KEY } from '@/content/studio';
import { useKV } from '@/data/kv';
import { fonts, paperColor, radius, space, usePalette } from '@/theme/tokens';

/** Screen 2, the Today hub: what do I do right now? */
export default function Today() {
  const p = usePalette();
  const [profile] = useProfile();
  const [tick, setTick] = useState(now());
  useEffect(() => {
    const id = setInterval(() => setTick(now()), 30000);
    return () => clearInterval(id);
  }, []);
  const t = useMemo(() => todayInfo(tick), [tick]);
  const plan = useMemo(() => dayPlan(t, profile, isoDay(tick)), [t, profile, tick]);
  const [packsKV] = useKV('tmb-packs', {});
  const [lessonsKV] = useKV('tmb-lessons', {});
  const tmr = useMemo(() => dayReady(1, tick), [tick, packsKV, lessonsKV]); // eslint-disable-line react-hooks/exhaustive-deps
  const [done, setDone] = useKV<number[]>('hub-plan-' + dkey(tick), []);
  const [days] = useKV<Record<string, string>>('study-days', {});
  const yest = yesterday(tick, days as never);
  const [wb, setWb] = useKV<string>('hub-wb', '');
  const [commit] = useKV<Commit | null>(COMMIT_KEY, null);
  const [deck] = useKV(DECK_KEY, getDeck());
  const [qDone] = useKV<number>('hub-qday-' + dkey(tick), 0);
  const [caState] = useKV<{ read: string[] }>('hub-ca-' + dkey(tick), { read: [] });
  const [cov] = useKV('syl-cov', getCov());
  const [notesKV] = useKV('news-notes', {});
  const [studioSync] = useKV(SYNC_KEY, getSync());
  const mat = useMemo(() => materialOn(isoDay(tick)), [tick, notesKV]); // eslint-disable-line react-hooks/exhaustive-deps
  const matCards = useMemo(() => materialCards(mat, dayNo(tick), deck), [mat, deck, tick]);
  const [focusKV] = useKV<{ on?: boolean }>(FOCUS_KEY, {});
  const [unlockKV] = useKV<number>(UNLOCK_UNTIL_KEY, 0);
  const focusLine = useMemo(() => {
    if (!focusKV.on) return 'Keep other apps closed until the day’s work is done';
    const ws = lockWindows(tick);
    const lk = activeLock(tick, ws);
    const hhmm = (ms: number) => fmt(ms, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    if (lk) return lk.kind === 'block' || lk.kind === 'round' ? `Locked for ${lk.label}: opens at ${hhmm(lk.end)}, or when you tick it done` : `Locked until ${hhmm(lk.end)}`;
    if (unlockKV > tick) return `Emergency unlock until ${hhmm(unlockKV)}`;
    const nx = nextLock(tick, ws);
    return nx ? `Next lock at ${hhmm(nx.start)}: ${nx.label}` : 'No lock ahead';
  }, [focusKV, unlockKV, tick, done, qDone, days]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sel, setSel] = useState(-1);
  const [webPaper, setWebPaper] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  // First week: only the next block and a one-line picture of the day; the rest folds away until asked for.
  const [fullHub, setFullHub] = useKV<boolean>('hub-full', false);
  const firstWeek = t.planDay <= 7 && !fullHub;

  const m = nowMinutes(tick);
  let ni = plan.findIndex((b, j) => !done.includes(j) && hm(b.end) > m);
  if (ni < 0) ni = plan.findIndex((_, j) => !done.includes(j));
  const i = sel >= 0 ? sel : ni;
  const b = i >= 0 ? plan[i] : null;
  const due = queue(deck, dayNo(tick)).length;
  const daysToPre = Math.max(0, Math.floor((PRELIMS - tick) / DAY));
  const lockDays = Math.max(0, Math.ceil((Date.parse(profile.lockIn + 'T00:00:00+05:30') - tick) / DAY));
  const covRows = coverageByPaper(cov, profile.optionals);
  const todays = new Set(t.anchor.topics);

  const toggleDone = (j: number) => {
    if (!done.includes(j)) markFull();
    setDone(done.includes(j) ? done.filter((x) => x !== j) : [...done, j]);
  };
  const setupLine = t.kind === 'setup' ? `Setup week: get used to the day on one theme. Round 1 starts ${fmt(Date.parse(firstRoundStart() + 'T00:00:00+05:30'), { weekday: 'short', day: 'numeric', month: 'short' })}.` : null;
  const kindLabel = t.kind === 'setup' ? 'Setup week, first theme' : t.kind === 'sweep' ? 'Sunday gap sweep' : t.kind === 'reread' ? 'NCERT reread week' : t.anchorNo ? `Theme ${t.anchorNo} of 71` : 'Today’s theme';

  return (
    <Screen>
      <Row style={{ marginTop: space.lg, justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <T v="h1">{greeting(tick)}</T>
          <T v="small">
            {fmt(tick, { weekday: 'long', day: 'numeric', month: 'long' })}, day {t.planDay}
          </T>
        </View>
        <Row gap={space.md}>
          <Pressable accessibilityRole="button" accessibilityLabel="Progress" onPress={() => router.push('/progress')} hitSlop={8}>
            <T v="h3" color={p.band}>
              Progress
            </T>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/settings')} hitSlop={8}>
            <T v="h3" color={p.band}>
              ⚙
            </T>
          </Pressable>
        </Row>
      </Row>
      <Row style={{ marginTop: space.sm }} gap={6}>
        <T v="num" color={p.band}>
          {daysToPre}
        </T>
        <T v="small">days to Prelims</T>
      </Row>
      {profile.why ? (
        <T v="small" style={{ marginTop: 6, fontStyle: 'italic' }} numberOfLines={2}>
          “{profile.why}”
        </T>
      ) : null}

      {commit && dayNo(tick) >= commit.week && dayNo(tick) < commit.week + 7 ? (
        <Pressable onPress={() => router.push('/progress')} accessibilityRole="link">
          <Box tone="soft" style={{ marginTop: space.md, padding: space.md }}>
            <T v="label">This week’s focus</T>
            <T v="h3">{commit.focus}</T>
            <T v="small">
              If {commit.ifThen[0]}, then {commit.ifThen[1]}.
            </T>
          </Box>
        </Pressable>
      ) : null}
      <PartnerCard tick={tick} />
      <IfThenCard tick={tick} />
      {(yest === 'light' || yest === 'rest') && wb !== dkey(tick) ? (
        <Box tone="done" style={{ marginTop: space.md }}>
          <T v="h3">Welcome back</T>
          <T v="body">{yest === 'light' ? 'Yesterday counted: a light day is a study day.' : 'Rest is done.'} Today is a fresh start: just begin with the first block.</T>
          <Button small kind="quiet" label="Thanks" onPress={() => setWb(dkey(tick))} style={{ marginTop: space.sm, alignSelf: 'flex-start' }} />
        </Box>
      ) : null}

      {setupLine ? (
        <T v="small" style={{ marginTop: space.sm }}>
          {setupLine}
        </T>
      ) : null}
      {firstWeek && plan.length ? (
        <Box tone="soft" style={{ marginTop: space.md }}>
          <T v="label">Start here</T>
          <T v="body" style={{ marginTop: 2 }}>
            Your day is {plan.length} blocks, {plan[0].start} to {plan[plan.length - 1].end}. Do the one in the middle of the ring, then tap Done. Start opens the screen for it.
          </T>
          <Pressable onPress={() => router.push('/glossary')} accessibilityRole="link" style={{ marginTop: 6 }}>
            <T v="small" color={p.band} style={{ fontFamily: fonts.bodyBold }}>
              New words? Words used here
            </T>
          </Pressable>
        </Box>
      ) : null}

      <Section title="Your day" hint="Each arc is a study block. Tap one to see it.">
        <Orbit plan={plan} done={done} nowIdx={ni} sel={sel} minutes={m} dayStart={hm(profile.wake)} onSelect={(k) => setSel(k === sel ? -1 : k)}>
          {b ? (
            <>
              <T v="label" style={{ textAlign: 'center' }} color={i === ni ? p.sun : p.mute}>
                {done.includes(i) ? 'Done' : i === ni ? (hm(b.start) <= m ? 'Now' : 'Next') : hm(b.end) <= m ? 'Earlier' : 'Later'}, {b.start}–{b.end}
              </T>
              <T v="h2" style={{ textAlign: 'center', marginTop: 2 }} numberOfLines={2}>
                {b.what}
              </T>
              <T v="small" style={{ textAlign: 'center', fontSize: 12.5 }} numberOfLines={2}>
                {b.detail}
              </T>
              <Row style={{ marginTop: space.sm }}>
                <Button small kind="next" label="Start" onPress={() => b.act && router.push(hrefOf(b))} />
                <Button small kind={done.includes(i) ? 'done' : 'quiet'} label="✓" accessibilityLabel={done.includes(i) ? 'Mark not done' : 'Mark done'} onPress={() => toggleDone(i)} />
              </Row>
            </>
          ) : (
            <>
              <T v="label" style={{ textAlign: 'center' }}>
                Day complete
              </T>
              <T v="h2" style={{ textAlign: 'center' }}>
                All {plan.length} done
              </T>
              <T v="small" style={{ textAlign: 'center' }}>
                Rest well. Tomorrow’s theme is ready.
              </T>
            </>
          )}
        </Orbit>
        <View style={{ marginTop: space.sm }}>
          <T v="small" style={{ marginBottom: 4 }}>
            {done.length} of {plan.length} done
          </T>
          <Bar value={done.length / plan.length} />
        </View>
        <Row style={{ marginTop: space.lg }} gap={space.sm}>
          <Counter n={due} label="Cards to revise" onPress={() => router.push('/revise')} doneWhenZero />
          <Counter n={Math.max(0, 5 - qDone)} label="Quiz questions" onPress={() => router.push('/round')} doneWhenZero />
          <Counter n={Math.max(0, 5 - caState.read.length)} label="News to read" onPress={() => router.push('/news')} doneWhenZero />
        </Row>
        <Box style={{ marginTop: space.md, paddingVertical: 0 }}>
          <LinkRow label="📰 Indian Express" hint="The paper inside the app, signed in. Map any article to your syllabus." href={{ pathname: '/news', params: { view: 'ie' } }} />
          <LinkRow label="🏛 PIB and govt sources" hint="PIB releases, Economic Survey, Budget, 2nd ARC, Yojana" href={{ pathname: '/news', params: { view: 'govt' } }} />
        </Box>
        <View style={{ marginTop: space.md }}>
          <LinkRow label="Focus lock" hint={focusLine} right={focusKV.on ? 'On' : undefined} href="/focus" />
        </View>
        <DebtRow tick={tick} />
        {mat.length || parseLink(studioSync.link) ? (
          <View style={{ marginTop: space.md }}>
            <LinkRow
              label="Today’s material"
              hint={
                mat.length
                  ? [['lecture', 'lecture'], ['video', 'video'], ['article', 'article']].map(([k, w]) => mat.filter((n) => (n.kind ?? 'article') === k).length && plural(mat.filter((n) => (n.kind ?? 'article') === k).length, w)).filter(Boolean).concat(plural(matCards.length, 'card')).join(', ')
                  : 'Nothing in yet. Studio makes it from your lessons, channels and websites.'
              }
              right={mat.length ? String(mat.length) : undefined}
              href="/material"
            />
          </View>
        ) : null}
        <Row style={{ marginTop: space.md, justifyContent: 'space-between' }}>
          <Pressable onPress={() => router.push('/light-day')} accessibilityRole="link">
            <T v="small" color={p.band} style={{ fontFamily: fonts.bodyBold }}>
              Low on energy? Make it a light day
            </T>
          </Pressable>
          <Pressable onPress={() => setListOpen(true)} accessibilityRole="button">
            <T v="small" color={p.band} style={{ fontFamily: fonts.bodyBold }}>
              See the day as a list
            </T>
          </Pressable>
        </Row>
      </Section>

      {firstWeek ? (
        <Pressable onPress={() => setFullHub(true)} accessibilityRole="button" style={{ marginTop: space.xl }}>
          <T v="small" color={p.band} style={{ fontFamily: fonts.bodyBold }}>
            Show the whole hub: today’s theme, tomorrow, syllabus covered
          </T>
        </Pressable>
      ) : (
        <>
      <Section title={t.kind === 'sweep' ? 'Sunday gap sweep' : 'Today’s theme'} hint={t.kind === 'sweep' ? 'Six topics your sources cover least: none at all first, then thin ones.' : 'One theme, seen from every paper. Tap a circle.'} right={<T v="label">{kindLabel}</T>}>
        {t.kind === 'sweep' ? (
          <Box>
            {sweepFor(isoDay()).map((id) => (
              <LinkRow key={id} label={topic(id)?.title ?? id} hint={paperShort(id.split('.')[0])} href={{ pathname: '/topic/[id]', params: { id } }} />
            ))}
          </Box>
        ) : (
          <>
            <T v="h2">{t.anchor.title}</T>
            <T v="small" style={{ marginBottom: space.sm }}>
              {t.anchor.question}
            </T>
            <ThemeWeb anchor={t.anchor} selected={webPaper ?? undefined} onPaper={(k) => setWebPaper(k === webPaper ? null : k)} />
            {webPaper ? (
              <Box tone="soft" style={{ marginTop: space.sm }}>
                <T v="label" color={paperColor(p, webPaper)}>
                  {paperShort(webPaper)}
                </T>
                {t.anchor.by_paper[webPaper].map((id) => (
                  <LinkRow key={id} label={topic(id)?.title ?? id} href={{ pathname: '/topic/[id]', params: { id } }} />
                ))}
              </Box>
            ) : null}
            <Button style={{ marginTop: space.md }} label={`Learn ${t.anchor.title.toLowerCase()}`} onPress={() => router.push('/learn')} />
          </>
        )}
      </Section>

      <Section title="Tomorrow" hint="Get it ready this evening, while you revise. Learn opens on it tomorrow.">
        <Box tone={tmr.ready ? 'done' : 'soft'}>
          <LinkRow label={readyLine(tmr)} hint={tmr.ready ? 'Ready. Open to look ahead or add more' : 'Prepare it in the evening block'} href="/prepare" right={tmr.ready ? '✓' : undefined} />
        </Box>
      </Section>

      <Section title="Syllabus covered" hint="Every topic, by paper. Saffron is what today’s theme adds.">
        {covRows.map((r) => {
          const add = r.ids.filter((id) => todays.has(id) && cov[id]?.l == null).length;
          return (
            <View key={r.paper.id} style={{ marginBottom: 10 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="small" style={{ fontFamily: fonts.bodyBold, color: paperColor(p, r.paper.id) }}>
                  {paperShort(r.paper.id)}
                </T>
                <T v="small">
                  {r.linked} of {r.total}
                </T>
              </Row>
              <View style={{ flexDirection: 'row', height: 8, borderRadius: 8, backgroundColor: p.soft, overflow: 'hidden', marginTop: 3 }}>
                <View style={{ width: `${(r.linked / r.total) * 100}%`, backgroundColor: p.done }} />
                <View style={{ width: `${(add / r.total) * 100}%`, backgroundColor: p.sun }} />
              </View>
            </View>
          );
        })}
        <LinkRow label="Sunday gap sweep" hint="What the anchors haven't reached" href="/syllabus" />
        <LinkRow label="Library & notes" href="/library" />
        <LinkRow label="Syllabus map" href="/syllabus" />
      </Section>

      {profile.optionals.length > 1 && !profile.chosenOptional ? (
        <Section title="Lock in your Optional" hint={`By ${fmt(Date.parse(profile.lockIn), { day: 'numeric', month: 'short', year: 'numeric' })}, on mock scores, not mood.`}>
          <Box tone="soft">
            <Row style={{ justifyContent: 'space-between' }}>
              <View>
                <T v="num">{lockDays}</T>
                <T v="small">days to choose</T>
              </View>
              <Row>
                <Chip label="PSIR 75m/day" color={p.psir} />
                <Chip label="Statistics 75m/day" color={p.stat} />
              </Row>
            </Row>
          </Box>
        </Section>
      ) : null}

        </>
      )}

      <Why
        items={[
          ['The day as a clock', 'A picture of the day is grasped at a glance. The block you’re in glows saffron and finished blocks turn green (picture superiority, goal-gradient).'],
          ['One thing in the middle', 'The centre shows only what to do now, with Start and Done (Hick’s law, implementation intentions).'],
          ['Three counters that fill', 'Revise, quiz, news: small, finite goals (goal-gradient, Zeigarnik).'],
          ['Today’s theme as a web', 'One idea linked to every paper builds a connected picture (schema building, elaboration).'],
          ['Coverage bars and the Sunday sweep', 'Empty space on a bar is a gap you can see; a fixed weekly slot closes them.'],
          ['First week folded', 'For the first seven days only the next block shows; the rest is one tap away (cognitive load, Hick’s law).'],
          ['A gentle way out', '“Low on energy?” swaps the day for a 30-minute light day that still counts (what-the-hell effect, self-compassion).'],
        ]}
      />

      <Sheet open={listOpen} onClose={() => setListOpen(false)} title="Today as a list">
        {plan.map((x, j) => (
          <Row key={x.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: p.line }}>
            <T v="small" style={{ width: 48, fontFamily: fonts.head }}>
              {x.start}
            </T>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: done.includes(j) ? p.done : j === ni ? p.sun : { rec: p.rec, gs: p.gs, anc: p.bandBg, psir: p.psir, stat: p.stat }[x.kind] }} />
            <View style={{ flex: 1 }}>
              <T v="body" style={{ fontFamily: fonts.bodyBold }}>
                {x.what}
              </T>
              <T v="small">{x.detail}</T>
            </View>
            <Button small kind={done.includes(j) ? 'done' : 'quiet'} label="✓" accessibilityLabel={`Done: ${x.what}`} onPress={() => toggleDone(j)} />
          </Row>
        ))}
      </Sheet>
      <RemindersOffer />
    </Screen>
  );
}

function Counter({ n, label, onPress, doneWhenZero }: { n: number; label: string; onPress: () => void; doneWhenZero?: boolean }) {
  const p = usePalette();
  const finished = doneWhenZero && n === 0;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${n} ${label}`}
      style={({ pressed }) => ({ flex: 1, borderRadius: radius.md, padding: space.md, backgroundColor: finished ? p.doneSoft : p.soft, opacity: pressed ? 0.8 : 1 })}>
      <T v="num" color={finished ? p.done : p.ink}>
        {finished ? '✓' : n}
      </T>
      <T v="small" style={{ fontSize: 12.5 }}>
        {label}
      </T>
    </Pressable>
  );
}
