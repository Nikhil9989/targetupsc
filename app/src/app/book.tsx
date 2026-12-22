import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Bar, LinkRow, Row, Screen, Section, T } from '@/components/ui';
import { DeckRow } from '@/components/slides';
import { BookHero } from '@/components/book-hero';
import { useDecks } from '@/content/decks';
import { READ_KEY, SUBJECTS, subjectOf, tocChapter, unitProgress, unitsForChapter, type Book, type ReadState, type TocRow } from '@/content/books';
import { useLayerColors } from '@/components/unit-blocks';
import { plural } from '@/core/time';
import { useKV } from '@/data/kv';
import { radius, space, usePalette } from '@/theme/tokens';

/**
 * A subject's books as Subject › Stage › Chapter › Section › Unit. Stages are concentric (core first), each
 * chapter opens to its TOC sections and the units written for them.
 */
export default function BookScreen() {
  const p = usePalette();
  const lc = useLayerColors();
  const { subject: sid, chapter } = useLocalSearchParams<{ subject?: string; chapter?: string }>();
  const s = subjectOf(sid ?? '') ?? SUBJECTS[0];
  const [read] = useKV<ReadState>(READ_KEY, {});
  const [open, setOpen] = useState<string | null>(chapter ?? null);
  const decks = useDecks();
  if (!s) return <Screen back="Back" title="Books"><T v="body" style={{ marginTop: space.lg }}>No books mapped yet.</T></Screen>;
  const b = s.books[0];
  const done = s.units.filter((u) => unitProgress(u, read) >= 1).length;
  const deckCount = decks.filter((d) => d.subject === s.id).length;

  return (
    <Screen back="Back" title={s.title}>
      <T v="h1" style={{ marginTop: space.lg }}>
        {s.title}
      </T>
      <T v="small">
        {b.title}, {b.publisher}
      </T>

      <View style={{ marginTop: space.lg }}>
        <BookHero subject={s.id} />
      </View>
      <View style={{ marginTop: space.lg }}>
        <Bar value={done / s.units.length} />
        <T v="small" style={{ marginTop: 6 }}>
          {done} of {s.units.length} units finished
        </T>
      </View>

      <View style={{ marginTop: space.md }}>
        <LinkRow label="Slide decks" hint={deckCount ? undefined : 'None yet'} href="/slides" right={deckCount ? String(deckCount) : undefined} />
      </View>

      {/* The key to the dots in each chapter. What each pass is for is on the website. */}
      <Row style={{ marginTop: space.lg, flexWrap: 'wrap' }} gap={space.md}>
        {Object.entries(s.layers).map(([k, l]) => (
          <Row key={k} gap={6}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: lc[+k] }} />
            <T v="small">
              Pass {k}: {l.name.toLowerCase().replace('india', 'India')}
            </T>
          </Row>
        ))}
      </Row>

      {b.stages.map((st, i) => (
        <Section key={st.name} title={`Stage ${i + 1}: ${st.name}`}>
          {st.chapters.map((c) => (
            <Chapter key={c.n} b={b} n={c.n} title={c.title} pages={c.pages} needs={c.needs} open={open === c.n} onToggle={() => setOpen(open === c.n ? null : c.n)} read={read} />
          ))}
        </Section>
      ))}
    </Screen>
  );
}

function Chapter({ b, n, title, pages, needs, open, onToggle, read }: { b: Book; n: string; title: string; pages: number; needs: string[]; open: boolean; onToggle: () => void; read: ReadState }) {
  const p = usePalette();
  const lc = useLayerColors();
  const units = unitsForChapter(b, n);
  const row = tocChapter(b, n);
  const sid = SUBJECTS.find((s) => s.books.includes(b))?.id;
  const decks = useDecks().filter((d) => d.subject === sid && d.chapter === Number(n) && !d.unit);
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: p.line }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Chapter ${n}, ${title}`} onPress={onToggle} style={{ paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: units.length ? p.bandBg : p.soft, alignItems: 'center', justifyContent: 'center' }}>
          <T v="h3" color={units.length ? p.onBand : p.mute}>
            {n}
          </T>
        </View>
        <View style={{ flex: 1 }}>
          <T v="h3">{title}</T>
          <T v="small">
            {units.length ? `${units.filter((u) => unitProgress(u, read) >= 1).length} of ${plural(units.length, 'unit')} done` : 'Units coming'}{needs.length ? `, after chapter ${needs.join(', ')}` : ''}
          </T>
        </View>
        <T v="h3" color={p.mute}>
          {open ? '–' : '+'}
        </T>
      </Pressable>
      {open ? (
        <View style={{ paddingLeft: space.md, paddingBottom: space.md }}>
          {decks.map((d) => (
            <DeckRow key={d.id} d={d} title={d.label ? `Chapter slides: ${d.label}` : 'Chapter slides'} />
          ))}
          {units.map((u) => {
            const pr = unitProgress(u, read);
            return (
              <Pressable key={u.id} accessibilityRole="link" onPress={() => router.push(`/unit/${u.id}`)} style={{ backgroundColor: p.soft, borderRadius: radius.md, padding: space.md, marginBottom: space.sm }}>
                <T v="h3">{u.title}</T>
                <T v="small">{pr >= 1 ? 'Finished' : pr > 0 ? `${Math.round(pr * 100)}% read` : `${u.cards.length} cards, ${u.mcqs.length} questions`}</T>
                <View style={{ marginTop: 6 }}>
                  <Bar value={pr} color={p.done} />
                </View>
              </Pressable>
            );
          })}
          {row?.[5].map((r) => <TocLine key={r[0]} r={r} depth={0} lc={lc} b={b} />)}
        </View>
      ) : null}
    </View>
  );
}

function TocLine({ r, depth, lc, b }: { r: TocRow; depth: number; lc: Record<number, string>; b: Book }) {
  const p = usePalette();
  const [n, title, page, layer, , kids, stale] = r;
  return (
    <View>
      <Row style={{ paddingVertical: 4, paddingLeft: depth * 16, alignItems: 'flex-start' }} gap={space.sm}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: lc[layer] ?? p.mute, marginTop: 7 }} />
        <T v={depth ? 'small' : 'body'} style={{ flex: 1 }} color={depth ? p.mute : p.ink}>
          {n} {title}
          {stale ? <T v="small" color={p.amber}> · update: {stale}</T> : null}
        </T>
        <T v="small">p{page}</T>
      </Row>
      {depth < 1 ? kids.map((k) => <TocLine key={k[0]} r={k} depth={depth + 1} lc={lc} b={b} />) : null}
    </View>
  );
}
