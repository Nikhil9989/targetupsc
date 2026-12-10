import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';
import Svg, { Circle, G, Text as SvgText } from 'react-native-svg';

import { addCard, deckPaperOfTopic } from '@/core/deck';
import { countWords, evaluate, level, type Evaluation } from '@/core/explain';
import type { Concept, Lesson } from '@/content/lessons';
import { Box, Button, Row, T } from '@/components/ui';
import { Bullets } from '@/components/lesson-visuals';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

export interface ExplainState {
  text: string;
  att: Evaluation[];
  cardsMade?: boolean;
  showModel?: boolean;
}

/**
 * The signature feature: explain a concept to a Class 10 student with no notes, then see your own words
 * marked, three scores, a student's follow-up question and gap cards (Feynman technique, protégé effect).
 */
export function Explain({ concept, lesson, state, onChange }: { concept: Concept; lesson: Lesson; state: ExplainState; onChange: (s: ExplainState) => void }) {
  const p = usePalette();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const w = countWords(state.text);
  const e = state.att[state.att.length - 1];
  const pv = state.att[state.att.length - 2];
  // Read these outside the handlers: the React Compiler memoises a handler on the values it touches and
  // read e.text / e.gapCards without the ?. when there was no attempt yet, which crashed Close on open.
  const prevText = pv?.text ?? e?.text;
  const gapCards = e?.gapCards ?? [];

  const check = async () => {
    setBusy(true);
    setErr(null);
    const r = await evaluate(state.text, concept, lesson, prevText);
    if ('aiError' in r && r.aiError) setErr(`Claude couldn’t check this (${r.aiError}). Showing the offline check.`);
    onChange({ ...state, att: [...state.att, r] });
    setBusy(false);
  };

  const makeCards = () => {
    const paper = deckPaperOfTopic(concept.topicIds[0] ?? lesson.anchor.topics[0]);
    gapCards.forEach((c, i) =>
      addCard({ id: `gap-${lesson.anchor.id}-${concept.id}-${state.att.length}-${i}`, q: c.q, a: c.a, src: 'explain', paper, sj: `Explain, ${lesson.anchor.title}`, topics: concept.topicIds }),
    );
    onChange({ ...state, cardsMade: true });
  };

  return (
    <View>
      <Box tone="band">
        <T v="label" color="#ffd2a8">
          Explain to a Class 10 student, no notes
        </T>
        <T v="h3" color="#fff" style={{ marginTop: 4 }}>
          {concept.prompt}
        </T>
      </Box>
      <Row style={{ justifyContent: 'space-between', marginTop: space.md }}>
        <T v="small">
          <T v="h3">{w}</T> words, aim 60–120
        </T>
      </Row>
      <TextInput
        multiline
        value={state.text}
        onChangeText={(text) => onChange({ ...state, text })}
        placeholder="Plain words, as if teaching. Say why, not just what."
        placeholderTextColor={p.mute}
        accessibilityLabel="Your explanation"
        style={{ minHeight: 150, borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 17, lineHeight: 27, color: p.ink, textAlignVertical: 'top', marginTop: 6 }}
      />
      <Button style={{ marginTop: space.sm }} kind="primary" disabled={w < 25 || busy} label={w < 25 ? 'Write 25+ words to check' : e ? 'Check again' : 'Check my explanation'} onPress={check} />
      {busy ? <ActivityIndicator style={{ marginTop: space.md }} color={p.band} /> : null}
      {err ? (
        <T v="small" color={p.amber} style={{ marginTop: 6 }}>
          {err}
        </T>
      ) : null}

      {e ? (
        <Box style={{ marginTop: space.lg }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="h2">{level(e)}</T>
            <T v="label">
              {e.source === 'claude' ? 'Claude' : 'Offline check'}, try {state.att.length}
            </T>
          </Row>
          <Row style={{ marginTop: space.md }} gap={space.lg}>
            <UnderstandingRing e={e} pv={pv} />
            <View style={{ flex: 1 }}>
              {(
                [
                  ['a', 'Accuracy', p.band],
                  ['c', 'Completeness', p.sun],
                  ['l', 'Links', p.psir],
                ] as const
              ).map(([k, n, c]) => (
                <Row key={k} style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                  <Row gap={6}>
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c }} />
                    <T v="small">
                      {n}
                      {pv && e[k] > pv[k] ? ` +${e[k] - pv[k]}` : ''}
                    </T>
                  </Row>
                  <T v="h3">{e[k]}/5</T>
                </Row>
              ))}
            </View>
          </Row>
          {e.verdict ? (
            <T v="body" style={{ marginTop: space.sm }}>
              {e.verdict}
            </T>
          ) : null}

          <T v="label" style={{ marginTop: space.lg }}>
            Your words, marked
          </T>
          <Marked text={e.text} marks={e.marks} />

          {e.mis.length ? (
            <Box tone="amber" style={{ marginTop: space.md }}>
              <T v="label" color={p.amber}>
                Fix this
              </T>
              {e.mis.map((m, i) => (
                <T key={i} v="body" style={{ marginTop: 4 }}>
                  {m.quote ? `“${m.quote}”: ` : ''}
                  {m.fix}
                </T>
              ))}
            </Box>
          ) : null}

          {e.miss.length ? (
            <View style={{ marginTop: space.md }}>
              <T v="label">Missing ideas</T>
              <View style={{ marginTop: 4 }}>
                <Bullets v="body" items={e.miss} color={p.amber} />
              </View>
            </View>
          ) : null}

          <Box tone="soft" style={{ marginTop: space.md }}>
            <T v="label">Ravi, Class 10, asks</T>
            <T v="h3" style={{ marginTop: 4 }}>
              “{e.question}”
            </T>
            <T v="note">Answer him by adding to your explanation, then check again.</T>
          </Box>

          <Row style={{ marginTop: space.md, flexWrap: 'wrap' }}>
            {e.gapCards.length && !state.cardsMade ? <Button small label={`Make ${e.gapCards.length} gap card${e.gapCards.length === 1 ? '' : 's'}`} onPress={makeCards} /> : null}
            {state.cardsMade ? <T v="small" color={p.done}>✓ Gap cards are in tomorrow’s revision</T> : null}
            {e.miss.length && (concept.topicIds[0] ?? lesson.anchor.topics[0]) ? (
              <Button
                small
                kind="ghost"
                label={`Teach me better, ${e.miss.length} gap${e.miss.length === 1 ? '' : 's'}`}
                onPress={() => router.push({ pathname: '/tutor', params: { topic: concept.topicIds[0] ?? lesson.anchor.topics[0], from: 'explain', ask: `I explained "${concept.prompt}" and missed: ${e.miss.join('; ')}. Teach me these gaps.` } })}
              />
            ) : null}
            {e.model ? <Button small kind="ghost" label={state.showModel ? 'Hide model explanation' : 'Show a model explanation'} onPress={() => onChange({ ...state, showModel: !state.showModel })} /> : null}
          </Row>
          {state.showModel && e.model ? (
            <T v="read" style={{ marginTop: space.sm }}>
              {e.model}
            </T>
          ) : null}
        </Box>
      ) : null}
    </View>
  );
}

function Marked({ text, marks }: { text: string; marks: Evaluation['marks'] }) {
  const p = usePalette();
  const parts: { s: string; m?: boolean; wrong?: boolean }[] = [];
  let i = 0;
  for (const m of marks) {
    if (m.start > i) parts.push({ s: text.slice(i, m.start) });
    parts.push({ s: text.slice(m.start, m.end), m: true, wrong: m.wrong });
    i = m.end;
  }
  parts.push({ s: text.slice(i) });
  return (
    <T v="body" style={{ marginTop: 6 }}>
      {parts.map((x, k) =>
        x.m ? (
          <T key={k} v="body" style={{ backgroundColor: x.wrong ? p.amberSoft : p.doneSoft, color: x.wrong ? p.amber : p.ink }}>
            {x.s}
          </T>
        ) : (
          x.s
        ),
      )}
    </T>
  );
}

/** Three arcs: accuracy, completeness, links; the last try shows faintly behind (growth framing). */
export function UnderstandingRing({ e, pv }: { e: Pick<Evaluation, 'a' | 'c' | 'l'>; pv?: Pick<Evaluation, 'a' | 'c' | 'l'> }) {
  const p = usePalette();
  const rows = [
    ['a', p.band],
    ['c', p.sun],
    ['l', p.psir],
  ] as const;
  return (
    <Svg width={110} height={110} viewBox="0 0 120 120" accessibilityLabel={`Understanding: accuracy ${e.a}, completeness ${e.c}, links ${e.l}, out of 5`}>
      {rows.map(([k, c], i) => {
        const r = 50 - i * 14;
        const C = 2 * Math.PI * r;
        return (
          <G key={k}>
            <Circle cx={60} cy={60} r={r} stroke={p.soft} strokeWidth={10} fill="none" />
            {pv ? <Circle cx={60} cy={60} r={r} stroke={c} strokeOpacity={0.25} strokeWidth={10} fill="none" strokeDasharray={`${(C * pv[k]) / 5} ${C}`} rotation={-90} origin="60,60" /> : null}
            <Circle cx={60} cy={60} r={r} stroke={c} strokeWidth={10} strokeLinecap="round" fill="none" strokeDasharray={`${(C * e[k]) / 5} ${C}`} rotation={-90} origin="60,60" />
          </G>
        );
      })}
      <SvgText x={60} y={64} textAnchor="middle" fontSize={17} fontFamily={fonts.headHeavy} fill={p.ink}>
        {e.a + e.c + e.l}
      </SvgText>
      <SvgText x={60} y={77} textAnchor="middle" fontSize={9} fontFamily={fonts.head} fill={p.mute}>
        of 15
      </SvgText>
    </Svg>
  );
}
