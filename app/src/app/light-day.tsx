import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { CardPicture } from '@/components/card-picture';
import { answerInPicture } from '@/core/pictures';
import { Box, Button, Chip, Ring, Row, Screen, Section, Sheet, T } from '@/components/ui';
import { addCard, getDeck, intervalText, queue, rate } from '@/core/deck';
import { FOCUS_KEY, getFocus, startSession } from '@/core/focus';
import { logDay, recentLight, week, weekCount, yesterday } from '@/core/days';
import { preview } from '@/core/fsrs';
import { useProfile } from '@/core/profile';
import { stepOn } from '@/core/book-plan';
import { dayPlan, shortTitle, today as todayOf } from '@/core/schedule';
import { DAY, dayNo, dkey, fmt, isoDay, now } from '@/core/time';
import { lessonFor } from '@/content/lessons';
import { latestStories, type Story } from '@/content/news';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

type TaskId = 'rev' | 'ncert' | 'news' | 'words';
const LOWS: [string, string][] = [
  ['sleep', 'Sleep'],
  ['energy', 'Energy'],
  ['mood', 'Mood'],
  ['health', 'Health'],
  ['time', 'Time'],
];
const CARE: Record<string, [string, string]> = {
  sleep: ['Early night', 'Lights out by 22:30. Tomorrow’s first block is easier after sleep than after one more hour tonight.'],
  energy: ['Refuel', 'Eat a proper meal, walk for ten minutes, sleep on time.'],
  mood: ['Be kind to yourself', 'A short walk or a call with a friend helps more than scrolling. Low days come in every long prep.'],
  health: ['Look after yourself', 'Water and rest. See a doctor if it lasts beyond two days.'],
  time: ['Busy day, handled', 'Life happened and you still kept the thread. Tomorrow is unchanged.'],
  none: ['Stop here', 'Rest is part of the plan. You showed up on a hard day, which is what a long prep is made of.'],
};
interface LightState {
  on: boolean;
  rest: boolean;
  low: string[];
  done: TaskId[];
  commit: boolean;
  words: string;
  chk: number[];
  q: string[]; // the revision queue, fixed for the day
}
const fresh = (): LightState => ({ on: false, rest: false, low: [], done: [], commit: false, words: '', chk: [], q: [] });

/** Light day: one tap swaps a hard day for 30 minutes that still count. */
export default function LightDay() {
  const p = usePalette();
  const [profile] = useProfile();
  const t = todayOf();
  const L = lessonFor(t.anchor.id);
  // The light day keeps the thread of the book: its NCERT chapter, one card and one explain-back from today's unit.
  const unit = stepOn()?.unit;
  const plain = (s: string) => s.replace(/\*\*/g, '');
  const [S, setS] = useKV<LightState>('light-' + dkey(), fresh());
  const [focusKV] = useKV<{ on?: boolean }>(FOCUS_KEY, {});
  const focusOn = !!focusKV.on;
  const [open, setOpen] = useState<TaskId | null>(null);
  const [ca, setCa] = useKV<{ read: string[]; card: string[] }>('hub-ca-' + dkey(), { read: [], card: [] });
  const [live] = useKV<Story[] | null>('ca-live-' + dkey(), null);
  const tomorrow = useMemo(() => {
    const ms = now() + DAY;
    return { ms, first: dayPlan(todayOf(ms), profile, isoDay(ms))[0] };
  }, [profile]);
  const set = (patch: Partial<LightState>) => setS({ ...S, ...patch });

  const revQ = S.q.length ? S.q : queue(getDeck()).slice(0, 10).map((c) => c.id);
  const lessonNcert = L.ncert[0];
  const ncert = unit ? (unit.ring1[0] ?? shortTitle(unit.title)) : lessonNcert ? `${lessonNcert.t}, Class ${lessonNcert.cl}` : t.anchor.title;
  const recall = unit ? { q: plain(unit.cards[0].q), a: plain(unit.cards[0].a) } : L.facts[0];
  // Today's five if fetched, else the last day you fetched; no sample story stands in.
  const pool = live ?? latestStories();
  const story: Story | undefined = pool.find((s) => !ca.read.includes(s.id)) ?? pool[0];
  const teach = unit?.explain[0] ? { prompt: plain(unit.explain[0].prompt), model: unit.explain[0].keys.map(plain).join(' ') } : L.teach;
  const later = unit ? 'Your place in the book is kept.' : `${t.anchor.title} moves to Sunday’s gap sweep.`;
  const TASKS: { id: TaskId; m: number; w: string; d: string }[] = [
    { id: 'rev', m: 12, w: 'Revise due cards', d: revQ.length ? `${revQ.length} cards, the ones due today` : 'No cards due: a quick look at the deck' },
    { id: 'ncert', m: 10, w: 'One NCERT section', d: ncert },
    { id: 'news', m: 5, w: 'One news story', d: story ? story.h : 'One article from today’s paper' },
    { id: 'words', m: 3, w: 'Say it in your own words', d: 'Three lines, to a friend' },
  ];
  const mins = TASKS.filter((x) => S.done.includes(x.id)).reduce((a, x) => a + x.m, 0);
  const ni = TASKS.findIndex((x) => !S.done.includes(x.id));
  const n = recentLight();
  const y = yesterday();
  const lowPick = S.low[0] ?? 'none';

  const complete = (id: TaskId) => {
    const done = S.done.includes(id) ? S.done : [...S.done, id];
    setS({ ...S, done, q: revQ });
    setOpen(null);
    if (done.length === TASKS.length) logDay('light');
  };

  const Week = () => (
    <Row style={{ justifyContent: 'space-between', marginTop: space.md }}>
      {week().map((d) => (
        <View key={d.k} style={{ alignItems: 'center', gap: 4 }}>
          <T v="small">{fmt(d.ms, { weekday: 'short' }).slice(0, 2)}</T>
          <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: d.kind === 'full' || d.kind === 'light' ? p.done : p.soft, borderWidth: d.today ? 2 : 0, borderColor: p.band }}>
            <T v="h3" color={d.kind === 'full' || d.kind === 'light' ? '#fff' : p.mute}>
              {d.kind === 'rest' ? '–' : d.kind ? '✓' : ''}
            </T>
          </View>
          <T v="small">{d.kind === 'light' ? 'light' : d.kind === 'rest' ? 'rest' : ' '}</T>
        </View>
      ))}
    </Row>
  );

  /* rest day */
  if (S.rest) {
    return (
      <Screen back="Today" title="Rest day">
        <T v="h1" style={{ marginTop: space.xl }}>
          Rest today
        </T>
        <T v="body">Logged as a rest day. It doesn’t count as a study day, and it doesn’t break anything either.</T>
        <Week />
        <Box tone="soft" style={{ marginTop: space.lg }}>
          <T v="label">Tomorrow, {fmt(tomorrow.ms, { weekday: 'short', day: 'numeric', month: 'short' })}</T>
          <T v="body">A light day first (30 minutes) if you need it, then the full plan from the day after. Nothing piles up. {later}</T>
        </Box>
        <Button kind="quiet" label="Feeling better? Make it a light day instead" onPress={() => (set({ rest: false }), logDay(null))} style={{ marginTop: space.lg }} />
      </Screen>
    );
  }

  /* finished */
  if (S.on && S.done.length === TASKS.length) {
    const c = CARE[lowPick];
    const wc = weekCount();
    return (
      <Screen back="Today" title="Light day">
        <T v="h1" style={{ marginTop: space.xl }}>
          Done. Today counted.
        </T>
        <T v="small">
          Light day, 30 min, {wc} study day{wc === 1 ? '' : 's'} this week
        </T>
        <Week />
        <Box tone="done" style={{ marginTop: space.lg }}>
          <T v="h3">{c[0]}</T>
          <T v="body">{c[1]}</T>
        </Box>
        <Box tone="soft" style={{ marginTop: space.md }}>
          <T v="label">Tomorrow, {fmt(tomorrow.ms, { weekday: 'short', day: 'numeric', month: 'short' })}</T>
          <T v="body">
            First block at {tomorrow.first?.start}: {tomorrow.first?.what}. The plan picks up where it paused.
          </T>
          <Button small kind={S.commit ? 'done' : 'primary'} label={S.commit ? `✓ Set: ${tomorrow.first?.start} tomorrow` : `I’ll start at ${tomorrow.first?.start}`} onPress={() => set({ commit: !S.commit })} style={{ marginTop: space.sm }} />
        </Box>
        <Button kind="quiet" label="Feel like more? Open today’s unit (optional)" onPress={() => (unit ? router.push(`/unit/${unit.id}`) : router.push('/theme'))} style={{ marginTop: space.lg }} />
      </Screen>
    );
  }

  /* plan */
  if (S.on) {
    return (
      <Screen back="Today" title="Light day">
        <View style={{ alignItems: 'center', marginTop: space.xl }}>
          <Ring value={mins / 30} size={140} color={p.done}>
            <T v="h1">{mins}</T>
            <T v="small">of 30 min</T>
          </Ring>
          <T v="h2" style={{ marginTop: space.md }}>
            {mins === 0 ? 'Start with the first.' : mins < 15 ? 'Good start.' : S.done.length < 3 ? 'Over halfway.' : 'One left.'}
          </T>
          <T v="small">{S.done.length === 0 ? 'Two minutes is enough to begin.' : `About ${30 - mins} minutes to go.`}</T>
        </View>
        {TASKS.map((x, i) => {
          const ok = S.done.includes(x.id);
          return (
            <Pressable key={x.id} onPress={() => setOpen(x.id)} accessibilityRole="button" accessibilityLabel={`${x.w}${ok ? ', done' : ''}`}>
              <Box tone={ok ? 'done' : undefined} style={{ marginTop: space.sm, borderColor: i === ni ? p.band : p.line, borderWidth: i === ni ? 2 : 1 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <T v="h3">
                      {ok ? '✓ ' : ''}
                      {x.w}
                    </T>
                    <T v="small" numberOfLines={1}>
                      {x.d}
                    </T>
                  </View>
                  <T v="label">{ok ? 'Done' : `${x.m} min`}</T>
                </Row>
              </Box>
            </Pressable>
          );
        })}
        <T v="small" style={{ marginTop: space.md }}>
          Today’s full plan is paused, not missed. {later}
          {focusOn ? ' Focus lock: the phone stays locked for these 30 minutes, the other study locks are off today, and bedtime stays.' : ''}
        </T>
        <Button
          kind="quiet"
          small
          label="Back to the full plan"
          onPress={() => {
            set({ on: false });
            if (S.done.length < TASKS.length) logDay(null);
            router.back();
          }}
          style={{ marginTop: space.sm }}
        />

        <Sheet open={open === 'rev'} onClose={() => setOpen(null)} title="Revise">
          <MiniRevise ids={revQ} onDone={() => complete('rev')} />
        </Sheet>
        <Sheet open={open === 'ncert'} onClose={() => setOpen(null)} title="One NCERT section">
          <NcertTask src={unit ? `NCERT ${ncert}` : lessonNcert ? `NCERT, ${lessonNcert.b} (${lessonNcert.cl}), ${lessonNcert.t}` : t.anchor.title} focus={!unit && L.written && L.map[0] ? `${L.map[0].k}: ${L.map[0].a}` : undefined} q={recall?.q} a={recall?.a} onDone={() => complete('ncert')} />
        </Sheet>
        <Sheet open={open === 'news'} onClose={() => setOpen(null)} title="One news story">
          {story ? (
            <>
              <T v="h3">{story.h}</T>
              {story.facts.slice(0, 3).map((f, k) => (
                <T key={k} v="body" style={{ marginTop: 6 }}>
                  {k + 1}. {Array.isArray(f) ? `${f[0]}: ${f[1]}` : f}
                </T>
              ))}
              <Button
                small
                kind={getDeck().some((c) => c.id === story.id) ? 'done' : 'quiet'}
                label={getDeck().some((c) => c.id === story.id) ? '✓ Card added for tomorrow' : '+ Make a card'}
                onPress={() => addCard({ id: story.id, q: story.card.q, a: story.card.a, src: 'news', sj: 'News', topics: story.topics, due: dayNo() + 1 })}
                style={{ marginTop: space.md }}
              />
              <Button
                kind="next"
                label="Done"
                onPress={() => {
                  if (!ca.read.includes(story.id)) setCa({ ...ca, read: [...ca.read, story.id] });
                  complete('news');
                }}
                style={{ marginTop: space.md }}
              />
            </>
          ) : (
            <>
              <T v="body">No stories fetched yet. Read one article from today’s paper and say in one line why it matters for the exam.</T>
              <Button kind="next" label="Done" onPress={() => complete('news')} style={{ marginTop: space.md }} />
            </>
          )}
        </Sheet>
        <Sheet open={open === 'words'} onClose={() => setOpen(null)} title="Say it in your own words">
          <WordsTask prompt={teach.prompt} model={teach.model} words={S.words} chk={S.chk} onChange={(words, chk) => set({ words, chk })} onDone={() => complete('words')} />
        </Sheet>
      </Screen>
    );
  }

  /* ask */
  return (
    <Screen back="Today" title="Light day">
      <T v="h1" style={{ marginTop: space.xl }}>
        Low on energy today?
      </T>
      <T v="body">Swap today for 30 minutes. It still counts as a study day, the same green dot as a full one.</T>
      <Section title="What’s low? (optional)" hint="Only to pick tonight’s advice. Never shown anywhere else.">
        <Row style={{ flexWrap: 'wrap' }}>
          {LOWS.map(([k, l]) => (
            <Chip key={k} label={l} selected={S.low.includes(k)} onPress={() => set({ low: S.low.includes(k) ? S.low.filter((x) => x !== k) : [...S.low, k] })} />
          ))}
        </Row>
      </Section>
      <Section title="The 30 minutes">
        {TASKS.map((x) => (
          <Row key={x.id} style={{ justifyContent: 'space-between', marginTop: 6 }}>
            <View style={{ flex: 1 }}>
              <T v="h3">{x.w}</T>
              <T v="small" numberOfLines={1}>
                {x.d}
              </T>
            </View>
            <T v="label">{x.m} min</T>
          </Row>
        ))}
      </Section>
      {n >= 2 ? (
        <Box tone="amber" style={{ marginTop: space.md }}>
          <T v="h3">This would be light day {n + 1} this week</T>
          <T v="body">That’s a signal worth reading, not a failing. Is it sleep, health, or a plan that’s too full? Lighten the daily plan in Settings if it keeps happening.</T>
          <Button small kind="quiet" label="Open Settings" onPress={() => router.push('/settings')} style={{ marginTop: space.sm }} />
        </Box>
      ) : y === 'light' || y === 'rest' ? (
        <Box tone="soft" style={{ marginTop: space.md }}>
          <T v="h3">Yesterday was light too</T>
          <T v="body">That’s fine. Take today’s 30 minutes, and tomorrow start with just the first full block.</T>
        </Box>
      ) : null}
      <View style={{ marginTop: space.xl, gap: space.sm }}>
        <Button
          kind="next"
          label="Make it a light day"
          onPress={() => {
            set({ on: true, rest: false, q: revQ });
            // Focus lock bends instead of breaking: the 30 minutes are locked, the rest of today's study locks step back.
            if (getFocus().on) startSession(30, 'Light day, 30 minutes');
          }}
        />
        <Button kind="quiet" label="Unwell? Rest today" onPress={() => (set({ rest: true, on: true }), logDay('rest'))} />
      </View>
    </Screen>
  );
}

function MiniRevise({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const p = usePalette();
  const [q, setQ] = useState(() => ids.filter((id) => getDeck().some((c) => c.id === id && (c.due ?? 0) <= dayNo())));
  const [flip, setFlip] = useState(false);
  const c = getDeck().find((x) => x.id === q[0]);
  if (!c)
    return (
      <>
        <T v="h3">{ids.length ? `All ${ids.length} cards done.` : 'No cards due today.'}</T>
        <T v="small">Each one comes back just before you’d forget it.</T>
        <Button kind="next" label="Done" onPress={onDone} style={{ marginTop: space.md }} />
      </>
    );
  const iv = preview(c, dayNo());
  return (
    <>
      <T v="label">
        {ids.length - q.length + 1} of {ids.length}, {c.sj ?? ''}
      </T>
      <T v="h3" style={{ marginTop: 6 }}>
        {c.q}
      </T>
      <CardPicture key={`${c.id}-${q.length}`} card={c} shown={flip} />
      {flip ? (
        <>
          {answerInPicture(c) ? null : (
            <Box tone="soft" style={{ marginTop: space.md }}>
              <T v="body">{c.a}</T>
            </Box>
          )}
          <Row style={{ marginTop: space.md }}>
            {(['Again', 'Good', 'Easy'] as const).map((l, r) => (
              <View key={l} style={{ flex: 1 }}>
                <Button
                  kind={r === 0 ? 'quiet' : r === 1 ? 'primary' : 'ghost'}
                  label={`${l}, ${intervalText(iv[r])}`}
                  onPress={() => {
                    rate(c.id, r as 0 | 1 | 2);
                    setQ(r === 0 ? [...q.slice(1), c.id] : q.slice(1));
                    setFlip(false);
                  }}
                />
              </View>
            ))}
          </Row>
        </>
      ) : (
        <Button label="Show answer" onPress={() => setFlip(true)} style={{ marginTop: space.md }} />
      )}
      <T v="small" color={p.mute} style={{ marginTop: space.sm }}>
        Again brings it back in this session.
      </T>
    </>
  );
}

function NcertTask({ src, focus, q, a, onDone }: { src: string; focus?: string; q?: string; a?: string; onDone: () => void }) {
  const [show, setShow] = useState(false);
  return (
    <>
      <T v="small">{src}</T>
      <T v="body" style={{ marginTop: space.sm }}>
        Read one section of this chapter, about four pages. {focus ? `The one on ${focus.charAt(0).toLowerCase() + focus.slice(1)}.` : 'Pick the section closest to today’s unit.'} Then one quick recall, book closed.
      </T>
      {q ? (
        <Box tone="soft" style={{ marginTop: space.md }}>
          <T v="label">One quick recall</T>
          <T v="h3">{q}</T>
          {show ? (
            <T v="body" style={{ marginTop: 6 }}>
              {a}
            </T>
          ) : null}
        </Box>
      ) : null}
      {q && !show ? <Button label="Show answer" onPress={() => setShow(true)} style={{ marginTop: space.md }} /> : <Button kind="next" label="Done" onPress={onDone} style={{ marginTop: space.md }} />}
    </>
  );
}

function WordsTask({ prompt, model, words, chk, onChange, onDone }: { prompt: string; model?: string; words: string; chk: number[]; onChange: (w: string, c: number[]) => void; onDone: () => void }) {
  const p = usePalette();
  const [cmp, setCmp] = useState(false);
  const n = (words.trim().match(/\S+/g) ?? []).length;
  const CHK = ['Named the cause', 'Named the effect', 'Gave one example or number'];
  return (
    <>
      <T v="small">Explain it to a friend in two or three lines. No notes.</T>
      <T v="h3" style={{ marginTop: 6 }}>
        {prompt}
      </T>
      <TextInput
        multiline
        value={words}
        onChangeText={(v) => onChange(v, chk)}
        placeholder="Because…"
        placeholderTextColor={p.mute}
        accessibilityLabel="Your explanation"
        style={{ minHeight: 100, borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, marginTop: space.sm, fontFamily: fonts.body, fontSize: 16, color: p.ink, textAlignVertical: 'top' }}
      />
      <T v="small">{n} words, about 30 is plenty</T>
      {cmp ? (
        <>
          {model ? (
            <Box tone="soft" style={{ marginTop: space.md }}>
              <T v="label">One good version</T>
              <T v="body">{model}</T>
            </Box>
          ) : null}
          <Row style={{ flexWrap: 'wrap', marginTop: space.sm }}>
            {CHK.map((c, i) => (
              <Chip key={c} label={c} selected={chk.includes(i)} onPress={() => onChange(words, chk.includes(i) ? chk.filter((x) => x !== i) : [...chk, i])} />
            ))}
          </Row>
          <Button kind="next" label="Done" onPress={onDone} style={{ marginTop: space.md }} />
        </>
      ) : (
        <Button label="Compare" disabled={n < 15} onPress={() => setCmp(true)} style={{ marginTop: space.md }} />
      )}
    </>
  );
}

