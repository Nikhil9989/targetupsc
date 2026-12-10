/**
 * One article, mapped: the chain from news to exam question, the article against each subject, the
 * static idea, facts, Prelims drills you answer first, Mains questions where you pick angles first, and
 * cards you choose to keep. Answer-first everywhere: retrieval before reading the answer.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { ArticleMap, Dim } from '@/ai/client';
import { Box, Button, Chip, Row, Section, T } from '@/components/ui';
import { anchor, topic } from '@/content/syllabus';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

const PAPER: Record<string, string> = { PRE: 'Prelims', GS1: 'GS I', GS2: 'GS II', GS3: 'GS III', GS4: 'GS IV', ESSAY: 'Essay', PSIR: 'PSIR', STAT: 'Statistics' };
const DIMS: Dim[] = ['Economy', 'Society', 'Polity', 'Federal', 'Global', 'Environment', 'Ethics', 'Data'];
const L = ['a', 'b', 'c', 'd'];

export function ArticleMapView({
  map,
  todayAnchor,
  saved,
  onSave,
  kind = 'article',
}: {
  map: ArticleMap;
  /** What the notes were made from: the headings say lecture or video instead of article. */
  kind?: 'article' | 'video' | 'lecture';
  todayAnchor?: string;
  /** Card and drill ids already in the deck, when this article was saved before. */
  saved?: { cards: number[]; drills: number[] };
  onSave?: (keepCards: number[], keepDrills: number[]) => void;
}) {
  const p = usePalette();
  const [keepC, setKeepC] = useState<number[]>(saved ? saved.cards : map.cards.map((_, i) => i));
  const [keepD, setKeepD] = useState<number[]>(saved ? saved.drills : []);
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [angles, setAngles] = useState<Record<number, Dim[]>>({});
  const [shown, setShown] = useState<Record<number, boolean>>({});
  const toggle = (a: number[], i: number) => (a.includes(i) ? a.filter((x) => x !== i) : [...a, i]);
  const missed = Object.entries(picked).filter(([i, k]) => map.prelimsDrills[+i]?.answer !== k).map(([i]) => +i);

  return (
    <View>
      {map.partial ? (
        <Box tone="amber" style={{ marginTop: space.sm }}>
          <T v="small">Mapped from the headline and teaser only. Sign in and open the full article for complete notes.</T>
        </Box>
      ) : null}
      <T v="body" style={{ marginTop: space.sm }}>
        {map.gist}
      </T>

      <Section title={kind === 'article' ? 'News to question' : 'Lesson to question'} hint={kind === 'article' ? 'The mapping habit: every story walks these four steps.' : 'What it covers, the idea behind it, the syllabus line, how it is asked.'}>
        {map.chain.map((c, i) => (
          <Row key={i} style={{ alignItems: 'flex-start', marginBottom: 6 }}>
            <T v="label" style={{ width: 74, marginTop: 3 }} color={p.band}>
              {kind !== 'article' && c.step === 'News' ? 'Covers' : c.step}
            </T>
            <T v="body" style={{ flex: 1 }}>
              {c.text}
            </T>
          </Row>
        ))}
      </Section>

      <Section title={kind === 'article' ? 'Article against the syllabus' : kind === 'lecture' ? 'Lecture against the syllabus' : 'Video against the syllabus'} hint="Tap a topic to open its page.">
        {map.mapping.map((m, i) => (
          <Box key={i} tone={i === 0 ? 'band' : undefined} style={{ marginBottom: space.sm, padding: space.md }}>
            <T v="label" color={i === 0 ? p.onBand : p.mute}>
              {PAPER[m.paper.toUpperCase()] ?? m.paper} · {m.subject}
            </T>
            {m.topicId ? (
              <Pressable onPress={() => router.push({ pathname: '/topic/[id]', params: { id: m.topicId } })} accessibilityRole="link">
                <T v="h3" color={i === 0 ? p.onBand : p.band}>
                  {m.topicId} · {topic(m.topicId)?.title ?? ''} ›
                </T>
              </Pressable>
            ) : null}
            <T v="small" color={i === 0 ? p.onBand : undefined}>
              {m.how}
            </T>
          </Box>
        ))}
        {map.anchorIds.map((a) => (
          <T key={a} v="small" style={{ marginTop: 2 }}>
            {a} {anchor(a)?.title ?? ''} · {a === todayAnchor ? 'Today’s theme: use it in today’s answer' : 'A current example for this theme'}
          </T>
        ))}
      </Section>

      <Section title="The static idea behind it">
        <Box tone="soft">
          <T v="h3">{map.staticConcept.title}</T>
          <T v="body" style={{ marginTop: 4 }}>
            {map.staticConcept.explain}
          </T>
        </Box>
      </Section>

      <Section title="Key facts">
        {map.keyFacts.map((f, i) => (
          <Row key={i} style={{ alignItems: 'flex-start', marginBottom: 6 }}>
            <T v="h3" style={{ width: 96 }} color={p.band}>
              {f.label}
            </T>
            <T v="body" style={{ flex: 1 }}>
              {f.fact}
            </T>
          </Row>
        ))}
        {map.keyTerms.length ? (
          <View style={{ marginTop: space.sm }}>
            {map.keyTerms.map((k) => (
              <T key={k.term} v="small" style={{ marginTop: 2 }}>
                <T v="small" style={{ fontFamily: fonts.bodyBold, color: p.ink }}>
                  {k.term}:{' '}
                </T>
                {k.meaning}
              </T>
            ))}
          </View>
        ) : null}
      </Section>

      <Section title="Prelims drills" hint="Answer first. Misses become cards.">
        {map.prelimsDrills.map((d, i) => {
          const pk = picked[i];
          return (
            <Box key={i} style={{ marginBottom: space.sm }}>
              <T v="body">{d.q}</T>
              {d.options.map((o, k) => {
                const done = pk != null;
                const right = k === d.answer;
                const bg = done && right ? p.doneSoft : done && k === pk ? p.amberSoft : 'transparent';
                return (
                  <Pressable
                    key={k}
                    disabled={done}
                    onPress={() => {
                      setPicked({ ...picked, [i]: k });
                      if (k !== d.answer) setKeepD((x) => (x.includes(i) ? x : [...x, i]));
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Drill ${i + 1} option ${L[k]}`}
                    style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.sm, marginTop: 6, backgroundColor: bg }}>
                    <T v="body">
                      ({L[k]}) {o}
                    </T>
                  </Pressable>
                );
              })}
              {pk != null ? (
                <T v="small" style={{ marginTop: 6 }} color={pk === d.answer ? p.done : p.amber}>
                  {pk === d.answer ? '✓ Right. ' : `Answer (${L[d.answer]}). `}
                  {d.why}
                </T>
              ) : null}
              {onSave ? (
                <Button small kind={keepD.includes(i) ? 'done' : 'quiet'} label={keepD.includes(i) ? '✓ Card' : '+ Card'} onPress={() => setKeepD(toggle(keepD, i))} style={{ marginTop: 6, alignSelf: 'flex-start' }} />
              ) : null}
            </Box>
          );
        })}
        {missed.length ? <T v="small">{missed.length} missed: saved as cards so they come back.</T> : null}
      </Section>

      <Section title="How Mains can ask it" hint="Pick the angles you would cover, then compare.">
        {map.mainsQuestions.map((m, i) => {
          const mine = angles[i] ?? [];
          const has = (d: Dim) => m.angles.some((a) => a.dim === d);
          return (
            <Box key={i} tone="soft" style={{ marginBottom: space.sm }}>
              <T v="label">
                {PAPER[m.paper.toUpperCase()] ?? m.paper} · {m.marks} marks · {m.marks >= 15 ? 250 : 150} words · {m.directive}
              </T>
              <T v="h3" style={{ marginTop: 4 }}>
                {m.q}
              </T>
              <Row style={{ flexWrap: 'wrap', marginTop: space.sm }}>
                {DIMS.map((d) => (
                  <Chip
                    key={d}
                    label={d}
                    selected={mine.includes(d)}
                    color={shown[i] ? (mine.includes(d) && has(d) ? p.done : has(d) ? p.amber : undefined) : undefined}
                    onPress={shown[i] ? undefined : () => setAngles({ ...angles, [i]: mine.includes(d) ? mine.filter((x) => x !== d) : [...mine, d] })}
                  />
                ))}
              </Row>
              {!shown[i] ? (
                <Button small kind="ghost" label="Show the angles" disabled={!mine.length} onPress={() => setShown({ ...shown, [i]: true })} style={{ alignSelf: 'flex-start' }} />
              ) : (
                <>
                  <T v="small">
                    {m.angles.filter((a) => mine.includes(a.dim)).length} of {m.angles.length} angles spotted
                  </T>
                  <T v="body" style={{ marginTop: 4 }}>
                    Open: {m.intro}
                  </T>
                  {m.angles.map((a, k) => (
                    <T key={k} v="body" style={{ marginTop: 4 }}>
                      {mine.includes(a.dim) ? '✓ ' : '○ '}
                      <T v="body" style={{ fontFamily: fonts.bodyBold }}>
                        {a.dim}.
                      </T>{' '}
                      {a.point}
                    </T>
                  ))}
                  <T v="body" style={{ marginTop: 4 }}>
                    Way forward: {m.wayForward}
                  </T>
                </>
              )}
            </Box>
          );
        })}
        {map.essayHook ? <T v="small">Essay and ethics: {map.essayHook}</T> : null}
        {map.revisit ? <T v="small">Watch for: {map.revisit}</T> : null}
      </Section>

      <Section title="Cards" hint={onSave ? 'Keep the ones worth remembering. They join your deck today.' : undefined}>
        {map.cards.map((c, i) => (
          <Pressable key={i} disabled={!onSave} onPress={() => setKeepC(toggle(keepC, i))} accessibilityRole="checkbox" accessibilityState={{ checked: keepC.includes(i) }}>
            <Box tone={keepC.includes(i) ? 'done' : undefined} style={{ marginBottom: space.sm, padding: space.md }}>
              <T v="h3">
                {onSave ? (keepC.includes(i) ? '✓ ' : '○ ') : ''}
                {c.q}
              </T>
              <T v="small">{c.a}</T>
            </Box>
          </Pressable>
        ))}
      </Section>

      {onSave ? <Button kind="next" label={`Save notes · ${keepC.length + keepD.length} card${keepC.length + keepD.length === 1 ? '' : 's'}`} onPress={() => onSave(keepC, keepD)} style={{ marginTop: space.lg }} /> : null}
    </View>
  );
}
