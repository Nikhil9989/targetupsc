import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Chip, Row, Screen, Section, T } from '@/components/ui';
import { GLOSSARY } from '@/content/glossary';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/** Every exam and app word in one place, searchable. */
export default function Glossary() {
  const p = usePalette();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'exam' | 'app'>('exam');
  const s = q.trim().toLowerCase();
  const rows = GLOSSARY.filter((x) => (s ? (x.k + ' ' + x.v).toLowerCase().includes(s) : x.kind === kind));
  return (
    <Screen back="Back" title="Words used here">
      <TextInput value={q} onChangeText={setQ} placeholder="Search: cut-off, ring, PYQ…" placeholderTextColor={p.mute} accessibilityLabel="Search words" style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink, marginTop: space.lg }} />
      {!s ? (
        <Row style={{ marginTop: space.sm }}>
          <Chip label="The exam" selected={kind === 'exam'} onPress={() => setKind('exam')} />
          <Chip label="This app" selected={kind === 'app'} onPress={() => setKind('app')} />
        </Row>
      ) : null}
      <Section title={s ? `${rows.length} found` : kind === 'exam' ? 'The exam' : 'This app'}>
        {rows.map((x) => (
          <View key={x.k} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: p.line }}>
            <T v="h3">{x.k}</T>
            <T v="body">{x.v}</T>
          </View>
        ))}
      </Section>
    </Screen>
  );
}
