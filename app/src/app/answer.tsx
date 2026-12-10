import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { aiConfigured, noteAiCall, reviewAnswer, type AnswerReview } from '@/ai/client';
import { Bar, Box, Button, Chip, Ring, Row, Screen, Section, Sheet, T, Why } from '@/components/ui';
import { addCard, deckPaperOfTopic, getDeck } from '@/core/deck';
import { dayNo, istDate } from '@/core/time';
import { AW_KEY, countWords, DIRECTIVES, GROUPS, KINDS, marks, offlineReview, question, QUESTIONS, reviewed, RUBRIC, todaysQuestion, TRY, type AwQuestion, type AwRecord, type Kind } from '@/content/answers';
import { load, save, useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

type Page = { uri: string; data: string };
type Mode = 'paper' | 'type';
interface Review {
  r: number[];
  covered: boolean[] | null; // null: points not checked (offline, photographed)
  ai: AnswerReview | null;
  words: number | null;
  self: boolean; // no reviewer ran (no Claude, and photographed or too short to check): you mark the six rows
  aiError?: string;
}

/** Write an answer: timed Mains answers on paper (photographed) or typed, reviewed on the six-row rubric. */
export default function Answer() {
  const { q: qParam } = useLocalSearchParams<{ q?: string }>();
  const [cur, setCur] = useState<AwQuestion | null>(qParam ? (question(qParam) ?? null) : null);
  const [review, setReview] = useState<{ rv: Review; used: number } | null>(null);

  if (cur && review) return <ReviewView q={cur} rv={review.rv} onDone={() => (setReview(null), setCur(null))} />;
  if (cur) return <WriteView q={cur} onBack={() => setCur(null)} onReviewed={(rv, used) => setReview({ rv, used })} />;
  return <Home onStart={(q) => setCur(q)} />;
}

/* ---------------- home ---------------- */
function Home({ onStart }: { onStart: (q: AwQuestion) => void }) {
  const p = usePalette();
  const [raw] = useKV<unknown[]>(AW_KEY, []);
  const hist = reviewed(raw);
  const [focus] = useKV<{ t: Kind; i: number }>('aw-focus', { t: 'gs', i: 4 });
  const [group, setGroup] = useState<number | null>(null);
  const [dir, setDir] = useState<string | null>(null);
  const q = todaysQuestion();
  const wd = (istDate().getUTCDay() + 6) % 7;
  const week = hist.filter((h) => h.day >= dayNo() - wd).length;
  const f = RUBRIC[focus.t][focus.i];
  const byKind = (Object.keys(KINDS) as Kind[]).map((k) => ({ k, h: hist.filter((x) => x.t === k) })).filter((x) => x.h.length);
  const avg = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const duel = (['psir', 'stat'] as Kind[]).map((k) => ({ k, h: hist.filter((x) => x.t === k).slice(-4) }));

  return (
    <Screen back="Practice" title="Write an answer">
      <Row style={{ marginTop: space.lg, justifyContent: 'space-between', alignItems: 'center' }}>
        <T v="h1">Mains answers</T>
        <View style={{ alignItems: 'center' }}>
          <Ring value={Math.min(1, week / 7)} size={44} stroke={5} color={week >= 7 ? p.done : p.band}>
            <T v="small">{week}</T>
          </Ring>
          <T v="small">of 7 this week</T>
        </View>
      </Row>

      <View style={{ backgroundColor: p.bandBg, borderRadius: radius.lg, padding: space.xl, marginTop: space.md }}>
        <T v="label" color={p.sun}>
          Today’s answer{q.from ? `, from ${q.from}` : ''}
        </T>
        <T v="h2" color="#fff" style={{ marginTop: 4 }}>
          {q.q}
        </T>
        <Row style={{ marginTop: space.sm, flexWrap: 'wrap' }}>
          <T v="small" color="#c9d0ff">
            {q.p}, {q.w} words, {q.m} marks.
          </T>
          <Pressable onPress={() => setDir(q.d)} accessibilityRole="button" accessibilityLabel={`What does ${q.d} ask?`}>
            <T v="small" color={p.sun}>
              {q.d}?
            </T>
          </Pressable>
        </Row>
        <Box tone="soft" style={{ marginTop: space.md, padding: space.md }}>
          <T v="body">
            <T v="body" style={{ fontFamily: fonts.bodyBold }}>
              Your fix: {f[0]}.
            </T>{' '}
            {f[1]}
          </T>
        </Box>
        <View style={{ marginTop: space.md }}>
          <Button kind="next" label={`Start, ${q.min} min`} onPress={() => onStart(q)} />
        </View>
      </View>

      <Section title="Your trend" hint="Marks out of 10 on the rubric. Toppers’ band: 4.5 to 5.5.">
        {byKind.length ? (
          byKind.map(({ k, h }) => (
            <Row key={k} style={{ marginTop: 6, alignItems: 'center' }}>
              <T v="body" style={{ width: 86 }}>
                {KINDS[k].n}
              </T>
              <View style={{ flex: 1 }}>
                <Bar value={avg(h.slice(-5).map((x) => x.s10)) / 7} color={avg(h.slice(-5).map((x) => x.s10)) >= 4.5 ? p.done : p.band} />
              </View>
              <T v="h3" style={{ width: 70, textAlign: 'right' }}>
                {avg(h.slice(-5).map((x) => x.s10)).toFixed(1)}, {h.length}
              </T>
            </Row>
          ))
        ) : (
          <T v="small">Your first reviewed answer starts the trend.</T>
        )}
      </Section>

      <Section title="PSIR or Statistics?" hint="Last four answers each. Feeds the Optional lock-in on 25 Jan 2028.">
        <Row>
          {duel.map(({ k, h }) => (
            <Box key={k} style={{ flex: 1 }}>
              <T v="label" color={k === 'psir' ? p.psir : p.stat}>
                {KINDS[k].n}
              </T>
              <T v="h1">{h.length ? avg(h.map((x) => x.s10)).toFixed(1) : '–'}</T>
              <T v="small">{h.length ? `${h.length} answer${h.length > 1 ? 's' : ''}` : 'No answers yet'}</T>
            </Box>
          ))}
        </Row>
      </Section>

      <Section title="Choose a question">
        {GROUPS.map((g, i) => (
          <Pressable key={g.n} onPress={() => setGroup(i)} accessibilityRole="button">
            <Box style={{ marginTop: space.sm }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="h3">{g.n}</T>
                <T v="small">{QUESTIONS.filter((x) => g.ts.includes(x.t)).length} ›</T>
              </Row>
              <T v="small">{g.s}</T>
            </Box>
          </Pressable>
        ))}
      </Section>

      <Why
        items={[
          ['One answer a day', 'The theme’s closing answer, small and daily, beats a weekend marathon (spacing). The week count resets on Monday, so a missed day never wipes out a good week.'],
          ['Paper first', 'Mains is handwritten. Writing on paper and photographing it trains the hand and the clock together (transfer-appropriate processing).'],
          ['Guess before the marks', 'Predicting your own score first builds the judgement you need alone in the hall (calibration).'],
          ['One fix at a time', 'A single focus row carries to the next answer, instead of a list of everything wrong (cognitive load).'],
        ]}
      />

      <Sheet open={group != null} onClose={() => setGroup(null)} title={group != null ? GROUPS[group].n : ''}>
        {group != null
          ? QUESTIONS.filter((x) => GROUPS[group].ts.includes(x.t)).map((x) => (
              <Pressable key={x.id} onPress={() => (setGroup(null), onStart(x))} accessibilityRole="button">
                <Box style={{ marginTop: space.sm }}>
                  <T v="label">
                    {x.p}, {x.w ? `${x.w} words, ` : ''}
                    {x.m} marks, {x.min} min
                  </T>
                  <T v="body">{x.q}</T>
                </Box>
              </Pressable>
            ))
          : null}
      </Sheet>
      <Sheet open={!!dir} onClose={() => setDir(null)} title={dir ? `“${dir}”` : ''}>
        <T v="body">{dir ? DIRECTIVES[dir] : ''}</T>
      </Sheet>
    </Screen>
  );
}

/* ---------------- write ---------------- */
const mmss = (s: number) => `${s < 0 ? '+' : ''}${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, '0')}`;

function WriteView({ q, onBack, onReviewed }: { q: AwQuestion; onBack: () => void; onReviewed: (rv: Review, used: number) => void }) {
  const p = usePalette();
  const [mode, setModeState] = useState<Mode>(q.t === 'stat' ? 'paper' : load<Mode>('aw-mode', 'paper'));
  const [text, setText] = useState('');
  const [pages, setPages] = useState<Page[]>([]);
  const [left, setLeft] = useState(q.min * 60);
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [dir, setDir] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  const setMode = (m: Mode) => {
    setModeState(m);
    save('aw-mode', m);
  };
  const add = async (from: 'camera' | 'library') => {
    setErr('');
    try {
      const { addPages } = await import('@/ai/pages');
      const got = await addPages(from);
      setPages((x) => [...x, ...got].slice(0, 6));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not add the photo.');
    }
  };
  const words = countWords(text);
  const ready = mode === 'type' ? words >= 20 : pages.length > 0 || !aiConfigured();
  const T0 = q.min * 60;

  const finish = async () => {
    setRunning(false);
    const used = T0 - left;
    const over = Math.max(0, -left);
    setBusy(true);
    let rv: Review;
    if (aiConfigured() && (mode === 'type' ? words >= 20 : pages.length)) {
      try {
        const ai = await reviewAnswer({
          question: q.q,
          paper: q.p,
          kind: q.t,
          marks: q.m,
          words: q.w,
          directive: q.d,
          rubric: RUBRIC[q.t],
          points: q.pts.map((x) => x[0]),
          text: mode === 'type' ? text : undefined,
          pages: mode === 'paper' ? pages.map((pg) => ({ mediaType: 'image/jpeg' as const, data: pg.data })) : undefined,
          minutesUsed: Math.round(used / 60),
          minutesAllowed: q.min,
        });
        noteAiCall('answer');
        rv = { r: ai.rows.slice(0, 6).map((x) => Math.max(0, Math.min(2, Math.round(x.score)))), covered: ai.covered, ai, words: ai.wordCount, self: false };
      } catch (e) {
        rv = offline(q, mode, text, over);
        rv.aiError = e instanceof Error ? e.message : 'The AI review failed.';
      }
    } else rv = offline(q, mode, text, over);
    setBusy(false);
    onReviewed(rv, used);
  };

  return (
    <Screen title={q.p} onBack={onBack}>
      <T v="h2" style={{ marginTop: space.lg }}>
        {q.q}
      </T>
      <Row style={{ marginTop: space.sm, flexWrap: 'wrap' }}>
        <Chip label={q.d} onPress={() => setDir(true)} />
        <T v="small">
          {q.w ? `${q.w} words, ` : ''}
          {q.m} marks, {q.min} min
        </T>
      </Row>

      <Box style={{ marginTop: space.lg, alignItems: 'center' }}>
        <Ring value={Math.max(0, left) / T0} size={120} color={left < 0 || (left <= 60 && running) ? p.amber : p.band}>
          <T v="num" color={left < 0 ? p.amber : p.ink} accessibilityLabel={left < 0 ? `${mmss(left)} over time` : `${mmss(left)} left`}>
            {mmss(left)}
          </T>
        </Ring>
        <T v="small" style={{ marginTop: 6 }}>
          {left < 0 ? 'Over time. In the hall the next question pays more than finishing this one.' : running ? 'Clock running.' : 'Start the clock when you start writing.'}
        </T>
        <Button kind={running ? 'quiet' : 'primary'} small label={running ? 'Pause' : left === T0 ? 'Start the clock' : 'Resume'} onPress={() => setRunning(!running)} style={{ marginTop: space.sm }} />
      </Box>

      {q.t !== 'stat' ? (
        <Row style={{ marginTop: space.lg }}>
          <Chip label="✍ On paper" selected={mode === 'paper'} onPress={() => setMode('paper')} />
          <Chip label="⌨ Type it" selected={mode === 'type'} onPress={() => setMode('type')} />
        </Row>
      ) : (
        <T v="small" style={{ marginTop: space.lg }}>
          Statistics is written on paper only: derivations need a pen.
        </T>
      )}

      {mode === 'paper' ? (
        <Section title="Your pages" hint={aiConfigured() ? 'Write on paper, then photograph each page in order.' : 'Write on paper. With the Claude server set up in Settings, page photos get a real review; without it you mark your pages yourself against the six rows.'}>
          <Row style={{ flexWrap: 'wrap' }}>
            {pages.map((pg, k) => (
              <Pressable key={pg.uri} onLongPress={() => setPages(pages.filter((_, j) => j !== k))} accessibilityLabel={`Page ${k + 1}. Long-press to remove.`}>
                <Image source={{ uri: pg.uri }} style={{ width: 72, height: 96, borderRadius: radius.sm, borderWidth: 1, borderColor: p.line }} />
              </Pressable>
            ))}
          </Row>
          <Row style={{ marginTop: space.sm }}>
            <Button small kind="ghost" label="📷 Photograph a page" onPress={() => add('camera')} />
            <Button small kind="quiet" label="Pick photos" onPress={() => add('library')} />
          </Row>
        </Section>
      ) : (
        <View style={{ marginTop: space.md }}>
          <TextInput
            multiline
            value={text}
            onChangeText={(v) => {
              setText(v);
              if (!running && left === T0 && v.length) setRunning(true);
            }}
            placeholder="Intro, body with short headings, way forward."
            placeholderTextColor={p.mute}
            accessibilityLabel="Your answer"
            style={{ minHeight: 220, borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: p.ink, textAlignVertical: 'top' }}
          />
          <T v="small" color={q.w && (words > q.w * 1.1 || (words > 0 && words < q.w * 0.75)) ? p.amber : p.mute} style={{ marginTop: 4 }}>
            {words}
            {q.w ? ` of ${q.w} words` : ' words'}
          </T>
        </View>
      )}
      {err ? (
        <T v="small" color={p.amber} style={{ marginTop: 6 }}>
          {err}
        </T>
      ) : null}

      <View style={{ marginTop: space.xl }}>
        {busy ? <ActivityIndicator color={p.band} /> : <Button kind="next" disabled={!ready} label={ready ? 'Done: review it' : mode === 'type' ? 'Write 20+ words to review' : 'Add a page photo to review'} onPress={finish} />}
        {busy ? (
          <T v="small" style={{ textAlign: 'center', marginTop: 6 }}>
            {mode === 'paper' ? 'Reading your handwriting, then checking six things.' : 'Checking six things.'}
          </T>
        ) : null}
      </View>
      <Sheet open={dir} onClose={() => setDir(false)} title={`“${q.d}”`}>
        <T v="body">{DIRECTIVES[q.d] ?? ''}</T>
      </Sheet>
    </Screen>
  );
}

function offline(q: AwQuestion, mode: Mode, text: string, over: number): Review {
  if (mode === 'type' && countWords(text) >= 20) {
    const o = offlineReview(q, text, over);
    return { r: o.r, covered: o.covered, ai: null, words: o.words, self: false };
  }
  return { r: [0, 0, 0, 0, 0, 0], covered: null, ai: null, words: null, self: true };
}

/* ---------------- review ---------------- */
function ReviewView({ q, rv, onDone }: { q: AwQuestion; rv: Review; onDone: () => void }) {
  const p = usePalette();
  const [guess, setGuess] = useState<number | null | undefined>(undefined); // undefined: not asked yet
  const [open, setOpen] = useState<number | null>(null);
  const [outline, setOutline] = useState(false);
  const [, bump] = useState(0);
  const [mine, setMine] = useState<(number | null)[]>(() => rv.r.map(() => null));
  const [marked, setMarked] = useState(!rv.self);
  const R = RUBRIC[q.t];
  const r = rv.self ? mine.map((v) => v ?? 0) : rv.r;
  const m = marks(r, q.m);
  const s10 = (m / q.m) * 10;
  const past = reviewed(load<unknown[]>(AW_KEY, [])).filter((h) => h.t === q.t).slice(-5);
  const pa = past.length ? past.reduce((s, h) => s + h.s10, 0) / past.length : 0;
  const lo = Math.min(...r);
  const fixI = [4, 3, 2, 1, 0, 5].find((i) => r[i] === lo) ?? 4;
  const wins = r.map((v, i) => [v, i]).filter(([v]) => v === 2).slice(0, 2);
  const deckIds = new Set(getDeck().map((c) => c.id));
  const missed = q.pts.map((x, i) => [x[0], i] as const).filter(([, i]) => (rv.covered ? !rv.covered[i] : true));
  const steps = [2, 3, 4, 5, 6, 7, 8].map((x) => (q.m === 10 ? x : Math.round((x / 10) * q.m * 2) / 2));

  if (!marked) {
    return (
      <Screen title="Mark it yourself" onBack={onDone}>
        <T v="h1" style={{ marginTop: space.xl }}>
          Be the examiner
        </T>
        <T v="body">
          {rv.aiError ? `The Claude review did not run (${rv.aiError}). ` : ''}No reviewer read this answer, so no marks are made up. Hold your page against each row and mark it honestly.
        </T>
        {R.map(([name, what], i) => (
          <View key={name} style={{ marginTop: space.md, paddingBottom: space.sm, borderBottomWidth: 1, borderBottomColor: p.line }}>
            <T v="h3">{name}</T>
            <T v="small">{i === 0 ? (DIRECTIVES[q.d] ?? what) : what}</T>
            <Row style={{ marginTop: 6 }}>
              {['Missing', 'Partly', 'Done well'].map((l, k) => (
                <Chip key={l} label={l} selected={mine[i] === k} onPress={() => setMine(mine.map((v, j) => (j === i ? k : v)))} />
              ))}
            </Row>
          </View>
        ))}
        <Button
          kind="next"
          label="See my marks"
          disabled={mine.some((v) => v == null)}
          onPress={() => {
            setGuess(null);
            setMarked(true);
          }}
          style={{ marginTop: space.lg }}
        />
        <T v="small" style={{ marginTop: space.md }}>
          With the Claude server set up in Settings, page photos are read and marked for you.
        </T>
      </Screen>
    );
  }

  if (guess === undefined) {
    return (
      <Screen title="Review" onBack={onDone}>
        <T v="h1" style={{ marginTop: space.xl }}>
          Your guess first
        </T>
        <T v="body">Out of {q.m}, what would an examiner give this?</T>
        <Row style={{ marginTop: space.lg, flexWrap: 'wrap' }}>
          {steps.map((s) => (
            <Button key={s} kind="ghost" label={String(s)} onPress={() => setGuess(s)} style={{ minWidth: 64 }} />
          ))}
        </Row>
        <Button kind="quiet" label="Skip" onPress={() => setGuess(null)} style={{ marginTop: space.md }} />
        <T v="small" style={{ marginTop: space.lg }}>
          Guessing first trains the judgement you will need alone in the hall.
        </T>
      </Screen>
    );
  }

  const saveIt = () => {
    const rec: AwRecord = { day: dayNo(), id: q.id, t: q.t, r, s10, self: rv.self || undefined, g: guess != null ? (guess / q.m) * 10 : undefined, ai: !!rv.ai };
    save(AW_KEY, [...load<unknown[]>(AW_KEY, []), rec]);
    save('aw-focus', { t: q.t, i: lo < 2 ? fixI : load('aw-focus', { t: 'gs', i: 4 }).i });
    onDone();
  };
  const card = (text: string, i: number) => {
    addCard({ id: `aw-${q.id}-${i}`, q: `${q.p}: “${q.q.slice(0, 90)}${q.q.length > 90 ? '…' : ''}” What point should a strong answer make?`, a: text, src: 'theme', sj: `Answer, ${q.p}`, paper: q.topics?.[0] ? deckPaperOfTopic(q.topics[0]) : undefined, topics: q.topics });
    bump((x) => x + 1);
  };

  return (
    <Screen title="Review" onBack={onDone}>
      <T v="label" style={{ marginTop: space.lg }}>
        {KINDS[q.t].n}, {rv.ai ? 'reviewed by Claude' : rv.self ? 'marked by you' : 'offline check'}
        {rv.words != null ? `, ${rv.words} words` : ''}
      </T>
      <Row style={{ alignItems: 'flex-end', gap: 6 }}>
        <T v="hero">{m}</T>
        <T v="h2" color={p.mute}>
          / {q.m}
        </T>
      </Row>
      <T v="body">
        <T v="body" style={{ fontFamily: fonts.bodyBold }}>
          {s10 >= 4.5 ? 'In the toppers’ band. ' : s10 >= 3.5 ? 'Close to the toppers’ band (4.5 to 5.5 of 10). ' : 'A base to build on. '}
        </T>
        {past.length ? `${s10 - pa >= 0 ? 'Up' : 'Down'} ${Math.abs(((s10 - pa) * q.m) / 10).toFixed(1)} on your last ${KINDS[q.t].n} answers.` : `Your first ${KINDS[q.t].n} answer.`}
      </T>
      {rv.self ? null : rv.aiError ? (
        <Box tone="amber" style={{ marginTop: space.md }}>
          <T v="small">The AI review did not run ({rv.aiError}). This is the offline check, a rough guide.</T>
        </Box>
      ) : null}
      {guess != null ? (
        <Box tone="soft" style={{ marginTop: space.md }}>
          <T v="body">
            You guessed {guess}. {Math.abs(guess - m) <= q.m * 0.05 ? 'Spot on: your judgement is calibrated.' : guess > m ? `You marked yourself ${(guess - m).toFixed(1)} higher than the rubric. Read the amber rows twice.` : `You were ${(m - guess).toFixed(1)} harder on yourself than the rubric.`}
          </T>
        </Box>
      ) : null}
      {wins.length ? (
        <Box tone="done" style={{ marginTop: space.md }}>
          <T v="label">What worked</T>
          <T v="body">{wins.map(([, i]) => R[i][0]).join(' and ')}.</T>
        </Box>
      ) : null}
      <Box tone={lo < 2 ? 'amber' : 'done'} style={{ marginTop: space.md }}>
        <T v="label">{lo < 2 ? 'One fix for next time' : 'Nothing to fix'}</T>
        <T v="body">{lo < 2 ? (rv.ai?.oneFix ?? `${R[fixI][0]}. ${R[fixI][1]}`) : 'Every row is full. Keep the same plan, and try a 250-word question next.'}</T>
      </Box>

      <Section title="The six rows">
        {R.map(([name, what], i) => (
          <Pressable key={name} onPress={() => setOpen(open === i ? null : i)} accessibilityRole="button" accessibilityState={{ expanded: open === i }} accessibilityLabel={`${name}, ${r[i]} of 2`}>
            <View style={{ paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: p.line }}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <T v="h3">{name}</T>
                  <T v="small">{rv.ai?.rows[i]?.why ?? (r[i] === 2 ? 'Done well.' : (r[i] === 0 ? 'Missing. ' : 'Partly there. ') + (i === 0 ? (DIRECTIVES[q.d] ?? what) : what))}</T>
                </View>
                <Row gap={4}>
                  {[0, 1].map((k) => (
                    <View key={k} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: r[i] > k ? (r[i] === 2 ? p.done : p.amber) : p.line }} />
                  ))}
                </Row>
              </Row>
              {open === i ? (
                <T v="body" style={{ marginTop: 6 }}>
                  {r[i] === 2 ? 'Keep doing this.' : `Try this: ${rv.ai?.rows[i]?.tryThis || TRY[q.t][i]}`}
                </T>
              ) : null}
            </View>
          </Pressable>
        ))}
      </Section>

      {missed.length ? (
        <Section title={rv.covered ? 'Points you missed' : 'Did you cover these?'} hint={rv.covered ? 'Turn a missed point into a revision card.' : 'Make cards of the ones you left out.'}>
          {missed.map(([text, i]) => {
            const on = deckIds.has(`aw-${q.id}-${i}`);
            return (
              <Row key={i} style={{ marginTop: space.sm, alignItems: 'center' }}>
                <T v="body" style={{ flex: 1 }}>
                  {text}
                </T>
                <Button small kind={on ? 'done' : 'quiet'} label={on ? '✓ Card' : '+ Card'} disabled={on} onPress={() => card(text, i)} />
              </Row>
            );
          })}
        </Section>
      ) : null}

      {rv.ai?.extraPoints.length ? (
        <Section title="Good points beyond the outline">
          {rv.ai.extraPoints.map((x) => (
            <T key={x} v="body">
             • {x}
            </T>
          ))}
        </Section>
      ) : null}

      {rv.ai?.transcript ? (
        <Section title="What Claude read">
          <T v="small">{rv.ai.transcript}</T>
        </Section>
      ) : null}

      <View style={{ marginTop: space.xl, gap: space.sm }}>
        <Button kind="next" label="Save and see your trend" onPress={saveIt} />
        <Button kind="quiet" label="Model outline" onPress={() => setOutline(true)} />
        {q.topics?.[0] ? <Button kind="quiet" label="Open the topic" onPress={() => router.push({ pathname: '/topic/[id]', params: { id: q.topics![0] } })} /> : null}
      </View>

      <Sheet open={outline} onClose={() => setOutline(false)} title="Model outline">
        <T v="small">The points a strong answer covers. Directive: {q.d}.</T>
        {(rv.ai?.modelOutline.length ? rv.ai.modelOutline : q.pts.map((x) => x[0])).map((x, i) => (
          <T key={i} v="body" style={{ marginTop: 6 }}>
            {i + 1}. {x}
          </T>
        ))}
      </Sheet>
    </Screen>
  );
}

