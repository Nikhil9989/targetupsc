import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Box, Chip, LinkRow, Row, Screen, Section, T, Why } from '@/components/ui';
import { coverageByPaper, getCov } from '@/core/coverage';
import { sweepRank } from '@/core/radar';
import { useProfile } from '@/core/profile';
import { today } from '@/core/schedule';
import { ANCHORS, DEPTH_QUEUE, paperShort, sectionsOf, topic } from '@/content/syllabus';
import { useKV } from '@/data/kv';
import { paperColor, space, usePalette } from '@/theme/tokens';

/** Every topic as a square; anchors light up the papers they reach; empty squares are the gaps. */
export default function SyllabusMap() {
  const p = usePalette();
  const params = useLocalSearchParams<{ paper?: string; section?: string }>();
  const [open, setOpen] = useState<string | null>(params.paper && params.section ? `${params.paper}.${params.section}` : null);
  const [profile] = useProfile();
  const [cov] = useKV('syl-cov', getCov());
  const t = today();
  const todays = new Set(t.anchor.topics);
  const rows = coverageByPaper(cov, profile.optionals);
  const total = rows.reduce((s, r) => s + r.total, 0);
  const linked = rows.reduce((s, r) => s + r.linked, 0);
  const deep = rows.reduce((s, r) => s + r.deep, 0);
  const [cluster, setCluster] = useState<string | null>(null);
  const clusters = [...new Set(ANCHORS.map((a) => a.cluster))];

  return (
    <Screen back="Back" title="Syllabus map">
      <Row style={{ marginTop: space.lg, justifyContent: 'space-between' }}>
        <View>
          <T v="num">
            {linked}/{total}
          </T>
          <T v="small">topics reached</T>
        </View>
        <View>
          <T v="num">{deep}</T>
          <T v="small">studied in depth</T>
        </View>
        <View>
          <T v="num">{total - linked}</T>
          <T v="small">gaps left</T>
        </View>
      </Row>
      <Row style={{ marginTop: space.md }} gap={space.md}>
        <Key c={p.done} l="In depth" />
        <Key c={p.rec} l="Linked" />
        <Key c={p.sun} l="Today" />
        <Key c={p.soft} l="Not yet" />
      </Row>

      {rows.map((r) => (
        <View key={r.paper.id} style={{ marginTop: space.lg }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Pressable accessibilityRole="link" accessibilityLabel={`${paperShort(r.paper.id)}: what the paper is`} onPress={() => router.push({ pathname: '/paper/[id]', params: { id: r.paper.id } })} hitSlop={6}>
              <T v="h3" color={paperColor(p, r.paper.id)}>
                {paperShort(r.paper.id)} ›
              </T>
            </Pressable>
            <T v="small">
              {r.linked} of {r.total}
            </T>
          </Row>
          {sectionsOf(r.paper.id).map((sec) => {
            const ids = r.ids.filter((id) => id.split('.')[1] === sec.code);
            if (!ids.length) return null;
            const key = `${r.paper.id}.${sec.code}`;
            const isOpen = open === key;
            const reached = ids.filter((id) => cov[id]?.l != null).length;
            return (
              <View key={key} style={{ marginTop: space.sm }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isOpen }}
                  accessibilityLabel={`${sec.heading}, ${reached} of ${ids.length} reached`}
                  onPress={() => setOpen(isOpen ? null : key)}
                  hitSlop={4}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T v="body" numberOfLines={isOpen ? undefined : 1} style={{ flexShrink: 1, fontSize: 14.5 }}>
                      {sec.heading}
                    </T>
                    <T v="small" style={{ flexShrink: 0, marginLeft: space.sm }}>
                      {reached} of {ids.length}
                    </T>
                  </Row>
                </Pressable>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                  {ids.map((id) => {
                    const c = cov[id];
                    const bg = c?.d != null ? p.done : todays.has(id) ? p.sun : c?.l != null ? p.rec : p.soft;
                    return (
                      <Pressable key={id} onPress={() => router.push({ pathname: '/topic/[id]', params: { id } })} accessibilityRole="link" accessibilityLabel={`${id} ${topic(id)?.title}`} hitSlop={2}>
                        <View style={{ width: 18, height: 18, borderRadius: 4, backgroundColor: bg, borderWidth: topic(id)?.depth ? 1.5 : 0, borderColor: p.band }} />
                      </Pressable>
                    );
                  })}
                </View>
                {isOpen ? (
                  <View style={{ marginTop: space.xs }}>
                    {ids.map((id) => (
                      <LinkRow
                        key={id}
                        label={topic(id)?.title ?? id}
                        hint={cov[id]?.d != null ? 'Studied in depth' : todays.has(id) ? "In today's theme" : cov[id]?.l != null ? 'Linked by a theme' : 'Not reached yet'}
                        href={{ pathname: '/topic/[id]', params: { id } }}
                      />
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
      <T v="small" style={{ marginTop: space.sm }}>
        A blue outline means the topic also needs a depth slot.
      </T>

      <Section title="Sunday gap sweep" hint="Topics your sources cover least (none at all, then thin), ones no theme reached first.">
        <LinkRow label="Gap radar" hint="Every topic: covered, thin, or no source yet" href="/radar" />
        {sweepRank(cov).map((id) => (
          <LinkRow key={id} label={topic(id)?.title ?? id} hint={`${paperShort(id.split('.')[0])}, ${id}`} href={{ pathname: '/topic/[id]', params: { id } }} />
        ))}
      </Section>

      <Section title="Depth queue" hint="Dense topics that need their own 90 minutes.">
        {DEPTH_QUEUE.filter((id) => cov[id]?.d == null)
          .slice(0, 8)
          .map((id) => (
            <LinkRow key={id} label={topic(id)?.title ?? id} hint={paperShort(id.split('.')[0])} href={{ pathname: '/topic/[id]', params: { id } }} />
          ))}
      </Section>

      <Section title="71 anchor themes" hint="Tap a cluster, then a theme to study it.">
        <Row style={{ flexWrap: 'wrap' }}>
          {clusters.map((c) => (
            <Chip key={c} label={c} selected={cluster === c} onPress={() => setCluster(cluster === c ? null : c)} />
          ))}
        </Row>
        {cluster ? (
          <Box style={{ marginTop: space.sm }}>
            {ANCHORS.filter((a) => a.cluster === cluster).map((a) => {
              const done = a.topics.every((id) => cov[id]?.l != null);
              return <LinkRow key={a.id} label={(done ? '✓ ' : '') + a.title} hint={a.question} onPress={() => router.push({ pathname: '/learn', params: { anchor: a.id } })} />;
            })}
          </Box>
        ) : null}
      </Section>

      <Why
        items={[
          ['Topics grouped by section', 'Thirty-seven named groups are easier to hold than 314 squares; tap one to list its topics (chunking, hierarchy before network).'],
          ['Every topic a square', 'Empty space is a gap you can see, which pulls you to close it (Zeigarnik effect, visible progress).'],
          ['Anchors light up several papers at once', 'One theme reaches many papers: concentric learning made visible (schema building).'],
          ['A fixed weekly sweep', 'Gaps between anchors close on a schedule, so nothing is left unturned (closure).'],
        ]}
      />
    </Screen>
  );
}

function Key({ c, l }: { c: string; l: string }) {
  return (
    <Row gap={5}>
      <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: c }} />
      <T v="small" style={{ fontSize: 12.5 }}>
        {l}
      </T>
    </Row>
  );
}
