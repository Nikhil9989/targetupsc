import { router } from 'expo-router';
import { View } from 'react-native';

import { Bar, Box, Button, Row, T } from '@/components/ui';
import type { Fix, Gap } from '@/core/gaps';
import { save } from '@/data/kv';
import { space, usePalette } from '@/theme/tokens';

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** One tap from a gap to its fix: a drill, Teach Me Better, the topic page, or an answer with the weak row in focus. */
export function runFix(f: Fix) {
  if (f.k === 'drill') router.push({ pathname: '/round', params: { kind: 'drill', label: f.label, ...(f.topics?.length ? { topics: f.topics.join(',') } : {}), ...(f.ty ? { ty: f.ty } : {}) } });
  else if (f.k === 'tutor') router.push({ pathname: '/tutor', params: { topic: f.topic, from: 'review' } });
  else if (f.k === 'topic') router.push({ pathname: '/topic/[id]', params: { id: f.id } });
  else if (f.k === 'answer') {
    save('aw-focus', f.focus);
    router.push({ pathname: '/answer', params: { q: f.q } });
  }
}
const fixLabel = (f: Fix) => (f.k === 'drill' ? f.label : f.k === 'tutor' ? 'Teach me' : f.k === 'topic' ? 'Read' : f.k === 'answer' ? 'Write one' : '');

export function GapCard({ g }: { g: Gap }) {
  const p = usePalette();
  const tip = g.fixes.find((f): f is Extract<Fix, { k: 'tip' }> => f.k === 'tip');
  return (
    <Box tone={g.early ? undefined : 'amber'} style={{ marginBottom: space.sm }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <T v="h3" style={{ flex: 1 }}>
          {g.label}
        </T>
        <T v="label" color={g.early ? p.mute : p.amber}>
          {g.early ? 'Early signal' : g.area === 'pre' ? 'Prelims' : 'Mains'}
        </T>
      </Row>
      <T v="small">{g.why}</T>
      <View style={{ marginTop: 6 }}>
        <Bar value={g.score} color={p.amber} />
        <View style={{ position: 'absolute', left: `${Math.min(99, g.base * 100)}%`, top: -3, width: 2, height: 14, backgroundColor: p.ink }} accessibilityLabel={`Your average ${pct(g.base)}`} />
      </View>
      {tip ? (
        <T v="small" style={{ marginTop: 6 }}>
          {tip.text}
        </T>
      ) : null}
      <Row style={{ marginTop: space.sm, flexWrap: 'wrap' }}>
        {g.fixes
          .filter((f) => f.k !== 'tip')
          .slice(0, 3)
          .map((f, k) => (
            <Button key={k} small kind={k === 0 ? 'next' : 'quiet'} label={fixLabel(f)} accessibilityLabel={`${fixLabel(f)}: ${g.label}`} onPress={() => runFix(f)} />
          ))}
      </Row>
    </Box>
  );
}

