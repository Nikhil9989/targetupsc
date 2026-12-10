import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { aiConfigured, noteAiCall, tutor, type TutorReply } from '@/ai/client';
import { Box, Button, Chip, LinkRow, Row, Screen, Section, T, Why } from '@/components/ui';
import { addCard, deckPaperOfTopic } from '@/core/deck';
import { ncertChapter, paperShort, topic, TOPICS } from '@/content/syllabus';
import { today as todayInfo } from '@/core/schedule';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

interface TutorProfile {
  level: 'Class 6' | 'Class 10' | 'Graduate' | 'Mains';
  analogies: 'Tech and AI' | 'Cricket' | 'Daily life';
  lead: 'Diagram in words' | 'Analogy' | 'Example' | 'Plain steps';
}
const DEFAULT: TutorProfile = { level: 'Class 10', analogies: 'Tech and AI', lead: 'Analogy' };

interface Turn {
  role: 'user' | 'assistant';
  content: string;
  reply?: TutorReply;
}

/** Teach Me Better: breaks any topic into small pieces and explains the gaps the way that works for you. */
export default function TeachMeBetter() {
  const p = usePalette();
  const params = useLocalSearchParams<{ topic?: string; ask?: string; from?: string }>();
  const [topicId, setTopicId] = useState(params.topic && topic(params.topic) ? params.topic : '');
  const [search, setSearch] = useState('');
  const [profile, setProfile] = useKV<TutorProfile>('tutor-profile', DEFAULT);
  const [turns, setTurns] = useKV<Turn[]>('tutor-' + (topicId || 'none'), []);
  const [msg, setMsg] = useState(params.ask ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [known, setKnown] = useState<string[]>([]);
  const tp = topic(topicId);

  const send = async (text: string) => {
    if (!tp || !text.trim()) return;
    setBusy(true);
    setErr(null);
    const history = turns.map(({ role, content }) => ({ role, content }));
    try {
      const reply = await tutor({
        topic: tp.title,
        topicId: tp.id,
        profile: { level: profile.level, style: `Lead with: ${profile.lead}. Analogies from: ${profile.analogies}.`, knows: known },
        history,
        message: text,
      });
      noteAiCall('tutor');
      setTurns([...turns, { role: 'user', content: text }, { role: 'assistant', content: reply.reply, reply }]);
      setMsg('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'The tutor could not answer.');
    }
    setBusy(false);
  };

  if (!tp) {
    const q = search.trim().toLowerCase();
    const hits = q ? TOPICS.filter((t) => t.title.toLowerCase().includes(q) || t.id.toLowerCase().includes(q)).slice(0, 20) : [];
    return (
      <Screen back="Back" title="Teach Me Better">
        <T v="h2" style={{ marginTop: space.lg }}>
          What should I break down?
        </T>
        <T v="body" style={{ marginTop: 4 }}>
          Pick any syllabus topic. Claude explains it step by step at your level, checks what you understood, and goes deeper where you ask.
        </T>
        <TextInput value={search} onChangeText={setSearch} placeholder="Search the syllabus: monsoon, federalism, ARIMA…" placeholderTextColor={p.mute} style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink, marginTop: space.md }} />
        {hits.map((t) => (
          <LinkRow key={t.id} label={t.title} hint={paperShort(t.paper)} onPress={() => setTopicId(t.id)} />
        ))}
        {!q ? (
          <>
            <T v="label" style={{ marginTop: space.lg }}>
              From today’s theme
            </T>
            {todayInfo()
              .anchor.topics.slice(0, 3)
              .map((id) => topic(id))
              .filter((t): t is NonNullable<typeof t> => !!t)
              .map((t) => (
                <LinkRow key={t.id} label={t.title} hint={paperShort(t.paper)} onPress={() => setTopicId(t.id)} />
              ))}
          </>
        ) : null}
      </Screen>
    );
  }

  const last = [...turns].reverse().find((t) => t.reply)?.reply;
  const start = `Break down "${tp.title}" for me. Start from what a ${profile.level} student knows.`;

  return (
    <Screen back="Back" title="Teach Me Better">
      <T v="label" style={{ marginTop: space.lg }}>
        {tp.id}
      </T>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="h2" style={{ flex: 1 }}>
          {tp.title}
        </T>
        <Pressable onPress={() => setTopicId('')} accessibilityRole="button">
          <T v="small" color={p.band}>
            Change
          </T>
        </Pressable>
      </Row>

      <Section title="How I’m tailoring this" hint="Change anything. Your profile stays on this phone; only these three lines go with a request.">
        <T v="label">Start at</T>
        <Row style={{ flexWrap: 'wrap', marginTop: 4 }}>
          {(['Class 6', 'Class 10', 'Graduate', 'Mains'] as const).map((x) => (
            <Chip key={x} label={x} selected={profile.level === x} onPress={() => setProfile({ ...profile, level: x })} />
          ))}
        </Row>
        <T v="label" style={{ marginTop: space.sm }}>
          Lead with
        </T>
        <Row style={{ flexWrap: 'wrap', marginTop: 4 }}>
          {(['Diagram in words', 'Analogy', 'Example', 'Plain steps'] as const).map((x) => (
            <Chip key={x} label={x} selected={profile.lead === x} onPress={() => setProfile({ ...profile, lead: x })} />
          ))}
        </Row>
        <T v="label" style={{ marginTop: space.sm }}>
          Analogies from
        </T>
        <Row style={{ flexWrap: 'wrap', marginTop: 4 }}>
          {(['Tech and AI', 'Cricket', 'Daily life'] as const).map((x) => (
            <Chip key={x} label={x} selected={profile.analogies === x} onPress={() => setProfile({ ...profile, analogies: x })} />
          ))}
        </Row>
      </Section>

      {!aiConfigured() ? (
        <Box tone="soft" style={{ marginTop: space.xl }}>
          <T v="h3">The tutor needs Claude</T>
          <T v="small" style={{ marginTop: 4 }}>
            Set up the AI server in Settings to get tailored explanations. Meanwhile, here is what to read for this topic.
          </T>
          {tp.ncert.slice(0, 4).map((r) => (
            <T key={r} v="body" style={{ marginTop: 4 }}>
              • {ncertChapter(r).chapter} <T v="small">({ncertChapter(r).label})</T>
            </T>
          ))}
          {(tp.rings['1'] ?? []).map((s) => (
            <T key={s} v="body">
              • {s}
            </T>
          ))}
          <Button small style={{ marginTop: space.md, alignSelf: 'flex-start' }} label="Open Settings" onPress={() => router.push('/settings')} />
        </Box>
      ) : (
        <>
          {!turns.length ? <Button style={{ marginTop: space.xl }} kind="next" label="Break it down" disabled={busy} onPress={() => send(start)} /> : null}

          {last ? (
            <Section title="Broken down" hint="Only your gaps stay open. Tap “I know this” to skip a piece.">
              {last.steps.map((s, i) => {
                const k = known.includes(s.title);
                return (
                  <Box key={i} tone={k ? 'done' : undefined} style={{ marginBottom: space.sm }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <T v="h3" style={{ flex: 1 }}>
                        {i + 1}. {s.title}
                      </T>
                      <Button small kind="quiet" label={k ? 'Open' : 'I know this'} onPress={() => setKnown(k ? known.filter((x) => x !== s.title) : [...known, s.title])} />
                    </Row>
                    {!k ? (
                      <T v="body" style={{ marginTop: 6 }}>
                        {s.body}
                      </T>
                    ) : null}
                  </Box>
                );
              })}
              <Box tone="soft">
                <T v="label">For UPSC</T>
                <T v="body">{last.upscAngle}</T>
              </Box>
              <Box tone="band" style={{ marginTop: space.sm }}>
                <T v="label" color="#ffd2a8">
                  Quick check
                </T>
                <T v="h3" color="#fff">
                  {last.checkQuestion}
                </T>
              </Box>
              <Row style={{ marginTop: space.sm, flexWrap: 'wrap' }}>
                <Button small kind="quiet" label="Simpler" disabled={busy} onPress={() => send('Simpler, please. Explain the same thing at a lower level.')} />
                <Button small kind="quiet" label="Deeper" disabled={busy} onPress={() => send('Go one level deeper, toward Mains.')} />
                <Button
                  small
                  kind="ghost"
                  label="Make cards from this"
                  onPress={() =>
                    last.steps.forEach((s, i) =>
                      addCard({ id: `tmb-tutor-${tp.id}-${turns.length}-${i}`, q: `${tp.title}: ${s.title}?`, a: s.body, src: 'theme', paper: deckPaperOfTopic(tp.id), sj: 'Tutor, ' + tp.title, topics: [tp.id] }),
                    )
                  }
                />
              </Row>
            </Section>
          ) : null}

          {turns.length ? (
            <Section title="Conversation">
              {turns.map((t, i) => (
                <View key={i} style={{ alignSelf: t.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '90%', backgroundColor: t.role === 'user' ? p.soft : 'transparent', borderRadius: radius.md, padding: t.role === 'user' ? space.md : 0, marginBottom: space.sm }}>
                  <T v="body">{t.content}</T>
                </View>
              ))}
            </Section>
          ) : null}

          {busy ? <ActivityIndicator style={{ marginTop: space.md }} color={p.band} /> : null}
          {err ? (
            <T v="small" color={p.amber} style={{ marginTop: space.sm }}>
              {err}
            </T>
          ) : null}
          {turns.length ? (
            <Row style={{ marginTop: space.md }}>
              <TextInput value={msg} onChangeText={setMsg} placeholder="Answer the check, or ask anything" placeholderTextColor={p.mute} style={{ flex: 1, borderWidth: 1, borderColor: p.line, borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: 10, fontFamily: fonts.body, fontSize: 16, color: p.ink }} />
              <Button small label="Send" disabled={busy || !msg.trim()} onPress={() => send(msg)} />
            </Row>
          ) : null}
        </>
      )}

      <Why
        items={[
          ['Break it down, skip what you know', 'Working memory holds a few new elements at once; extra explanation of known material slows you down (cognitive load, expertise reversal).'],
          ['Analogies from your world', 'New ideas attach to what you already know (schema theory, analogical transfer).'],
          ['One quick check before moving on', 'Feeling you understood is not proof (illusion of competence, testing effect).'],
          ['Simpler or deeper in one tap', 'Start just above what you know (zone of proximal development).'],
          ['You can see and change everything', 'A visible reason for each choice keeps you in control (autonomy).'],
        ]}
      />
    </Screen>
  );
}
