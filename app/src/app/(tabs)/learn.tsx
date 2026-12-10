import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Explain, type ExplainState } from '@/components/explain';
import { Bar, Box, Button, Chip, LinkRow, Row, Screen, Section, Sheet, T, Why } from '@/components/ui';
import { markDepth, markLinked } from '@/core/coverage';
import { addCard, deckPaperOfTopic } from '@/core/deck';
import { countWords } from '@/core/explain';
import { today } from '@/core/schedule';
import { dayNo, dkey, now } from '@/core/time';
import { lessonFor, type Lesson } from '@/content/lessons';
import { paperShort, RINGS, topic } from '@/content/syllabus';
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

const STEPS = [
  { k: 'ask', t: 'Ask', m: 5 },
  { k: 'papers', t: 'Papers', m: 60 },
  { k: 'ncert', t: 'NCERT', m: 75 },
  { k: 'explain', t: 'Explain', m: 20 },
  { k: 'depth', t: 'Depth', m: 90 },
  { k: 'close', t: 'Close', m: 45 },
] as const;
const ANSWER_SECS = 420;

/** Screen 3, Learn a theme: one anchor walked through six steps, one on screen at a time (chunking). */
export default function Learn() {
  const p = usePalette();
  const params = useLocalSearchParams<{ anchor?: string }>();
  const t = today();
  useKV('tmb-packs', {}); // re-read the lesson when a Studio pack arrives
  const L = lessonFor(params.anchor || t.anchor.id);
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
        <T v="small">Built from the syllabus map. Claude grades your explanations when a server is set up in Settings. Prepare it in Studio the evening before for a full lesson.</T>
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
        {step.k === 'ncert' && <Ncert L={L} S={S} put={put} />}
        {step.k === 'explain' && <ExplainStep L={L} S={S} put={put} />}
        {step.k === 'depth' && <Depth L={L} S={S} put={put} />}
        {step.k === 'close' && <Close L={L} S={S} put={put} />}
      </View>

      {S.step < STEPS.length - 1 ? (
        <Button style={{ marginTop: space.xl }} kind="next" label={`Next: ${STEPS[S.step + 1].t}, ${STEPS[S.step + 1].m} min`} onPress={() => put({ step: S.step + 1 })} />
      ) : null}
      {params.anchor && params.anchor !== t.anchor.id ? <Button kind="ghost" style={{ marginTop: space.md }} label="Back to today’s theme" onPress={() => router.setParams({ anchor: undefined })} /> : null}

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
          <T v="small" style={{ marginTop: space.md }}>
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
          <T v="small" style={{ marginTop: space.md }}>
            Guess first, in one line. Being wrong still helps you remember.
          </T>
          <TextInput value={S.guessText} onChangeText={(guessText) => put({ guessText })} placeholder="My guess…" placeholderTextColor={p.mute} style={{ borderBottomWidth: 1.5, borderColor: p.band, paddingVertical: 8, fontFamily: fonts.body, fontSize: 16, color: p.ink }} />
        </>
      )}
      {(S.guess || S.guessText.trim()) && L.chain ? (
        <View style={{ marginTop: space.lg }}>
          <T v="small">{L.guess && L.guess.length === 3 ? 'All three' : 'All of them'}. It’s one chain:</T>
          {L.chain.map((c, i) => (
            <Row key={i} style={{ marginTop: 8, padding: 10, borderRadius: radius.sm, backgroundColor: c.k && c.k === S.guess ? p.amberSoft : p.soft }}>
              <T v="h2">{c.e}</T>
              <View style={{ flex: 1 }}>
                <T v="h3">{c.t}</T>
                <T v="small">{c.s}</T>
              </View>
            </Row>
          ))}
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
            <View key={i} style={{ marginTop: space.sm }}>
              <T v="h3">{n.title}</T>
              {n.summary ? <T v="small">{n.summary}</T> : null}
              {n.keyIdeas.slice(0, 3).map((k, j) => (
                <T key={j} v="small">
                 • {k}
                </T>
              ))}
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
  return (
    <View>
      <T v="label">
        {S.seen.filter((x) => L.angles.some((y) => y.p === x && !y.str)).length} of {counted} papers
      </T>
      <T v="h2">One idea, every paper</T>
      <T v="small">Tap a paper. Answer its question, then tick it.</T>
      <Row style={{ flexWrap: 'wrap', marginTop: space.md }}>
        {L.angles.map((x, i) => (
          <Chip key={x.p} label={(S.seen.includes(x.p) ? '✓ ' : '') + paperShort(x.p) + (x.str ? ', stretch' : '')} color={S.seen.includes(x.p) ? p.done : paperColor(p, x.p)} selected={i === sel} onPress={() => setSel(i)} />
        ))}
      </Row>
      <Box style={{ marginTop: space.md, borderLeftWidth: 4, borderLeftColor: c }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="h2" color={c}>
            {paperShort(a.p)}
          </T>
          <T v="small">{a.ids.length ? `${a.ids.length} topic${a.ids.length > 1 ? 's' : ''}` : a.str ? 'not counted' : 'facts'}</T>
        </Row>
        {a.pts.map((x, i) => (
          <T key={i} v="body" style={{ marginTop: 6 }}>
            • {x}
          </T>
        ))}
        <Row style={{ flexWrap: 'wrap', marginTop: space.sm }}>
          {[...a.ids, ...(a.str ?? [])].map((id) => (
            <Chip key={id} label={id} color={p.mute} onPress={() => router.push({ pathname: '/topic/[id]', params: { id } })} />
          ))}
        </Row>
        {a.di && L.di ? (
          <View style={{ marginTop: space.md }}>
            <T v="label">{L.di.title ?? 'Sample data'}</T>
            {L.di.rows.map((r) => (
              <Row key={r[0]} style={{ justifyContent: 'space-between' }}>
                <T v="body">{r[0]}</T>
                <T v="body">
                  {r[1]} / {(L.di!.cols?.[1] ?? 'normal').toLowerCase()} {r[2]}
                </T>
              </Row>
            ))}
            <T v="h3" style={{ marginTop: space.sm }}>
              {L.di.q}
            </T>
            <Row style={{ marginTop: 6 }}>
              {L.di.rows.map((r, i) => (
                <Button key={r[0]} small kind={S.di < 0 ? 'quiet' : i === L.di!.a ? 'done' : i === S.di ? 'ghost' : 'quiet'} disabled={S.di >= 0} label={r[0].length <= 9 ? r[0] : r[0].slice(0, 8) + '…'} onPress={() => put({ di: i })} />
              ))}
            </Row>
            {S.di >= 0 ? <T v="small">{S.di === L.di.a ? 'Right. ' : 'Not quite. '}
                {L.di.why ?? ''}</T> : null}
          </View>
        ) : a.sq ? (
          <Box tone="soft" style={{ marginTop: space.md }}>
            <T v="h3">{a.sq}</T>
            {shown ? <T v="body" style={{ marginTop: 4 }}>{a.sa}</T> : <Button small kind="ghost" style={{ marginTop: 6, alignSelf: 'flex-start' }} label="Answer in your head, then show" onPress={() => put({ shown: [...S.shown, a.p] })} />}
          </Box>
        ) : (
          <T v="small" style={{ marginTop: space.md }}>
            Recall one fact for each topic before you open it.
          </T>
        )}
        {exFor ? <Button small kind="ghost" style={{ marginTop: space.sm, alignSelf: 'flex-start' }} label="Explain this in your own words ›" onPress={() => put({ step: 3, exSel: exFor.id })} /> : null}
        <Row style={{ marginTop: space.md }}>
          <Button small kind={seen ? 'done' : 'primary'} label={seen ? '✓ Got it' : 'Got it'} onPress={() => put({ seen: seen ? S.seen.filter((x) => x !== a.p) : [...S.seen, a.p] })} />
          <Button small kind="quiet" label="Next paper" onPress={() => setSel((sel + 1) % L.angles.length)} />
        </Row>
      </Box>
    </View>
  );
}

function Ncert({ L, S, put }: P) {
  const p = usePalette();
  const f = L.facts[S.fi];
  const known = Object.values(S.facts).filter((x) => x === 'k').length;
  const answerFact = (v: 'k' | 'n') => {
    if (v === 'n') addCard({ id: 'nc-' + L.anchor.id + '-' + f.id, q: f.q, a: f.a, src: 'ncert', paper: deckPaperOfTopic(L.anchor.topics[0]), sj: 'NCERT, ' + L.anchor.title, topics: L.anchor.topics.slice(0, 3) });
    put({ facts: { ...S.facts, [f.id]: v }, fi: S.fi + 1, flip: false });
  };
  return (
    <View>
      <T v="label">Foundation ring</T>
      <T v="h2">Reread the NCERT base</T>
      <T v="small">Skim, don’t study. Then test yourself on the facts.</T>
      {L.ncert.map((c, i) => {
        const r = S.read.includes(i);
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
                {c.b}, {c.m} min{c.d ? ', reread this morning' : ''}
              </T>
            </View>
            <Button small kind={r ? 'done' : 'quiet'} label="✓" accessibilityLabel={`Reread: ${c.t}`} onPress={() => put({ read: r ? S.read.filter((x) => x !== i) : [...S.read, i] })} />
          </Row>
        );
      })}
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
              <T v="h3" style={{ marginTop: 4 }}>
                {f.q}
              </T>
              {S.flip ? (
                <>
                  <T v="body" style={{ marginTop: space.sm }}>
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
          Make 5 to 10 fact cards per chapter on the first read, in the revision deck.
        </T>
      )}
    </View>
  );
}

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
    </View>
  );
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
      <T v="small">{L.depth.src}</T>
      <View style={{ alignItems: 'center', marginTop: space.lg }}>
        <T v="hero" style={{ fontSize: 52 }}>
          {fmtSecs(left)}
        </T>
        <Bar value={used / (L.depth.mins * 60)} color={p.sun} />
        <Row style={{ marginTop: space.md }}>
          {S.depthAt == null ? (
            <Button kind="next" label={used > 0 ? 'Resume' : 'Start 90 minutes'} onPress={() => put({ depthAt: now() })} />
          ) : (
            <Button kind="quiet" label="Pause" onPress={() => put({ depthAt: null, depthUsed: used })} />
          )}
        </Row>
      </View>
      <T v="label" style={{ marginTop: space.xl }}>
        Checkpoints, every 30 minutes
      </T>
      {L.depth.cps.map((c, i) => {
        const on = S.cps.includes(i);
        return (
          <Row key={i} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: p.line }}>
            <View style={{ flex: 1 }}>
              <T v="body">{c}</T>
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
      <LinkRow label="Open the topic page" hint={L.depth.id} href={{ pathname: '/topic/[id]', params: { id: L.depth.id } }} />
    </View>
  );
}

function Close({ L, S, put }: P) {
  const p = usePalette();
  const used = S.ansUsed + (S.ansAt != null ? (now() - S.ansAt) / 1000 : 0);
  const left = Math.max(0, ANSWER_SECS - used);
  const gapCards = Object.values(S.ex).flatMap((x) => x.att[x.att.length - 1]?.gapCards ?? []);
  const pool = L.cards.length ? L.cards : gapCards.map((c, i) => ({ id: 'g' + i, ...c }));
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
      <Section title="1. Mind map" hint="Draw it on paper first. Then tick each branch you got." style={{ marginTop: 0 }}>
        {L.map.map((m, i) => {
          const on = S.mm.includes(i);
          return (
            <Row key={i} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: p.line }}>
              <View style={{ flex: 1 }}>
                <T v="h3">{m.k}</T>
                <T v="small">{m.a}</T>
              </View>
              <Button small kind={on ? 'done' : 'quiet'} label="✓" accessibilityLabel={`Branch: ${m.k}`} onPress={() => put({ mm: on ? S.mm.filter((x) => x !== i) : [...S.mm, i] })} />
            </Row>
          );
        })}
      </Section>

      <Section title="2. Pick five cards" hint={pool.length ? 'Choose the ones worth remembering.' : 'Explain a concept first; its gap cards appear here.'}>
        {pool.map((c) => {
          const on = S.picked.includes(c.id);
          return (
            <Pressable key={c.id} disabled={S.cardsDone} onPress={() => put({ picked: on ? S.picked.filter((x) => x !== c.id) : S.picked.length < 5 ? [...S.picked, c.id] : S.picked })} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
              <Box tone={on ? 'soft' : undefined} style={{ marginBottom: 6, borderColor: on ? p.band : p.line, padding: space.md }}>
                <T v="body" style={{ fontFamily: fonts.bodyBold }}>
                  {on ? '✓ ' : ''}
                  {c.q}
                </T>
                <T v="small">{c.a}</T>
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
              pool.filter((c) => S.picked.includes(c.id)).forEach((c) => addCard({ id: `th-${L.anchor.id}-${c.id}`, q: c.q, a: c.a, src: 'theme', paper: deckPaperOfTopic(L.anchor.topics[0]), sj: 'Theme, ' + L.anchor.title, topics: L.anchor.topics }));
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
        <TextInput multiline value={S.ans} onChangeText={(ans) => put({ ans })} placeholder="Intro, two or more papers, one number, a way forward." placeholderTextColor={p.mute} style={{ minHeight: 180, borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: p.ink, textAlignVertical: 'top', marginTop: 6 }} />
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
