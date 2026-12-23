/**
 * Where a story sits in the syllabus, worked out on the phone (core/article-tag.ts). Shows the words behind each
 * link so it can be judged, lets Nikhil drop a wrong topic or add a missing one, and asks for one line of his own:
 * the link you make yourself is the one you remember. That line becomes a revision card.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Box, Button, Row, Section, T } from '@/components/ui';
import { unitsForStory } from '@/content/books';
import { paperShort, topic, TOPICS } from '@/content/syllabus';
import type { TopicTag } from '@/core/article-tag';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

const MAX = 5;

export function SyllabusTags({
  title,
  tags,
  saved,
  onSave,
  onLeave,
}: {
  title: string;
  tags: TopicTag[];
  /** Topics and line filed earlier for this story. */
  saved?: { topics: string[]; mine?: string };
  onSave: (topics: string[], mine: string) => void;
  /** Close the sheet before opening another screen. */
  onLeave: () => void;
}) {
  const p = usePalette();
  const [shown, setShown] = useState<string[]>([...new Set([...(saved?.topics ?? []), ...tags.map((t) => t.id)])]);
  const [on, setOn] = useState<string[]>(saved?.topics ?? tags.map((t) => t.id).slice(0, MAX));
  const [mine, setMine] = useState(saved?.mine ?? '');
  const [q, setQ] = useState('');
  const input = { borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, marginTop: 6, fontFamily: fonts.body, fontSize: 16, color: p.ink };

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = q.trim().length < 3 ? [] : TOPICS.filter((t) => !shown.includes(t.id) && words.every((w) => `${t.id} ${t.title}`.toLowerCase().includes(w))).slice(0, 6);
  const units = unitsForStory(on, [title, ...tags.flatMap((t) => t.hits)].join(' '));
  const go = (to: Parameters<typeof router.push>[0]) => {
    onLeave();
    router.push(to);
  };

  return (
    <View>
      <T v="small">{shown.length ? 'Tap a topic to drop it or bring it back.' : 'No clear match in this story. Search for the topic it belongs to.'}</T>
      {shown.map((id) => {
        const t = topic(id);
        const hit = tags.find((x) => x.id === id);
        const yes = on.includes(id);
        return (
          <Pressable key={id} onPress={() => setOn(yes ? on.filter((x) => x !== id) : on.length < MAX ? [...on, id] : on)} accessibilityRole="checkbox" accessibilityState={{ checked: yes }} accessibilityLabel={t?.title ?? id}>
            <Box tone={yes ? 'done' : undefined} style={{ marginTop: space.sm, padding: space.md }}>
              <T v="label">{paperShort(id.split('.')[0])}</T>
              <T v="h3">
                {yes ? '✓ ' : '○ '}
                {t?.title ?? id}
              </T>
              {hit ? <T v="small">Mentions {hit.hits.slice(0, 4).join(', ')}</T> : null}
              <Pressable accessibilityRole="link" accessibilityLabel={`Open topic: ${t?.title ?? id}`} hitSlop={8} onPress={() => go({ pathname: '/topic/[id]', params: { id } })} style={{ alignSelf: 'flex-start', marginTop: 4 }}>
                <T v="small" color={p.band}>
                  Open topic ›
                </T>
              </Pressable>
            </Box>
          </Pressable>
        );
      })}

      <TextInput value={q} onChangeText={setQ} placeholder="Add a topic: type a word, e.g. federalism" placeholderTextColor={p.mute} accessibilityLabel="Add a syllabus topic" style={[input, { marginTop: space.md }]} />
      {found.map((t) => (
        <Pressable
          key={t.id}
          accessibilityRole="button"
          accessibilityLabel={`Add ${t.title}`}
          onPress={() => {
            setShown([...shown, t.id]);
            if (on.length < MAX) setOn([...on, t.id]);
            setQ('');
          }}
          style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: p.line }}>
          <T v="body">
            + {paperShort(t.paper)}, {t.title}
          </T>
        </Pressable>
      ))}

      {units.length ? (
        <Section title="In your book">
          {units.map((u) => (
            <Pressable key={u.id} accessibilityRole="link" onPress={() => go({ pathname: '/unit/[id]', params: { id: u.id } })} style={{ paddingVertical: 10 }}>
              <T v="body" color={p.band}>
                {u.title} ›
              </T>
            </Pressable>
          ))}
        </Section>
      ) : null}

      <Section title="Your link, in one line" hint="How does this story show that topic at work? It comes back as a revision card.">
        <TextInput multiline value={mine} onChangeText={setMine} accessibilityLabel="Your link in one line" placeholder="e.g. A real case of a state using its power over…" placeholderTextColor={p.mute} style={[input, { minHeight: 72, textAlignVertical: 'top' }]} />
      </Section>
      <Row style={{ marginTop: space.lg }}>
        <Button kind="next" label={`Save under ${on.length} topic${on.length === 1 ? '' : 's'}`} disabled={!on.length} onPress={() => onSave(on, mine)} />
      </Row>
    </View>
  );
}
