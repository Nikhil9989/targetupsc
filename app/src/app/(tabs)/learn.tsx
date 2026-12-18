import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Boards } from '@/components/board';
import { Explain, type ExplainState } from '@/components/explain';
import { TeacherAdds, teacherCardId } from '@/components/teacher-adds';
import { Bullets, DataBars, FlowChain, MindMap, PaperWeb } from '@/components/lesson-visuals';
import { Bar, Box, Button, Chip, LinkRow, Row, Screen, Section, Sheet, T, Why } from '@/components/ui';
import { markDepth, markLinked } from '@/core/coverage';
import { addCard, deckPaperOfTopic } from '@/core/deck';
import { countWords } from '@/core/explain';
import { dayPlan, firstRead, stepMinutes, today } from '@/core/schedule';
import { aiConfigured } from '@/ai/client';
import { writeLesson } from '@/content/lesson-writer';
import { dayNo, dkey, now } from '@/core/time';
import { diagramsAt } from '@/content/diagrams';
import { lessonFor, type Lesson } from '@/content/lessons';
import { ENRICH_KEY, teacherCards, teacherPoints, unverified, type EnrichPack } from '@/content/enrich';
import { ncertRow, paperShort, RINGS, topic } from '@/content/syllabus';
import { Linking } from 'react-native';
import { SUBJECTS } from '@/content/books';
import { load, save, useKV } from '@/data/kv';
import { fonts, paperColor, radius, space, usePalette } from '@/theme/tokens';

interface LearnState {
  step: number;
  guess: string | null;
  seen: string[];
  shown: string[];
  di: number;
  read: number[];
  facts: Record<string, 'k' | 'n'>;
  fi: number;
  flip: boolean;
  cps: number[];
  park: string[];
  depthUsed: number;
  depthAt: number | null;
  mm: number[];
  picked: string[];
  cardsDone: boolean;
  ans: string;
  ansUsed: number;
  ansAt: number | null;
  rub: number[];
  ansDone: boolean;
  closed: boolean;
  ex: Record<string, ExplainState>;
  exSel: string;
  guessText: string;
}

const EMPTY: LearnState = {
  step: 0, guess: null, seen: [], shown: [], di: -1, read: [], facts: {}, fi: 0, flip: false, cps: [], park: [], depthUsed: 0, depthAt: null,
  mm: [], picked: [], cardsDone: false, ans: '', ansUsed: 0, ansAt: null, rub: [], ansDone: false, closed: false, ex: {}, exSel: '', guessText: '',
};

/** Step minutes come from today's day plan (stepMinutes), so Learn and Today always agree. */
const STEP_KEYS = [
  { k: 'ask', t: 'Ask' },
  { k: 'papers', t: 'Papers' },
  { k: 'ncert', t: 'NCERT' },
  { k: 'explain', t: 'Explain' },
  { k: 'depth', t: 'Depth' },
  { k: 'close', t: 'Close' },
] as const;
type StepKey = (typeof STEP_KEYS)[number]['k'];
const GENERIC_CPS = ['Read the core text once, end to end', 'Make notes in your own words', 'Recall without notes, then check the gaps'];
const ANSWER_SECS = 420;

/** Screen 3, Learn a theme: one anchor walked through six steps, one on screen at a time (chunking). */
export default function Learn() {
  const p = usePalette();
  const params = useLocalSearchParams<{ anchor?: string; step?: string }>();
  const t = today();
  useKV('tmb-packs', {}); // re-read the lesson when a Studio pack arrives
  const [written] = useKV('lesson-written', {}); // and when the PC writes one
  const base = lessonFor(params.anchor || t.anchor.id);
  // One depth topic a day: the day plan's (depth queue or the week's repair topic) when this is today's theme.
  const isToday = base.anchor.id === t.anchor.id;
  const mins = stepMinutes(dayPlan(t));
  const L: Lesson = !isToday
    ? base
    : t.depthTopic !== base.depth.id
      ? { ...base, depth: { id: t.depthTopic, mins: mins.depth || 90, src: (topic(t.depthTopic)?.rings['2'] ?? topic(t.depthTopic)?.rings['1'] ?? []).join('; '), cps: GENERIC_CPS } }
      : { ...base, depth: { ...base.depth, mins: mins.depth || base.depth.mins } };
  void written;
  const STEPS = STEP_KEYS.map((s) => ({ ...s, m: mins[s.k] }));
  const first = firstRead(t);
  const key = 'learn-' + L.anchor.id;
  const [stored, setStored] = useKV<Partial<LearnState>>(key, {});
  const S: LearnState = { ...EMPTY, exSel: L.explain[0]?.id ?? '', ...stored };
  const put = (patch: Partial<LearnState>) => setStored({ ...S, ...patch });
  const [, tick] = useState(0);
  useEffect(() => {
    if (S.depthAt == null && S.ansAt == null) return;
    const id = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [S.depthAt, S.ansAt]);
  const [ringsOpen, setRingsOpen] = useState(false);
  // Today's blocks open Learn on their own step (NCERT, Depth, Close)
  useEffect(() => {
    const k = STEP_KEYS.findIndex((x) => x.k === (params.step as StepKey));
    if (k >= 0 && k !== S.step) put({ step: k });
  }, [params.step]); // eslint-disable-line react-hooks/exhaustive-deps

  const prog = useMemo(() => progress(L, S), [L, S]);
  const step = STEPS[S.step];

  return (
    <Screen>
      <Row style={{ marginTop: space.lg, justifyContent: 'space-between' }}>
        <T v="label">
          {L.anchor.cluster}, theme {Number(L.anchor.id.replace(/\D/g, '')) || L.anchor.id} of 71
        </T>
        <Pressable onPress={() => setRingsOpen(true)} accessibilityRole="button">
          <Chip label={`Ring ${t.ring}: ${RINGS[t.ring - 1].name}`} />
        </Pressable>
      </Row>
      <T v="h1">{L.anchor.title}</T>
      {L.lessonPack ? (
        <T v="small">
          Written from your material: {L.lessonPack.sections} section{L.lessonPack.sections === 1 ? '' : 's'} from Studio{L.lessonPack.missing ? `, ${L.lessonPack.missing} topic${L.lessonPack.missing === 1 ? '' : 's'} from textbook knowledge` : ''}.
        </T>
      ) : !L.written ? (
        <OutlineNote anchorId={L.anchor.id} />
      ) : null}
      {L.studio ? <T v="small">With notes and cards from your lecture: {L.studio.packs.map((x) => x.title).join(', ')}</T> : null}

      {/* The six steps really are a sequence, so they are numbered; a tick replaces the number once a step is done. */}
      <Row style={{ marginTop: space.lg, alignItems: 'stretch' }} gap={4}>
        {STEPS.map((s, i) => (
          <Pressable
            key={s.k}
            onPress={() => put({ step: i })}
            accessibilityRole="tab"
            accessibilityLabel={`Step ${i + 1}, ${s.t}, ${s.m} min`}
            accessibilityState={{ selected: i === S.step }}
            style={{ flex: 1, alignItems: 'center', paddingTop: 6, paddingBottom: 8, borderRadius: radius.sm, backgroundColor: i === S.step ? p.soft : 'transparent' }}>
            <T v="h3" color={prog[i] >= 1 ? p.done : i === S.step ? p.band : p.mute} style={{ fontVariant: ['tabular-nums'] }}>
              {prog[i] >= 1 ? '✓' : i + 1}
            </T>
            <T v="label" numberOfLines={1} color={i === S.step ? p.ink : p.mute}>
              {s.t}
            </T>
            <View style={{ width: '70%', marginTop: 4 }}>
              <Bar value={prog[i]} height={3} />
            </View>
          </Pressable>
        ))}
      </Row>

      <View style={{ marginTop: space.lg }}>
        {step.k === 'ask' && <Ask L={L} S={S} put={put} />}
        {step.k === 'papers' && <Papers L={L} S={S} put={put} />}
        {step.k === 'ncert' && <Ncert L={L} S={S} put={put} first={first} mins={mins.ncert} />}
        {step.k === 'explain' && <ExplainStep L={L} S={S} put={put} />}
        {step.k === 'depth' && <Depth L={L} S={S} put={put} />}
        {step.k === 'close' && <Close L={L} S={S} put={put} />}
      </View>

      {S.step < STEPS.length - 1 ? (
        <Button style={{ marginTop: space.xl }} kind="next" label={`Next: ${STEPS[S.step + 1].t}, ${STEPS[S.step + 1].m} min`} onPress={() => put({ step: S.step + 1 })} />
      ) : null}
      {params.anchor && params.anchor !== t.anchor.id ? <Button kind="ghost" style={{ marginTop: space.md }} label="Back to today’s theme" onPress={() => router.setParams({ anchor: undefined })} /> : null}

      {SUBJECTS.length ? (
        <View style={{ marginTop: space.xl }}>
          {SUBJECTS.map((b) => (
            <LinkRow key={b.id} label={`Study from the book: ${b.title}`} hint={`${b.books[0].title}, by stage and chapter · ${b.units.length} unit${b.units.length === 1 ? '' : 's'} ready`} onPress={() => router.push({ pathname: '/book', params: { subject: b.id } })} />
          ))}
        </View>
      ) : null}

      <Why
        items={[
          ['Six steps, one on screen, a sticky Next with its minutes', 'A 4–5 hour block becomes a series of small, startable tasks (cognitive load, chunking, implementation intentions).'],
          ['A bar under each step', 'Effort rises as the end comes into view (goal-gradient, endowed progress).'],
          ['Guess before learning', 'A wrong guess still improves later recall (pretesting effect, curiosity gap).'],
          ['Where today ends, shown at the start', 'Knowing the final question tells you what to notice (advance organiser).'],
          ['Explain to a Class 10 student, no notes', 'Reading feels like understanding; explaining shows whether it is (Feynman technique, self-explanation, protégé effect).'],
          ['Your words marked, three scores, the last try faint behind', 'Specific feedback on your own sentences, and visible improvement on a retry (feedback specificity, growth framing). No red.'],
          ['Model explanation only after a try', 'It can’t replace the effort (generation effect).'],
          ['Depth: one topic, 90 minutes, three checkpoints, park stray thoughts', 'Deep work without switching; parking a thought releases it (attention residue, Zeigarnik).'],
          ['Close: map, five cards, explain the whole theme, a timed answer', 'Producing beats finishing the reading; ending on a visible win makes the session remembered well (generation, testing, peak-end).'],
        ]}
      />

      <Sheet open={ringsOpen} onClose={() => setRingsOpen(false)} title="Four rings">
        {RINGS.map((r) => (
          <View key={r.ring} style={{ marginBottom: space.md }}>
            <T v="h3" color={r.ring === t.ring ? p.band : p.ink}>
              {r.ring}. {r.name}
            </T>
            <T v="small">{r.what}</T>
            <T v="small" style={{ fontStyle: 'italic' }}>
              Done when: {r.done_when}
            </T>
          </View>
        ))}
        <T v="small">Each theme comes round four times, deeper each time (spiral curriculum).</T>
        <LinkRow label="Words used here" hint="Anchor, ring, depth slot, gap sweep and more" onPress={() => (setRingsOpen(false), router.push('/glossary'))} />
      </Sheet>
    </Screen>
  );
}

type P = { L: Lesson; S: LearnState; put: (p: Partial<LearnState>) => void };

function progress(L: Lesson, S: LearnState): number[] {
  const exDone = (id: string) => (S.ex[id]?.att.length ?? 0) > 0;
  const counted = L.angles.filter((a) => !a.str);
  return [
    S.guess || S.guessText.trim() ? 1 : 0,
    counted.length ? S.seen.filter((x) => counted.some((a) => a.p === x)).length / counted.length : 1,
    (S.read.length + Object.keys(S.facts).length) / Math.max(1, L.ncert.length + L.facts.length),
    L.explain.length ? L.explain.filter((c) => exDone(c.id)).length / L.explain.length : 1,
    S.cps.length / L.depth.cps.length,
    ([S.mm.length >= L.map.length, S.cardsDone, exDone('whole'), S.ansDone].filter(Boolean).length + (S.closed ? 1 : 0)) / 5,
  ].map((x) => Math.min(1, x));
}

function Ask({ L, S, put }: P) {
  const p = usePalette();
  return (
    <View>
      <T v="label">Opening question</T>
      <T v="h2" style={{ marginTop: 4 }}>
        {L.anchor.question}
      </T>
      {L.guess ? (
        <>
          <T v="note" style={{ marginTop: space.md }}>
            Guess first. Which link is strongest?
          </T>
          <Row style={{ marginTop: space.sm }}>
            {L.guess.map((g) => (
              <Button key={g.k} small kind={S.guess === g.k ? 'primary' : 'quiet'} label={`${g.e} ${g.t}`} onPress={() => put({ guess: g.k })} />
            ))}
          </Row>
        </>
      ) : (
        <>
          <T v="note" style={{ marginTop: space.md }}>
            Guess first, in one line. Being wrong still helps you remember.
          </T>
          <TextInput value={S.guessText} onChangeText={(guessText) => put({ guessText })} placeholder="My guess…" placeholderTextColor={p.mute} style={{ borderBottomWidth: 1.5, borderColor: p.band, paddingVertical: 8, fontFamily: fonts.body, fontSize: 16, color: p.ink }} />
        </>
      )}
      {(S.guess || S.guessText.trim()) && L.chain ? (
        <View style={{ marginTop: space.lg }}>
          <T v="h3" style={{ marginBottom: space.md }}>
            {L.guess && L.guess.length === 3 ? 'All three' : 'All of them'}. It’s one chain:
          </T>
          <FlowChain steps={L.chain} highlight={S.guess} />
        </View>
      ) : null}
      {/* The big picture goes on the board once you have guessed (prediction first, then the answer drawn). */}
      {(S.guess || S.guessText.trim()) && diagramsAt(L.diagrams, 'theme').length ? (
        <View style={{ marginTop: space.lg }}>
          <T v="h3" style={{ marginBottom: space.sm }}>
            The big picture
          </T>
          <Boards ds={diagramsAt(L.diagrams, 'theme')} />
        </View>
      ) : null}
      {S.guess || S.guessText.trim() ? (
        <Box tone="soft" style={{ marginTop: space.lg }}>
          <T v="label">Where today ends, 150 words</T>
          <T v="h3" style={{ marginTop: 4 }}>
            {L.answerQ}
          </T>
        </Box>
      ) : null}
      {L.studio && L.studio.notes.length ? (
        <Box tone="soft" style={{ marginTop: space.lg }}>
          <T v="label">From your lecture, {L.studio.packs[0].title}</T>
          {L.studio.notes.slice(0, 4).map((n, i) => (
            <View key={i} style={{ marginTop: space.md }}>
              <T v="h3">{n.title}</T>
              {n.summary ? <T v="body" style={{ marginTop: 2 }}>{n.summary}</T> : null}
              {n.keyIdeas.length ? <View style={{ marginTop: 6 }}><Bullets v="body" items={n.keyIdeas.slice(0, 3)} /></View> : null}
            </View>
          ))}
        </Box>
      ) : null}
    </View>
  );
}

function Papers({ L, S, put }: P) {
  const p = usePalette();
  const [sel, setSel] = useState(0);
  const a = L.angles[sel];
  const c = paperColor(p, a.p);
  const seen = S.seen.includes(a.p);
  const shown = S.shown.includes(a.p);
  const counted = L.angles.filter((x) => !x.str).length;
  const exFor = L.explain.find((x) => x.topicIds.some((id) => a.ids.includes(id)) || x.id === a.p);
  const [enrich] = useKV<Record<string, EnrichPack>>(ENRICH_KEY, {});
  const E = enrich[L.anchor.id];
  // The open paper's points first; points on no listed paper (a theme topic outside every angle) go with the first.
  const angleIds = new Set(L.angles.flatMap((x) => x.ids));
  const teach = teacherPoints(E, a.ids).concat(sel === 0 ? teacherPoints(E).filter((i) => !i.topicIds.some((t) => angleIds.has(t))) : []);
  const unchecked = unverified(E).filter((i) => i.topicIds.some((t) => a.ids.includes(t)) || (sel === 0 && !i.topicIds.some((t) => angleIds.has(t))));
  return (
    <View>
      <T v="h2">One idea, every paper</T>
      <T v="note" style={{ marginTop: 2 }}>
        {S.seen.filter((x) => L.angles.some((y) => y.p === x && !y.str)).length} of {counted} papers done. Tap a circle to open that paper.
      </T>
      <View style={{ marginTop: space.sm }}>
        <PaperWeb center={L.anchor.title} angles={L.angles} selected={sel} done={S.seen} onSelect={setSel} />
      </View>

      {/* The open paper reads like a page of notes: a coloured rail ties it to its circle above, points have hanging indents. */}
      <View style={{ marginTop: space.md, borderLeftWidth: 4, borderLeftColor: c, paddingLeft: space.md }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T v="h1" style={{ fontSize: 24, lineHeight: 30 }} color={c}>
            {paperShort(a.p)}
          </T>
          <T v="note">{a.ids.length ? `${a.ids.length} topic${a.ids.length > 1 ? 's' : ''}` : a.str ? 'stretch, not counted' : 'facts'}</T>
        </Row>
        <View style={{ marginTop: space.sm }}>
          <Bullets items={a.pts} color={c} gap={10} />
        </View>
        {/* The board sits right under the points it explains, in the paper's colour (spatial contiguity). */}
        <Boards key={a.p} ds={diagramsAt(L.diagrams, `angle:${a.p}`)} color={c} style={{ marginTop: space.md }} />
        <Row style={{ flexWrap: 'wrap', marginTop: space.md }}>
          {[...a.ids, ...(a.str ?? [])].map((id) => (
            <Chip key={id} label={shortTitle(id)} color={p.mute} onPress={() => router.push({ pathname: '/topic/[id]', params: { id } })} />
          ))}
        </Row>
        {E ? <TeacherAdds items={teach} unchecked={unchecked} anchorId={L.anchor.id} themeTitle={L.anchor.title} researchedOn={E.researchedOn} title={`Teacher adds to ${paperShort(a.p)}`} color={c} /> : null}
      </View>

      {a.di && L.di ? (
        <Box style={{ marginTop: space.lg }}>
          <T v="label">Try it, CSAT data</T>
          <View style={{ marginTop: 6 }}>
            <DataBars title={L.di.title ?? 'Sample data'} cols={L.di.cols} rows={L.di.rows} picked={S.di} answer={L.di.a} />
          </View>
          <T v="h3" style={{ marginTop: space.md }}>
            {L.di.q}
          </T>
          <Row style={{ marginTop: space.sm, flexWrap: 'wrap' }}>
            {L.di.rows.map((r, i) => (
              <Button key={r[0]} small kind={S.di < 0 ? 'ghost' : i === L.di!.a ? 'done' : i === S.di ? 'ghost' : 'quiet'} disabled={S.di >= 0} label={r[0]} onPress={() => put({ di: i })} />
            ))}
          </Row>
          {S.di >= 0 ? (
            <T v="read" style={{ marginTop: space.sm }}>
              {S.di === L.di.a ? 'Right. ' : 'Not quite. '}
              {L.di.why ?? ''}
            </T>
          ) : null}
        </Box>
      ) : a.sq ? (
        <Box style={{ marginTop: space.lg }}>
          <T v="label">Check yourself</T>
          <T v="h3" style={{ marginTop: 4 }}>
            {a.sq}
          </T>
          {shown ? (
            <T v="read" style={{ marginTop: space.sm }}>
              {a.sa}
            </T>
          ) : (
            <Button small kind="ghost" style={{ marginTop: space.sm, alignSelf: 'flex-start' }} label="Answer in your head, then show" onPress={() => put({ shown: [...S.shown, a.p] })} />
          )}
        </Box>
      ) : (
        <T v="note" style={{ marginTop: space.lg }}>
          {L.written ? 'Recall one fact for each topic before you open it.' : 'No lesson for this theme yet. Tap a topic: its page has what to read, in order, from NCERT up.'}
        </T>
      )}
      {exFor ? <Button small kind="ghost" style={{ marginTop: space.md, alignSelf: 'flex-start' }} label="Explain this in your own words" onPress={() => put({ step: 3, exSel: exFor.id })} /> : null}
      <Row style={{ marginTop: space.md }}>
        <Button small kind={seen ? 'done' : 'primary'} label={seen ? '✓ Got it' : 'Got it'} onPress={() => put({ seen: seen ? S.seen.filter((x) => x !== a.p) : [...S.seen, a.p] })} />
        <Button small kind="quiet" label="Next paper" onPress={() => setSel((sel + 1) % L.angles.length)} />
      </Row>
    </View>
  );
}

function Ncert({ L, S, put, first, mins }: P & { first: boolean; mins: number }) {
  const p = usePalette();
  const f = L.facts[S.fi];
  const known = Object.values(S.facts).filter((x) => x === 'k').length;
  const answerFact = (v: 'k' | 'n') => {
    if (v === 'n') addCard({ id: 'nc-' + L.anchor.id + '-' + f.id, q: f.q, a: f.a, src: 'ncert', paper: deckPaperOfTopic(L.anchor.topics[0]), sj: 'NCERT, ' + L.anchor.title, topics: L.anchor.topics.slice(0, 3) });
    put({ facts: { ...S.facts, [f.id]: v }, fi: S.fi + 1, flip: false });
  };
  // Today's chapters are the ones marked for the day; the rest stay listed for later in the week.
  const todays = L.ncert.map((c, i) => ({ c, i })).filter(({ c }) => c.d);
  const rows = todays.length ? todays : L.ncert.map((c, i) => ({ c, i })).slice(0, 3);
  const seen = new Set(rows.map(({ c }) => c.b + '|' + c.t));
  const later = L.ncert
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => {
      const k = c.b + '|' + c.t;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  const per = rows.length ? Math.max(10, Math.round(mins / rows.length / 5) * 5) : 0;
  const row = ({ c, i }: { c: Lesson['ncert'][number]; i: number }, today: boolean) => {
    const r = S.read.includes(i);
    const link = ncertRow(c.b, c.t);
    return (
      <Row key={i} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: p.line }}>
        <T v="label" style={{ width: 34 }}>
          {c.cl}
        </T>
        <View style={{ flex: 1 }}>
          <T v="body" style={{ fontFamily: fonts.bodyBold }}>
            {c.t}
          </T>
          <T v="small">
            {c.b}
            {today ? `, about ${per} min` : ''}
          </T>
          {link.url ? (
            <Pressable accessibilityRole="link" onPress={() => Linking.openURL(link.url!)} hitSlop={6}>
              <T v="small" color={p.band} style={{ fontFamily: fonts.bodyBold }}>
                Open the book on ncert.nic.in
              </T>
            </Pressable>
          ) : (
            <T v="small">Old NCERT, out of print: use your copy.</T>
          )}
        </View>
        <Button small kind={r ? 'done' : 'quiet'} label="✓" accessibilityLabel={`${first ? 'Read' : 'Reread'}: ${c.t}`} onPress={() => put({ read: r ? S.read.filter((x) => x !== i) : [...S.read, i] })} />
      </Row>
    );
  };
  return (
    <View>
      <T v="label">Foundation ring</T>
      <T v="h2">{first ? 'First read of the NCERT base' : 'Reread the NCERT base'}</T>
      <T v="note" style={{ marginTop: 2, marginBottom: space.sm }}>
        {first
          ? `Read, don’t skim: this is the first time through. ${rows.length} chapter${rows.length === 1 ? '' : 's'} today, ${mins} minutes. Note 5 to 10 facts a chapter, then test yourself below.`
          : `Skim, don’t study: you read these in round 1. ${mins} minutes, then test yourself on the facts.`}
      </T>
      {rows.map((x) => row(x, true))}
      {later.length ? (
        <>
          <T v="label" style={{ marginTop: space.lg }}>
            Also behind this theme, for later in the week
          </T>
          {later.map((x) => row(x, false))}
        </>
      ) : null}
      {L.facts.length ? (
        <View style={{ marginTop: space.xl }}>
          <T v="h3">
            NCERT fact cards, {Object.keys(S.facts).length}/{L.facts.length}
          </T>
          {f ? (
            <Box style={{ marginTop: space.sm, minHeight: 140 }}>
              <T v="label">
                NCERT, {S.fi + 1}/{L.facts.length}
              </T>
              <T v="h2" style={{ marginTop: 6 }}>
                {f.q}
              </T>
              {S.flip ? (
                <>
                  <T v="read" style={{ marginTop: space.sm }}>
                    {f.a}
                  </T>
                  <Row style={{ marginTop: space.md }}>
                    <Button small kind="quiet" label="Not yet, back tomorrow" onPress={() => answerFact('n')} />
                    <Button small kind="done" label="Knew it" onPress={() => answerFact('k')} />
                  </Row>
                </>
              ) : (
                <Button small style={{ marginTop: space.md, alignSelf: 'flex-start' }} label="Show answer" onPress={() => put({ flip: true })} />
              )}
            </Box>
          ) : (
            <Box tone="done" style={{ marginTop: space.sm }}>
              <T v="h3">
                {known} of {L.facts.length} known
              </T>
              <T v="small">{known < L.facts.length ? 'The missed ones are in tomorrow’s revision.' : 'Clean. On to depth.'}</T>
              <Button small kind="ghost" style={{ marginTop: 6, alignSelf: 'flex-start' }} label="Go through again" onPress={() => put({ fi: 0, facts: {}, flip: false })} />
            </Box>
          )}
        </View>
      ) : (
        <T v="small" style={{ marginTop: space.lg }}>
          Make 5 to 10 fact cards per chapter as you read, in the revision deck.
        </T>
      )}
    </View>
  );
}

/** A theme with no written lesson yet: say so plainly, and offer the one real way to get one now. */
function OutlineNote({ anchorId }: { anchorId: string }) {
  const p = usePalette();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const ai = aiConfigured();
  const go = async () => {
    setBusy(true);
    setMsg('Claude is writing the lesson on your PC. This takes a few minutes; you can keep studying.');
    const r = await writeLesson(anchorId);
    setMsg(r.ok ? 'Lesson written. It is open now.' : `Not written: ${r.problems.slice(0, 2).join('; ')}`);
    setBusy(false);
  };
  return (
    <Box tone="soft" style={{ marginTop: space.sm }}>
      <T v="h3">Outline only: no lesson for this theme yet</T>
      <T v="small" style={{ marginTop: 2 }}>
        {ai
          ? 'The steps below list the syllabus topics, not lessons. Have Claude write the lesson on your PC from the syllabus map, or tap a topic to read from its reading list.'
          : 'The steps below list the syllabus topics, not lessons. Tap a topic to read from its reading list. Connect your PC in Settings and Claude can write the full lesson.'}
      </T>
      <Row style={{ marginTop: space.sm }}>
        {ai ? <Button small kind="next" label={busy ? 'Writing…' : 'Write this lesson'} disabled={busy} onPress={go} /> : <Button small kind="quiet" label="How to connect your PC" onPress={() => router.push('/connect')} />}
      </Row>
      {msg ? (
        <T v="small" style={{ marginTop: space.sm }} color={p.ink}>
          {msg}
        </T>
      ) : null}
    </Box>
  );
}

/** Topic title for a chip, short: the part before the colon. */
const shortTitle = (id: string) => {
  const t = topic(id)?.title ?? id;
  const s = t.split(':')[0];
  return s.length > 34 ? s.slice(0, 32) + '…' : s;
};

function ExplainStep({ L, S, put }: P) {
  const sel = L.explain.find((c) => c.id === S.exSel) ?? L.explain[0];
  if (!sel) return <T v="small">No concepts to explain in this theme.</T>;
  return (
    <View>
      <T v="label">Signature step</T>
      <T v="h2">Explain it in your own words</T>
      <T v="small">Three ideas from today. Teach each one, then see what you missed.</T>
      <Row style={{ flexWrap: 'wrap', marginTop: space.md }}>
        {L.explain.map((c) => (
          <Chip key={c.id} label={((S.ex[c.id]?.att.length ?? 0) > 0 ? '✓ ' : '') + c.t} selected={c.id === sel.id} onPress={() => put({ exSel: c.id })} />
        ))}
      </Row>
      <View style={{ marginTop: space.md }}>
        <Explain key={sel.id} concept={sel} lesson={L} state={S.ex[sel.id] ?? { text: '', att: [] }} onChange={(st) => put({ ex: { ...S.ex, [sel.id]: st } })} />
      </View>
      <ConceptBoard key={'b' + sel.id} L={L} id={sel.id} tried={(S.ex[sel.id]?.att.length ?? 0) > 0} />
    </View>
  );
}

/**
 * A concept's board. It opens by itself after your first try, so you explain from memory before you see it
 * (retrieval first, then the picture to check against); you can still open it earlier.
 */
function ConceptBoard({ L, id, tried }: { L: Lesson; id: string; tried: boolean }) {
  const ds = diagramsAt(L.diagrams, `concept:${id}`);
  const [open, setOpen] = useState(false);
  if (!ds.length) return null;
  if (!tried && !open)
    return (
      <View style={{ marginTop: space.md }}>
        <T v="note">There is a board for this. Explain first, then check yourself against it.</T>
        <Button small kind="ghost" style={{ marginTop: space.sm, alignSelf: 'flex-start' }} label={ds.length > 1 ? `See the ${ds.length} boards now` : 'See the board now'} onPress={() => setOpen(true)} />
      </View>
    );
  return <Boards ds={ds} style={{ marginTop: space.md }} />;
}

function fmtSecs(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

function Depth({ L, S, put }: P) {
  const p = usePalette();
  const [thought, setThought] = useState('');
  const used = S.depthUsed + (S.depthAt != null ? (now() - S.depthAt) / 1000 : 0);
  const left = Math.max(0, L.depth.mins * 60 - used);
  const tp = topic(L.depth.id);
  return (
    <View>
      <T v="label">Depth slot, one topic, no switching</T>
      <T v="h2">{tp?.title ?? L.depth.id}</T>
      <T v="note" style={{ marginTop: 2 }}>{L.depth.src}</T>
      <View style={{ alignItems: 'center', marginTop: space.lg }}>
        <T v="hero" style={{ fontSize: 52 }}>
          {fmtSecs(left)}
        </T>
        <Bar value={used / (L.depth.mins * 60)} color={p.sun} />
        <Row style={{ marginTop: space.md }}>
          {S.depthAt == null ? (
            <Button kind="next" label={used > 0 ? 'Resume' : `Start ${L.depth.mins} minutes`} onPress={() => put({ depthAt: now() })} />
          ) : (
            <Button kind="quiet" label="Pause" onPress={() => put({ depthAt: null, depthUsed: used })} />
          )}
        </Row>
      </View>
      <T v="label" style={{ marginTop: space.xl }}>
        Checkpoints, every {Math.round(L.depth.mins / 3)} minutes
      </T>
      {L.depth.cps.map((c, i) => {
        const on = S.cps.includes(i);
        return (
          <Row key={i} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: p.line }}>
            <View style={{ flex: 1 }}>
              <T v="read">{c}</T>
            </View>
            <Button small kind={on ? 'done' : 'quiet'} label="✓" accessibilityLabel={`Checkpoint: ${c}`} onPress={() => put({ cps: on ? S.cps.filter((x) => x !== i) : [...S.cps, i] })} />
          </Row>
        );
      })}
      <T v="label" style={{ marginTop: space.xl }}>
        Park a stray thought
      </T>
      <Row style={{ marginTop: 6 }}>
        <TextInput value={thought} onChangeText={setThought} placeholder="Write it down, come back later" placeholderTextColor={p.mute} style={{ flex: 1, borderBottomWidth: 1.5, borderColor: p.line, paddingVertical: 8, fontFamily: fonts.body, fontSize: 16, color: p.ink }} />
        <Button
          small
          kind="quiet"
          label="Park"
          disabled={!thought.trim()}
          onPress={() => {
            put({ park: [...S.park, thought.trim()] });
            setThought('');
          }}
        />
      </Row>
      {S.park.map((x, i) => (
        <T key={i} v="small" style={{ marginTop: 4 }}>
          • {x}
        </T>
      ))}
      <LinkRow label="Open the topic page" hint="What to read, in order" href={{ pathname: '/topic/[id]', params: { id: L.depth.id } }} />
    </View>
  );
}

function Close({ L, S, put }: P) {
  const p = usePalette();
  const used = S.ansUsed + (S.ansAt != null ? (now() - S.ansAt) / 1000 : 0);
  const left = Math.max(0, ANSWER_SECS - used);
  const gapCards = Object.values(S.ex).flatMap((x) => x.att[x.att.length - 1]?.gapCards ?? []);
  const [enrich] = useKV<Record<string, EnrichPack>>(ENRICH_KEY, {});
  // Cards from the teacher's layer join the lesson's own, marked, so the best five can come from either.
  const teacher = teacherCards(enrich[L.anchor.id]).map((c) => ({ id: 'te:' + c.id, q: c.q, a: c.a, teacher: true }));
  const pool: { id: string; q: string; a: string; teacher?: boolean }[] = [...(L.cards.length ? L.cards : gapCards.map((c, i) => ({ id: 'g' + i, ...c }))), ...teacher];
  const w = countWords(S.ans);

  const closeTheme = () => {
    markLinked(L.anchor.topics);
    if (S.cps.length === L.depth.cps.length) markDepth(L.depth.id);
    save('themes-closed', { ...load<Record<string, number>>('themes-closed', {}), [L.anchor.id]: dayNo() });
    const outKey = 'hub-anchor-' + dkey();
    save(outKey, [...new Set([...load<string[]>(outKey, []), 'map', 'cards', 'answer'])]);
    save('aw-hist', [...load<unknown[]>('aw-hist', []), { at: now(), q: L.answerQ, text: S.ans, words: w, rub: S.rub, anchor: L.anchor.id }]);
    put({ closed: true, ansDone: true, ansAt: null, ansUsed: used });
  };

  if (S.closed)
    return (
      <Box tone="done">
        <T v="label" color={p.done}>
          Theme closed
        </T>
        <T v="h2" style={{ marginTop: 4 }}>
          {L.anchor.topics.length} topics lit up on your map
        </T>
        <T v="small">Cards are in revision. Your answer is saved for review.</T>
        {L.next ? (
          <Box tone="soft" style={{ marginTop: space.lg }}>
            <T v="label">Tomorrow, {L.next.title}</T>
            <T v="h3" style={{ marginTop: 4 }}>
              {L.next.q}
            </T>
          </Box>
        ) : null}
        <Button small kind="ghost" style={{ marginTop: space.md, alignSelf: 'flex-start' }} label="Open the syllabus map" onPress={() => router.push('/syllabus')} />
      </Box>
    );

  return (
    <View>
      <Section title="1. Mind map" hint="Draw it on paper first, from memory. Then open each branch, check it against yours and tick the ones you got." style={{ marginTop: 0 }}>
        <MindMap center={L.anchor.title} nodes={L.map} checked={S.mm} onCheck={(i) => put({ mm: S.mm.includes(i) ? S.mm.filter((x) => x !== i) : [...S.mm, i] })} />
      </Section>

      <Section title="2. Pick five cards" hint={pool.length ? 'Choose the ones worth remembering.' : 'Explain a concept first; its gap cards appear here.'}>
        {pool.map((c) => {
          const on = S.picked.includes(c.id);
          return (
            <Pressable key={c.id} disabled={S.cardsDone} onPress={() => put({ picked: on ? S.picked.filter((x) => x !== c.id) : S.picked.length < 5 ? [...S.picked, c.id] : S.picked })} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
              <Box tone={on ? 'soft' : undefined} style={{ marginBottom: 6, borderColor: on ? p.band : p.line, padding: space.md }}>
                {c.teacher ? <T v="label" color={p.band}>Teacher adds</T> : null}
                <T v="body" style={{ fontFamily: fonts.bodyBold }}>
                  {on ? '✓ ' : ''}
                  {c.q}
                </T>
                <T v="note" style={{ marginTop: 2 }}>{c.a}</T>
              </Box>
            </Pressable>
          );
        })}
        {pool.length ? (
          <Button
            small
            kind={S.cardsDone ? 'done' : 'primary'}
            disabled={S.cardsDone || !S.picked.length}
            label={S.cardsDone ? '✓ Added to revision' : `Add ${S.picked.length} to revision`}
            onPress={() => {
              pool.filter((c) => S.picked.includes(c.id)).forEach((c) => addCard({ id: c.teacher ? teacherCardId(L.anchor.id, c.id.slice(3)) : `th-${L.anchor.id}-${c.id}`, q: c.q, a: c.a, src: 'theme', paper: deckPaperOfTopic(L.anchor.topics[0]), sj: (c.teacher ? 'Teacher adds, ' : 'Theme, ') + L.anchor.title, topics: L.anchor.topics }));
              put({ cardsDone: true });
            }}
          />
        ) : null}
      </Section>

      <Section title="3. Explain the whole theme" hint="Say the argument once in plain words, just before the answer.">
        <Explain concept={L.teach} lesson={L} state={S.ex.whole ?? { text: '', att: [] }} onChange={(st) => put({ ex: { ...S.ex, whole: st } })} />
      </Section>

      <Section title="4. Timed answer" hint="150 words in 7 minutes, like Mains.">
        <Box tone="soft">
          <T v="h3">{L.answerQ}</T>
        </Box>
        <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
          <T v="num" color={left < 60 ? p.amber : p.ink}>
            {fmtSecs(left)}
          </T>
          <T v="small">{w} / 150 words</T>
          {S.ansAt == null ? <Button small kind="next" label={used ? 'Resume' : 'Start 7 min'} onPress={() => put({ ansAt: now() })} /> : <Button small kind="quiet" label="Pause" onPress={() => put({ ansAt: null, ansUsed: used })} />}
        </Row>
        <TextInput multiline value={S.ans} onChangeText={(ans) => put({ ans })} placeholder="Intro, two or more papers, one number, a way forward." placeholderTextColor={p.mute} style={{ minHeight: 180, borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 17, lineHeight: 27, color: p.ink, textAlignVertical: 'top', marginTop: 6 }} />
        <T v="label" style={{ marginTop: space.md }}>
          Check your own answer
        </T>
        {L.rubric.map((r, i) => {
          const on = S.rub.includes(i);
          return (
            <Pressable key={i} onPress={() => put({ rub: on ? S.rub.filter((x) => x !== i) : [...S.rub, i] })} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
              <T v="body" style={{ paddingVertical: 6 }} color={on ? p.done : p.ink}>
                {on ? '☑' : '☐'} {r}
              </T>
            </Pressable>
          );
        })}
      </Section>

      <Button style={{ marginTop: space.xl }} kind="done" disabled={w < 40} label={w < 40 ? 'Write the answer to close the theme' : 'Close the theme'} onPress={closeTheme} />
    </View>
  );
}
