/**
 * GS IV case drills. A case is broken into the moves a 20-mark answer needs: stakeholders, values in
 * conflict, options weighed, the course of action. Design choices:
 * - Produce first, then compare: you write each part before you see the model (generation effect), and you
 *   tick what you had, so the comparison is active (self-explanation), not reading.
 * - Faded scaffolding: Guided walks every move; Quick asks only stakeholders, the choice and the first steps;
 *   the full answer is written in Write an answer, timed and reviewed on the ethics rubric.
 * - What you missed becomes cards, so the vocabulary of values and the standard moves stick.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { aiConfigured, ethicsBreakdown, noteAiCall } from '@/ai/client';
import { Bar, Box, Button, Chip, Row, Screen, Section, T, Why } from '@/components/ui';
import { CASES, VALUE_BANK, type EthCase } from '@/content/ethics';
import { allPapers } from '@/content/pyq';
import { addCard } from '@/core/deck';
import { load, save, useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

export const HIST_KEY = 'eth-hist';
export const BREAKDOWN_KEY = 'eth-breakdowns';
type Mode = 'guided' | 'quick';
type Step = 'read' | 'stake' | 'issues' | 'options' | 'course' | 'done';
const STEPS: Record<Mode, Step[]> = { guided: ['read', 'stake', 'issues', 'options', 'course', 'done'], quick: ['read', 'stake', 'options', 'course', 'done'] };
export interface DrillResult {
  id: string;
  at: number;
  mode: Mode;
  stake: number;
  issues?: number;
  course: number;
  best: boolean;
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !['their', 'with', 'from', 'that', 'this', 'your', 'other', 'and', 'what', 'they'].includes(w));
/** A model point counts as covered when a telling word of it appears in what you wrote. */
export const covers = (mine: string, point: string) => {
  const t = mine.toLowerCase();
  return words(point).some((w) => t.includes(w.slice(0, Math.max(5, Math.ceil(w.length * 0.75)))));
};

/** UPSC's own GS IV case studies from the past-paper bank (Section B). */
export function pyqCases() {
  return allPapers()
    .filter((p) => p.stage === 'mains' && p.paper === 'GS4')
    .flatMap((p) => p.questions.filter((q) => (q.section ?? '').toUpperCase() === 'B' && !q.part && q.q.length > 300).map((q) => ({ id: q.id, title: `UPSC ${p.year}, case ${q.n}`, text: q.q })));
}

export default function Ethics() {
  const p = usePalette();
  const [hist] = useKV<DrillResult[]>(HIST_KEY, []);
  const [cache, setCache] = useKV<Record<string, EthCase>>(BREAKDOWN_KEY, {});
  const [mode, setMode] = useState<Mode>('guided');
  const [cur, setCur] = useState<EthCase | null>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const pyq = pyqCases();

  if (cur) return <Drill c={cur} mode={mode} onExit={() => setCur(null)} />;

  const last = (id: string) => [...hist].reverse().find((h) => h.id === id);
  const openPyq = async (q: { id: string; title: string; text: string }) => {
    if (cache[q.id]) return setCur(cache[q.id]);
    setBusy(q.id);
    setErr('');
    try {
      const b = await ethicsBreakdown({ text: q.text });
      noteAiCall('eth-breakdown');
      const c: EthCase = { ...b, id: q.id, title: q.title, text: q.text, topics: ['GS4.ETH.21'] };
      setCache({ ...cache, [q.id]: c });
      setCur(c);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not prepare this case.');
    } finally {
      setBusy('');
    }
  };

  return (
    <Screen back="Practice" title="Ethics case drills">
      <T v="h1" style={{ marginTop: space.lg }}>
        Case drills
      </T>
      <T v="small">GS IV Section B is 120 marks of case studies. Drill the moves until they are automatic, then write the full answer.</T>
      <Row style={{ marginTop: space.md }}>
        <Chip label="Guided · about 12 min" selected={mode === 'guided'} onPress={() => setMode('guided')} />
        <Chip label="Quick · about 5 min" selected={mode === 'quick'} onPress={() => setMode('quick')} />
      </Row>

      <Section title={`${new Set(hist.map((h) => h.id)).size} of ${CASES.length} cases drilled`} hint="Original cases in UPSC’s shape, each with a model breakdown.">
        {CASES.map((c) => {
          const h = last(c.id);
          return (
            <Pressable key={c.id} onPress={() => setCur(c)} accessibilityRole="button" accessibilityLabel={c.title}>
              <Box tone={h ? 'soft' : undefined} style={{ marginTop: space.sm }}>
                <T v="label" color={h ? p.done : p.mute}>
                  {h ? `✓ Stakeholders ${Math.round(h.stake * 100)}% · course ${Math.round(h.course * 100)}%` : c.role}
                </T>
                <T v="h3">{c.title}</T>
              </Box>
            </Pressable>
          );
        })}
      </Section>

      <Section title="UPSC’s own cases" hint="From the past papers. Claude prepares the breakdown once; it is kept on your phone.">
        {!pyq.length ? <T v="small">They appear here once the past-paper bank is built.</T> : null}
        {err ? (
          <T v="small" color={p.amber}>
            {err}
          </T>
        ) : null}
        {pyq.map((q) => (
          <Box key={q.id} style={{ marginTop: space.sm }}>
            <T v="h3">{q.title}</T>
            <T v="small" numberOfLines={2}>
              {q.text}
            </T>
            {busy === q.id ? (
              <ActivityIndicator color={p.band} />
            ) : (
              <Button small kind={cache[q.id] ? 'quiet' : 'primary'} style={{ alignSelf: 'flex-start', marginTop: 6 }} label={cache[q.id] ? 'Drill again' : 'Drill this case'} disabled={!cache[q.id] && (!aiConfigured() || !!busy)} onPress={() => openPyq(q)} />
            )}
          </Box>
        ))}
      </Section>

      <Why
        items={[
          ['Write, then compare', 'Producing your own list before seeing the model makes the gaps visible and memorable (generation effect).'],
          ['Tick what you had', 'Marking your own answer against the model is active comparison, not passive reading.'],
          ['Quick, then full', 'Short drills of the moves build fluency; the full answer tests them under time.'],
        ]}
      />
    </Screen>
  );
}

function Drill({ c, mode, onExit }: { c: EthCase; mode: Mode; onExit: () => void }) {
  const p = usePalette();
  const steps = STEPS[mode];
  const [k, setK] = useState(0);
  const step = steps[k];
  const [stake, setStake] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [opts, setOpts] = useState(['', '', '']);
  const [best, setBest] = useState<number | null>(null);
  const [course, setCourse] = useState('');
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const [had, setHad] = useState<Record<string, boolean>>({});
  const input = { borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink, marginTop: 6, minHeight: 90, textAlignVertical: 'top' as const };

  const reveal = (s: string, auto: Record<string, boolean>) => {
    setShown({ ...shown, [s]: true });
    setHad({ ...auto, ...had });
  };
  const share = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => had[`${prefix}${i}`]).filter(Boolean).length / Math.max(1, n);
  const issuesScore = () => picked.filter((v) => c.values.includes(v)).length / Math.max(1, c.values.length);

  const finish = () => {
    const r: DrillResult = { id: c.id, at: Date.now(), mode, stake: share('s', c.stakeholders.length), issues: mode === 'guided' ? issuesScore() : undefined, course: share('c', c.course.length), best: best === c.best };
    save(HIST_KEY, [...load<DrillResult[]>(HIST_KEY, []), r].slice(-200));
    const missS = c.stakeholders.filter((_, i) => !had['s' + i]);
    const base = { src: 'quiz' as const, sj: 'Ethics · ' + c.title, topics: c.topics, paper: 'GS4' };
    if (missS.length) addCard({ ...base, id: `eth-${c.id}-s`, q: `Case “${c.title}”: who are the stakeholders, and what does each stand to lose?`, a: c.stakeholders.map((s) => `${s.who}: ${s.stake}`).join('\n') });
    if (r.course < 1) addCard({ ...base, id: `eth-${c.id}-c`, q: `Case “${c.title}”: your first three steps?`, a: c.course.slice(0, 3).join('\n') });
    if (c.cite[0]) addCard({ ...base, id: `eth-${c.id}-q`, q: `Cite for “${c.issues[0].v}”: ${c.cite[0].name}?`, a: c.cite[0].line });
    setK(k + 1);
  };

  const next = () => (steps[k + 1] === 'done' ? finish() : setK(k + 1));

  return (
    <Screen back="Cases" onBack={onExit} title={c.title}>
      <Row style={{ marginTop: space.md, justifyContent: 'space-between' }}>
        <T v="label">
          {mode === 'guided' ? 'Guided' : 'Quick'} · step {Math.min(k + 1, steps.length - 1)} of {steps.length - 1}
        </T>
        <Chip label="Leave" onPress={onExit} />
      </Row>
      <View style={{ marginTop: 6 }}>
        <Bar value={k / (steps.length - 1)} />
      </View>

      {step !== 'done' ? (
        <Box tone="soft" style={{ marginTop: space.md }}>
          <T v="label">{c.role}</T>
          <T v="body" numberOfLines={step === 'read' ? undefined : 4}>
            {c.text}
          </T>
          {c.asks.map((a, i) => (
            <T key={i} v="h3" style={{ marginTop: 4 }}>
              {a}
            </T>
          ))}
        </Box>
      ) : null}

      {step === 'read' ? (
        <>
          <T v="small" style={{ marginTop: space.md }}>
            Read it twice. Underline in your head: who decides, who is hurt, what the law says.
          </T>
          <Button kind="next" label="Start" onPress={next} style={{ marginTop: space.lg }} />
        </>
      ) : null}

      {step === 'stake' ? (
        <Section title="Stakeholders" hint="One per line: who, and what they stand to lose.">
          <TextInput value={stake} onChangeText={setStake} multiline placeholder={'Villagers: health\nThe MLA: …'} placeholderTextColor={p.mute} style={input} accessibilityLabel="Your stakeholders" />
          {!shown.stake ? (
            <Button style={{ marginTop: space.sm }} label="Compare with the model" disabled={stake.trim().length < 8} onPress={() => reveal('stake', Object.fromEntries(c.stakeholders.map((s, i) => ['s' + i, covers(stake, s.who)])))} />
          ) : (
            <Compare items={c.stakeholders.map((s) => [s.who, s.stake])} prefix="s" had={had} setHad={setHad} onNext={next} />
          )}
        </Section>
      ) : null}

      {step === 'issues' ? (
        <Section title="Values in conflict" hint="Pick the two to four that pull against each other here.">
          <Row style={{ flexWrap: 'wrap' }}>
            {VALUE_BANK.map((v) => (
              <Chip key={v} label={v} selected={picked.includes(v)} color={shown.issues ? (c.values.includes(v) ? p.done : picked.includes(v) ? p.amber : undefined) : undefined} onPress={() => !shown.issues && setPicked(picked.includes(v) ? picked.filter((x) => x !== v) : [...picked, v].slice(-4))} />
            ))}
          </Row>
          {!shown.issues ? (
            <Button style={{ marginTop: space.sm }} label="Compare with the model" disabled={picked.length < 2} onPress={() => reveal('issues', {})} />
          ) : (
            <View style={{ marginTop: space.sm }}>
              <T v="small">
                You matched {picked.filter((v) => c.values.includes(v)).length} of {c.values.length} key values. The model names them as tensions:
              </T>
              {c.issues.map((i) => (
                <T key={i.v} v="body" style={{ marginTop: 4 }}>
                  · <T v="h3">{i.v}</T>: {i.why}
                </T>
              ))}
              <Button kind="next" label="Next: options" onPress={next} style={{ marginTop: space.md }} />
            </View>
          )}
        </Section>
      ) : null}

      {step === 'options' ? (
        <Section title="Options" hint={mode === 'guided' ? 'Write up to three options, then pick the best of the model’s.' : 'Which option would you take?'}>
          {mode === 'guided'
            ? opts.map((o, i) => <TextInput key={i} value={o} onChangeText={(v) => setOpts(opts.map((x, j) => (j === i ? v : x)))} placeholder={`Option ${i + 1}`} placeholderTextColor={p.mute} style={[input, { minHeight: 0 }]} accessibilityLabel={`Option ${i + 1}`} />)
            : null}
          {mode === 'quick' || shown.options ? (
            <View style={{ marginTop: space.sm }}>
              {c.options.map((o, i) => (
                <Pressable key={i} onPress={() => best === null && setBest(i)} accessibilityRole="button" accessibilityLabel={`Choose: ${o.o}`}>
                  <Box tone={best === null ? undefined : i === c.best ? 'done' : i === best ? 'amber' : undefined} style={{ marginTop: 6 }}>
                    <T v="h3">{o.o}</T>
                    {best !== null ? (
                      <T v="small">
                        For: {o.pro}. Against: {o.con}.
                      </T>
                    ) : null}
                  </Box>
                </Pressable>
              ))}
              {best !== null ? (
                <>
                  <T v="small" style={{ marginTop: 6 }}>
                    {best === c.best ? 'Same choice as the model.' : 'The model takes the highlighted option: it meets the duty without sacrificing the weaker party.'}
                  </T>
                  <Button kind="next" label="Next: course of action" onPress={next} style={{ marginTop: space.md }} />
                </>
              ) : (
                <T v="small" style={{ marginTop: 6 }}>
                  Tap the one you would take.
                </T>
              )}
            </View>
          ) : (
            <Button style={{ marginTop: space.sm }} label="See the model’s options" disabled={opts.filter((o) => o.trim()).length < 2} onPress={() => reveal('options', {})} />
          )}
        </Section>
      ) : null}

      {step === 'course' ? (
        <Section title="Course of action" hint="Your steps in order: what you do first, today.">
          <TextInput value={course} onChangeText={setCourse} multiline placeholder={'1. …\n2. …\n3. …'} placeholderTextColor={p.mute} style={input} accessibilityLabel="Your course of action" />
          {!shown.course ? (
            <Button style={{ marginTop: space.sm }} label="Compare with the model" disabled={course.trim().length < 15} onPress={() => reveal('course', Object.fromEntries(c.course.map((s, i) => ['c' + i, covers(course, s)])))} />
          ) : (
            <Compare items={c.course.map((s, i) => [`${i + 1}. ${s}`, ''])} prefix="c" had={had} setHad={setHad} onNext={next} last />
          )}
        </Section>
      ) : null}

      {step === 'done' ? (
        <View>
          <T v="h1" style={{ marginTop: space.lg }}>
            Drill done
          </T>
          <Box style={{ marginTop: space.md }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="body">Stakeholders</T>
              <T v="h3">{Math.round(share('s', c.stakeholders.length) * 100)}%</T>
            </Row>
            {mode === 'guided' ? (
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="body">Values</T>
                <T v="h3">{Math.round(issuesScore() * 100)}%</T>
              </Row>
            ) : null}
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="body">Choice</T>
              <T v="h3">{best === c.best ? 'Same as model' : 'Different'}</T>
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="body">Course of action</T>
              <T v="h3">{Math.round(share('c', c.course.length) * 100)}%</T>
            </Row>
          </Box>
          <Section title="Cite one of these" hint="A thinker, law or case lifts the answer.">
            {c.cite.map((x) => (
              <T key={x.name} v="body" style={{ marginTop: 4 }}>
                <T v="h3">{x.name}</T>: {x.line}
              </T>
            ))}
          </Section>
          <T v="small" style={{ marginTop: space.md }}>
            What you missed is now in your revision deck.
          </T>
          {CASES.some((x) => x.id === c.id) ? <Button kind="next" label="Write the full answer · 15 min" onPress={() => router.push({ pathname: '/answer', params: { q: 'eth-' + c.id } })} style={{ marginTop: space.lg }} /> : null}
          <Button kind="quiet" label="Back to cases" onPress={onExit} style={{ marginTop: space.sm }} />
        </View>
      ) : null}
    </Screen>
  );
}

function Compare({ items, prefix, had, setHad, onNext, last }: { items: [string, string][]; prefix: string; had: Record<string, boolean>; setHad: (h: Record<string, boolean>) => void; onNext: () => void; last?: boolean }) {
  const p = usePalette();
  const n = items.filter((_, i) => had[prefix + i]).length;
  return (
    <View style={{ marginTop: space.md }}>
      <T v="small">Tick what you had, even in other words. Ticked from your words where it was clear.</T>
      {items.map(([a, b], i) => {
        const on = !!had[prefix + i];
        return (
          <Pressable key={i} onPress={() => setHad({ ...had, [prefix + i]: !on })} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={a}>
            <Row style={{ marginTop: 6, alignItems: 'flex-start' }}>
              <T v="h3" color={on ? p.done : p.mute}>
                {on ? '✓' : '○'}
              </T>
              <View style={{ flex: 1 }}>
                <T v="body">{a}</T>
                {b ? <T v="small">{b}</T> : null}
              </View>
            </Row>
          </Pressable>
        );
      })}
      <T v="h3" style={{ marginTop: space.sm }} color={n === items.length ? p.done : p.amber}>
        {n} of {items.length}
      </T>
      <Button kind="next" label={last ? 'Finish' : 'Next'} onPress={onNext} style={{ marginTop: space.md }} />
    </View>
  );
}
