import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { QuestionBody } from '@/components/question';
import { Bar, Box, Button, Chip, LinkRow, Row, Screen, Section, T, Why } from '@/components/ui';
import type { QType } from '@/core/attempts';
import {
  autoTick,
  buildDrill,
  buildRound,
  fdn,
  finishRound,
  GENERIC_CHECKS,
  recommended,
  ROUND_LABEL,
  roundMinutes,
  slots,
  studied,
  topicTitle,
  topUp,
  type Item,
  type Outline,
  type Round,
  type RoundRecord,
  type RoundSlot,
} from '@/core/rounds';
import { dayNo, now } from '@/core/time';
import type { Answer, Confidence } from '@/content/quiz';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

const LET = ['a', 'b', 'c', 'd'];

/**
 * Revision rounds: the end-of-day quiz and the monthly, quarterly and yearly rounds that sweep up
 * everything studied in their window. Also runs the review's targeted drills (?kind=drill).
 */
export default function RoundScreen() {
  const params = useLocalSearchParams<{ kind?: string; topics?: string; ty?: string; label?: string }>();
  const [round, setRound] = useState<Round | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (params.kind === 'drill') setRound(buildDrill({ topics: params.topics ? params.topics.split(',') : undefined, ty: (params.ty as QType) || undefined, label: params.label || 'Drill' }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const start = (s: RoundSlot) => {
    const r = buildRound(s.w);
    setBusy(true);
    topUp(r)
      .then(setRound)
      .finally(() => setBusy(false));
  };

  if (round) return <Runner round={round} onExit={() => (params.kind === 'drill' ? router.back() : setRound(null))} />;
  return <Home onStart={start} busy={busy} />;
}

/* ---------------- the ladder ---------------- */
function Home({ onStart, busy }: { onStart: (s: RoundSlot) => void; busy: boolean }) {
  const p = usePalette();
  const [hist] = useKV<RoundRecord[]>('round-history', []);
  const dn = dayNo();
  const all = useMemo(() => slots(dn), [dn, hist]); // eslint-disable-line react-hooks/exhaustive-deps
  const rec = useMemo(() => recommended(dn), [dn, hist]); // eslint-disable-line react-hooks/exhaustive-deps
  const preview = useMemo(() => buildRound(rec.w, dn), [rec, dn]);
  const n = (k: Item['k']) => preview.items.filter((i) => i.k === k).length;
  const heroTitle = rec.w.kind === 'daily' ? 'End-of-day quiz' : `${ROUND_LABEL[rec.w.kind]} round · ${rec.w.label}`;

  return (
    <Screen back="Practice" title="Revision rounds">
      <T v="h1" style={{ marginTop: space.lg }}>
        Rounds
      </T>
      <T v="small">Each round covers everything studied in its window. Misses go back into revision.</T>

      <Pressable onPress={() => onStart(rec)} disabled={busy || rec.state === 'done'} accessibilityRole="button" accessibilityLabel={heroTitle} style={({ pressed }) => ({ marginTop: space.lg, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ backgroundColor: rec.state === 'done' ? p.done : p.bandBg, borderRadius: radius.lg, padding: space.xl }}>
          <T v="label" color={rec.state === 'done' ? '#fff' : p.sun}>
            {rec.state === 'done' ? 'Done today' : rec.state === 'due' ? 'Due now' : 'Start here'}
          </T>
          <T v="h1" color="#fff" style={{ marginTop: 4 }}>
            {heroTitle}
          </T>
          <T v="small" color="#c9d0ff">
            {rec.state === 'done' && rec.rec
              ? `${rec.rec.mcq.right} of ${rec.rec.mcq.n} right · ${rec.rec.cards.ok} of ${rec.rec.cards.n} recalled`
              : busy
                ? 'Getting questions ready…'
                : `${n('mcq')} questions · ${n('card')} cards · ${n('mains')} outline${n('mains') === 1 ? '' : 's'} · about ${roundMinutes(preview)} min ›`}
          </T>
          {preview.topics.length ? (
            <T v="small" color="#c9d0ff" numberOfLines={2} style={{ marginTop: 6 }}>
              {preview.fallback ? 'From today’s theme: ' : `${preview.topics.length} topics: `}
              {preview.topics.slice(0, 4).map(topicTitle).join(' · ')}
            </T>
          ) : null}
        </View>
      </Pressable>

      <Section title="The ladder" hint="Small and often, then wider and wider: each round repeats the one below it.">
        {all.map((s, k) => {
          const S = studied(s.w, dn);
          const tone = s.state === 'done' ? p.done : s.state === 'due' ? p.sun : p.mute;
          return (
            <Pressable key={s.w.kind} onPress={() => s.state !== 'done' && onStart(s)} disabled={busy} accessibilityRole="button" accessibilityLabel={`${ROUND_LABEL[s.w.kind]} round`}>
              <Row style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: p.line, paddingLeft: k * 10 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: tone }} />
                <View style={{ flex: 1 }}>
                  <T v="h3">
                    {ROUND_LABEL[s.w.kind]} · {s.w.label}
                  </T>
                  <T v="small">
                    {S.fallback ? 'Nothing logged yet' : `${S.topics.length} topics · ${S.cards.length} cards`}
                  </T>
                </View>
                <T v="label" color={tone}>
                  {s.state === 'done' && s.rec ? `✓ ${s.rec.mcq.right}/${s.rec.mcq.n}` : s.state === 'due' ? 'Due' : s.w.kind === 'daily' ? 'Open' : `Due ${fdn(s.dueOn)}`}
                </T>
              </Row>
            </Pressable>
          );
        })}
        <T v="small" style={{ marginTop: space.sm }}>
          A round that is not due yet can still be taken: it covers the window so far.
        </T>
      </Section>

      {hist.length ? (
        <Section title="Recent">
          {hist
            .slice(-4)
            .reverse()
            .map((h) => (
              <Row key={h.key + h.at} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
                <T v="small" style={{ flex: 1 }} numberOfLines={1}>
                  {h.label}
                </T>
                <T v="h3">
                  {h.mcq.marks} / {h.mcq.max}
                </T>
              </Row>
            ))}
        </Section>
      ) : null}

      <LinkRow label="Where marks are lost" hint="Prelims and Mains review, with drills" href="/review" />

      <Why
        items={[
          ['Rounds that widen', 'Daily, then monthly, quarterly and yearly: each fact is tested again just as it starts to fade (spacing effect, cumulative review).'],
          ['Questions first, then cards, then an outline', 'Recognition, recall and production are three different strengths; a round trains all three (testing effect, generation effect).'],
          ['Past misses weigh more', 'A question you got wrong is drawn about four times as often as a new one (error correction).'],
          ['Two repair questions each evening', 'Your weakest topics from the review are mixed in, so weak spots get daily contact (interleaving).'],
          ['One round on top', 'The app picks the widest round that is due, so there is nothing to decide (default effect, Hick’s law).'],
        ]}
      />
    </Screen>
  );
}

/* ---------------- one round ---------------- */
function Runner({ round, onExit }: { round: Round; onExit: () => void }) {
  const p = usePalette();
  const items = round.items;
  const [i, setIdx] = useState(0);
  const [ans, setAns] = useState<Record<string, Answer>>({});
  const [recall, setRecall] = useState<Record<string, boolean>>({});
  const [shownCard, setShownCard] = useState<Record<string, boolean>>({});
  const [outl, setOutl] = useState<Record<string, Outline & { checked?: boolean }>>({});
  const [rec, setRec] = useState<RoundRecord | null>(null);
  const secs = useRef<Record<string, number>>({});
  const shown = useRef(now());
  const go = (n: number) => {
    const it = items[i];
    if (it?.k === 'mcq') secs.current[it.q.id] = (secs.current[it.q.id] ?? 0) + (now() - shown.current) / 1000;
    shown.current = now();
    setIdx(n);
  };
  const finish = () => {
    go(i);
    setRec(finishRound(round, ans, recall, outl, secs.current));
  };

  if (!items.length)
    return (
      <Screen onBack={onExit} title={round.label}>
        <T v="h2" style={{ marginTop: space.xl }}>
          Nothing to test here yet
        </T>
        <T v="body">Close a theme, make cards or answer a few questions on these topics, and the round fills itself.</T>
        <Button label="Back" onPress={onExit} style={{ marginTop: space.lg }} />
      </Screen>
    );
  if (rec) return <Results round={round} rec={rec} ans={ans} onExit={onExit} />;

  const it = items[i];
  const last = i === items.length - 1;
  const part = it.k === 'mcq' ? 'Prelims' : it.k === 'card' ? 'Recall' : 'Mains';
  const nav = (canNext: boolean) => (
    <Row style={{ marginTop: space.xl }}>
      {i > 0 ? <Button kind="quiet" label="‹ Back" onPress={() => go(i - 1)} /> : null}
      <View style={{ flex: 1 }}>{last ? <Button kind="next" label="Finish the round" onPress={finish} /> : <Button kind="primary" label={canNext ? 'Next ›' : 'Skip ›'} onPress={() => go(i + 1)} />}</View>
    </Row>
  );

  return (
    <Screen onBack={onExit} title={`${i + 1} of ${items.length}`}>
      <View style={{ marginTop: space.md }}>
        <Bar value={(i + 1) / items.length} color={p.band} />
      </View>
      <Row style={{ marginTop: space.lg, justifyContent: 'space-between' }}>
        <T v="label" color={p.band}>
          {part}
        </T>
        {it.k === 'mcq' ? <T v="label">{it.why === 'missed' ? 'Missed before' : it.why === 'repair' ? 'Repair · weak topic' : it.why === 'again' ? 'Seen before' : it.q.src === 'AI' ? 'New · Claude' : /^\d{4}$/.test(it.q.src) ? `PYQ ${it.q.src}` : 'New'}</T> : null}
      </Row>

      {it.k === 'mcq'
        ? (() => {
            const q = it.q;
            const a = ans[q.id] ?? { pick: null, conf: null, struck: [] };
            const setA = (patch: Partial<Answer>) => setAns({ ...ans, [q.id]: { ...a, ...patch } });
            return (
              <>
                <QuestionBody q={q} />
                {q.o.map((o, k) => {
                  const struck = a.struck.includes(k);
                  const on = a.pick === k;
                  return (
                    <Pressable
                      key={k}
                      onPress={() => setA({ pick: on ? null : k })}
                      onLongPress={() => setA({ struck: struck ? a.struck.filter((x) => x !== k) : [...a.struck, k], pick: a.pick === k ? null : a.pick })}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityHint="Long-press to strike out"
                      style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: space.md, marginTop: 8, borderRadius: radius.md, borderWidth: 1.5, borderColor: on ? p.band : p.line, backgroundColor: on ? p.soft : 'transparent', opacity: struck ? 0.4 : 1 }}>
                      <T v="h3" color={on ? p.band : p.mute}>
                        ({LET[k]})
                      </T>
                      <T v="body" style={{ flex: 1, textDecorationLine: struck ? 'line-through' : 'none' }}>
                        {o}
                      </T>
                    </Pressable>
                  );
                })}
                {a.pick != null ? (
                  <Row style={{ marginTop: space.md }}>
                    {(
                      [
                        ['sure', 'Sure'],
                        ['half', '50:50'],
                        ['guess', 'Guess'],
                      ] as [Confidence, string][]
                    ).map(([k, l]) => (
                      <Button key={k} small kind={a.conf === k ? 'primary' : 'quiet'} label={l} onPress={() => setA({ conf: k })} />
                    ))}
                  </Row>
                ) : (
                  <T v="small" style={{ marginTop: space.md }}>
                    Long-press to strike out an option. Blank costs nothing.
                  </T>
                )}
                {nav(a.pick != null)}
              </>
            );
          })()
        : null}

      {it.k === 'card' ? (
        <>
          <Box style={{ marginTop: space.md }}>
            <T v="h3" style={{ lineHeight: 23 }}>
              {it.card.q}
            </T>
            {shownCard[it.card.id] ? (
              <T v="body" style={{ marginTop: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: p.line }}>
                {it.card.a}
              </T>
            ) : null}
          </Box>
          <T v="small" style={{ marginTop: 6 }}>
            {it.card.sj ?? 'From your deck'}
          </T>
          {!shownCard[it.card.id] ? (
            <Button label="Show answer" onPress={() => setShownCard({ ...shownCard, [it.card.id]: true })} style={{ marginTop: space.lg }} />
          ) : (
            <Row style={{ marginTop: space.lg }}>
              <View style={{ flex: 1 }}>
                <Button kind={recall[it.card.id] === false ? 'primary' : 'quiet'} label="Missed it" onPress={() => (setRecall({ ...recall, [it.card.id]: false }), !last && go(i + 1))} />
              </View>
              <View style={{ flex: 1 }}>
                <Button kind={recall[it.card.id] ? 'done' : 'quiet'} label="Got it" onPress={() => (setRecall({ ...recall, [it.card.id]: true }), !last && go(i + 1))} />
              </View>
            </Row>
          )}
          {nav(recall[it.card.id] != null)}
        </>
      ) : null}

      {it.k === 'mains'
        ? (() => {
            const o = outl[it.id] ?? { text: '', got: [] };
            const pts = it.points.length ? it.points : GENERIC_CHECKS;
            const set = (patch: Partial<Outline & { checked?: boolean }>) => setOutl({ ...outl, [it.id]: { ...o, ...patch } });
            return (
              <>
                <T v="small" style={{ marginTop: space.sm }}>
                  Outline only, about 3 minutes: an opening line, three or four points, a way forward.
                </T>
                <T v="h3" style={{ marginTop: space.md, lineHeight: 23 }}>
                  {it.q}
                </T>
                {it.directive ? (
                  <T v="label" style={{ marginTop: 4 }}>
                    Directive: {it.directive}
                  </T>
                ) : null}
                <TextInput
                  value={o.text}
                  onChangeText={(text) => set({ text })}
                  multiline
                  placeholder={'Opening:\n1.\n2.\n3.\nWay forward:'}
                  placeholderTextColor={p.mute}
                  accessibilityLabel="Your outline"
                  style={{ minHeight: 140, textAlignVertical: 'top', borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.sm, marginTop: space.md, fontFamily: fonts.body, fontSize: 15, color: p.ink }}
                />
                {!o.checked ? (
                  <Button label={it.points.length ? 'Check against key points' : 'Check my outline'} disabled={!o.text.trim()} onPress={() => set({ checked: true, got: it.points.length ? autoTick(o.text, it.points) : GENERIC_CHECKS.map(() => false) })} style={{ marginTop: space.md }} />
                ) : (
                  <Box tone="soft" style={{ marginTop: space.md }}>
                    <T v="label">{it.points.length ? 'Key points · tap to correct' : 'Did your outline have…'}</T>
                    {pts.map((pt, k) => (
                      <Pressable key={k} onPress={() => set({ got: pts.map((_, j) => (j === k ? !o.got[j] : !!o.got[j])) })} accessibilityRole="checkbox" accessibilityState={{ checked: !!o.got[k] }}>
                        <Row style={{ paddingVertical: 6, alignItems: 'flex-start' }}>
                          <T v="h3" color={o.got[k] ? p.done : p.amber}>
                            {o.got[k] ? '✓' : '○'}
                          </T>
                          <T v="body" style={{ flex: 1 }}>
                            {pt}
                          </T>
                        </Row>
                      </Pressable>
                    ))}
                  </Box>
                )}
                {nav(!!o.checked)}
              </>
            );
          })()
        : null}
    </Screen>
  );
}

function Results({ round, rec, ans, onExit }: { round: Round; rec: RoundRecord; ans: Record<string, Answer>; onExit: () => void }) {
  const p = usePalette();
  const misses = round.items.filter((x): x is Extract<Item, { k: 'mcq' }> => x.k === 'mcq' && ans[x.q.id]?.pick !== x.q.a);
  const next = slots().find((s) => s.state !== 'done' && s.w.kind !== 'daily');
  return (
    <Screen onBack={onExit} title="Round done">
      <Box tone="band" style={{ marginTop: space.lg, alignItems: 'center' }}>
        <T v="label" color={p.sun}>
          {round.label}
        </T>
        <T v="hero" color="#fff" style={{ fontSize: 48 }}>
          {rec.mcq.marks}
        </T>
        <T v="small" color="#c9d0ff">
          of {rec.mcq.max} Prelims marks · negatives included
        </T>
      </Box>
      <Row style={{ marginTop: space.lg }}>
        {[
          [rec.mcq.n ? `${rec.mcq.right}/${rec.mcq.n}` : '–', 'questions right'],
          [rec.cards.n ? `${rec.cards.ok}/${rec.cards.n}` : '–', 'cards recalled'],
          [rec.mains.cov != null ? `${Math.round(rec.mains.cov * 100)}%` : '–', 'key points'],
        ].map(([v, l]) => (
          <Box key={l} style={{ flex: 1, alignItems: 'center', padding: space.md }}>
            <T v="h1">{v}</T>
            <T v="small">{l}</T>
          </Box>
        ))}
      </Row>
      <Box tone="done" style={{ marginTop: space.md }}>
        <T v="body">
          {rec.sent ? `${rec.sent} card${rec.sent === 1 ? '' : 's'} added to or sent back into revision, so they come round again before they fade.` : 'Nothing to send back: everything held.'}
          {next ? ` Next wider round: ${ROUND_LABEL[next.w.kind].toLowerCase()}, due ${fdn(next.dueOn)}.` : ''}
        </T>
      </Box>
      {misses.length ? (
        <Section title="To fix" hint="Each is now a card. Amber, never red: a corrected miss sticks better than an easy hit.">
          {misses.map(({ q }) => (
            <Box key={q.id} tone="amber" style={{ marginBottom: space.sm }}>
              <T v="body" numberOfLines={3}>
                {q.q}
              </T>
              <T v="h3" style={{ marginTop: 4 }}>
                ({LET[q.a]}) {q.o[q.a]}
              </T>
              <T v="small" style={{ marginTop: 4 }}>
                {q.x}
              </T>
            </Box>
          ))}
        </Section>
      ) : null}
      <Row style={{ marginTop: space.lg }}>
        <Button kind="ghost" label="Where marks are lost" onPress={() => router.push('/review')} />
        <Button label="Done" onPress={onExit} />
      </Row>
    </Screen>
  );
}
