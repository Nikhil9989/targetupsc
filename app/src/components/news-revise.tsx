/**
 * News revision on the FSRS deck: today (every news card due), this month and this year (a test across
 * the period, weakest cards first). The notes stay one tap away so a story is re-read through its
 * syllabus mapping, not its headline.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { ArticleMapView } from '@/components/article-map';
import { Bar, Box, Button, Chip, Row, Section, Sheet, T } from '@/components/ui';
import { rate, type Card } from '@/core/deck';
import { fmt, isoDay, plural } from '@/core/time';
import { cardsOf, coverage, notesIn, reviewSet, watchUrl, type NewsNote, type Period } from '@/content/reading';
import { topic } from '@/content/syllabus';
import { useKV } from '@/data/kv';
import { fonts, space, usePalette } from '@/theme/tokens';

const PAPER: Record<string, string> = { PRE: 'Prelims', GS1: 'GS I', GS2: 'GS II', GS3: 'GS III', GS4: 'GS IV', ESSAY: 'Essay', PSIR: 'PSIR', STAT: 'Statistics' };
const NAME: Record<Period, string> = { day: 'Today', month: 'This month', year: 'This year' };

export function NewsRevise({ todayAnchor }: { todayAnchor?: string }) {
  const p = usePalette();
  useKV('news-notes', {});
  useKV('hub-deck', []);
  const [per, setPer] = useState<Period>('day');
  const [open, setOpen] = useState<NewsNote | null>(null);
  const [run, setRun] = useState<{ cards: Card[]; i: number; show: boolean; ok: number } | null>(null);
  const iso = isoDay();
  const notes = notesIn(per, iso);
  const cards = cardsOf(notes);
  const set = reviewSet(per, iso);
  const cov = coverage(notes);
  const mains = notes.flatMap((n) => (n.map?.mainsQuestions ?? []).map((q) => ({ ...q, from: n.title })));
  const label = per === 'day' ? fmt(Date.now(), { day: 'numeric', month: 'long' }) : per === 'month' ? fmt(Date.now(), { month: 'long', year: 'numeric' }) : iso.slice(0, 4);
  const topTopics = Object.entries(cov.byTopic)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const months = per === 'year' ? [...new Set(notes.map((n) => n.date.slice(0, 7)))].sort().reverse() : [];

  return (
    <View>
      <Row style={{ marginTop: space.lg }}>
        {(['day', 'month', 'year'] as Period[]).map((k) => (
          <Chip key={k} label={NAME[k]} selected={per === k} onPress={() => setPer(k)} />
        ))}
      </Row>
      <T v="h1" style={{ marginTop: space.sm }}>
        {label}
      </T>
      <T v="small">
        {notes.length} {notes.length === 1 ? 'story' : 'stories'}, {plural(cards.length, 'card')}
        {per === 'day' ? `, ${set.length} news cards due now` : ''}
      </T>

      <Button
        kind={set.length ? 'next' : 'quiet'}
        label={set.length ? (per === 'day' ? `Revise ${plural(set.length, 'due card')}` : `Test ${NAME[per].toLowerCase()}, ${plural(set.length, 'card')}`) : per === 'day' ? 'Nothing due, all caught up' : 'No cards yet for this period'}
        disabled={!set.length}
        onPress={() => setRun({ cards: set, i: 0, show: false, ok: 0 })}
        style={{ marginTop: space.md }}
      />

      {notes.length ? (
        <Section title="Where the news landed" hint={per === 'day' ? 'Today’s stories by paper.' : 'Papers and topics the news fed. Blank papers are where to read more.'}>
          <Row style={{ flexWrap: 'wrap' }}>
            {Object.keys(PAPER).map((k) => (
              <Chip key={k} label={`${PAPER[k]} (${cov.byPaper[k] ?? 0})`} color={cov.byPaper[k] ? p.band : p.mute} />
            ))}
          </Row>
          {per !== 'day' && topTopics.length ? (
            <View style={{ marginTop: space.sm }}>
              {topTopics.map(([t, n]) => (
                <Pressable key={t} onPress={() => router.push({ pathname: '/topic/[id]', params: { id: t } })} accessibilityRole="link">
                  <Row style={{ marginTop: 4 }}>
                    <T v="small" style={{ flex: 1 }} numberOfLines={1}>
                      {t}, {topic(t)?.title ?? ''}
                    </T>
                    <View style={{ width: 80 }}>
                      <Bar value={n / topTopics[0][1]} height={6} />
                    </View>
                    <T v="small" style={{ width: 24, textAlign: 'right' }}>
                      {n}
                    </T>
                  </Row>
                </Pressable>
              ))}
            </View>
          ) : null}
        </Section>
      ) : (
        <Box tone="soft" style={{ marginTop: space.lg }}>
          <T v="small">Nothing saved {per === 'day' ? 'today' : per === 'month' ? 'this month' : 'this year'} yet. Map an Indian Express article, make a card from today’s five, or let Studio make notes from your followed sources, and it lands here.</T>
        </Box>
      )}

      {per === 'year' && months.length ? (
        <Section title="Month by month">
          {months.map((m) => {
            const ns = notes.filter((n) => n.date.startsWith(m));
            return (
              <Row key={m} style={{ marginTop: 4, justifyContent: 'space-between' }}>
                <T v="body">{fmt(Date.parse(m + '-01T00:00:00Z'), { month: 'long' })}</T>
                <T v="small">
                  {ns.length} stories, {cardsOf(ns).length} cards
                </T>
              </Row>
            );
          })}
        </Section>
      ) : null}

      {notes.length ? (
        <Section title={per === 'day' ? 'Read today' : 'Stories'} hint="Re-read through the mapping: news, concept, syllabus, question.">
          {notes.slice(0, per === 'year' ? 30 : 60).map((n) => (
            <Pressable key={n.id} onPress={() => (n.map ? setOpen(n) : n.url ? router.push({ pathname: '/reader', params: { url: n.url, title: n.title } }) : null)} accessibilityRole="button">
              <Box style={{ marginTop: space.sm, padding: space.md }}>
                <T v="label">
                  {n.date}, {n.src}, {n.papers.map((k) => PAPER[k] ?? k).join(', ')}
                </T>
                <T v="h3">{n.title}</T>
                {n.map?.chain.find((c) => c.step === 'Syllabus') ? <T v="small">{n.map.chain.find((c) => c.step === 'Syllabus')!.text}</T> : null}
                {!n.map && n.topics.length ? <T v="small">{n.topics.map((t) => topic(t)?.title ?? t).join('; ')}</T> : null}
                {n.mine ? <T v="small">Your link: {n.mine}</T> : null}
              </Box>
            </Pressable>
          ))}
        </Section>
      ) : null}

      {per !== 'day' && mains.length ? (
        <Section title="Mains questions from the news" hint={`${plural(mains.length, 'question')}. Outline one a day in 3 minutes.`}>
          {mains.slice(0, 12).map((m, i) => (
            <T key={i} v="body" style={{ marginTop: 6 }}>
              <T v="body" style={{ fontFamily: fonts.bodyBold }}>
                {PAPER[m.paper.toUpperCase()] ?? m.paper}, {m.marks}m.{' '}
              </T>
              {m.q}
            </T>
          ))}
        </Section>
      ) : null}

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.title}>
        {open?.map ? (
          <>
            {open.url ? (
              <Button
                small
                kind="ghost"
                label={open.kind === 'video' ? 'Watch on YouTube' : 'Open the article'}
                onPress={() => (setOpen(null), open.kind === 'video' ? Linking.openURL(watchUrl(open.url!)) : router.push({ pathname: '/reader', params: { url: open.url!, title: open.title } }))}
                style={{ alignSelf: 'flex-start', marginBottom: space.sm }}
              />
            ) : null}
            <ArticleMapView map={open.map} todayAnchor={todayAnchor} kind={open.kind} />
          </>
        ) : null}
      </Sheet>

      <Sheet open={!!run} onClose={() => setRun(null)} title={run ? `${NAME[per]}, revision` : undefined}>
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
            <T v="body">Spaced repetition has set each card’s next date. The ones you missed come back tomorrow.</T>
            <Button label="Close" onPress={() => setRun(null)} style={{ marginTop: space.md }} />
          </>
        ) : null}
      </Sheet>
    </View>
  );
}
