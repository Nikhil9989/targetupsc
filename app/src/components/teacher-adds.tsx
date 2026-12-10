/**
 * "Teacher adds": what a good teacher says on top of your notes. One line per point on the page, the rest in a sheet
 * (progressive disclosure). Your own notes are never changed; a point that builds on them quotes the claim first, so
 * you see the gap between what you had and what is true (prediction error; corrections of confident errors stick:
 * the hypercorrection effect). Every point names its source, and how old the research is, because a figure without a
 * date is not exam-safe.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Bullets } from '@/components/lesson-visuals';
import { Box, Button, Chip, Row, Sheet, T } from '@/components/ui';
import { addCard, deckPaperOfTopic, getDeck } from '@/core/deck';
import { isoDay } from '@/core/time';
import { KIND_LABEL, publisher, researchedAgo, type EnrichItem } from '@/content/enrich';
import { topic } from '@/content/syllabus';
import { fonts, space, usePalette } from '@/theme/tokens';

/** A teacher's layer card's deck id: one per theme and card, so adding twice does nothing. */
export const teacherCardId = (anchorId: string, cardId: string) => `te-${anchorId}-${cardId}`;

export function TeacherAdds({
  items,
  anchorId,
  themeTitle,
  researchedOn,
  unchecked = [],
  title = 'Teacher adds',
  color,
}: {
  items: EnrichItem[];
  anchorId: string;
  themeTitle: string;
  researchedOn: string;
  unchecked?: EnrichItem[];
  title?: string;
  color?: string;
}) {
  const p = usePalette();
  const [open, setOpen] = useState<EnrichItem | null>(null);
  const [showUnchecked, setShowUnchecked] = useState(false);
  if (!items.length && !unchecked.length) return null;
  return (
    <View style={{ marginTop: space.lg }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T v="h3" color={color ?? p.band}>
          {title}
        </T>
        <T v="label">{researchedAgo(researchedOn, isoDay())}</T>
      </Row>
      <T v="note" style={{ marginTop: 2 }}>
        Beyond your notes, each point checked against its source. Tap one to read it.
      </T>
      <View style={{ marginTop: space.sm }}>
        {items.map((i) => (
          <PointRow key={i.id} item={i} onPress={() => setOpen(i)} />
        ))}
      </View>
      {unchecked.length ? (
        <Pressable onPress={() => setShowUnchecked(true)} accessibilityRole="button" style={{ paddingVertical: 10 }}>
          <T v="note">
            {unchecked.length} more point{unchecked.length === 1 ? '' : 's'} could not be checked against a source. Read with care.
          </T>
        </Pressable>
      ) : null}

      <Sheet open={!!open} onClose={() => setOpen(null)}>
        {open ? <PointDetail item={open} anchorId={anchorId} themeTitle={themeTitle} researchedOn={researchedOn} /> : null}
      </Sheet>
      <Sheet open={showUnchecked} onClose={() => setShowUnchecked(false)} title="Not checked">
        <Box tone="amber">
          <T v="body">Studio found no source to back these. They are not facts yet: check them in a standard book before you use them in an answer.</T>
        </Box>
        {unchecked.map((i) => (
          <View key={i.id} style={{ marginTop: space.lg }}>
            <T v="label">{KIND_LABEL[i.kind]}</T>
            <T v="read" style={{ marginTop: 2 }}>
              {i.head}
            </T>
            {i.body.length ? (
              <View style={{ marginTop: 4 }}>
                <Bullets v="note" items={i.body} color={p.mute} />
              </View>
            ) : null}
          </View>
        ))}
      </Sheet>
    </View>
  );
}

function PointRow({ item, onPress }: { item: EnrichItem; onPress: () => void }) {
  const p = usePalette();
  const accent = item.kind === 'correction' ? p.amber : p.band;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${KIND_LABEL[item.kind]}: ${item.head}`}
      style={({ pressed }) => ({ flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: p.line, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 3, borderRadius: 2, backgroundColor: accent, marginRight: space.md }} />
      <View style={{ flex: 1 }}>
        <T v="label" color={accent}>
          {KIND_LABEL[item.kind]}
          {item.asOf ? `, ${item.asOf}` : ''}
        </T>
        <T v="read" style={{ marginTop: 2 }}>
          {item.head}
        </T>
      </View>
    </Pressable>
  );
}

function PointDetail({ item, anchorId, themeTitle, researchedOn }: { item: EnrichItem; anchorId: string; themeTitle: string; researchedOn: string }) {
  const p = usePalette();
  const accent = item.kind === 'correction' ? p.amber : p.band;
  const cardId = item.card ? teacherCardId(anchorId, item.card.id) : '';
  const [added, setAdded] = useState(() => !!cardId && getDeck().some((c) => c.id === cardId));
  return (
    <View>
      <T v="label" color={accent}>
        {KIND_LABEL[item.kind]}
      </T>
      <T v="h2" style={{ marginTop: 4 }}>
        {item.head}
      </T>

      {item.claim ? (
        <View style={{ marginTop: space.lg, borderLeftWidth: 3, borderLeftColor: p.line, paddingLeft: space.md }}>
          <T v="label">Your notes say</T>
          <T v="read" color={p.mute} style={{ marginTop: 2 }}>
            “{item.claim.text}”
          </T>
        </View>
      ) : null}

      {item.body.length ? (
        <View style={{ marginTop: space.lg }}>
          {item.claim ? <T v="label" style={{ marginBottom: 4 }}>{item.kind === 'correction' ? 'Now' : 'And actually'}</T> : null}
          <Bullets items={item.body} color={accent} gap={8} />
        </View>
      ) : null}

      {item.timeline.length ? (
        <View style={{ marginTop: space.lg }}>
          {item.timeline.map((s, i) => (
            <Row key={i} style={{ alignItems: 'flex-start', paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: p.line }} gap={space.md}>
              <T v="h3" style={{ width: 64, fontVariant: ['tabular-nums'] }} color={accent}>
                {s.when}
              </T>
              <T v="read" style={{ flex: 1 }}>
                {s.what}
              </T>
            </Row>
          ))}
        </View>
      ) : null}

      {item.links.length ? (
        <Row style={{ flexWrap: 'wrap', marginTop: space.lg }}>
          {item.links.map((id) => (
            <Chip key={id} label={topic(id)?.title ?? id} onPress={() => router.push({ pathname: '/topic/[id]', params: { id } })} />
          ))}
        </Row>
      ) : null}

      {item.why ? (
        <Box tone="soft" style={{ marginTop: space.lg }}>
          <T v="label">Why it matters in the exam</T>
          <T v="body" style={{ marginTop: 2 }}>
            {item.why}
          </T>
        </Box>
      ) : null}

      {item.sources.length ? (
        <View style={{ marginTop: space.lg }}>
          <T v="label">
            Source{item.sources.length > 1 ? 's' : ''}
            {item.asOf ? `, figures as of ${item.asOf}` : ''}, {researchedAgo(researchedOn, isoDay())}
          </T>
          {item.sources.map((s) => (
            <Pressable key={s.url} onPress={() => Linking.openURL(s.url)} accessibilityRole="link" style={{ paddingVertical: 8 }}>
              <T v="body" style={{ fontFamily: fonts.bodyBold }} color={p.band}>
                {publisher(s)}
              </T>
              <T v="note" numberOfLines={2}>
                {s.title}
              </T>
            </Pressable>
          ))}
        </View>
      ) : null}

      {item.card ? (
        <Button
          small
          kind={added ? 'done' : 'primary'}
          disabled={added}
          style={{ marginTop: space.lg, alignSelf: 'flex-start' }}
          label={added ? 'In revision' : 'Add to revision'}
          onPress={() => {
            addCard({ id: cardId, q: item.card!.q, a: item.card!.a, src: 'theme', paper: deckPaperOfTopic(item.topicIds[0]), sj: 'Teacher adds, ' + themeTitle, topics: item.topicIds });
            setAdded(true);
          }}
        />
      ) : null}
    </View>
  );
}
