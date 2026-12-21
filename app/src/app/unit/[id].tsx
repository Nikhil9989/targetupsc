import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { MindMap } from '@/components/lesson-visuals';
import { DeckRow } from '@/components/slides';
import { Blocks, Rich } from '@/components/unit-blocks';
import { Bar, Box, Button, Row, Screen, Section, T, Why } from '@/components/ui';
import { cardId, GROUPS, READ_KEY, sectionsIn, unitById, unitProgress, type GroupId, type ReadState, type Unit, type UnitSection } from '@/content/books';
import { useDecks } from '@/content/decks';
import { topic } from '@/content/syllabus';
import { addCard, deckPaperOfTopic, DECK_KEY, type Card } from '@/core/deck';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/**
 * One book unit, taught from zero. Its 15 parts sit in four groups, one group on screen at a time:
 * Learn (words, story, definitions, how it is built) › See it (tree, hooks, board) › Go deeper (India's system,
 * live data, traps, links) › Test yourself (explain back, cards, questions).
 */
export default function UnitScreen() {
  const p = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const u = unitById(String(id));
  const [read, setRead] = useKV<ReadState>(READ_KEY, {});
  const [, setLast] = useKV<string | null>('book-last', null);
  const [g, setG] = useState<GroupId>('learn');
  const decks = useDecks().filter((d) => d.unit === String(id));
  useEffect(() => {
    if (u) setLast(u.id);
  }, [u?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!u)
    return (
      <Screen back="Book" title="Unit">
        <T v="body" style={{ marginTop: space.lg }}>
          This unit is not in the app yet.
        </T>
      </Screen>
    );

  const mine = read[u.id] ?? [];
  const mark = (sid: string, on: boolean) => setRead((r) => ({ ...r, [u.id]: on ? [...new Set([...(r[u.id] ?? []), sid])] : (r[u.id] ?? []).filter((x) => x !== sid) }));
  const gi = GROUPS.findIndex((x) => x.id === g);
  const next = GROUPS[gi + 1];

  return (
    <Screen back="Book" title={`Pages ${u.pages}`}>
      <T v="label" style={{ marginTop: space.lg }}>
        Book sections {u.bookSections[0]} to {u.bookSections[u.bookSections.length - 1]}
      </T>
      <T v="h1">{u.title}</T>
      <T v="note" style={{ marginTop: space.xs }}>
        {u.time}
      </T>
      {/* Slides made from this unit, when there are any: read through or present (dual coding). */}
      {decks.map((d) => (
        <DeckRow key={d.id} d={d} />
      ))}
      {/* Reference facts as labelled rows, so the eye can skip them and land on the lesson (cognitive load). */}
      <View style={{ marginTop: space.md, gap: space.sm }}>
        <Fact k="Syllabus">
          {u.syllabus.map((t) => (
            <Pressable key={t} accessibilityRole="link" onPress={() => router.push(`/topic/${t}`)} style={{ paddingVertical: 2 }}>
              <T v="note" color={p.band}>
                {topic(t)?.title ?? t}
              </T>
            </Pressable>
          ))}
        </Fact>
        {u.ring1.length ? (
          <Fact k="Read first">
            <T v="note" color={p.ink}>NCERT {u.ring1.join('; ')}</T>
          </Fact>
        ) : null}
        {u.buildsOn.length ? (
          <Fact k="Builds on">
            <T v="note" color={p.ink}>{u.buildsOn.join(', ')}</T>
          </Fact>
        ) : null}
        <Fact k="Facts checked">
          <T v="note" color={p.ink}>{u.checked}</T>
        </Fact>
      </View>
      <View style={{ marginTop: space.lg }}>
        <Bar value={unitProgress(u, read)} color={p.done} />
        <T v="note" style={{ marginTop: 6 }}>
          {mine.length} of {u.sections.length} parts done
        </T>
      </View>

      {/* Four groups in reading order: numbered, a tick once every part in it is done. */}
      <Row style={{ marginTop: space.lg, alignItems: 'stretch' }} gap={4}>
        {GROUPS.map((x, i) => {
          const ss = sectionsIn(u, x.id);
          const d = ss.filter((s) => mine.includes(s.id)).length;
          return (
            <Pressable
              key={x.id}
              onPress={() => setG(x.id)}
              accessibilityRole="tab"
              accessibilityLabel={`${x.title}, ${d} of ${ss.length} done`}
              accessibilityState={{ selected: g === x.id }}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.sm, backgroundColor: g === x.id ? p.soft : 'transparent' }}>
              <T v="h3" color={d === ss.length ? p.done : g === x.id ? p.band : p.mute}>
                {d === ss.length ? '✓' : i + 1}
              </T>
              <T v="small" color={g === x.id ? p.ink : p.mute} style={{ textAlign: 'center' }}>
                {x.title}
              </T>
            </Pressable>
          );
        })}
      </Row>
      <T v="note" style={{ marginTop: space.sm }}>
        {GROUPS[gi].hint}
      </T>

      {sectionsIn(u, g).map((s) => (
        <Part key={s.id} u={u} s={s} done={mine.includes(s.id)} onDone={(on) => mark(s.id, on)} />
      ))}

      {next ? <Button style={{ marginTop: space.xl }} kind="next" label={`Next: ${next.title}`} onPress={() => setG(next.id)} /> : <Button style={{ marginTop: space.xl }} kind="ghost" label="Back to the book" onPress={() => router.back()} />}

      <Why
        items={[
          ['Four groups, one on screen', 'Fifteen parts at once is a wall; four steps are startable (chunking, cognitive load).'],
          ['Words and a story before definitions', 'A plain picture first gives the exact terms something to attach to (advance organiser, concrete before abstract).'],
          ['Tree and board beside the text', 'Words plus a picture are remembered better than words alone (dual coding).'],
          ['Explain it back before the answers', 'Producing it shows what you really know (Feynman technique, generation effect).'],
          ['Cards join your deck, questions answer instantly', 'Spaced retrieval keeps it; quick feedback fixes errors while fresh (testing effect, FSRS).'],
        ]}
      />
    </Screen>
  );
}

/** One labelled reference row: the label on its own line in the muted ink, the value under it. */
function Fact({ k, children }: { k: string; children: ReactNode }) {
  return (
    <View>
      <T v="note">{k}</T>
      {children}
    </View>
  );
}

function Part({ u, s, done, onDone }: { u: Unit; s: UnitSection; done: boolean; onDone: (on: boolean) => void }) {
  const p = usePalette();
  const title = s.title.replace(/\s*\(.*\)\s*$/, '');
  const sub = s.title.match(/\((.*)\)\s*$/)?.[1];
  return (
    <Section title={title} hint={sub ? sub[0].toUpperCase() + sub.slice(1) : undefined} right={done ? <T v="note" color={p.done}>Done</T> : undefined}>
      {s.special === 'tree' ? <MindMap center={u.tree.k} nodes={u.tree.kids ?? []} levels /> : null}
      {s.special === 'explain' ? <ExplainBack u={u} /> : null}
      {s.special === 'cards' ? <Cards u={u} /> : null}
      {s.special === 'mcqs' ? <Mcqs u={u} /> : null}
      {s.special === 'trend' ? (
        // Old figures are kept on purpose: an exam or interviewer may quote them, and the trend is the story.
        <T v="note" color={p.mute}>Older figures are kept on purpose. Say the year with the number: "that was the 2023-24 figure; it is now…"</T>
      ) : null}
      {s.blocks.length ? (
        <View style={{ marginTop: s.special ? space.lg : 0 }}>
          <Blocks blocks={s.blocks} />
        </View>
      ) : null}
      <Button style={{ marginTop: space.md }} small kind="quiet" label={done ? 'Done (tap to undo)' : 'Got it'} onPress={() => onDone(!done)} />
    </Section>
  );
}

const KIND: Record<string, string> = { foundation: 'Explain the basics', application: 'Apply it', link: 'Link it', compare: 'Compare' };

function ExplainBack({ u }: { u: Unit }) {
  const p = usePalette();
  const [txt, setTxt] = useKV<Record<string, string>>('book-explain-' + u.id, {});
  const [shown, setShown] = useState<Record<number, boolean>>({});
  const [hit, setHit] = useState<Record<string, boolean>>({});
  return (
    <View style={{ gap: space.lg }}>
      <T v="small">Write it as if teaching a Class 10 student, without looking. Then open the key points and tick the ones you said.</T>
      {u.explain.map((e, i) => {
        const v = txt[i] ?? '';
        return (
          <View key={i} style={{ gap: space.sm }}>
            <T v="label">{KIND[e.kind] ?? e.kind}</T>
            <Rich s={e.prompt} />
            <TextInput
              multiline
              value={v}
              onChangeText={(t) => setTxt((o) => ({ ...o, [i]: t }))}
              placeholder="In your own words…"
              placeholderTextColor={p.mute}
              accessibilityLabel={`Your explanation ${i + 1}`}
              style={{ minHeight: 110, borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink, textAlignVertical: 'top' }}
            />
            {shown[i] ? (
              <Box tone="soft">
                <T v="h3">Did you say…</T>
                {e.keys.map((k, j) => {
                  const on = !!hit[`${i}-${j}`];
                  return (
                    <Pressable key={j} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setHit((h) => ({ ...h, [`${i}-${j}`]: !on }))} style={{ flexDirection: 'row', gap: space.sm, paddingVertical: 6 }}>
                      <T v="h3" color={on ? p.done : p.mute}>
                        {on ? '☑' : '☐'}
                      </T>
                      <View style={{ flex: 1 }}>
                        <Rich s={k} v="body" />
                      </View>
                    </Pressable>
                  );
                })}
                <T v="small">
                  {e.keys.filter((_, j) => hit[`${i}-${j}`]).length} of {e.keys.length}. Missed ones are what to reread.
                </T>
              </Box>
            ) : (
              <Button small kind="quiet" label={v.trim().length < 20 ? 'Write a little first' : 'Show the key points'} disabled={v.trim().length < 20} onPress={() => setShown((s) => ({ ...s, [i]: true }))} />
            )}
          </View>
        );
      })}
    </View>
  );
}

function Cards({ u }: { u: Unit }) {
  const p = usePalette();
  const [deck] = useKV<Card[]>(DECK_KEY, []);
  const [flip, setFlip] = useState<Record<number, boolean>>({});
  const ids = u.cards.map((_, i) => cardId(u, i));
  const have = new Set(deck.map((c) => c.id));
  const inDeck = ids.filter((x) => have.has(x)).length;
  const addAll = () =>
    u.cards.forEach((c, i) =>
      addCard({ id: cardId(u, i), q: c.q, a: c.a, src: 'theme', paper: deckPaperOfTopic(u.syllabus[0]), topics: u.syllabus, from: { source: u.title } }),
    );
  return (
    <View style={{ gap: space.sm }}>
      <T v="small">Say the answer out loud, then tap to check.</T>
      {u.cards.map((c, i) => (
        <Pressable key={i} accessibilityRole="button" accessibilityLabel={flip[i] ? c.a : c.q} onPress={() => setFlip((f) => ({ ...f, [i]: !f[i] }))} style={{ borderWidth: 1, borderColor: flip[i] ? p.done : p.line, borderRadius: radius.md, padding: space.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label">
              Card {i + 1}
              {c.refresh ? ' · refresh with new data' : ''}
            </T>
            <T v="small">{flip[i] ? 'answer' : 'tap'}</T>
          </Row>
          <Rich s={flip[i] ? c.a : c.q} v="body" />
        </Pressable>
      ))}
      {inDeck === ids.length ? (
        <T v="small" color={p.done}>
          ✓ All {ids.length} cards are in your deck. They come back for revision on their own.
        </T>
      ) : (
        <Button kind="primary" label={inDeck ? `Add the other ${ids.length - inDeck} cards to my deck` : `Add these ${ids.length} cards to my deck`} onPress={addAll} />
      )}
    </View>
  );
}

function Mcqs({ u }: { u: Unit }) {
  const p = usePalette();
  const [pick, setPick] = useState<Record<number, number>>({});
  const answered = Object.keys(pick).length;
  const right = u.mcqs.filter((m, i) => pick[i] === m.answer).length;
  return (
    <View style={{ gap: space.lg }}>
      {u.mcqs.map((m, i) => (
        <View key={i} style={{ gap: space.sm }}>
          <T v="label">Prelims question {i + 1}</T>
          <Rich s={m.q} />
          {m.options.map((o, j) => {
            const chosen = pick[i] === j;
            const shown = pick[i] !== undefined;
            const good = shown && j === m.answer;
            return (
              <Pressable
                key={j}
                accessibilityRole="radio"
                accessibilityState={{ selected: chosen }}
                disabled={shown}
                onPress={() => setPick((x) => ({ ...x, [i]: j }))}
                style={{ borderWidth: 1, borderRadius: radius.sm, padding: space.md, borderColor: good ? p.done : chosen ? p.amber : p.line, backgroundColor: good ? p.doneSoft : chosen ? p.amberSoft : 'transparent' }}>
                <T v="body">
                  ({'abcd'[j]}) {o}
                </T>
              </Pressable>
            );
          })}
          {pick[i] !== undefined ? (
            <T v="body" color={pick[i] === m.answer ? p.done : p.amber}>
              {pick[i] === m.answer ? 'Right. ' : `The answer is (${'abcd'[m.answer]}). `}
              <T v="body">{m.why}</T>
            </T>
          ) : null}
        </View>
      ))}
      {answered === u.mcqs.length ? (
        <Box tone={right === answered ? 'done' : 'amber'}>
          <T v="h3">
            {right} of {answered} right
          </T>
          <T v="small">{right === answered ? 'Clean. Now try the Mains question below.' : 'Reread the parts behind the ones you missed, then try again tomorrow.'}</T>
          <Button small kind="quiet" style={{ marginTop: space.sm }} label="Try again" onPress={() => setPick({})} />
        </Box>
      ) : null}
    </View>
  );
}
