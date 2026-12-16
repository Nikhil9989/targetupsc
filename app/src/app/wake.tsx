import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Box, Button, Row, Screen, T, Why } from '@/components/ui';
import { getDeck, queue, rate, type Card } from '@/core/deck';
import { logWake, WAKE_CARDS } from '@/core/focus';
import { BANK, type Question } from '@/content/quiz';
import { dayNo, now } from '@/core/time';
import { isRinging, stopWakeAlarm } from '@/data/focus-native';
import { space, usePalette } from '@/theme/tokens';

type Item = { k: 'card'; c: Card } | { k: 'mcq'; q: Question };

/** Wake-up proof: three revision cards stop the morning alarm. */
export default function Wake() {
  const p = usePalette();
  // Due cards first, then any cards; a new deck falls back to practice questions.
  const items = useMemo<Item[]>(() => {
    const deck = getDeck();
    const due = queue(deck, dayNo());
    const rest = deck.filter((c) => !due.includes(c)).sort(() => Math.random() - 0.5);
    const cards = [...due, ...rest].slice(0, WAKE_CARDS).map((c) => ({ k: 'card' as const, c }));
    const own = BANK.filter((q) => q.src === 'Practice');
    const pool = own.length >= WAKE_CARDS ? own : BANK;
    const mcqs = [...pool].sort(() => Math.random() - 0.5).slice(0, WAKE_CARDS - cards.length).map((q) => ({ k: 'mcq' as const, q }));
    return [...cards, ...mcqs];
  }, []);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [stopped, setStopped] = useState(false);
  const item = items[i];

  const next = () => {
    setShown(false);
    setPick(null);
    if (i + 1 >= items.length) {
      stopWakeAlarm();
      logWake(now());
      setStopped(true);
    } else setI(i + 1);
  };

  if (stopped || !item)
    return (
      <Screen>
        <View style={{ marginTop: space.xxl }}>
          <T v="label" color={p.done}>
            Alarm off
          </T>
          <T v="h1" style={{ marginTop: 4 }}>
            You’re up, and your mind is too
          </T>
          <T v="body" style={{ marginTop: space.sm }}>
            The first block of the day is next. Wash up and begin.
          </T>
          <Button kind="next" label="Open today’s plan" onPress={() => router.replace('/')} style={{ marginTop: space.xl }} />
        </View>
      </Screen>
    );

  return (
    <Screen>
      <View style={{ marginTop: space.xl }}>
        <T v="label" color={p.sun}>
          {isRinging() ? 'The alarm stops after the third' : 'Morning recall'}
        </T>
        <Row style={{ marginTop: 4, justifyContent: 'space-between' }}>
          <T v="h1">Card {i + 1} of {items.length}</T>
        </Row>
        <Row style={{ marginTop: space.sm }} gap={6}>
          {items.map((_, j) => (
            <View key={j} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: j < i ? p.done : j === i ? p.sun : p.soft }} />
          ))}
        </Row>
      </View>

      {item.k === 'card' ? (
        <>
          <Box style={{ marginTop: space.lg }}>
            <T v="read">{item.c.q}</T>
            {shown ? (
              <T v="read" style={{ marginTop: space.md, color: p.done }}>
                {item.c.a}
              </T>
            ) : null}
          </Box>
          {!shown ? (
            <Button kind="next" label="Show the answer" onPress={() => setShown(true)} style={{ marginTop: space.lg }} />
          ) : (
            <Row style={{ marginTop: space.lg }}>
              <Button kind="quiet" label="Missed it" onPress={() => (rate(item.c.id, 0), next())} style={{ flex: 1 }} />
              <Button kind="done" label="Got it" onPress={() => (rate(item.c.id, 1), next())} style={{ flex: 1 }} />
            </Row>
          )}
        </>
      ) : (
        <>
          <Box style={{ marginTop: space.lg }}>
            <T v="read">{item.q.q}</T>
          </Box>
          {item.q.o.map((o, j) => (
            <Button
              key={j}
              kind={pick == null ? 'quiet' : j === item.q.a ? 'done' : j === pick ? 'ghost' : 'quiet'}
              label={o}
              disabled={pick != null}
              onPress={() => setPick(j)}
              style={{ marginTop: space.sm }}
            />
          ))}
          {pick != null ? (
            <>
              <T v="note" style={{ marginTop: space.md }}>
                {item.q.x}
              </T>
              <Button kind="next" label="Next" onPress={next} style={{ marginTop: space.md }} />
            </>
          ) : null}
        </>
      )}

      <Why
        items={[
          ['Recall before anything else', 'Pulling an answer out of memory needs the mind fully on, so the alarm can’t be silenced half-asleep (testing effect, arousal).'],
          ['Built on what you already do', 'Waking is a daily habit; the cards ride on it (habit stacking).'],
          ['Three, not ten', 'Small enough to never feel like a punishment, so you keep it on.'],
        ]}
      />
    </Screen>
  );
}
