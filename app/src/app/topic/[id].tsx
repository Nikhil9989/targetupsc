import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Box, Button, Chip, LinkRow, Row, Screen, Section, T } from '@/components/ui';
import { getCov, markDepth, markLinked } from '@/core/coverage';
import { anchor, ncertChapter, paper, paperShort, RINGS, topic } from '@/content/syllabus';
import { sectionsForTopic } from '@/content/packs';
import { useKV } from '@/data/kv';
import { paperColor, space, usePalette } from '@/theme/tokens';

const PYQ = { H: 'Asked most years', M: 'Asked every few years', L: 'Rare' };

/** One hub per syllabus topic: what to read at each ring, where it links, and your lectures on it. */
export default function TopicPage() {
  const p = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = topic(String(id));
  const [cov] = useKV('syl-cov', getCov());
  useKV('tmb-packs', {});
  if (!t) {
    return (
      <Screen back="Back" title="Topic">
        <T v="body" style={{ marginTop: space.xl }}>
          No topic with ID {id}.
        </T>
      </Screen>
    );
  }
  const c = cov[t.id];
  const lectures = sectionsForTopic(t.id);
  const pc = paperColor(p, t.paper);
  return (
    <Screen back="Back" title={t.id}>
      <Row style={{ marginTop: space.lg, flexWrap: 'wrap' }}>
        <Chip label={paperShort(t.paper)} color={pc} selected />
        <Chip label={`PYQ: ${PYQ[t.pyq]}`} color={t.pyq === 'H' ? p.sun : p.mute} />
        {t.depth ? <Chip label="Needs a depth slot" color={p.band} /> : null}
      </Row>
      <T v="h1" style={{ marginTop: space.sm }}>
        {t.title}
      </T>
      <T v="small">{paper(t.paper)?.name}</T>

      <Box tone={c?.d ? 'done' : 'soft'} style={{ marginTop: space.lg }}>
        <T v="label">{c?.d ? 'Studied in depth' : c?.l ? 'Linked by a theme' : 'Not reached yet'}</T>
        <Row style={{ marginTop: space.sm }}>
          {!c?.l ? <Button small kind="ghost" label="Mark linked" onPress={() => markLinked([t.id])} /> : null}
          {!c?.d ? <Button small label="Mark studied in depth" onPress={() => markDepth(t.id)} /> : null}
        </Row>
      </Box>

      <Section title="Four rings" hint="Each pass goes one ring deeper. A ring opens at 70% of the one inside.">
        {RINGS.map((r) => (
          <View key={r.ring} style={{ marginBottom: space.md }}>
            <T v="h3" color={r.ring === t.entry_ring ? p.band : p.ink}>
              {r.ring}. {r.name}
              {r.ring === t.entry_ring ? ' · start here' : ''}
            </T>
            {(t.rings[String(r.ring)] ?? []).map((s) => (
              <T key={s} v="small">
                • {s}
              </T>
            ))}
            <T v="small" style={{ fontSize: 12.5, fontStyle: 'italic' }}>
              Done when: {r.done_when}
            </T>
          </View>
        ))}
      </Section>

      {t.ncert.length ? (
        <Section title="NCERT chapters">
          {t.ncert.map((ref) => {
            const n = ncertChapter(ref);
            return (
              <T key={ref} v="body" style={{ marginBottom: 4 }}>
                {n.chapter}
                <T v="small"> · {n.label}</T>
              </T>
            );
          })}
        </Section>
      ) : null}

      {t.anchors.length ? (
        <Section title="Themes that reach it">
          {t.anchors.map((a) => (
            <LinkRow key={a} label={anchor(a)?.title ?? a} hint={anchor(a)?.question} onPress={() => router.push({ pathname: '/learn', params: { anchor: a } })} />
          ))}
        </Section>
      ) : null}

      <Section title="From your lectures" hint="Sections TeachMeBetter Studio tagged with this topic.">
        {lectures.length ? (
          lectures.map(({ pack, section }) => (
            <Box key={pack.sourceId + section.id} style={{ marginBottom: space.sm }}>
              <T v="label">{pack.title}</T>
              <T v="h3">{section.title}</T>
              {section.summary ? <T v="small">{section.summary}</T> : null}
            </Box>
          ))
        ) : (
          <T v="small">Nothing yet. Lectures and PDFs you process in Studio show up here after a sync.</T>
        )}
      </Section>
    </Screen>
  );
}
