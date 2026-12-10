import { queueEdit } from '@/content/studio';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

import { Bar, Box, Button, Chip, Ring, Row, Screen, Section, Sheet, T, Why } from '@/components/ui';
import {
  DECK_KEY,
  SECS_PER_CARD,
  SOURCES,
  forecast,
  getDeck,
  intervalText,
  isLeech,
  queue,
  rate,
  retention,
  stage,
  tallyKey,
  updateCard,
  type Card,
  type DayTally,
  type Source,
} from '@/core/deck';
import * as FSRS from '@/core/fsrs';
import { dayNo } from '@/core/time';
import { keepCard, pendingCards, skipCard } from '@/content/packs';
import { useKV } from '@/data/kv';
import { fonts, paperColor, radius, space, usePalette } from '@/theme/tokens';

const PAPER_FILTERS = [
  ['all', 'All'],
  ['GS1', 'GS I'],
  ['GS2', 'GS II'],
  ['GS3', 'GS III'],
  ['GS4', 'GS IV'],
  ['PSIR', 'PSIR'],
  ['STAT', 'Statistics'],
  ['PRE', 'Prelims'],
] as const;

/** Revision deck: recall before you see the answer, FSRS decides when each card returns. */
export default function Revise() {
  const p = usePalette();
  const today = dayNo();
  const [deck] = useKV<Card[]>(DECK_KEY, getDeck());
  const [tally] = useKV<DayTally>(tallyKey(today), { n: 0, ok: 0, nw: 0 });
  useKV('tmb-inbox', { kept: [], skipped: [] }); // re-render when the inbox changes
  useKV('tmb-packs', {});
  const [fP, setFP] = useState<string>('all');
  const [fS, setFS] = useState<string>('all');
  const [shown, setShown] = useState(false);
  const [cap, setCap] = useState<number | null>(null);
  const [edit, setEdit] = useState<Card | null>(null);

  const match = (c: Card) => (fP === 'all' || c.paper === fP) && (fS === 'all' || c.src === fS);
  const q = useMemo(() => queue(deck, today, match), [deck, today, fP, fS, tally]); // eslint-disable-line react-hooks/exhaustive-deps
  const shownQ = cap != null ? q.slice(0, Math.max(0, cap - tally.n)) : q;
  const card = shownQ[0];
  const total = q.length + tally.n;
  const pend = pendingCards();
  const ret = retention(today);
  const fc = forecast(deck, today);
  const leeches = deck.filter(isLeech);
  const stages = { new: 0, learn: 0, young: 0, mature: 0 } as Record<string, number>;
  deck.forEach((c) => stages[stage(c)]++);
  const ivs = card ? FSRS.preview(card, today) : null;

  const answer = (r: FSRS.Rating) => {
    if (!card) return;
    rate(card.id, r, today);
    setShown(false);
  };

  return (
    <Screen back="Today" title="Revision">
      <Row style={{ marginTop: space.lg }} gap={space.lg}>
        <View style={{ width: 120, height: 120, alignItems: 'center', justifyContent: 'center' }}>
          <RingLite value={total ? tally.n / total : 1} color={q.length ? p.sun : p.done} />
          <T v="num" style={{ fontSize: 30 }}>
            {q.length}
          </T>
          <T v="small" style={{ fontSize: 12 }}>
            {q.length === 1 ? 'card due' : 'due today'}
          </T>
        </View>
        <View style={{ flex: 1 }}>
          <T v="label">{tally.n ? `${tally.n} done today` : 'Fresh for today'}</T>
          <T v="h2">{!deck.length ? 'No cards yet' : q.length ? `About ${Math.max(1, Math.round((q.length * SECS_PER_CARD) / 60))} minutes` : 'All caught up'}</T>
          <T v="small">{deck.length} cards in deck</T>
          {q.length > 10 && cap == null ? <Button small kind="ghost" style={{ marginTop: 8, alignSelf: 'flex-start' }} label="Just 10 today" onPress={() => setCap(tally.n + 10)} /> : null}
        </View>
      </Row>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: space.lg }}>
        {PAPER_FILTERS.map(([k, l]) => (
          <Chip key={k} label={l} selected={fP === k} color={k === 'all' ? p.band : paperColor(p, k)} onPress={() => setFP(k)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {(['all', ...Object.keys(SOURCES)] as string[]).map((k) => (
          <Chip key={k} label={k === 'all' ? 'Any source' : SOURCES[k as Source]} selected={fS === k} onPress={() => setFS(k)} />
        ))}
      </ScrollView>

      {card ? (
        <Box style={{ marginTop: space.lg, minHeight: 220 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label" color={paperColor(p, card.paper ?? 'PRE')}>
              {card.sj ?? card.paper}
            </T>
            <T v="label">{SOURCES[card.src as Source] ?? ''}</T>
          </Row>
          <T v="h2" style={{ marginTop: space.md }}>
            {card.q}
          </T>
          {shown ? (
            <>
              <View style={{ height: 1, backgroundColor: p.line, marginVertical: space.lg }} />
              <T v="body">{card.a}</T>
              <Row style={{ marginTop: space.xl }} gap={space.sm}>
                {(['Again', 'Good', 'Easy'] as const).map((l, r) => (
                  <View key={l} style={{ flex: 1 }}>
                    <Button kind={r === 0 ? 'quiet' : r === 1 ? 'primary' : 'ghost'} label={l} accessibilityLabel={`${l}, back ${intervalText(ivs![r])}`} onPress={() => answer(r as FSRS.Rating)} />
                    <T v="small" style={{ textAlign: 'center', fontSize: 12, marginTop: 4 }}>
                      {intervalText(ivs![r])}
                    </T>
                  </View>
                ))}
              </Row>
            </>
          ) : (
            <Button style={{ marginTop: space.xl }} kind="next" label="Show answer" onPress={() => setShown(true)} />
          )}
        </Box>
      ) : !deck.length ? (
        <Box tone="soft" style={{ marginTop: space.lg }}>
          <T v="h2">Your deck starts empty</T>
          <T v="body" style={{ marginTop: space.sm }}>
            Every card here will be one you made from your own study: closing a theme in Learn, a quiz question you missed, a news story, a gap in your explanation, or a lecture Studio processed.
          </T>
          <Button kind="next" label="Start today’s theme" onPress={() => router.push('/learn')} style={{ marginTop: space.md }} />
        </Box>
      ) : (
        <Box tone="done" style={{ marginTop: space.lg, alignItems: 'center' }}>
          <T v="h2" color={p.done}>
            ✓ {cap != null && q.length ? 'Ten done. That counts.' : 'All caught up'}
          </T>
          <T v="small">{cap != null && q.length ? `${q.length} more are waiting if you want them.` : 'Tomorrow’s cards are already scheduled.'}</T>
          {cap != null && q.length ? <Button small kind="ghost" style={{ marginTop: 8 }} label="Keep going" onPress={() => setCap(null)} /> : null}
        </Box>
      )}

      {pend.length ? (
        <Section title="Inbox" hint="New cards from your lectures and books. Keep the ones worth remembering." right={<T v="label">{pend.length} waiting</T>}>
          {pend.slice(0, 3).map((c) => (
            <Box key={c.key} style={{ marginBottom: space.sm }}>
              <T v="h3">{c.front}</T>
              <T v="small" style={{ marginTop: 4 }}>
                {c.back}
              </T>
              <T v="small" style={{ fontSize: 12, marginTop: 4 }}>
                {c.pack.title}
                {c.at != null ? `, ${c.pack.kind === 'document' ? 'p.' + c.at : `${Math.floor(c.at / 60)}:${String(Math.floor(c.at % 60)).padStart(2, '0')}`}` : ''}
                {c.topics.length ? ', ' + c.topics.join(', ') : ', not tagged yet'}
              </T>
              <Row style={{ marginTop: space.sm }}>
                <Button small label="Keep" onPress={() => keepCard(c)} />
                <Button small kind="quiet" label="Skip" onPress={() => skipCard(c.key)} />
              </Row>
            </Box>
          ))}
          {pend.length > 3 ? <Button kind="ghost" label={`Keep all ${pend.length}`} onPress={() => pend.forEach((c) => keepCard(c))} /> : null}
        </Section>
      ) : null}

      <Section title="Deck health" hint="Last 30 days. Aim for 85–90% remembered.">
        <Row gap={space.lg}>
          <View style={{ flex: 1 }}>
            <T v="num">{ret == null ? '–' : Math.round(ret * 100) + '%'}</T>
            <T v="small">remembered</T>
          </View>
          <View style={{ flex: 2 }}>
            {(['new', 'learn', 'young', 'mature'] as const).map((s) => (
              <Row key={s} style={{ marginBottom: 3 }}>
                <T v="small" style={{ width: 74, fontSize: 12.5 }}>
                  {{ new: 'Not seen', learn: 'Learning', young: 'Under 3 wk', mature: '3 wk +' }[s]}
                </T>
                <View style={{ flex: 1 }}>
                  <Bar value={deck.length ? stages[s] / deck.length : 0} color={s === 'mature' ? p.done : s === 'young' ? p.gs : p.rec} height={6} />
                </View>
                <T v="small" style={{ width: 30, textAlign: 'right', fontSize: 12.5 }}>
                  {stages[s]}
                </T>
              </Row>
            ))}
          </View>
        </Row>
        <T v="label" style={{ marginTop: space.lg, marginBottom: 6 }}>
          Next 14 days
        </T>
        <Row style={{ alignItems: 'flex-end', height: 70 }} gap={3}>
          {fc.map((n, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center' }}>
              <View style={{ width: '100%', height: Math.max(2, (n / Math.max(1, ...fc)) * 56), backgroundColor: i === 0 ? p.sun : p.rec, borderRadius: 3 }} />
              <T v="small" style={{ fontSize: 10 }}>
                {i === 0 ? 'T' : i}
              </T>
            </View>
          ))}
        </Row>
      </Section>

      {leeches.length ? (
        <Section title="Stubborn cards" hint="Missed four times or more. Rewrite them in your own words.">
          {leeches.map((c) => (
            <Box key={c.id} tone="amber" style={{ marginBottom: space.sm }}>
              <T v="h3">{c.q}</T>
              <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
                <T v="small">Missed {c.lapses} times</T>
                <Button small kind="ghost" label="Rewrite" onPress={() => setEdit(c)} />
              </Row>
            </Box>
          ))}
        </Section>
      ) : null}

      <Why
        items={[
          ['Recall before you see the answer', 'Trying to remember strengthens memory far more than rereading (testing effect).'],
          ['Each button shows when the card returns', 'You see the cost of “Easy” before you press it, which keeps ratings honest (metacognition).'],
          ['Intervals that grow', 'Each card returns just before you’d forget it (spacing effect; FSRS models each card’s memory).'],
          ['Papers mixed in the queue', 'Switching between subjects feels harder but sticks better (interleaving).'],
          ['“Just 10” on a heavy day', 'A small start beats skipping (foot in the door, Zeigarnik).'],
          ['Ten new cards a day at most', 'New cards make tomorrow’s reviews; a cap keeps the load steady (cognitive load).'],
          ['Lecture cards wait in an inbox', 'You keep the ones worth it, three at a time (choice, chunking).'],
          ['Stubborn cards in amber, with Rewrite', 'A card missed again and again is usually badly written. Your own words fix it (generation effect). No red.'],
        ]}
      />

      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Rewrite in your own words">
        {edit ? <EditCard card={edit} onDone={() => setEdit(null)} /> : null}
      </Sheet>
    </Screen>
  );
}

function EditCard({ card, onDone }: { card: Card; onDone: () => void }) {
  const p = usePalette();
  const [q, setQ] = useState(card.q);
  const [a, setA] = useState(card.a);
  const input = { borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink, minHeight: 70, textAlignVertical: 'top' as const };
  return (
    <>
      <T v="label">Question</T>
      <TextInput multiline value={q} onChangeText={setQ} style={[input, { marginTop: 4, marginBottom: space.md }]} />
      <T v="label">Answer</T>
      <TextInput multiline value={a} onChangeText={setA} style={[input, { marginTop: 4 }]} />
      <Button
        style={{ marginTop: space.lg }}
        label="Save, and reset its misses"
        onPress={() => {
          updateCard(card.id, { q, a, lapses: 0 });
          if (card.key) queueEdit({ key: card.key, front: q, back: a }); // Studio keeps the rewrite for later exports
          onDone();
        }}
      />
    </>
  );
}

function RingLite({ value, color }: { value: number; color: string }) {
  return (
    <View style={{ position: 'absolute' }}>
      <Ring value={value} size={120} color={color} />
    </View>
  );
}
