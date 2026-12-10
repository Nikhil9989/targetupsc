/**
 * One piece of the day's material, full screen: a lecture from a course site, a YouTube video or an article.
 *
 * Built for revision, not re-reading (retrieval practice first): the header says what it is in one line,
 * the one main action is "Recall its cards" with a progress bar (goal gradient), the lecture map shows the
 * shape of the lesson as a short timeline of moments (chunking: 5-15 labelled steps instead of a 50-minute
 * blob), and the full notes sit below, answer-first (drills and Mains angles before their answers).
 * Lectures with a Studio content pack also show its section notes, folded until opened (progressive
 * disclosure keeps the first screen light).
 *
 * A lecture or video with a concept tree shows the whole lesson as that tree instead of the short moment list:
 * the main concepts first, opened one level at a time (whole before parts), or all at once for a revision pass;
 * every node jumps to its minute in the video. Its coverage line says plainly whether every minute of teaching is
 * in the tree, and lists the minutes that are not, so nothing taught is left unseen.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { ArticleMapView } from '@/components/article-map';
import { Bullets, MindMap, TermTable } from '@/components/lesson-visuals';
import { Bar, Box, Button, Chip, Row, Screen, Section, Sheet, T } from '@/components/ui';
import { DECK_KEY, getDeck, rate, type Card } from '@/core/deck';
import { dayNo, fmt, plural } from '@/core/time';
import { getPacks, type Pack } from '@/content/packs';
import { topic } from '@/content/syllabus';
import { cardsOf, getNotes, watchUrl, type NewsNote } from '@/content/reading';
import { coverageLine, treeToMap } from '@/content/tree';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

const mmss = (t: number) => (t >= 3600 ? `${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}` : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`);
const KIND = { lecture: '🎓 Lecture', video: '▶ Video', article: '📰 Article' } as const;

export default function NoteScreen() {
  const p = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [notes] = useKV<Record<string, NewsNote>>('news-notes', getNotes());
  const [deck] = useKV<Card[]>(DECK_KEY, getDeck());
  const [packs] = useKV<Record<string, Pack>>('tmb-packs', getPacks());
  const [run, setRun] = useState<{ cards: Card[]; i: number; show: boolean; ok: number } | null>(null);
  const [openSec, setOpenSec] = useState<string | null>(null);
  const n = notes[String(id)];
  const today = dayNo();
  const cards = useMemo(() => (n ? cardsOf([n], deck) : []), [n, deck]);
  const tree = n?.tree;
  const treeMap = useMemo(() => (tree ? treeToMap(tree) : []), [tree]);
  if (!n) {
    return (
      <Screen title="Not found" back="Back">
        <T v="body" style={{ marginTop: space.lg }}>
          These notes are no longer on this phone. Studio may have deleted them.
        </T>
      </Screen>
    );
  }
  const kind = n.kind ?? 'article';
  const due = cards.filter((c) => (c.due ?? today) <= today);
  const learnt = cards.filter((c) => (c.reps ?? 0) > 0 && (c.due ?? today) > today).length;
  const pack = n.lectureId ? packs[n.lectureId] : undefined;
  const open = (t = 0) => {
    if (!n.url) return;
    if (kind === 'article') router.push({ pathname: '/reader', params: { url: n.url, title: n.title } });
    else Linking.openURL(watchUrl(n.url, t));
  };
  const where = [n.src.replace(/^YouTube · /, ''), n.course].filter(Boolean).join(', ');

  return (
    <Screen title={KIND[kind]} back="Back">
      <T v="label" style={{ marginTop: space.lg }}>
        {where}
        {n.minutes ? `, ${n.minutes} min` : ''}, {fmt(Date.parse(n.date + 'T12:00:00Z'), { weekday: 'short', day: 'numeric', month: 'short' })}
      </T>
      <T v="h1" style={{ marginTop: 2 }}>
        {n.title}
      </T>

      {cards.length ? (
        <Box tone="soft" style={{ marginTop: space.md }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
            <T v="h3">{due.length ? `${plural(due.length, 'card')} to recall` : 'All cards recalled for now'}</T>
            <T v="small">
              {learnt} of {cards.length} learnt
            </T>
          </Row>
          <View style={{ marginTop: 6 }}>
            <Bar value={cards.length ? learnt / cards.length : 0} height={6} />
          </View>
          <Button
            kind={due.length ? 'next' : 'quiet'}
            label={due.length ? 'Recall now' : `Go over all ${plural(cards.length, 'card')}`}
            onPress={() => setRun({ cards: due.length ? due : cards, i: 0, show: false, ok: 0 })}
            style={{ marginTop: space.md }}
          />
        </Box>
      ) : null}

      {tree && treeMap.length ? (
        <Section title="Concept tree" hint={`Everything ${kind === 'article' ? 'it covers' : 'taught'}, concept by concept. Recall each branch before you open it; tap a time to watch that part.`}>
          <Box tone={tree.coverage.gaps.length ? 'amber' : 'done'} style={{ marginBottom: space.md }}>
            <T v="body">{coverageLine(tree.coverage)}</T>
            {tree.coverage.gaps.map((g) => (
              <Pressable key={g.start} onPress={() => open(g.start)} accessibilityRole="link" style={{ paddingVertical: 4 }}>
                <Row style={{ alignItems: 'baseline' }}>
                  <T v="label" color={p.band} style={{ width: 92, fontFamily: fonts.bodyBold }}>
                    {mmss(g.start)}–{mmss(g.end)}
                  </T>
                  <T v="note" style={{ flex: 1 }}>
                    {g.detail}
                  </T>
                </Row>
              </Pressable>
            ))}
          </Box>
          <MindMap center={tree.root || n.title} nodes={treeMap} onTime={n.url ? (t) => open(t) : undefined} levels />
        </Section>
      ) : null}

      {n.moments?.length && !(tree && treeMap.length) ? (
        <Section title={kind === 'lecture' ? 'Lecture map' : 'Key moments'} hint={kind === 'video' ? 'Tap a moment to watch from there.' : kind === 'lecture' ? 'The lesson in steps. Say each one out loud before opening the notes.' : undefined}>
          <View style={{ borderLeftWidth: 2, borderLeftColor: p.line, marginLeft: 6, paddingLeft: space.md }}>
            {n.moments.map((m) => (
              <Pressable key={m.t} onPress={() => open(m.t)} accessibilityRole="link" style={{ paddingVertical: 6 }}>
                <View style={{ position: 'absolute', left: -space.md - 6, top: 15, width: 10, height: 10, borderRadius: 5, backgroundColor: p.band }} />
                <Row style={{ alignItems: 'baseline' }}>
                  <T v="label" color={p.band} style={{ width: 56, fontFamily: fonts.bodyBold }}>
                    {mmss(m.t)}
                  </T>
                  <T v="read" style={{ flex: 1 }}>
                    {m.label}
                  </T>
                </Row>
              </Pressable>
            ))}
          </View>
        </Section>
      ) : null}

      {n.map ? <ArticleMapView map={n.map} kind={kind} /> : null}

      {pack?.sections.length ? (
        <Section title="Full lecture notes" hint={`${plural(pack.sections.length, 'section')} from Studio. Tap one to open it.`}>
          {pack.sections.map((s) => {
            const on = openSec === s.id;
            const at = s.at && 'start' in s.at ? (s.at as { start: number }).start : undefined;
            return (
              <Pressable key={s.id} onPress={() => setOpenSec(on ? null : s.id)} accessibilityRole="button" accessibilityState={{ expanded: on }}>
                <Box style={{ marginTop: space.sm, padding: space.md, borderRadius: radius.md }}>
                  <Row style={{ alignItems: 'baseline' }}>
                    {at !== undefined ? (
                      <T v="label" color={p.band} style={{ width: 56 }}>
                        {mmss(at)}
                      </T>
                    ) : null}
                    <T v="h3" style={{ flex: 1 }}>
                      {s.title}
                    </T>
                    <T v="h3" color={p.mute} style={{ marginLeft: space.sm }}>
                      {on ? '−' : '+'}
                    </T>
                  </Row>
                  {on ? (
                    <View style={{ marginTop: space.sm }}>
                      {/* Summary first in reading size, then key ideas as separate chunks, then terms as a glossary table. */}
                      {s.summary ? <T v="read">{s.summary}</T> : null}
                      {(s.keyIdeas ?? []).length ? (
                        <View style={{ marginTop: space.md }}>
                          <T v="label" style={{ marginBottom: 4 }}>
                            Key ideas
                          </T>
                          <Bullets items={s.keyIdeas ?? []} gap={8} />
                        </View>
                      ) : null}
                      {(s.terms ?? []).length ? (
                        <View style={{ marginTop: space.md, padding: space.md, borderRadius: radius.sm, backgroundColor: p.bg }}>
                          <T v="label" style={{ marginBottom: 2 }}>
                            Terms
                          </T>
                          <TermTable terms={s.terms ?? []} />
                        </View>
                      ) : null}
                      <Row style={{ flexWrap: 'wrap', marginTop: space.md }}>
                        {s.topics.map((t) => (
                          <Chip key={t.id} label={(topic(t.id)?.title ?? t.id).split(':')[0]} color={p.mute} onPress={() => router.push({ pathname: '/topic/[id]', params: { id: t.id } })} />
                        ))}
                      </Row>
                    </View>
                  ) : null}
                </Box>
              </Pressable>
            );
          })}
        </Section>
      ) : null}

      {n.url ? (
        <Button kind="ghost" label={kind === 'article' ? 'Open the article' : kind === 'video' ? 'Watch on YouTube' : `Open on ${n.src}`} onPress={() => open()} style={{ marginTop: space.lg, alignSelf: 'flex-start' }} />
      ) : null}
      <View style={{ height: space.xl }} />

      <Sheet open={!!run} onClose={() => setRun(null)} title={run ? 'Recall' : undefined}>
        {run && run.i < run.cards.length ? (
          <>
            <T v="label">
              {run.i + 1} of {run.cards.length}
            </T>
            <View style={{ marginTop: 6 }}>
              <Bar value={run.i / run.cards.length} height={4} />
            </View>
            <T v="h3" style={{ marginTop: space.md }}>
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
            <T v="body">Each card now has its next date. The ones you missed come back tomorrow.</T>
            <Button label="Done" onPress={() => setRun(null)} style={{ marginTop: space.md }} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
