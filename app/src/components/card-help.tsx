import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';

import { askCard, explainCard, savedExplanation, type HelpTurn } from '@/ai/card-help';
import { aiConfigured } from '@/ai/client';
import { Rich } from '@/components/unit-blocks';
import { Button, Chip, LinkRow, Row, T } from '@/components/ui';
import { passagesFor, unitOfCard } from '@/content/books';
import { topic } from '@/content/syllabus';
import type { Card } from '@/core/deck';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/**
 * Help inside a revision card, under the rating buttons so they never move. Until the answer is shown only
 * "Ask AI" is offered, and it gives hints, not the answer (retrieval before feedback).
 */
export function CardHelp({ card, shown }: { card: Card; shown: boolean }) {
  const p = usePalette();
  const [open, setOpen] = useState<'explain' | 'ask' | null>(null);
  const [ex, setEx] = useState(() => savedExplanation(card));
  const [turns, setTurns] = useState<HelpTurn[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<'explain' | 'ask' | null>(null);
  const [err, setErr] = useState<{ on: 'explain' | 'ask'; text: string } | null>(null);
  const ai = aiConfigured();
  const unit = unitOfCard(card.id);
  const tp = topic(card.topics?.[0] ?? '');

  const run = async (on: 'explain' | 'ask', work: () => Promise<void>) => {
    setBusy(on);
    setErr(null);
    try {
      await work();
    } catch (e) {
      setErr({ on, text: e instanceof Error ? e.message : 'Claude could not answer.' });
    }
    setBusy(null);
  };
  const explain = () => run('explain', async () => setEx(await explainCard(card)));
  const ask = (text: string) =>
    run('ask', async () => {
      const reply = await askCard(card, text, shown, turns);
      setTurns((t) => [...t, { role: 'user', content: text }, { role: 'assistant', content: reply }]);
      setMsg('');
    });
  const toggle = (k: 'explain' | 'ask') => {
    setOpen(open === k ? null : k);
    if (k === 'explain' && open !== k && !ex && ai && !busy) explain();
  };

  const failed = err && err.on === open ? err.text : null;
  const notes = open === 'explain' && shown && unit ? passagesFor(unit, `${card.q}\n${card.a}`, 2) : [];
  const setUp = <LinkRow label="Connect Claude" hint="Pair your PC in Settings" href="/settings" />;

  return (
    <View style={{ marginTop: space.lg }}>
      <Row>
        {shown ? <Chip label="Explain" selected={open === 'explain'} onPress={() => toggle('explain')} /> : null}
        <Chip label="Ask AI" selected={open === 'ask'} onPress={() => toggle('ask')} />
      </Row>

      {open === 'explain' && shown ? (
        <View style={{ marginTop: space.md, gap: space.sm }}>
          {/* The unit's own checked lines come first and at once; Claude's explanation joins below them. */}
          {notes.length ? (
            <>
              <T v="label">From your unit</T>
              {notes.map((n, i) => (
                <Rich key={i} s={n.s} v="body" />
              ))}
            </>
          ) : null}
          {ex ? (
            <>
              <T v="label">Claude explains</T>
              <Rich s={ex.text} v="body" />
              {ex.upsc ? (
                <View>
                  <T v="label">For UPSC</T>
                  <Rich s={ex.upsc} v="body" />
                </View>
              ) : null}
            </>
          ) : null}
          {busy === 'explain' ? <Waiting /> : null}
          {failed ? (
            <Row style={{ flexWrap: 'wrap' }}>
              <T v="small" color={p.amber}>
                {failed}
              </T>
              <Button small kind="ghost" label="Try again" onPress={explain} />
            </Row>
          ) : null}
          {!ex && busy !== 'explain' ? (
            <View>
              {unit ? <LinkRow label="Open the unit" hint={unit.title} href={`/unit/${unit.id}`} /> : tp ? <LinkRow label="Open the topic" hint={tp.title} href={`/topic/${tp.id}`} /> : null}
              {!ai ? setUp : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {open === 'ask' ? (
        <View style={{ marginTop: space.md, gap: space.sm }}>
          {turns.map((t, i) => (
            <View key={i} style={t.role === 'user' ? { alignSelf: 'flex-end', maxWidth: '90%', backgroundColor: p.bg, borderRadius: radius.md, padding: space.md } : undefined}>
              <Rich s={t.content} v="body" />
            </View>
          ))}
          {!ai ? (
            setUp
          ) : (
            <>
              {busy === 'ask' ? <Waiting /> : null}
              {failed ? (
                <T v="small" color={p.amber}>
                  {failed}
                </T>
              ) : null}
              {!turns.length && !busy ? (
                <Row style={{ flexWrap: 'wrap' }}>
                  {(shown ? ['Explain it more simply', 'How could UPSC ask this?'] : ['Give me a hint']).map((x) => (
                    <Chip key={x} label={x} onPress={() => ask(x)} />
                  ))}
                </Row>
              ) : null}
              <Row>
                <TextInput
                  value={msg}
                  onChangeText={setMsg}
                  maxLength={500}
                  placeholder={shown ? 'Ask about this card' : 'Where are you stuck?'}
                  placeholderTextColor={p.mute}
                  accessibilityLabel="Your question about this card"
                  onSubmitEditing={() => msg.trim() && !busy && ask(msg.trim())}
                  style={{ flex: 1, minWidth: 0, borderWidth: 1, borderColor: p.line, borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: 10, fontFamily: fonts.body, fontSize: 16, color: p.ink }}
                />
                <Button small label="Send" disabled={!!busy || !msg.trim()} onPress={() => ask(msg.trim())} />
              </Row>
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}

function Waiting() {
  const p = usePalette();
  return (
    <Row>
      <ActivityIndicator color={p.band} />
      <T v="small">Asking Claude…</T>
    </Row>
  );
}
