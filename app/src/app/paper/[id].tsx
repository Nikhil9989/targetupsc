import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Bar, Box, Button, Chip, LinkRow, Row, Screen, Section, T, Why } from '@/components/ui';
import { Tag } from '@/components/paper-role';
import { getCov } from '@/core/coverage';
import { useProfile } from '@/core/profile';
import { guide, GUIDES } from '@/content/exam-structure';
import { paper, paperShort, SECTIONS, topicsOf } from '@/content/syllabus';
import { useKV } from '@/data/kv';
import { fonts, paperColor, radius, space, usePalette } from '@/theme/tokens';

type Cov = Record<string, { l?: number | null; d?: number | null }>;

/** One exam paper: what it is, what it tests, how to prepare, and the syllabus topics that belong to it. */
export default function PaperPage() {
  const p = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [profile] = useProfile();
  const [cov] = useKV<Cov>('syl-cov', getCov());
  // PSIR1, STAT2... open the Optional page; any other syllabus paper id opens its own guide.
  const raw = String(id);
  const g = guide(raw) ?? (/^(PSIR|STAT)/.test(raw) ? guide('OPT') : undefined);
  if (!g) {
    return (
      <Screen back="The exam" title="Paper">
        <T v="body" style={{ marginTop: space.xl }}>
          No paper called {raw}.
        </T>
      </Screen>
    );
  }
  const name = g.id === 'LANG' ? `Paper A: ${profile.paperA}` : g.short;
  const own = g.id === 'OPT' ? g.feeds : g.feeds.slice(0, 1);
  const shared = g.id === 'OPT' ? [] : g.feeds.slice(1);
  const idx = GUIDES.indexOf(g);
  const next = GUIDES[idx + 1];

  return (
    <Screen back="The exam" title={g.stage}>
      <Row style={{ marginTop: space.lg, flexWrap: 'wrap' }}>
        <Tag role={g.role} />
        <T v="small">
          {g.marks} marks · {g.time}
          {g.pass ? ` · pass mark ${g.pass}` : ''}
        </T>
      </Row>
      <T v="h1" style={{ marginTop: space.sm }}>
        {name}
      </T>
      <T v="small">{g.format}</T>

      <Box tone="band" style={{ marginTop: space.lg }}>
        <T v="label" color="#c9d0ff">
          What it really is
        </T>
        <T v="h3" color="#fff" style={{ marginTop: 4 }}>
          {g.is}
        </T>
      </Box>

      <Section title="What it tests in you">
        <Row style={{ flexWrap: 'wrap' }}>
          {g.tests.map((t) => (
            <Chip key={t} label={t} />
          ))}
        </Row>
      </Section>

      <Section title="What it covers">
        {g.about.map((a) => (
          <Row key={a} style={{ alignItems: 'flex-start', marginBottom: 6 }}>
            <T v="body" color={p.band}>
              •
            </T>
            <T v="body" style={{ flex: 1 }}>
              {a}
            </T>
          </Row>
        ))}
      </Section>

      <Section title="How to prepare" hint="In this order.">
        {g.prepare.map((s, i) => (
          <Row key={s} style={{ alignItems: 'flex-start', marginBottom: space.sm }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: p.soft, alignItems: 'center', justifyContent: 'center' }}>
              <T v="small" style={{ fontFamily: fonts.head }} color={p.band}>
                {i + 1}
              </T>
            </View>
            <T v="body" style={{ flex: 1 }}>
              {s}
            </T>
          </Row>
        ))}
        <Box tone="amber" style={{ marginTop: space.sm }}>
          <T v="label" color={p.amber}>
            The trap
          </T>
          <T v="body" style={{ marginTop: 2 }}>
            {g.trap}
          </T>
        </Box>
        {g.practise?.length ? (
          <Row style={{ marginTop: space.md, flexWrap: 'wrap' }}>
            {g.practise.map((x, i) => (
              <Button key={x.label} small kind={i === 0 ? 'next' : 'ghost'} label={x.label} onPress={() => router.push(x.href)} />
            ))}
          </Row>
        ) : null}
      </Section>

      {own.length ? (
        <Section title="Its syllabus, topic by topic" hint="Tap a block to see its topics, then a topic to study it.">
          {g.id === 'OPT' ? (
            <T v="small" style={{ marginBottom: space.sm }}>
              {profile.chosenOptional ? `Chosen: ${profile.chosenOptional}.` : `Both in play until you lock one by ${profile.lockIn}.`}
            </T>
          ) : null}
          {own.map((pid) => (
            <PaperTopics key={pid} pid={pid} cov={cov} showName={own.length > 1} />
          ))}
        </Section>
      ) : null}

      {shared.length ? (
        <Section title="Also drawn from" hint={g.id === 'PRE' ? 'Most Prelims questions come from GS I-III topics. Study once, use twice.' : 'Nothing new to study: it uses what you learn for these papers.'}>
          {shared.map((pid) => {
            const ts = topicsOf(pid);
            const l = ts.filter((t) => cov[t.id]?.l != null).length;
            return <LinkRow key={pid} label={paperShort(pid)} hint={`${l} of ${ts.length} topics reached`} href={{ pathname: '/paper/[id]', params: { id: pid } }} />;
          })}
        </Section>
      ) : null}

      {next ? (
        <Row style={{ marginTop: space.xl }}>
          <Button kind="ghost" label={`Next paper: ${next.id === 'LANG' ? `Paper A: ${profile.paperA}` : next.short} ›`} onPress={() => router.replace({ pathname: '/paper/[id]', params: { id: next.id } })} />
        </Row>
      ) : null}

      <Why
        items={[
          ['"What it really is" first', 'One sentence of purpose before the detail gives every fact a place to go (advance organiser).'],
          ['Numbered steps', 'A short ordered list turns a big paper into the next thing to do (implementation intentions, chunking).'],
          ['The trap in amber', 'One known mistake, named before you make it, is easier to avoid (pre-mortem). Amber, not red, to warn without alarm.'],
          ['Topics folded by block', 'You open only the block you need (progressive disclosure, Hick’s law); the bar shows how close it is to done (goal-gradient).'],
        ]}
      />
    </Screen>
  );
}

function PaperTopics({ pid, cov, showName }: { pid: string; cov: Cov; showName: boolean }) {
  const p = usePalette();
  const secs = SECTIONS.filter((s) => s.paper === pid);
  const [open, setOpen] = useState<string | null>(secs.length === 1 ? secs[0].code : null);
  const pc = paperColor(p, pid);
  const all = topicsOf(pid);
  const reached = all.filter((t) => cov[t.id]?.l != null).length;
  return (
    <View style={{ marginBottom: space.lg }}>
      {showName ? (
        <T v="h3" color={pc}>
          {paper(pid)?.name ?? pid}
        </T>
      ) : null}
      <Row style={{ marginTop: 4, marginBottom: space.sm }}>
        <View style={{ flex: 1 }}>
          <Bar value={all.length ? reached / all.length : 0} color={pc} height={6} />
        </View>
        <T v="small">
          {reached}/{all.length}
        </T>
      </Row>
      {secs.map((s) => {
        const ts = all.filter((t) => t.section === s.code);
        const r = ts.filter((t) => cov[t.id]?.l != null).length;
        const isOpen = open === s.code;
        return (
          <View key={s.code} style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, marginBottom: 6 }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpen(isOpen ? null : s.code)} style={{ padding: space.md }}>
              <Row style={{ alignItems: 'flex-start' }}>
                <T v="body" style={{ flex: 1, fontFamily: fonts.bodyBold }}>
                  {s.heading}
                </T>
                <T v="small">
                  {r}/{ts.length} {isOpen ? '▾' : '▸'}
                </T>
              </Row>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3, marginTop: 6 }}>
                {ts.map((t) => (
                  <View key={t.id} style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: cov[t.id]?.d != null ? p.done : cov[t.id]?.l != null ? p.rec : p.soft }} />
                ))}
              </View>
            </Pressable>
            {isOpen ? (
              <View style={{ paddingHorizontal: space.md }}>
                {ts.map((t) => (
                  <LinkRow
                    key={t.id}
                    label={(cov[t.id]?.l != null ? '✓ ' : '') + t.title}
                    hint={t.id + (t.pyq === 'H' ? ' · asked most years' : '')}
                    href={{ pathname: '/topic/[id]', params: { id: t.id } }}
                  />
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
