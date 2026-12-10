/**
 * Today's material: what Studio made on the PC from your sources (YouTube channels, websites, Indian Express
 * read in Chrome) for a day, revised here, anywhere. Notes and cards arrive with the Studio sync; this screen
 * groups them by day and runs the day's cards on the shared FSRS deck.
 *
 * Design: one clear next action (revise the day's cards) above the list; the sync state is always visible so
 * there is no doubt whether the day's material is all here; videos carry their key moments so a re-watch is a
 * 2-minute jump, not a 40-minute replay (retrieval first, re-exposure only where recall failed).
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Box, Button, Chip, Row, Screen, Section, Sheet, T } from '@/components/ui';
import { DECK_KEY, getDeck, rate, type Card } from '@/core/deck';
import { DAY, dayNo, fmt, isoDay, now, plural } from '@/core/time';
import { byCourse, cardsOf, materialCards, materialOn, repairLectureNames, type NewsNote } from '@/content/reading';
import { getSync, parseLink, syncStudio, SYNC_KEY } from '@/content/studio';
import { useKV } from '@/data/kv';
import { fonts, space, usePalette } from '@/theme/tokens';

const PAPER: Record<string, string> = { PRE: 'Prelims', GS1: 'GS I', GS2: 'GS II', GS3: 'GS III', GS4: 'GS IV', ESSAY: 'Essay', PSIR: 'PSIR', STAT: 'Statistics' };
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export default function Material() {
  const p = usePalette();
  useKV('news-notes', {});
  const [deck] = useKV<Card[]>(DECK_KEY, getDeck());
  const [sync] = useKV(SYNC_KEY, getSync());
  const [back, setBack] = useState(0); // days back from today
  const [run, setRun] = useState<{ cards: Card[]; i: number; show: boolean; ok: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const t0 = now();
  const iso = isoDay(t0 - back * DAY);
  useState(() => repairLectureNames()); // once per visit: old "Autodone" names, even before Studio answers
  const notes = useMemo(() => materialOn(iso), [iso, deck, sync]); // eslint-disable-line react-hooks/exhaustive-deps
  const cards = useMemo(() => materialCards(notes), [notes, deck]); // eslint-disable-line react-hooks/exhaustive-deps
  const due = cards.filter((c) => (c.due ?? 0) <= dayNo(t0)).length;
  const lectures = notes.filter((n) => n.kind === 'lecture');
  const videos = notes.filter((n) => n.kind === 'video');
  const reads = notes.filter((n) => n.kind !== 'video' && n.kind !== 'lecture');
  const linked = !!parseLink(sync.link);
  const ago = sync.at ? Math.round((t0 - sync.at) / 60_000) : -1;

  const syncNow = async () => {
    setBusy(true);
    setMsg('');
    try {
      const r = await syncStudio();
      setMsg(r.news ? `${plural(r.news, 'new note')} came in.` : 'Up to date.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };

  const days = Array.from({ length: 7 }, (_, k) => k);
  const dayLabel = (k: number) => (k === 0 ? 'Today' : k === 1 ? 'Yesterday' : fmt(t0 - k * DAY, { weekday: 'short', day: 'numeric' }));

  return (
    <Screen title="Today’s material" back="Back">
      <Row style={{ marginTop: space.lg, flexWrap: 'wrap' }}>
        {days.map((k) => (
          <Chip key={k} label={dayLabel(k)} selected={back === k} onPress={() => setBack(k)} />
        ))}
      </Row>

      <T v="h1" style={{ marginTop: space.sm }}>
        {back === 0 ? 'Today' : fmt(t0 - back * DAY, { weekday: 'long', day: 'numeric', month: 'long' })}
      </T>
      <T v="small">
        {notes.length ? [lectures.length ? plural(lectures.length, 'lecture') : '', videos.length ? plural(videos.length, 'video') : '', reads.length ? plural(reads.length, 'article') : '', plural(cards.length, 'card')].filter(Boolean).join(', ') : 'Nothing for this day yet'}
      </T>

      {cards.length ? (
        <Button
          kind={due ? 'next' : 'primary'}
          label={due ? `Revise ${plural(due, 'card')} due` : `Go over the day’s ${plural(cards.length, 'card')} again`}
          onPress={() => setRun({ cards: due ? cards.slice(0, due) : cards, i: 0, show: false, ok: 0 })}
          style={{ marginTop: space.md }}
        />
      ) : null}

      <Box tone="soft" style={{ marginTop: space.md, padding: space.md }}>
        {linked ? (
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="small" style={{ flex: 1 }}>
              {sync.err ? `Last sync failed: ${sync.err}` : ago < 0 ? 'Not synced yet.' : ago < 1 ? 'Synced with your PC just now.' : `Synced with your PC ${ago < 60 ? `${ago} min` : `${Math.round(ago / 60)} h`} ago.`}
              {msg ? ` ${msg}` : ''}
            </T>
            <Button small kind="ghost" label={busy ? 'Syncing…' : 'Sync now'} disabled={busy} onPress={syncNow} />
          </Row>
        ) : (
          <>
            <T v="small">Pair the app with Studio on your PC to get the material made from your YouTube channels and websites.</T>
            <Button small kind="ghost" label="Open Settings" onPress={() => router.push('/settings')} style={{ alignSelf: 'flex-start', marginTop: space.sm }} />
          </>
        )}
      </Box>

      {!notes.length && linked ? (
        <T v="small" style={{ marginTop: space.md }}>
          Lessons you capture on StudyIQ or SarkLabs and the sources you follow arrive here once Studio has made their notes on your PC. New notes come in each time the app opens.
        </T>
      ) : null}

      {lectures.length ? (
        <Section title="Lectures" hint="Lessons you watched, by course. Open one for its lecture map and cards.">
          {byCourse(lectures).map((g) => (
            <View key={g.site + g.course} style={{ marginTop: space.sm }}>
              <T v="label" color={p.band}>
                🎓 {g.site}
                {g.course ? `, ${g.course}` : ''}
              </T>
              {g.notes.map((n) => (
                <Row3 key={n.id} n={n} />
              ))}
            </View>
          ))}
        </Section>
      ) : null}

      {videos.length ? (
        <Section title="Videos" hint="From the channels you follow. Key moments open YouTube at that second.">
          {videos.map((n) => (
            <Row3 key={n.id} n={n} />
          ))}
        </Section>
      ) : null}

      {reads.length ? (
        <Section title="Articles" hint="Re-read through the mapping: news, concept, syllabus, question.">
          {reads.map((n) => (
            <Row3 key={n.id} n={n} />
          ))}
        </Section>
      ) : null}

      <View style={{ height: space.xl }} />

      <Sheet open={!!run} onClose={() => setRun(null)} title={run ? `${back === 0 ? 'Today' : dayLabel(back)}, revision` : undefined}>
        {run && run.i < run.cards.length ? (
          <>
            <T v="label">
              {run.i + 1} of {run.cards.length}, {run.cards[run.i].sj}
            </T>
            <T v="h3" style={{ marginTop: 4 }}>
              {run.cards[run.i].q}
            </T>
            {run.show ? (
              <>
                <Box tone="soft" style={{ marginTop: space.md }}>
                  <T v="body">{run.cards[run.i].a}</T>
                </Box>
                <Row style={{ marginTop: space.md }}>
                  {(
                    [
                      [0, 'Again', 'quiet'],
                      [1, 'Good', 'primary'],
                      [2, 'Easy', 'done'],
                    ] as const
                  ).map(([r, l, k]) => (
                    <View key={l} style={{ flex: 1 }}>
                      <Button
                        kind={k}
                        label={l}
                        onPress={() => {
                          rate(run.cards[run.i].id, r);
                          setRun({ ...run, i: run.i + 1, show: false, ok: run.ok + (r ? 1 : 0) });
                        }}
                      />
                    </View>
                  ))}
                </Row>
              </>
            ) : (
              <Button label="Show answer" onPress={() => setRun({ ...run, show: true })} style={{ marginTop: space.md }} />
            )}
          </>
        ) : run ? (
          <>
            <T v="h2">
              {run.ok} of {run.cards.length} recalled
            </T>
            <T v="body">Spaced repetition has set each card’s next date. Missed ones come back tomorrow; for those, the key moment or the note is one tap away above.</T>
            <Button label="Close" onPress={() => setRun(null)} style={{ marginTop: space.md }} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const KIND_ICON = { lecture: '🎓', video: '▶', article: '📰' } as const;

/** One item of the day: what it is, its size, how many of its cards are still due. Opens the full view. */
function Row3({ n }: { n: NewsNote }) {
  const p = usePalette();
  const [deck] = useKV<Card[]>(DECK_KEY, getDeck());
  const today = dayNo();
  const cs = cardsOf([n], deck);
  const due = cs.filter((c) => (c.due ?? today) <= today).length;
  const kind = n.kind ?? 'article';
  return (
    <Pressable onPress={() => router.push({ pathname: '/note/[id]', params: { id: n.id } })} accessibilityRole="link">
      <Box style={{ marginTop: space.sm, padding: space.md }}>
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            {kind !== 'lecture' ? (
              <T v="label">
                {KIND_ICON[kind]} {n.src.replace(/^YouTube · /, '')}
                {n.minutes ? `, ${n.minutes} min` : ''}
              </T>
            ) : null}
            <T v="h3">{n.title}</T>
            <T v="small" numberOfLines={2}>
              {kind === 'lecture'
                ? [n.minutes ? `${n.minutes} min` : '', n.moments?.length ? plural(n.moments.length, 'step') : '', n.map?.mapping[0] ? `${n.map.mapping[0].paper}, ${n.map.mapping[0].subject}` : ''].filter(Boolean).join(', ')
                : n.map?.gist ?? ''}
            </T>
          </View>
          {cs.length ? (
            <View style={{ alignItems: 'center', marginLeft: space.sm, minWidth: 44 }}>
              <T v="h2" color={due ? p.ink : p.mute}>
                {due || '✓'}
              </T>
              <T v="label">{due ? 'due' : 'done'}</T>
            </View>
          ) : null}
        </Row>
      </Box>
    </Pressable>
  );
}
