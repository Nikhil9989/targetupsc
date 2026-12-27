import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { aiConfigured } from '@/ai/client';
import { Blocks, Rich } from '@/components/unit-blocks';
import { Button, Chip, LinkRow, Row, Screen, Sheet, T } from '@/components/ui';
import { DEFAULT_STYLE, figuresOf, getTalk, keep, MEMORY_KEY, nextTurn, opening, say, says, STYLE_KEY, talkKey, type Style, type Subject, type TalkTurn } from '@/core/talk';
import { remove, useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/** The pause before the teacher's next message: about the time it takes to read the one before. */
const pause = (s: string) => Math.min(2600, 700 + s.length * 14);

/**
 * A unit or topic learnt by talking. The teacher speaks first and in short messages; you can answer, wander off or
 * cut in while they are still "speaking". Nothing here asks you to pick an option: the talk is the interface.
 */
export function Talk({ subject: s, ask, onChange }: { subject: Subject; ask?: string; onChange?: () => void }) {
  const p = usePalette();
  const [turns] = useKV<TalkTurn[]>(talkKey(s.id), []);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /** How many of the newest turn's messages are out; null = all of them. */
  const [out, setOut] = useState<number | null>(null);
  const [sheet, setSheet] = useState(false);
  const [figs] = useState(() => new Map(figuresOf(s.unit).map((f) => [f.id, f.block])));
  const run = useRef(0); // a newer message makes an older, unfinished reply stale
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const ai = aiConfigured();

  const reply = async (direction?: string | null) => {
    const mine = ++run.current;
    setBusy(true);
    setErr(null);
    setOut(null);
    try {
      const t = await nextTurn(s, getTalk(s.id), direction);
      if (mine !== run.current) return;
      setOut(1);
      keep(s, t);
    } catch (e) {
      if (mine !== run.current) return;
      setErr(e instanceof Error ? e.message : 'Claude could not answer.');
    }
    setBusy(false);
  };
  const send = (text: string) => {
    if (!text.trim()) return;
    say(s, text.trim());
    setMsg('');
    void reply();
  };

  useEffect(() => {
    if (ai) {
      const before = getTalk(s.id);
      const last = before[before.length - 1];
      // Opened from a gap ("teach me these"): that is the first thing said, once.
      if (ask && !before.some((t) => t.role === 'user' && t.content === ask)) send(ask);
      else {
        const o = opening(before);
        if (o || last?.role === 'user') void reply(o);
      }
    }
    return () => void run.current++;
  }, [s.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const last = turns[turns.length - 1];
  const pending = out != null && last?.role === 'assistant' && out < says(last).length;
  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => setOut((n) => (n == null ? n : n + 1)), pause(says(last)[out! - 1]));
    return () => clearTimeout(id);
  }, [pending, out]); // eslint-disable-line react-hooks/exhaustive-deps

  const restart = () => {
    setSheet(false);
    remove(talkKey(s.id));
    if (ai) void reply(opening([]));
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Screen back="Back" title="Talk" scroll={false} pad={false} right={<Button small kind="ghost" label="More" accessibilityLabel="More about this talk" style={{ borderWidth: 0, paddingHorizontal: 0 }} onPress={() => setSheet(true)} />}>
        <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={{ padding: space.lg, gap: space.md }} keyboardShouldPersistTaps="handled" onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}>
          <T v="label">{s.title}</T>
          {turns.map((t, i) => {
            if (t.role === 'user')
              return (
                <View key={i} style={{ alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: p.soft, borderRadius: radius.lg, paddingVertical: 10, paddingHorizontal: space.lg }}>
                  <T v="read">{t.content}</T>
                </View>
              );
            const all = says(t);
            const newest = i === turns.length - 1;
            const shown = newest && pending ? all.slice(0, out!) : all;
            const whole = shown.length === all.length;
            const fig = t.figure ? figs.get(t.figure) : undefined;
            return (
              <View key={i} style={{ gap: space.md, paddingRight: space.xl }}>
                {shown.map((x, j) => (
                  <Rich key={j} s={x} />
                ))}
                {whole && fig ? <Blocks blocks={[fig]} /> : null}
                {whole && t.done?.length ? (
                  <T v="small" color={p.done}>
                    You’ve got this part: {t.done.join(', ')}
                  </T>
                ) : null}
                {whole && t.card ? <T v="small">Added to your revision deck.</T> : null}
              </View>
            );
          })}
          {busy || pending ? <Speaking /> : null}
          {err ? (
            <Row style={{ flexWrap: 'wrap' }}>
              <T v="small" color={p.amber}>
                {err}
              </T>
              <Button small kind="ghost" label="Try again" onPress={() => reply(opening(getTalk(s.id)))} />
            </Row>
          ) : null}
          {!ai ? (
            <View>
              <T v="read">Your teacher runs on your PC. Connect it once and the talk starts here.</T>
              <LinkRow label="Connect Claude" hint="Pair your PC in Settings" href="/settings" />
              {s.unit ? <LinkRow label="Read the unit instead" hint={s.unit.title} href={`/unit/${s.unit.id}`} /> : <LinkRow label="Open the topic" hint={s.title} href={`/topic/${s.id}`} />}
            </View>
          ) : null}
        </ScrollView>

        {ai ? (
          <SafeAreaView edges={['bottom']} style={{ borderTopWidth: 1, borderTopColor: p.line }}>
            <Row style={{ alignItems: 'flex-end', padding: space.md }}>
              <TextInput
                multiline
                value={msg}
                onChangeText={setMsg}
                maxLength={4000}
                placeholder="Say it your way"
                placeholderTextColor={p.mute}
                accessibilityLabel="Your reply"
                style={{ flex: 1, minWidth: 0, minHeight: 48, maxHeight: 140, borderWidth: 1, borderColor: p.line, borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: 11, fontFamily: fonts.body, fontSize: 17, color: p.ink }}
              />
              <Button label="Send" disabled={!msg.trim()} onPress={() => send(msg)} />
            </Row>
          </SafeAreaView>
        ) : null}

        <Sheet open={sheet} onClose={() => setSheet(false)} title="About this talk">
          <More s={s} started={!!turns.length} onRestart={restart} onChange={onChange && (() => (setSheet(false), onChange()))} />
        </Sheet>
      </Screen>
    </KeyboardAvoidingView>
  );
}

/** Settings and memory: here, not in the talk, so the talk stays a talk. */
function More({ s, started, onRestart, onChange }: { s: Subject; started: boolean; onRestart: () => void; onChange?: () => void }) {
  const p = usePalette();
  const [stored, setStyle] = useKV<Partial<Style>>(STYLE_KEY, {});
  const [memory, setMemory] = useKV<string[]>(MEMORY_KEY, []);
  const [sure, setSure] = useState(false);
  const style = { ...DEFAULT_STYLE, ...stored };
  return (
    <View style={{ gap: space.md }}>
      <View>
        <T v="label">Explain from</T>
        <Row style={{ flexWrap: 'wrap', marginTop: 4 }} gap={0}>
          {['Class 6', 'Class 10', 'Graduate', 'Mains'].map((x) => (
            <Chip key={x} label={x} selected={style.level === x} onPress={() => setStyle({ ...stored, level: x })} />
          ))}
        </Row>
      </View>
      <View>
        <T v="label">Examples from</T>
        <Row style={{ flexWrap: 'wrap', marginTop: 4 }} gap={0}>
          {['Daily life', 'Cricket', 'Tech and AI'].map((x) => (
            <Chip key={x} label={x} selected={style.analogies === x} onPress={() => setStyle({ ...stored, analogies: x })} />
          ))}
        </Row>
      </View>
      <View>
        <T v="label">What your teacher remembers about you</T>
        {memory.length ? (
          memory.map((m) => (
            <Row key={m} style={{ marginTop: 6 }}>
              <T v="body" style={{ flex: 1 }}>
                {m}
              </T>
              <Button small kind="quiet" label="Forget" accessibilityLabel={`Forget: ${m}`} onPress={() => setMemory(memory.filter((x) => x !== m))} />
            </Row>
          ))
        ) : (
          <T v="small">Nothing yet. It fills in as you talk.</T>
        )}
      </View>
      <View>
        {s.unit ? <LinkRow label="Open the unit" hint={s.unit.title} href={`/unit/${s.unit.id}`} /> : null}
        {onChange ? <LinkRow label="Talk about another topic" onPress={onChange} /> : null}
      </View>
      {started ? (
        sure ? (
          <Row style={{ flexWrap: 'wrap' }}>
            <T v="small" color={p.amber}>
              This erases the whole talk.
            </T>
            <Button small kind="quiet" label="Erase and start over" onPress={onRestart} />
          </Row>
        ) : (
          <Button small kind="quiet" style={{ alignSelf: 'flex-start' }} label="Start over" onPress={() => setSure(true)} />
        )
      ) : null}
    </View>
  );
}

function Speaking() {
  const p = usePalette();
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setN((x) => (x + 1) % 3), 380);
    return () => clearInterval(id);
  }, []);
  return (
    <View accessible accessibilityLabel="Your teacher is replying" style={{ flexDirection: 'row', gap: 6, paddingVertical: 10 }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ width: 7, height: 7, borderRadius: 7, backgroundColor: i === n ? p.band : p.line }} />
      ))}
    </View>
  );
}
