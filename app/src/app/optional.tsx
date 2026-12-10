import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, TextInput, View } from 'react-native';

import { Bullets, Ladder } from '@/components/lesson-visuals';
import { Bar, Box, Button, Chip, LinkRow, Row, Screen, Section, Sheet, T, Why } from '@/components/ui';
import { countWords } from '@/core/explain';
import { finishOptTopic, getOptStudy, OPT_KEY, optToday, optTopics, sectionName, type Opt, type OptEntry } from '@/core/optional';
import { useProfile } from '@/core/profile';
import { dayNo } from '@/core/time';
import { ncertChapter, paperShort } from '@/content/syllabus';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

const NAME: Record<Opt, string> = { PSIR: 'Political Science & International Relations', Statistics: 'Statistics' };

/**
 * The Optional block: one topic a day from the Optional's own syllabus, in order. Read it from the book named,
 * then close the book and write what you remember (free recall), which marks it done on the syllabus map.
 */
export default function OptionalScreen() {
  const p = usePalette();
  const params = useLocalSearchParams<{ o?: string }>();
  const [profile] = useProfile();
  const o: Opt = params.o === 'Statistics' ? 'Statistics' : params.o === 'PSIR' ? 'PSIR' : (profile.chosenOptional ?? profile.optionals[0] ?? 'PSIR');
  const color = o === 'PSIR' ? p.psir : p.stat;
  const [study] = useKV<Record<string, OptEntry>>(OPT_KEY, getOptStudy());
  const [recall, setRecall] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const ts = optTopics(o);
  const { topic: tp, doneToday, index } = optToday(o, study, dayNo());
  const done = ts.filter((t) => study[t.id]).length;
  const w = countWords(recall);
  const level = profile.level?.[`opt-${o}`] ?? 0;

  return (
    <Screen back="Today" title={o}>
      <Row style={{ marginTop: space.md, flexWrap: 'wrap' }}>
        {profile.optionals.map((x) => (
          <Chip key={x} label={x} color={x === 'PSIR' ? p.psir : p.stat} selected={x === o} onPress={() => router.setParams({ o: x })} />
        ))}
      </Row>
      <T v="label" style={{ marginTop: space.md }} color={color}>
        {NAME[o]}
      </T>
      <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
        <T v="note">
          {done} of {ts.length} topics done, in syllabus order
        </T>
        <Pressable onPress={() => setListOpen(true)} accessibilityRole="button">
          <T v="small" color={p.band} style={{ fontFamily: fonts.bodyBold }}>
            See all {ts.length}
          </T>
        </Pressable>
      </Row>
      <View style={{ marginTop: 6 }}>
        <Bar value={done / Math.max(1, ts.length)} color={color} />
      </View>

      {!tp ? (
        <Box tone="done" style={{ marginTop: space.lg }}>
          <T v="h2">Every {o} topic is done once</T>
          <T v="small">Next pass: PYQs and timed answers, topic by topic. Open any topic from the list.</T>
        </Box>
      ) : (
        <>
          <Section title={doneToday ? 'Done today' : 'Today’s topic'} hint={`${paperShort(tp.paper)}, ${sectionName(tp)}, topic ${index + 1} of ${ts.length}`}>
            <View style={{ borderLeftWidth: 4, borderLeftColor: color, paddingLeft: space.md }}>
              <T v="h1" style={{ fontSize: 24, lineHeight: 30 }}>{tp.title}</T>
              <T v="note" style={{ marginTop: 4 }}>
                {tp.pyq === 'H' ? 'Asked often in past papers.' : tp.pyq === 'M' ? 'Asked now and then in past papers.' : 'Asked rarely in past papers.'}
              </T>
            </View>
          </Section>

          {/* Read, read deeper, recall: a real sequence, drawn as a ladder so the next rung is always obvious. */}
          <Section title="Today’s three steps" hint={level === 0 ? 'New to it: start with the basic text, then the standard book.' : 'Go straight to the standard book; the basic text is there if a part is unclear.'}>
            <Ladder
              color={color}
              rungs={[
                ...((tp.rings['1'] ?? []).length
                  ? [
                      {
                        title: 'Start with the basics',
                        hint: 'Get the shape of the idea first.',
                        body: (
                          <View>
                            <Bullets items={tp.rings['1']} color={color} />
                            {tp.ncert.map((ref) => {
                              const n = ncertChapter(ref);
                              return n.url ? (
                                <Pressable key={ref} accessibilityRole="link" onPress={() => Linking.openURL(n.url!)} hitSlop={6}>
                                  <T v="note" color={p.band} style={{ fontFamily: fonts.bodyBold, marginTop: 6 }}>
                                    Open {n.book?.title} on ncert.nic.in: {n.chapter}
                                  </T>
                                </Pressable>
                              ) : null;
                            })}
                          </View>
                        ),
                      },
                    ]
                  : []),
                {
                  title: 'Read the standard book',
                  hint: 'The depth the exam expects.',
                  body: (tp.rings['2'] ?? []).length ? <Bullets items={tp.rings['2']} color={color} /> : undefined,
                },
                {
                  title: 'Close the book and recall',
                  hint: 'Write what you remember, in your own words. Recalling fixes it better than rereading.',
                  done: doneToday,
                  body: doneToday ? (
                    <Box tone="done">
                      <T v="read">{study[tp.id]?.recall || 'Done.'}</T>
                      <T v="note" style={{ marginTop: space.sm }}>
                        Marked on your syllabus map. Tomorrow: {ts[index + 1]?.title ?? 'the second pass'}.
                      </T>
                    </Box>
                  ) : (
                    <>
                      <TextInput
                        multiline
                        value={recall}
                        onChangeText={setRecall}
                        placeholder="The main idea, the thinkers or formulas, one example, one link to GS."
                        placeholderTextColor={p.mute}
                        accessibilityLabel="What I remember"
                        style={{ minHeight: 160, borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 17, lineHeight: 27, color: p.ink, textAlignVertical: 'top' }}
                      />
                      <T v="note" style={{ marginTop: 4 }}>
                        {w} words{w < 60 ? ', aim for 60 or more' : ''}
                      </T>
                      <Button style={{ marginTop: space.md }} kind="done" disabled={w < 30} label={w < 30 ? 'Write at least 30 words to finish' : 'Done: mark this topic'} onPress={() => finishOptTopic(tp.id, recall)} />
                    </>
                  ),
                },
              ]}
            />
          </Section>

          <Section title="Go deeper" hint="When the recall shows a gap.">
            <LinkRow label="Topic page" hint="Reading ladder, past papers, notes" href={{ pathname: '/topic/[id]', params: { id: tp.id } }} />
            <LinkRow label="Ask the tutor" hint="A breakdown of this topic, at your level" href="/tutor" />
            <LinkRow label="Write an answer" hint="Answer writing, Optional questions" href="/answer" />
          </Section>
        </>
      )}

      <Why
        items={[
          ['One topic a day, in order', 'A long syllabus becomes one small, finishable task, and the bar shows the end coming (chunking, goal-gradient).'],
          ['Read, then recall with the book shut', 'Pulling it from memory is what makes it stay (testing effect, generation effect).'],
          ['Own screen, own colour', 'The Optional is 500 marks of the rank; it gets its own place instead of borrowing the GS theme (salience).'],
        ]}
      />

      <Sheet open={listOpen} onClose={() => setListOpen(false)} title={`${o}: all topics`}>
        {ts.map((t, i) => (
          <LinkRow key={t.id} label={`${study[t.id] ? '✓ ' : ''}${t.title}`} hint={`${paperShort(t.paper)}, ${sectionName(t)}`} href={{ pathname: '/topic/[id]', params: { id: t.id } }} right={i === index ? 'Today' : undefined} />
        ))}
      </Sheet>
    </Screen>
  );
}
