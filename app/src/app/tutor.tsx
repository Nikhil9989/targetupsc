import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput } from 'react-native';

import { Talk } from '@/components/talk';
import { LinkRow, Screen, T } from '@/components/ui';
import { stepOn } from '@/core/book-plan';
import { today as todayInfo } from '@/core/schedule';
import { subjectOf } from '@/core/talk';
import { paperShort, topic, TOPICS } from '@/content/syllabus';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/** Teach Me Better: any syllabus topic, taught in conversation. Pick one, then it is just a talk. */
export default function TeachMeBetter() {
  const p = usePalette();
  const params = useLocalSearchParams<{ topic?: string; ask?: string }>();
  const [topicId, setTopicId] = useState(params.topic && topic(params.topic) ? params.topic : '');
  const [search, setSearch] = useState('');
  const s = topicId ? subjectOf(topicId) : undefined;
  if (s) return <Talk key={s.id} subject={s} ask={topicId === params.topic ? params.ask : undefined} onChange={() => setTopicId('')} />;

  const q = search.trim().toLowerCase();
  const hits = q ? TOPICS.filter((t) => t.title.toLowerCase().includes(q) || t.id.toLowerCase().includes(q)).slice(0, 20) : [];
  return (
    <Screen back="Back" title="Teach Me Better">
      <T v="h2" style={{ marginTop: space.lg }}>
        What shall we talk about?
      </T>
      <TextInput value={search} onChangeText={setSearch} placeholder="Search the syllabus: monsoon, federalism, ARIMA…" placeholderTextColor={p.mute} style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink, marginTop: space.md }} />
      {hits.map((t) => (
        <LinkRow key={t.id} label={t.title} hint={paperShort(t.paper)} onPress={() => setTopicId(t.id)} />
      ))}
      {!q ? (
        <>
          <T v="label" style={{ marginTop: space.lg }}>
            From today’s unit
          </T>
          {(stepOn()?.unit.syllabus ?? todayInfo().anchor.topics)
            .slice(0, 3)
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
