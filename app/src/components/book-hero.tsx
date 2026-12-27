import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { DeckRow } from '@/components/slides';
import { Button, Row, T } from '@/components/ui';
import { GROUPS, READ_KEY, sectionsIn, type ReadState } from '@/content/books';
import { useDecks } from '@/content/decks';
import { LAST_KEY, nextGroup, nextStep, PATH } from '@/core/book-plan';
import { minutesOf, PLACE_KEY, startLine, type Place } from '@/core/listen';
import { useKV } from '@/data/kv';
import { canListen, isLive, listenTo, useNow } from '@/data/narrator';
import { radius, space, usePalette } from '@/theme/tokens';

/**
 * The next thing to study, from the book: one cover, one saffron button. The four bars are the unit's four steps,
 * so the end of the unit is always in sight (goal-gradient); the button names the step it opens (implementation
 * intention). Same cover on Today, Learn and the book page, so "where was I?" has one answer everywhere.
 */
export function BookHero({ subject, slides = true }: { subject?: string; /** The unit's slide decks under the cover. Today leaves them to the unit page. */ slides?: boolean }) {
  const p = usePalette();
  const [read] = useKV<ReadState>(READ_KEY, {});
  const [last] = useKV<string | null>(LAST_KEY, null);
  const [heard] = useKV<Place | null>(PLACE_KEY, null);
  const now = useNow();
  const decks = useDecks();
  const s = nextStep(read, last);
  if (!s || (subject && s.subject.id !== subject)) return null;
  const u = s.unit;
  const g = nextGroup(u, read);
  const started = (read[u.id]?.length ?? 0) > 0;
  const soft = '#c9d0ff';
  return (
    <View>
      <View style={{ backgroundColor: p.bandBg, borderRadius: radius.lg, padding: space.xl }}>
        <T v="note" color={soft}>
          {s.subject.title}, chapter {s.chapter}: {s.chapterTitle}
        </T>
        <T v="h1" color={p.onBand} style={{ marginTop: 6 }}>
          {u.title}
        </T>
        <Row gap={6} style={{ marginTop: space.lg }}>
          {GROUPS.map((x) => {
            const parts = sectionsIn(u, x.id);
            const done = parts.filter((q) => read[u.id]?.includes(q.id)).length;
            return (
              <View key={x.id} style={{ flex: 1 }} accessibilityLabel={`${x.title}: ${done} of ${parts.length} parts done`}>
                <View style={{ height: 6, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' }}>
                  <View style={{ width: `${(done / parts.length) * 100}%`, height: 6, backgroundColor: p.sun }} />
                </View>
                <T v="label" color={x.id === g ? p.onBand : soft} style={{ marginTop: 6 }}>
                  {x.id === 'test' ? 'Test' : x.title}
                </T>
              </View>
            );
          })}
        </Row>
        <Button
          kind="next"
          style={{ marginTop: space.lg }}
          label={started ? `Continue: ${GROUPS.find((x) => x.id === g)!.title}` : 'Start this unit'}
          onPress={() => router.push({ pathname: '/unit/[id]', params: { id: u.id, g } })}
        />
        {/* The same unit as a conversation: easier to begin than a page, because the teacher speaks first. */}
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/talk', params: { unit: u.id } })} style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', marginTop: space.xs, opacity: pressed ? 0.7 : 1 })}>
          <T v="h3" color={p.onBand} style={{ textAlign: 'center' }}>
            Talk it through with your teacher
          </T>
        </Pressable>
        {canListen() ? (
          // The same unit for the ears: a commute or a walk still moves the book on. Quiet, so the saffron button stays the one next step.
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              listenTo(u.id);
              router.push({ pathname: '/listen', params: { unit: u.id } });
            }}
            style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
            <T v="h3" color={p.onBand} style={{ textAlign: 'center' }}>
              {isLive(now) && now.unit === u.id ? 'Listening: open the player' : startLine(u.id, heard) ? 'Carry on listening' : `Listen instead, ${minutesOf(u)} min`}
            </T>
          </Pressable>
        ) : null}
        <T v="note" color={soft} style={{ textAlign: 'center' }}>
          Unit {PATH.indexOf(s) + 1} of {PATH.length}
        </T>
      </View>
      {decks
        .filter((d) => slides && d.unit === u.id)
        .map((d) => (
          <DeckRow key={d.id} d={d} />
        ))}
    </View>
  );
}
