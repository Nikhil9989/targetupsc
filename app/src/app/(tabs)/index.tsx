import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { BookHero } from '@/components/book-hero';
import { DebtRow, IfThenCard, PartnerCard, usePromises } from '@/components/discipline';
import { Orbit } from '@/components/orbit';
import { RemindersOffer } from '@/components/reminders';
import { Box, Button, LinkRow, Row, Screen, Sheet, T } from '@/components/ui';
import { READ_KEY } from '@/content/books';
import { PAPER_NAME, type Story } from '@/content/news';
import { materialCards, materialOn } from '@/content/reading';
import { getSync, parseLink, SYNC_KEY } from '@/content/studio';
import { hrefOf } from '@/core/block-nav';
import { markFull, yesterday } from '@/core/days';
import { getDeck, queue, DECK_KEY } from '@/core/deck';
import { PRELIMS } from '@/core/exam';
import { activeLock, FOCUS_KEY, lockWindows, nextLock, UNLOCK_UNTIL_KEY } from '@/core/focus';
import { useProfile } from '@/core/profile';
import { COMMIT_KEY, type Commit } from '@/core/progress';
import { dayPlan, today as todayInfo } from '@/core/schedule';
import { DAY, dkey, fmt, hm, now, nowMinutes, dayNo, isoDay, plural } from '@/core/time';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/**
 * Today: one unit to start, the block that is on, three counts. Everything else (the day ring, the news list,
 * commitments) opens as a sheet from a row that says its own state, so closed never means forgotten.
 */
export default function Today() {
  const p = usePalette();
  const [profile] = useProfile();
  const [tick, setTick] = useState(now());
  useEffect(() => {
    const id = setInterval(() => setTick(now()), 30000);
    return () => clearInterval(id);
  }, []);
  const t = useMemo(() => todayInfo(tick), [tick]);
  const [read] = useKV(READ_KEY, {}); // the day follows the book, so the plan is redrawn as units move on
  const plan = useMemo(() => dayPlan(t, profile, isoDay(tick)), [t, profile, tick, read]); // eslint-disable-line react-hooks/exhaustive-deps
  const [live] = useKV<Story[] | null>('ca-live-' + dkey(tick), null);
  const [done, setDone] = useKV<number[]>('hub-plan-' + dkey(tick), []);
  const [days] = useKV<Record<string, string>>('study-days', {});
  const yest = yesterday(tick, days as never);
  const [wb, setWb] = useKV<string>('hub-wb', '');
  const [commit] = useKV<Commit | null>(COMMIT_KEY, null);
  const [deck] = useKV(DECK_KEY, getDeck());
  const [qDone] = useKV<number>('hub-qday-' + dkey(tick), 0);
  const [caState] = useKV<{ read: string[] }>('hub-ca-' + dkey(tick), { read: [] });
  const [notesKV] = useKV('news-notes', {});
  const [studioSync] = useKV(SYNC_KEY, getSync());
  const mat = useMemo(() => materialOn(isoDay(tick)), [tick, notesKV]); // eslint-disable-line react-hooks/exhaustive-deps
  const matCards = useMemo(() => materialCards(mat, dayNo(tick), deck), [mat, deck, tick]);
  const [focusKV] = useKV<{ on?: boolean }>(FOCUS_KEY, {});
  const [unlockKV] = useKV<number>(UNLOCK_UNTIL_KEY, 0);
  const focusLine = useMemo(() => {
    if (!focusKV.on) return undefined;
    const ws = lockWindows(tick);
    const lk = activeLock(tick, ws);
    const hhmm = (ms: number) => fmt(ms, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    if (lk) return lk.kind === 'block' || lk.kind === 'round' ? `Locked for ${lk.label}: opens at ${hhmm(lk.end)}, or when you tick it done` : `Locked until ${hhmm(lk.end)}`;
    if (unlockKV > tick) return `Emergency unlock until ${hhmm(unlockKV)}`;
    const nx = nextLock(tick, ws);
    return nx ? `Next lock at ${hhmm(nx.start)}: ${nx.label}` : 'No lock ahead';
  }, [focusKV, unlockKV, tick, done, qDone, days]); // eslint-disable-line react-hooks/exhaustive-deps
  const toRead = (live ?? []).filter((x) => !caState.read.includes(x.id));
  const [sel, setSel] = useState(-1);
  const [sheet, show] = useState<'day' | 'news' | 'promises' | null>(null);
  const hide = () => show(null);

  const m = nowMinutes(tick);
  let ni = plan.findIndex((b, j) => !done.includes(j) && hm(b.end) > m);
  if (ni < 0) ni = plan.findIndex((_, j) => !done.includes(j));
  const i = sel >= 0 ? sel : ni;
  const b = i >= 0 ? plan[i] : null;
  const cur = ni >= 0 ? plan[ni] : null;
  const focus = commit && dayNo(tick) >= commit.week && dayNo(tick) < commit.week + 7 ? commit : null;
  const promise = usePromises(tick, focusLine);
  const due = queue(deck, dayNo(tick)).length;
  const daysToPre = Math.max(0, Math.floor((PRELIMS - tick) / DAY));

  const toggleDone = (j: number) => {
    if (!done.includes(j)) markFull();
    setDone(done.includes(j) ? done.filter((x) => x !== j) : [...done, j]);
  };
  return (
    <Screen>
      <Row style={{ marginTop: space.lg, justifyContent: 'space-between' }}>
        <T v="h2">{fmt(tick, { weekday: 'long', day: 'numeric', month: 'long' })}</T>
        <Row gap={space.lg}>
          <Pressable accessibilityRole="button" accessibilityLabel="Progress" onPress={() => router.push('/progress')} hitSlop={10}>
            <T v="note" color={p.band}>
              Progress
            </T>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/settings')} hitSlop={10}>
            <T v="h3" color={p.band}>
              ⚙
            </T>
          </Pressable>
        </Row>
      </Row>
      <T v="note">
        <T v="note" color={p.band} style={{ fontFamily: fonts.bodyBold }}>
          {daysToPre}
        </T>{' '}
        days to Prelims
      </T>
      {(yest === 'light' || yest === 'rest') && wb !== dkey(tick) ? (
        <Box tone="done" style={{ marginTop: space.lg }}>
          <T v="h3">Welcome back</T>
          <T v="body">{yest === 'light' ? 'Yesterday counted. ' : ''}Start with one block.</T>
          <Button small kind="quiet" label="Thanks" onPress={() => setWb(dkey(tick))} style={{ marginTop: space.sm, alignSelf: 'flex-start' }} />
        </Box>
      ) : null}

      <View style={{ marginTop: space.lg }}>
        <BookHero slides={false} />
      </View>

      {/* The day in one row: the block that is on now. The whole ring and list are one tap away. */}
      <Pressable
        onPress={() => show('day')}
        accessibilityRole="button"
        accessibilityLabel={`Your day, ${done.length} of ${plan.length} done`}
        style={({ pressed }) => ({ marginTop: space.md, backgroundColor: p.soft, borderRadius: radius.md, padding: space.lg, opacity: pressed ? 0.8 : 1 })}>
        <Row gap={space.md}>
          <View style={{ flex: 1 }}>
            <T v="note">{cur ? `${hm(cur.start) <= m ? 'Now' : 'Next'}, ${cur.start}–${cur.end}` : 'Day complete'}</T>
            <T v="h3" numberOfLines={1}>
              {cur ? cur.what : 'Rest well'}
            </T>
          </View>
          <T v="note">
            {done.length} of {plan.length} done
          </T>
          <T v="h3" color={p.mute}>
            ›
          </T>
        </Row>
      </Pressable>

      <Row style={{ marginTop: space.md, alignItems: 'stretch' }} gap={space.sm}>
        <Counter n={due} label="Cards to revise" onPress={() => router.push('/revise')} />
        <Counter n={Math.max(0, 5 - qDone)} label="Quiz questions" onPress={() => router.push('/round')} />
        <Counter n={live ? toRead.length : null} label="Current affairs" onPress={() => show('news')} />
      </Row>

      <View style={{ marginTop: space.md }}>
        <LinkRow label="Commitments" hint={promise.hint} right={promise.due} due onPress={() => show('promises')} />
      </View>
      <Pressable onPress={() => router.push('/light-day')} accessibilityRole="link" style={{ paddingVertical: space.md }}>
        <T v="note" color={p.band}>
          Make it a light day
        </T>
      </Pressable>
      {profile.why ? <T v="note">“{profile.why}”</T> : null}

      <Sheet open={sheet === 'day'} onClose={hide} title="Your day">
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
                <Button small label="Start" onPress={() => b.act && (hide(), router.push(hrefOf(b)))} />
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
                Rest well.
              </T>
            </>
          )}
        </Orbit>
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

      <Sheet open={sheet === 'news'} onClose={hide} title="Current affairs">
        {toRead.slice(0, 3).map((x) => (
          <LinkRow key={x.id} label={x.h} hint={x.papers.map((k) => PAPER_NAME[k] ?? k).join(', ')} href={{ pathname: '/news', params: { view: 'day' } }} />
        ))}
        {!toRead.length ? <LinkRow label="Today’s five" hint={live ? 'All read' : 'Not fetched yet'} href={{ pathname: '/news', params: { view: 'day' } }} /> : null}
        <LinkRow label="Indian Express" href={{ pathname: '/news', params: { view: 'ie' } }} />
        <LinkRow label="PIB and government sources" href={{ pathname: '/news', params: { view: 'govt' } }} />
        {mat.length || parseLink(studioSync.link) ? (
          <LinkRow label="Today’s material" hint={mat.length ? `From your lessons and channels, ${plural(matCards.length, 'card')}` : 'Nothing in yet'} right={mat.length ? String(mat.length) : undefined} href="/material" />
        ) : null}
        <LinkRow label="Revise the news" href={{ pathname: '/news', params: { view: 'revise' } }} />
      </Sheet>

      <Sheet open={sheet === 'promises'} onClose={hide} title="Commitments">
        <PartnerCard tick={tick} />
        <IfThenCard tick={tick} />
        {focus ? (
          <Pressable onPress={() => (hide(), router.push('/progress'))} accessibilityRole="link">
            <Box tone="soft" style={{ marginTop: space.md, padding: space.md }}>
              <T v="label">This week’s focus</T>
              <T v="h3">{focus.focus}</T>
              <T v="small">
                If {focus.ifThen[0]}, then {focus.ifThen[1]}.
              </T>
            </Box>
          </Pressable>
        ) : null}
        <DebtRow tick={tick} />
        <LinkRow label="Focus lock" hint={focusLine} right={focusKV.on ? 'On' : 'Off'} href="/focus" />
      </Sheet>
      <RemindersOffer />
    </Screen>
  );
}

/** One count that opens its work. `n` null: nothing fetched yet, so no number is claimed. */
function Counter({ n, label, onPress }: { n: number | null; label: string; onPress: () => void }) {
  const p = usePalette();
  const finished = n === 0;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={n == null ? label : `${n} ${label}`}
      style={({ pressed }) => ({ flex: 1, borderRadius: radius.md, padding: space.md, backgroundColor: finished ? p.doneSoft : p.soft, opacity: pressed ? 0.8 : 1 })}>
      <T v="num" color={finished ? p.done : p.ink}>
        {n == null ? '–' : finished ? '✓' : n}
      </T>
      <T v="small">{label}</T>
    </Pressable>
  );
}
