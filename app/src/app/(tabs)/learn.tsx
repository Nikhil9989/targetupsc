import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { ThemeWeb } from '@/components/theme-web';
import { Box, Button, LinkRow, Row, Screen, Section, T } from '@/components/ui';
import { getCov, markLinked } from '@/core/coverage';
import { today } from '@/core/schedule';
import { anchor as anchorById, ncertChapter, paperShort, topic } from '@/content/syllabus';
import { useKV } from '@/data/kv';
import { paperColor, space, usePalette } from '@/theme/tokens';

/**
 * Learn tab. Phase 1: today's theme laid out (question, papers, topics, NCERT chapters) with coverage marking.
 * Phase 2 brings the full six-step module: Ask, Papers, NCERT, Explain (Claude-graded), Depth, Close.
 */
export default function Learn() {
  const p = usePalette();
  const params = useLocalSearchParams<{ anchor?: string }>();
  const t = today();
  const a = (params.anchor && anchorById(params.anchor)) || t.anchor;
  const [cov] = useKV('syl-cov', getCov());
  const linked = a.topics.filter((id) => cov[id]?.l != null).length;
  return (
    <Screen>
      <T v="label" style={{ marginTop: space.lg }}>
        {a.cluster} · {a.id}
      </T>
      <T v="h1">{a.title}</T>
      <Box tone="band" style={{ marginTop: space.md }}>
        <T v="label" color="#ffd2a8">
          The question
        </T>
        <T v="h2" color="#fff" style={{ marginTop: 4 }}>
          {a.question}
        </T>
      </Box>

      <Section title="Across the papers" hint="Tap a topic to open its page.">
        <ThemeWeb anchor={a} />
        {Object.entries(a.by_paper).map(([pp, ids]) => (
          <View key={pp} style={{ marginTop: space.md }}>
            <T v="label" color={paperColor(p, pp)}>
              {paperShort(pp)}
            </T>
            {ids.map((id) => (
              <LinkRow key={id} label={topic(id)?.title ?? id} hint={id + (cov[id]?.l != null ? ' · linked' : '')} href={{ pathname: '/topic/[id]', params: { id } }} />
            ))}
          </View>
        ))}
      </Section>

      <Section title="NCERT reread" hint="20 minutes before the main session.">
        {a.ncert_daily.map((ref) => {
          const n = ncertChapter(ref);
          return (
            <T key={ref} v="body" style={{ marginBottom: 6 }}>
              {n.chapter}
              <T v="small"> · {n.label}</T>
            </T>
          );
        })}
      </Section>

      <Section title="Close the theme" hint="Marks every topic of this theme as linked on your coverage map.">
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="small">
            {linked} of {a.topics.length} topics linked
          </T>
          <Button small label={linked === a.topics.length ? '✓ Linked' : 'Mark theme studied'} kind={linked === a.topics.length ? 'done' : 'primary'} onPress={() => markLinked(a.topics)} />
        </Row>
        <Box tone="soft" style={{ marginTop: space.lg }}>
          <T v="label">Coming in phase 2</T>
          <T v="small" style={{ marginTop: 4 }}>
            The full six-step module: guess first, the theme across every paper, NCERT fact cards, explain it in your own words with Claude marking your words, the 90-minute depth slot, and the close with a mind map, five cards and a timed answer.
          </T>
          <Button small kind="ghost" style={{ marginTop: space.sm, alignSelf: 'flex-start' }} label="Teach Me Better" onPress={() => router.push('/tutor')} />
        </Box>
      </Section>
      {t.anchor.id !== a.id ? <Button kind="ghost" style={{ marginTop: space.lg }} label="Back to today’s theme" onPress={() => router.setParams({ anchor: undefined })} /> : null}
    </Screen>
  );
}
