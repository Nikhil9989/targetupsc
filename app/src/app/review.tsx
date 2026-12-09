import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { GapCard } from '@/components/gap-card';
import { Bar, Box, Button, Chip, Row, Screen, Section, T, Why } from '@/components/ui';
import { ATTEMPTS_KEY } from '@/core/attempts';
import { mainsReview, prelimsReview } from '@/core/gaps';
import { weeklyMix } from '@/core/mix';
import { useProfile } from '@/core/profile';
import { dayNo } from '@/core/time';
import { AW_KEY } from '@/content/answers';
import { topic } from '@/content/syllabus';
import { useKV } from '@/data/kv';
import { space, usePalette } from '@/theme/tokens';

const pct = (v: number) => `${Math.round(v * 100)}%`;

function Bars({ rows }: { rows: { key: string; label: string; v: number; n: number }[] }) {
  const p = usePalette();
  return (
    <>
      {rows.map((r) => (
        <View key={r.key} style={{ marginTop: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="small" style={{ flex: 1 }} numberOfLines={1}>
              {r.label}
            </T>
            <T v="small">
              {pct(r.v)} · {r.n}
            </T>
          </Row>
          <Bar value={r.v} color={r.v < 0.5 ? p.amber : p.band} />
        </View>
      ))}
    </>
  );
}

/** Prelims and Mains review: where marks are lost, and one tap to the fix. */
export default function Review() {
  const p = usePalette();
  const [tab, setTab] = useState<'pre' | 'mains'>('pre');
  const [log] = useKV<unknown[]>(ATTEMPTS_KEY, []);
  const [aw] = useKV<unknown[]>(AW_KEY, []);
  const [profile] = useProfile();
  const dn = dayNo();
  const pre = useMemo(() => prelimsReview(dn), [dn, log]); // eslint-disable-line react-hooks/exhaustive-deps
  const pre30 = useMemo(() => prelimsReview(dn - 30), [dn, log]); // eslint-disable-line react-hooks/exhaustive-deps
  const mains = useMemo(() => mainsReview(dn), [dn, aw]); // eslint-disable-line react-hooks/exhaustive-deps
  const mix = useMemo(() => weeklyMix(dn, profile), [dn, profile, log, aw]); // eslint-disable-line react-hooks/exhaustive-deps
  const gaps = (tab === 'pre' ? pre.gaps : mains.gaps).slice(0, 3);
  const thin = tab === 'pre' ? pre.n < 5 : mains.n + mains.outlines.n < 2;

  return (
    <Screen back="Progress" title="Review">
      <Row style={{ marginTop: space.lg }}>
        <Chip label="Prelims" selected={tab === 'pre'} onPress={() => setTab('pre')} />
        <Chip label="Mains" selected={tab === 'mains'} onPress={() => setTab('mains')} />
      </Row>

      {tab === 'pre' ? (
        <Box tone="band" style={{ marginTop: space.md }}>
          <T v="label" color={p.sun}>
            Marks left on the table
          </T>
          <T v="hero" color="#fff" style={{ fontSize: 48 }}>
            {pre.n ? pre.perTen : '–'}
          </T>
          <T v="small" color="#c9d0ff">
            {pre.n ? `per 10 questions · ${pct(pre.acc)} right over ${pre.n} questions, last 120 days` : 'No questions answered yet'}
            {pre.n >= 10 && pre30.n >= 10 ? (pre30.perTen === pre.perTen ? ' · same as a month ago' : ` · ${pre30.perTen > pre.perTen ? 'down' : 'up'} from ${pre30.perTen} a month ago`) : ''}
          </T>
        </Box>
      ) : (
        <Box tone="band" style={{ marginTop: space.md }}>
          <T v="label" color={p.sun}>
            Answers, out of 10
          </T>
          <T v="hero" color="#fff" style={{ fontSize: 48 }}>
            {mains.avg ?? '–'}
          </T>
          <T v="small" color="#c9d0ff">
            {mains.n} reviewed answer{mains.n === 1 ? '' : 's'} · toppers’ band 4.5 to 5.5
            {mains.outlines.cov != null ? ` · outlines hit ${pct(mains.outlines.cov)} of key points` : ''}
          </T>
        </Box>
      )}

      {thin ? (
        <Box tone="soft" style={{ marginTop: space.md }}>
          <T v="h3">Patterns need a few more answers</T>
          <T v="body">{tab === 'pre' ? 'One evening round is enough to start. The review sharpens with every question, quiz and mock.' : 'Write and review two answers, or do the outline in a round. Each one adds to the picture.'}</T>
          <Button small label={tab === 'pre' ? 'Start tonight’s round' : 'Write an answer'} onPress={() => router.push(tab === 'pre' ? '/round' : '/answer')} style={{ marginTop: space.sm, alignSelf: 'flex-start' }} />
        </Box>
      ) : null}

      <Section title="Fix first" hint="Three at most, biggest loss first. Each is measured against your own average (the black line).">
        {gaps.length ? gaps.map((g) => <GapCard key={g.id} g={g} />) : <T v="body">{thin ? 'Nothing yet.' : 'No clear gap: everything is near your average. Keep the rounds going.'}</T>}
      </Section>

      {tab === 'pre' && pre.n ? (
        <>
          <Section title="By subject" hint="Weakest first.">
            <Bars rows={pre.bySubject.slice(0, 6).map((s) => ({ key: s.key, label: s.label, v: s.acc, n: s.n }))} />
          </Section>
          <Section title="By question type">
            <Bars rows={pre.byType.map((s) => ({ key: s.key, label: s.label, v: s.acc, n: s.n }))} />
          </Section>
          <Section title="Exam skills">
            <Row style={{ flexWrap: 'wrap' }}>
              {[
                ['Elimination', pre.skills.elim ? `${pct(1 - pre.skills.elim.wrong / pre.skills.elim.n)}` : '–', 'right when unsure and not striking two'],
                ['Sure but wrong', pre.skills.sureWrong ? `${pre.skills.sureWrong.wrong}` : '–', `of ${pre.skills.sureWrong?.n ?? 0} “sure” answers`],
                ['Guesses', pre.skills.guessNet != null ? `${pre.skills.guessNet > 0 ? '+' : ''}${pre.skills.guessNet}` : '–', 'net marks from blind guesses'],
                ['Pace', pre.skills.pace != null ? pct(pre.skills.pace) : '–', 'of exam time per question'],
              ].map(([h, v, s]) => (
                <Box key={h} style={{ width: '48%', padding: space.md }}>
                  <T v="label">{h}</T>
                  <T v="h1">{v}</T>
                  <T v="small">{s}</T>
                </Box>
              ))}
            </Row>
            <T v="small" style={{ marginTop: space.sm }}>
              {pre.skills.negLost} marks lost to negative marking in this window.
            </T>
          </Section>
        </>
      ) : null}

      {tab === 'mains' && mains.n ? (
        <>
          <Section title="Answer skills" hint="Share of full marks on each rubric row, across GS, Ethics, Essay and PSIR.">
            <Bars rows={mains.rows.filter((r) => r.n).map((r) => ({ key: String(r.i), label: r.label, v: r.share, n: r.n }))} />
          </Section>
          <Section title="By answer type">
            <Bars rows={mains.byKind.map((k) => ({ key: k.k, label: k.label, v: k.avg / 10, n: k.n }))} />
          </Section>
        </>
      ) : null}

      <Section title="This week’s plan leans in" hint="Set each Monday from your review, then fixed for the week.">
        <Box tone="soft">
          {mix.opt ? (
            <>
              <T v="label">Optionals per day</T>
              <Row style={{ marginTop: 4 }}>
                <View style={{ flex: mix.opt.PSIR, height: 10, borderRadius: 5, backgroundColor: p.psir }} />
                <View style={{ flex: mix.opt.Statistics, height: 10, borderRadius: 5, backgroundColor: p.stat }} />
              </Row>
              <T v="small" style={{ marginTop: 4 }}>
                PSIR {mix.opt.PSIR} min · Statistics {mix.opt.Statistics} min{mix.optWhy ? `. ${mix.optWhy}` : '. Even split until the scores differ.'}
              </T>
            </>
          ) : null}
          <T v="label" style={{ marginTop: mix.opt ? space.md : 0 }}>
            Repair topics
          </T>
          {mix.repair.length ? (
            <>
              {mix.repair.map((id) => (
                <T key={id} v="body">
                  • {topic(id)?.title ?? id}
                </T>
              ))}
              <T v="small" style={{ marginTop: 4 }}>
                The depth slot repairs them on Tuesday, Thursday and Saturday, and two of their questions join each evening round.
              </T>
            </>
          ) : (
            <T v="small">None yet. Once a topic is clearly weak, it gets depth-slot time here.</T>
          )}
        </Box>
      </Section>

      <Why
        items={[
          ['Marks left, not marks scored', 'Framing the gap as marks you are leaving behind makes it feel worth closing (loss aversion).'],
          ['Three fixes, not thirty', 'Only the biggest three are shown, each with one obvious next step (Hick’s law, implementation intentions).'],
          ['Against your own average', 'Each gap is compared with your own level, never with other people, and small samples are marked early signals (certainty, growth framing).'],
          ['Skills, not just topics', 'Elimination, calibration and pace decide Prelims as much as facts do (metacognition).'],
          ['The plan moves with you', 'Weak topics get depth-slot time and evening questions; the weaker Optional gets a little more time, changed only on Mondays (dynamic composition, fresh-start effect).'],
        ]}
      />
    </Screen>
  );
}
