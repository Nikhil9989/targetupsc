import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Bar, Box, LinkRow, Row, Screen, Section, T, Why } from '@/components/ui';
import { DeckRow } from '@/components/slides';
import { useDecks } from '@/content/decks';
import { READ_KEY, SUBJECTS, subjectOf, tocChapter, unitProgress, unitsForChapter, type Book, type ReadState, type TocRow } from '@/content/books';
import { useLayerColors } from '@/components/unit-blocks';
import { useKV } from '@/data/kv';
import { radius, space, usePalette } from '@/theme/tokens';

/**
 * A subject's books as Subject › Stage › Chapter › Section › Unit. Stages are concentric (core first), each
 * chapter opens to its TOC sections and the units written for them.
 */
export default function BookScreen() {
  const p = usePalette();
  const lc = useLayerColors();
  const { subject: sid } = useLocalSearchParams<{ subject?: string }>();
  const s = subjectOf(sid ?? '') ?? SUBJECTS[0];
  const [read] = useKV<ReadState>(READ_KEY, {});
  const [last] = useKV<string | null>('book-last', null);
  const [open, setOpen] = useState<string | null>(null);
  const decks = useDecks();
  if (!s) return <Screen back="Back" title="Books"><T v="body" style={{ marginTop: space.lg }}>No books mapped yet.</T></Screen>;
  const b = s.books[0];
  const lastUnit = s.units.find((u) => u.id === last);
  const done = s.units.filter((u) => unitProgress(u, read) >= 1).length;
  const deckCount = decks.filter((d) => d.subject === s.id).length;

  return (
    <Screen back="Back" title={s.title}>
      <T v="label" style={{ marginTop: space.lg }}>
        Ring {b.ring}: the standard book
      </T>
      <T v="h1">{b.title}</T>
      <T v="small">
        {b.publisher}, {b.edition} edition. The book’s own data is as of {b.dataAsOf}; units bring it up to date from official sources.
      </T>

      <Box tone="soft" style={{ marginTop: space.lg }}>
        <T v="h3">
          {s.units.length} unit{s.units.length === 1 ? '' : 's'} ready, {done} finished
        </T>
        <T v="small">Each unit teaches a part of the book from zero, in four groups: Learn, See it, Go deeper, Test yourself.</T>
        <T v="small" style={{ marginTop: 4 }}>
          {s.unitCoverage.taught} of {s.unitCoverage.entries} book sections taught so far.
        </T>
        {lastUnit ? (
          <Pressable accessibilityRole="link" onPress={() => router.push(`/unit/${lastUnit.id}`)} style={{ marginTop: space.md, backgroundColor: p.bandBg, borderRadius: radius.md, padding: space.md }}>
            <T v="label" color={p.onBand}>
              Continue
            </T>
            <T v="h3" color={p.onBand}>
              {lastUnit.title}
            </T>
            <View style={{ marginTop: 6 }}>
              <Bar value={unitProgress(lastUnit, read)} color={p.sun} track="rgba(255,255,255,0.25)" />
            </View>
          </Pressable>
        ) : null}
      </Box>

      <View style={{ marginTop: space.md }}>
        <LinkRow label="Slide decks" hint={deckCount ? `${deckCount} made from these units in NotebookLM. Read through or present.` : 'None yet. Make one in NotebookLM from a unit.'} href="/slides" right={deckCount ? String(deckCount) : undefined} />
      </View>

      <Section title="Read it in three passes" hint="Read one layer across all chapters before going deeper: the big picture first.">
        {Object.entries(s.layers).map(([k, l]) => (
          <Row key={k} style={{ alignItems: 'flex-start', marginBottom: space.sm }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: lc[+k], marginTop: 6 }} />
            <View style={{ flex: 1 }}>
              <T v="h3">
                {l.name} <T v="small">· {b.pagesByLayer[k] ?? 0} pages</T>
              </T>
              <T v="small">{l.what}</T>
            </View>
          </Row>
        ))}
      </Section>

      {b.stages.map((st, i) => (
        <Section key={st.name} title={`Stage ${i + 1}: ${st.name}`} hint={i === 0 ? 'Start here. Each stage builds on the one before.' : undefined}>
          {st.chapters.map((c) => (
            <Chapter key={c.n} b={b} n={c.n} title={c.title} pages={c.pages} needs={c.needs} open={open === c.n} onToggle={() => setOpen(open === c.n ? null : c.n)} read={read} />
          ))}
        </Section>
      ))}

      {s.thin.length ? (
        <Section title="Where the book is thin" hint="Syllabus lines it covers lightly, and where the units fill them from.">
          {s.thin.map((t) => (
            <View key={t.topic + t.need} style={{ paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: p.line }}>
              <T v="h3">{t.need}</T>
              <T v="small">Fill from: {t.fill}</T>
            </View>
          ))}
        </Section>
      ) : null}

      <Why
        items={[
          ['Stages, core first', 'New ideas stick when they hang on ones you already have (advance organiser, schema building).'],
          ['Chapters closed until tapped', 'One chapter at a time keeps the screen light (progressive disclosure, cognitive load).'],
          ['A dot per section for its layer', 'You see at a glance what to read now and what to leave for a later pass (spiral curriculum).'],
          ['Continue on top with a bar', 'Picking up where you stopped is one tap, and a part-filled bar pulls you to finish (Zeigarnik, goal-gradient).'],
        ]}
      />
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
            {pages} pages{needs.length ? ` · after Ch ${needs.join(', ')}` : ''} · {units.length ? `${units.length} unit${units.length === 1 ? '' : 's'} ready` : 'units coming'}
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
                <T v="label">Unit · pages {u.pages}</T>
                <T v="h3">{u.title}</T>
                <T v="small">{pr >= 1 ? 'Finished' : pr > 0 ? `${Math.round(pr * 100)}% read` : `${u.sections.length} parts · ${u.cards.length} cards · ${u.mcqs.length} questions`}</T>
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
