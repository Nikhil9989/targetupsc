import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { QuestionBody } from '@/components/question';
import { Bar, Box, Button, Chip, Row, Screen, Section, T } from '@/components/ui';
import { attemptsOf, logAttempts } from '@/core/attempts';
import { addCard, deckPaperOfTopic } from '@/core/deck';
import { stepOn, unitSet } from '@/core/book-plan';
import { shortTitle, today } from '@/core/schedule';
import { subjectSet } from '@/core/subject-quiz';
import { dkey, now } from '@/core/time';
import { BANK, isPyq, MARKING, questionCard, score, themeSet, years, type Answer, type Confidence, type Question } from '@/content/quiz';
import { subject } from '@/content/pyq-subjects';
import { topic } from '@/content/syllabus';
import { load, save, useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

type Mode = { k: 'theme' } | { k: 'year'; y: string } | { k: 'subject'; id: string } | { k: 'csat' } | { k: 'mixed' };
const LET = ['a', 'b', 'c', 'd'];

/** Quiz and PYQs: Prelims practice with negative marking, confidence, strike-outs, and misses turned into cards. */
export default function Quiz() {
  const p = usePalette();
  const t = today();
  // Past papers opens a subject's set straight away.
  const { subject: from } = useLocalSearchParams<{ subject?: string }>();
  const [mode, setMode] = useState<Mode | null>(from && subject(from) ? { k: 'subject', id: from } : null);
  // Today's set: the unit's own questions, then PYQs on its topics. Off the book: today's theme.
  const unit = stepOn()?.unit;
  const set = useMemo(() => (unit ? unitSet(unit) : themeSet(t.anchor.id, t.anchor.topics)), [unit, t.anchor.id, t.anchor.topics]);
  const setName = unit ? shortTitle(unit.title) : t.anchor.title;
  const qs = useMemo<Question[]>(() => {
    if (!mode) return [];
    if (mode.k === 'theme') return set;
    if (mode.k === 'year') return BANK.filter((q) => q.src === mode.y);
    if (mode.k === 'subject') return subjectSet(mode.id);
    if (mode.k === 'csat') return BANK.filter((q) => q.p === 'CSAT');
    return [...BANK].sort(() => Math.random() - 0.5).slice(0, 10);
  }, [mode, set]);
  const [i, setIdx] = useState(0);
  const [ans, setAns] = useState<Record<string, Answer>>({});
  // seconds on each question, for the review's pace check
  const secs = useRef<Record<string, number>>({});
  const shown = useRef(now());
  const bank = () => {
    const id = qs[i]?.id;
    if (id) secs.current[id] = (secs.current[id] ?? 0) + (now() - shown.current) / 1000;
    shown.current = now();
  };
  const setI = (n: number) => {
    bank();
    setIdx(n);
  };
  const [done, setDone] = useState(false);
  const [history] = useKV<{ at: number; mode: string; marks: number; max: number }[]>('quiz-history', []);

  const reset = (m: Mode | null) => {
    setMode(m);
    setIdx(0);
    secs.current = {};
    shown.current = now();
    setAns({});
    setDone(false);
  };

  if (!mode) {
    return (
      <Screen back="Practice" title="Quiz & PYQs">
        <T v="h1" style={{ marginTop: space.lg }}>
          Prelims practice
        </T>
        <T v="small">
          GS: +{MARKING.GS.r}, −{MARKING.GS.w.toFixed(2)} for a wrong answer. CSAT: +{MARKING.CSAT.r}, −{MARKING.CSAT.w.toFixed(2)}. Blank costs nothing.
        </T>
        <Pressable onPress={() => reset({ k: 'theme' })} accessibilityRole="button" style={{ marginTop: space.lg }}>
          <View style={{ backgroundColor: p.bandBg, borderRadius: radius.lg, padding: space.xl }}>
            <T v="label" color={p.sun}>
              Today’s set
            </T>
            <T v="h1" color="#fff">
              {setName}
            </T>
            <T v="small" color="#c9d0ff">
              {set.length} questions, about 10 min
            </T>
          </View>
        </Pressable>
        <Section title="PYQs by year" hint="Real UPSC questions. Each answer says whether it comes from UPSC’s key.">
          <Row style={{ flexWrap: 'wrap' }}>
            {years().map((y) => (
              <Chip key={y} label={`${y} (${BANK.filter((q) => q.src === y).length})`} onPress={() => reset({ k: 'year', y })} />
            ))}
          </Row>
        </Section>
        <Section title="More">
          <Row style={{ flexWrap: 'wrap' }}>
            <Chip label={`CSAT (${BANK.filter((q) => q.p === 'CSAT').length})`} onPress={() => reset({ k: 'csat' })} />
            <Chip label="Mixed 10" onPress={() => reset({ k: 'mixed' })} />
          </Row>
        </Section>
        {history.length ? (
          <Section title="Recent">
            {history
              .slice(-5)
              .reverse()
              .map((h) => (
                <Row key={h.at} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
                  <T v="small">{h.mode}</T>
                  <T v="h3">
                    {h.marks} / {h.max}
                  </T>
                </Row>
              ))}
          </Section>
        ) : null}
      </Screen>
    );
  }

  if (done) return <Results qs={qs} ans={ans} onAgain={() => reset(mode)} onBack={() => reset(null)} />;

  const q = qs[i];
  if (!q) return <Screen back="Practice" title="Quiz"><T v="body" style={{ marginTop: space.xl }}>No questions here yet.</T></Screen>;
  const a = ans[q.id] ?? { pick: null, conf: null, struck: [] };
  const setA = (patch: Partial<Answer>) => setAns({ ...ans, [q.id]: { ...a, ...patch } });

  const finish = () => {
    bank();
    const s = score(qs, ans);
    logAttempts(attemptsOf(qs, ans, 'quiz', secs.current));
    // misses, blanks and lucky guesses become cards (hypercorrection)
    for (const x of qs) {
      const y = ans[x.id];
      const lucky = y && y.pick === x.a && y.conf === 'guess';
      if (!y || y.pick !== x.a || lucky) {
        addCard({ ...questionCard(x, `Quiz, ${isPyq(x) ? 'PYQ ' + x.src : x.p}`), paper: deckPaperOfTopic(x.t[0]) });
      }
    }
    const weak = load<Record<string, { n: number; miss: number }>>('quiz-weak', {});
    for (const x of qs) for (const id of x.t) {
      const w = weak[id] ?? { n: 0, miss: 0 };
      weak[id] = { n: w.n + 1, miss: w.miss + (ans[x.id]?.pick === x.a ? 0 : 1) };
    }
    save('quiz-weak', weak);
    const label = mode.k === 'theme' ? (unit ? 'Unit, ' : 'Theme, ') + setName : mode.k === 'year' ? 'PYQ ' + mode.y : mode.k === 'subject' ? 'PYQ ' + subject(mode.id)?.name : mode.k === 'csat' ? 'CSAT' : 'Mixed';
    save('quiz-history', [...load<unknown[]>('quiz-history', []), { at: now(), mode: label, marks: s.marks, max: s.max }]);
    if (mode.k === 'theme') save('hub-qday-' + dkey(), Math.max(load('hub-qday-' + dkey(), 0), qs.length));
    setDone(true);
  };

  return (
    <Screen back="Quiz" title={`${i + 1} of ${qs.length}`}>
      <View style={{ marginTop: space.md }}>
        <Bar value={(i + 1) / qs.length} color={p.band} />
      </View>
      <Row style={{ marginTop: space.lg, justifyContent: 'space-between' }}>
        <T v="label">{isPyq(q) ? `UPSC Prelims ${q.src}` : `${q.p} practice`}</T>
        <T v="label">{q.t.map((id) => topic(id)?.title.split(':')[0] ?? id).join(', ')}</T>
      </Row>
      <QuestionBody q={q} />
      <T v="small" style={{ marginTop: space.md }}>
        Tap to choose. Long-press to strike out an option you can rule out.
      </T>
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
        <>
          <T v="label" style={{ marginTop: space.md }}>
            How sure?
          </T>
          <Row style={{ marginTop: 6 }}>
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
        </>
      ) : null}
      <Row style={{ marginTop: space.xl }}>
        {i > 0 ? <Button kind="quiet" label="‹ Back" onPress={() => setI(i - 1)} /> : null}
        <View style={{ flex: 1 }}>{i < qs.length - 1 ? <Button kind="primary" label={a.pick == null ? 'Skip' : 'Next'} onPress={() => setI(i + 1)} /> : <Button kind="next" label="Finish and see results" onPress={finish} />}</View>
      </Row>
    </Screen>
  );
}

function Results({ qs, ans, onAgain, onBack }: { qs: Question[]; ans: Record<string, Answer>; onAgain: () => void; onBack: () => void }) {
  const p = usePalette();
  const s = score(qs, ans);
  return (
    <Screen back="Quiz" title="Results">
      <Box tone="band" style={{ marginTop: space.lg, alignItems: 'center' }}>
        <T v="hero" color="#fff" style={{ fontSize: 52 }}>
          {s.marks}
        </T>
        <T v="small" color="#c9d0ff">
          of {s.max}, {s.right} right, {s.wrong} wrong, {s.blank} blank
        </T>
      </Box>
      <Row style={{ marginTop: space.lg, justifyContent: 'space-between' }}>
        <View>
          <T v="num" color={s.lost ? p.amber : p.done}>
            −{s.lost}
          </T>
          <T v="small">lost to negatives</T>
        </View>
        <View>
          <T v="num">{s.elimHelped}</T>
          <T v="small">right after striking 2+</T>
        </View>
      </Row>
      <Section title="Sure vs guess" hint="Guess only when you can rule out two options.">
        {(['sure', 'half', 'guess'] as Confidence[]).map((k) => (
          <Row key={k} style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
            <T v="body">{k === 'half' ? '50:50' : k[0].toUpperCase() + k.slice(1)}</T>
            <T v="h3">{s.byConf[k].n ? `${s.byConf[k].ok} of ${s.byConf[k].n} right` : '–'}</T>
          </Row>
        ))}
      </Section>
      <Section title="Review" hint="Misses, blanks and lucky guesses are now cards in revision.">
        {qs.map((q) => {
          const a = ans[q.id];
          const ok = a?.pick === q.a;
          return (
            <Box key={q.id} tone={ok ? undefined : 'amber'} style={{ marginBottom: space.sm }}>
              <T v="label" color={ok ? p.done : p.amber}>
                {ok ? '✓ Right' : a?.pick == null ? 'Blank' : `You chose (${LET[a.pick]})`}
                {isPyq(q) ? `, PYQ ${q.src}` : ''}
              </T>
              <T v="body" numberOfLines={3} style={{ marginTop: 4 }}>
                {q.q}
              </T>
              <T v="h3" style={{ marginTop: 4 }}>
                ({LET[q.a]}) {q.o[q.a]}
              </T>
              <T v="small" style={{ marginTop: 4 }}>
                {q.x}
              </T>
            </Box>
          );
        })}
      </Section>
      <Row style={{ marginTop: space.lg }}>
        <Button kind="ghost" label="Try again" onPress={onAgain} />
        <Button label="Other sets" onPress={onBack} />
      </Row>
    </Screen>
  );
}
