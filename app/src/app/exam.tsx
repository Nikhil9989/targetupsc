import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Bar, Box, Button, Row, Screen, Section, T, Why } from '@/components/ui';
import { getCov } from '@/core/coverage';
import { useProfile } from '@/core/profile';
import { feedCoverage, ROLE_LABEL, roleColor, Tag } from '@/components/paper-role';
import { CHECKS, FUNNEL, GUIDES, NOTICE, NOTICE_URL, TOTALS, type Role } from '@/content/exam-structure';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/** Screen after the countdown: the whole exam as 3 stages, which papers only gate you and which decide the rank. */
export default function ExamStructure() {
  const p = usePalette();
  const [profile] = useProfile();
  const [cov] = useKV('syl-cov', getCov());
  const [answers, setAnswers] = useKV<Record<number, number>>('exam-check', {});
  const right = CHECKS.filter((c, i) => answers[i] === c.answer).length;
  const stages = ['Prelims', 'Mains', 'Interview'] as const;

  return (
    <Screen back="Countdown" title="The exam">
      <View style={{ marginTop: space.lg, backgroundColor: p.bandBg, borderRadius: radius.lg, padding: space.xl }}>
        <T v="label" color="#c9d0ff">
          {profile.target}, paper by paper
        </T>
        <Row style={{ marginTop: space.md, justifyContent: 'space-between' }}>
          {[
            ['3', 'stages'],
            ['11', 'papers'],
            ['1', 'rank'],
          ].map(([n, l]) => (
            <View key={l} style={{ alignItems: 'center', flex: 1 }}>
              <T v="hero" color="#fff" style={{ fontSize: 44, lineHeight: 48 }}>
                {n}
              </T>
              <T v="h3" color="#c9d0ff">
                {l}
              </T>
            </View>
          ))}
        </Row>
        <T v="body" color="#fff" style={{ textAlign: 'center', marginTop: space.md }}>
          Your rank is out of <T style={{ fontFamily: fonts.headHeavy, color: '#ffd2a8' }}>{TOTALS.final.toLocaleString('en-IN')}</T>: Mains written {TOTALS.written.toLocaleString('en-IN')} + interview {TOTALS.interview}.
        </T>
      </View>

      <Section title="The funnel" hint="Approximate numbers from recent cycles. Each stage is its own exam.">
        {FUNNEL.map((f, i) => (
          <View key={f.stage} style={{ alignSelf: 'center', width: `${100 - i * 18}%`, backgroundColor: i === FUNNEL.length - 1 ? p.done : p.soft, borderRadius: radius.sm, paddingVertical: 8, marginBottom: 4 }}>
            <T v="h3" style={{ textAlign: 'center' }} color={i === FUNNEL.length - 1 ? '#fff' : p.ink}>
              {f.n}
            </T>
            <T v="small" style={{ textAlign: 'center' }} color={i === FUNNEL.length - 1 ? '#fff' : p.mute}>
              {f.stage}
            </T>
          </View>
        ))}
      </Section>

      <Section title="Where the 2,025 marks are" hint="Only these decide your rank. GS is more than half.">
        <View style={{ flexDirection: 'row', height: 30, borderRadius: radius.sm, overflow: 'hidden' }} accessibilityLabel="Essay 250, GS 1000, Optional 500, Interview 275">
          {[
            [250, p.essay],
            [1000, p.gs],
            [500, p.psir],
            [275, p.sun],
          ].map(([m, c]) => (
            <View key={c as string} style={{ flex: m as number, backgroundColor: c as string }} />
          ))}
        </View>
        <Row style={{ marginTop: space.sm, flexWrap: 'wrap' }} gap={space.md}>
          <Key c={p.essay} l="Essay 250" />
          <Key c={p.gs} l="GS I-IV 1,000" />
          <Key c={p.psir} l="Optional 500" />
          <Key c={p.sun} l="Interview 275" />
        </Row>
        <Box tone="soft" style={{ marginTop: space.md }}>
          <T v="small">
            <T v="small" style={{ fontFamily: fonts.bodyBold, color: p.ink }}>
              Not in the rank:
            </T>{' '}
            Prelims (400) only lets you into Mains. CSAT, Paper A ({profile.paperA}) and Paper B (English) are pass-or-fail gates.
          </T>
        </Box>
      </Section>

      <Section title="Three kinds of paper" hint="Know which game each paper is.">
        {(['gate', 'screen', 'rank'] as Role[]).map((r) => (
          <Row key={r} style={{ marginBottom: 6, alignItems: 'flex-start' }}>
            <Tag role={r} />
            <T v="small" style={{ flex: 1 }}>
              {r === 'gate' ? 'Clear the pass mark, then forget it. Extra marks are wasted.' : r === 'screen' ? 'Must beat the cut-off to go on; the score is then dropped.' : 'Every mark here moves your final rank.'}
            </T>
          </Row>
        ))}
      </Section>

      {stages.map((st, si) => (
        <Section key={st} title={`${si + 1}. ${st}`} hint={st === 'Prelims' ? 'May 2028 (estimate). One day, two papers.' : st === 'Mains' ? 'Aug 2028 (estimate). Nine papers over about a week.' : 'Dec 2028 to Feb 2029 (estimate).'}>
          {GUIDES.filter((g) => g.stage === st).map((g) => {
            const c = feedCoverage(g, cov, profile.optionals);
            return (
              <Pressable
                key={g.id}
                accessibilityRole="link"
                accessibilityLabel={`${g.short}, ${g.marks} marks, ${ROLE_LABEL[g.role]}`}
                onPress={() => router.push({ pathname: '/paper/[id]', params: { id: g.id } })}
                style={({ pressed }) => ({ borderWidth: 1, borderColor: p.line, borderLeftWidth: 4, borderLeftColor: roleColor(p, g.role), borderRadius: radius.md, padding: space.md, marginBottom: space.sm, opacity: pressed ? 0.7 : 1 })}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="h3" style={{ flex: 1 }}>
                    {g.id === 'LANG' ? `Paper A: ${profile.paperA}` : g.short}
                  </T>
                  <T v="num" style={{ fontSize: 18 }}>
                    {g.marks}
                  </T>
                </Row>
                <Row style={{ marginTop: 2 }}>
                  <Tag role={g.role} />
                  <T v="small">{g.pass ? `need ${g.pass} · ` : ''}{g.time}</T>
                </Row>
                <T v="small" style={{ marginTop: 6, color: p.ink }}>
                  {g.is}
                </T>
                {c.total ? (
                  <View style={{ marginTop: space.sm }}>
                    <Bar value={c.linked / c.total} height={5} color={p.done} />
                    <T v="small" style={{ fontSize: 12, marginTop: 2 }}>
                      {c.linked} of {c.total} syllabus topics reached ›
                    </T>
                  </View>
                ) : (
                  <T v="small" style={{ fontSize: 12, marginTop: space.sm }}>
                    How to prepare ›
                  </T>
                )}
              </Pressable>
            );
          })}
        </Section>
      ))}

      <Section title="Check yourself" hint={`${right} of ${CHECKS.length} right. Recalling it fixes it better than rereading.`}>
        {CHECKS.map((c, i) => {
          const a = answers[i];
          return (
            <View key={c.q} style={{ marginBottom: space.md }}>
              <T v="h3">{c.q}</T>
              <Row style={{ flexWrap: 'wrap', marginTop: 4 }}>
                {c.options.map((o, j) => {
                  const picked = a === j;
                  const bg = a == null ? p.soft : j === c.answer ? p.doneSoft : picked ? p.amberSoft : p.soft;
                  return (
                    <Pressable key={o} accessibilityRole="button" accessibilityState={{ selected: picked }} onPress={() => setAnswers({ ...answers, [i]: j })} style={{ backgroundColor: bg, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 12, marginBottom: 4 }}>
                      <T v="small" color={p.ink}>
                        {o}
                      </T>
                    </Pressable>
                  );
                })}
              </Row>
              {a != null ? (
                <T v="small" color={a === c.answer ? p.done : p.amber}>
                  {a === c.answer ? '✓ ' : 'Not quite. '}
                  {c.why}
                </T>
              ) : null}
            </View>
          );
        })}
      </Section>

      <Box tone="band" style={{ marginTop: space.xl }}>
        <T v="h3" color="#fff">
          Next: map your syllabus to these papers
        </T>
        <T v="small" color="#c9d0ff" style={{ marginTop: 2 }}>
          Every topic in the app belongs to one paper. See them square by square.
        </T>
        <Row style={{ marginTop: space.md }}>
          <Button small kind="next" label="Open the syllabus map" onPress={() => router.push('/syllabus')} />
        </Row>
      </Box>

      <Pressable accessibilityRole="link" onPress={() => Linking.openURL(NOTICE_URL)} style={{ marginTop: space.lg }}>
        <T v="small">
          Marks and rules: {NOTICE}. Question counts are from recent papers. Re-check with the CSE 2028 notice (Jan 2028).{' '}
          <T v="small" color={p.band}>
            Open notice
          </T>
        </T>
      </Pressable>

      <Why
        items={[
          ['3 · 11 · 1 first', 'The whole exam in three numbers before any detail: a mental model first, then the parts (advance organiser, chunking).'],
          ['Gate, cut-off, rank', 'Three labels sort 11 papers into three kinds, so effort goes where marks count (schema, cognitive load).'],
          ['One bar for 2,025 marks', 'Proportion is seen, not read: GS is over half the rank (visual hierarchy, pre-attentive processing).'],
          ['The funnel', 'Shows each stage as its own exam and makes the stakes concrete without alarm colours (salience, Yerkes–Dodson).'],
          ['Topics reached on every paper', 'Each paper shows how much of its syllabus you have touched, which pulls you to close the gap (goal-gradient, Zeigarnik).'],
          ['Check yourself', 'Five quick recall questions fix the structure in memory (testing effect).'],
          ['Details one tap away', 'Each paper opens its own page: what it is, what it tests, how to prepare (progressive disclosure).'],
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
