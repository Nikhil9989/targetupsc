import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { Box, Chip, LinkRow, Row, Screen, Section, T, Why } from '@/components/ui';
import { getCov } from '@/core/coverage';
import { SUBJECTS } from '@/content/books';
import { getPacks, packsInOrder, type Pack } from '@/content/packs';
import { PAPERS, paperShort, SECTIONS, TOPICS } from '@/content/syllabus';
import { useKV } from '@/data/kv';
import { fonts, paperColor, radius, space, usePalette } from '@/theme/tokens';

/** Library and notes: browse every syllabus topic, your notes, and what Studio has sent from your lectures. */
export default function Library() {
  const p = usePalette();
  const [q, setQ] = useState('');
  const [paper, setPaper] = useState<string>('GS1');
  const [filter, setFilter] = useState<'all' | 'notes' | 'gaps'>('all');
  const [cov] = useKV('syl-cov', getCov());
  const [notes] = useKV<Record<string, string>>('lib-notes', {});
  const [packs] = useKV<Record<string, Pack>>('tmb-packs', getPacks());
  const ql = q.trim().toLowerCase();
  const pass = (id: string) => (filter === 'notes' ? !!notes[id]?.trim() : filter === 'gaps' ? cov[id]?.l == null : true);
  const hits = ql ? TOPICS.filter((t) => (t.title.toLowerCase().includes(ql) || t.id.toLowerCase().includes(ql) || (notes[t.id] ?? '').toLowerCase().includes(ql)) && pass(t.id)) : null;
  const lectures = packsInOrder(packs).reverse(); // newest lecture first, whatever order they synced in

  const Row1 = ({ id, title }: { id: string; title: string }) => {
    const c = cov[id];
    return (
      <Pressable onPress={() => router.push({ pathname: '/topic/[id]', params: { id } })} accessibilityRole="link" style={({ pressed }) => ({ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: p.line, opacity: pressed ? 0.7 : 1 })}>
        <Row>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c?.d != null ? p.done : c?.l != null ? p.rec : p.soft }} />
          <View style={{ flex: 1 }}>
            <T v="body">{title}</T>
            <T v="small" style={{ fontSize: 12.5 }}>
              {id}
              {notes[id]?.trim() ? ', ✎ note' : ''}
            </T>
          </View>
        </Row>
      </Pressable>
    );
  };

  return (
    <Screen back="Back" title="Library">
      <TextInput value={q} onChangeText={setQ} placeholder="Search topics and your notes" placeholderTextColor={p.mute} style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: 10, fontFamily: fonts.body, fontSize: 16, color: p.ink, marginTop: space.lg }} />
      <Row style={{ marginTop: space.sm }}>
        {(
          [
            ['all', 'All'],
            ['notes', 'With notes'],
            ['gaps', 'Not reached'],
          ] as const
        ).map(([k, l]) => (
          <Chip key={k} label={l} selected={filter === k} onPress={() => setFilter(k)} />
        ))}
      </Row>

      {hits ? (
        <Section title={`${hits.length} found`}>
          {hits.slice(0, 60).map((t) => (
            <Row1 key={t.id} id={t.id} title={t.title} />
          ))}
        </Section>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: space.md }}>
            {PAPERS.map((x) => (
              <Chip key={x.id} label={paperShort(x.id)} color={paperColor(p, x.id)} selected={paper === x.id} onPress={() => setPaper(x.id)} />
            ))}
          </ScrollView>
          <T v="small" style={{ marginTop: 4 }}>
            {PAPERS.find((x) => x.id === paper)?.name}
          </T>
          {SECTIONS.filter((s) => s.paper === paper).map((s) => {
            const ts = TOPICS.filter((t) => t.paper === paper && t.section === s.code && pass(t.id));
            if (!ts.length) return null;
            return (
              <View key={s.code} style={{ marginTop: space.lg }}>
                <T v="label">{s.heading}</T>
                {ts.map((t) => (
                  <Row1 key={t.id} id={t.id} title={t.title} />
                ))}
              </View>
            );
          })}
        </>
      )}

      {!hits && SUBJECTS.length ? (
        <Section title="Books" hint="Standard books mapped to the syllabus, taught unit by unit.">
          {SUBJECTS.map((b) => (
            <LinkRow key={b.id} label={b.title} hint={`${b.books[0].title} · ${b.units.length} unit${b.units.length === 1 ? '' : 's'} ready`} onPress={() => router.push({ pathname: '/book', params: { subject: b.id } })} />
          ))}
        </Section>
      ) : null}

      <Section title="From TeachMeBetter Studio" hint="Lectures and PDFs turned into notes and cards on your desktop.">
        {lectures.length ? (
          lectures.map((pk) => (
            <Box key={pk.sourceId} style={{ marginBottom: space.sm }}>
              <T v="label">{pk.kind === 'document' ? `PDF, ${pk.pages ?? '?'} pages` : 'Lecture'}</T>
              <T v="h3">{pk.title}</T>
              <T v="small">
                {pk.sections.length} sections, {pk.cards.length} cards, {[...new Set(pk.sections.flatMap((s) => s.topics.map((t) => t.id)))].slice(0, 4).join(', ')}
              </T>
            </Box>
          ))
        ) : (
          <T v="small">Nothing synced yet.</T>
        )}
      </Section>

      <Why
        items={[
          ['Organised like the syllabus', 'Every note sits under the paper and topic it serves, so finding it costs nothing (chunking, retrieval cues).'],
          ['Your notes are searchable', 'Writing in your own words, then finding it fast, makes notes worth keeping (generation effect).'],
          ['A dot for coverage', 'You always see where a topic stands (visible progress).'],
        ]}
      />
    </Screen>
  );
}
