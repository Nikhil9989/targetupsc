import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { QuestionBody } from '@/components/question';
import { Bar, Box, Button, Chip, Ring, Row, Screen, Section, Sheet, T, Why } from '@/components/ui';
import { logAttempts, qType } from '@/core/attempts';
import { addCard, deckPaperOfTopic } from '@/core/deck';
import {
  analyse,
  CLEAR_PRELIMS,
  CUT,
  KIND_LABEL,
  MAINS_QS,
  mainsMeta,
  newHall,
  nextMock,
  PAPERS,
  paperQuestions,
  paperSeconds,
  preRankBand,
  SCHEDULE,
  suggestFixes,
  verdict,
  type Analysis,
  type Hall,
  type MockKind,
  type PaperId,
} from '@/core/mocks';
import { dayNo, dayNoOfIso, fmt, now } from '@/core/time';
import { isPyq, MARKING, questionCard, type Confidence } from '@/content/quiz';
import { load, save, useKV } from '@/data/kv';
import { radius, space, usePalette } from '@/theme/tokens';

const LET = ['a', 'b', 'c', 'd'];
const mmss = (s: number) => {
  const v = Math.max(0, Math.round(s));
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  const ss = String(v % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};
const f2 = (v: number) => v.toFixed(2);
const fd = (iso: string) => fmt(Date.parse(iso + 'T06:00:00Z'), { day: 'numeric', month: 'short', year: 'numeric' });
const inr = (n: number) => n.toLocaleString('en-IN');

export interface MockRecord {
  d: number;
  paper: PaperId | 'MAINS';
  scaled: number;
  net: number;
  max: number;
}

type View_ = { v: 'home' } | { v: 'check'; paper: PaperId } | { v: 'hall' } | { v: 'res'; R: Analysis; sent: number } | { v: 'mains' };

/** Mock tests: the dated series to Mains 2028, an exam hall with an OMR sheet, and honest results. */
export default function Mocks() {
  const [view, setView] = useState<View_>({ v: 'home' });
  const hall = useRef<Hall | null>(null);

  if (view.v === 'check') return <Check paper={view.paper} onBack={() => setView({ v: 'home' })} onEnter={() => ((hall.current = newHall(view.paper)), setView({ v: 'hall' }))} />;
  if (view.v === 'hall' && hall.current) return <ExamHall h={hall.current} onDone={(R, sent) => setView({ v: 'res', R, sent })} />;
  if (view.v === 'res' && hall.current) return <Results h={hall.current} R={view.R} sent={view.sent} onHome={() => setView({ v: 'home' })} />;
  if (view.v === 'mains') return <MainsMock onDone={() => setView({ v: 'home' })} />;
  return <Home onPaper={(paper) => setView({ v: 'check', paper })} onMains={() => setView({ v: 'mains' })} />;
}

/* ---------------- home ---------------- */
function Home({ onPaper, onMains }: { onPaper: (p: PaperId) => void; onMains: () => void }) {
  const p = usePalette();
  const t = dayNo();
  const nx = nextMock(t);
  const [hist] = useKV<MockRecord[]>('mock-history', []);
  const [all, setAll] = useState(false);
  const color: Record<MockKind, string> = { pre: p.band, dry: p.sun, opt: p.psir, mains: p.stat, exam: p.done, lock: p.est };
  const upcoming = SCHEDULE.filter((m) => dayNoOfIso(m.d) >= t);
  const shown = all ? upcoming : upcoming.slice(0, 6);
  const dd = nx ? dayNoOfIso(nx.d) - t : 0;
  const gs = hist.filter((h) => h.paper === 'GS');

  return (
    <Screen back="Practice" title="Mock tests">
      {nx ? (
        <View style={{ backgroundColor: p.bandBg, borderRadius: radius.lg, padding: space.xl, marginTop: space.lg }}>
          <T v="label" color={p.sun}>
            {dd === 0 ? 'Mock today' : `Next mock · in ${dd} day${dd === 1 ? '' : 's'}`}
          </T>
          <T v="h1" color="#fff">
            {nx.n}
          </T>
          <T v="small" color="#c9d0ff">
            {fd(nx.d)}
            {nx.k === 'pre' || nx.k === 'dry' ? ' · 9:30 AM and 2:30 PM' : nx.k === 'exam' ? '' : ' · 9:00 AM'}
          </T>
          {nx.x ? (
            <T v="small" color="#c9d0ff" style={{ marginTop: space.sm }}>
              {nx.x}
            </T>
          ) : null}
          <View style={{ marginTop: space.lg }}>
            <Button kind="next" label={nx.k === 'mains' ? 'Sit the Mains paper' : 'Sit GS Paper I now'} onPress={() => (nx.k === 'mains' ? onMains() : onPaper('GS'))} />
          </View>
        </View>
      ) : null}

      <Section title="Practise a paper" hint="Short papers at the real pace, in the same hall. Full-length papers arrive as the question bank grows.">
        {(['GS', 'CSAT'] as PaperId[]).map((k) => (
          <Pressable key={k} onPress={() => onPaper(k)} accessibilityRole="button" accessibilityLabel={`Practise ${PAPERS[k].name}`}>
            <Box style={{ marginTop: space.sm }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="h3">{PAPERS[k].name}</T>
                <T v="small">›</T>
              </Row>
              <T v="small">
                {paperQuestions(k).length} questions · {Math.round(paperSeconds(k) / 60)} min · OMR sheet
              </T>
            </Box>
          </Pressable>
        ))}
        <Pressable onPress={onMains} accessibilityRole="button" accessibilityLabel="Practise Mains GS Paper I">
          <Box style={{ marginTop: space.sm }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="h3">Mains GS Paper I</T>
              <T v="small">›</T>
            </Row>
            <T v="small">20 questions · 3 hours · write on paper</T>
          </Box>
        </Pressable>
      </Section>

      <Section title="Your mocks">
        {hist.length ? (
          hist
            .slice(-6)
            .reverse()
            .map((h, k) => (
              <Row key={k} style={{ justifyContent: 'space-between', marginTop: 6 }}>
                <T v="body">{h.paper === 'MAINS' ? 'Mains GS I' : PAPERS[h.paper].name}</T>
                <T v="h3">{h.paper === 'MAINS' ? `${h.net} of 20 written` : `${f2(h.scaled)} / 200`}</T>
              </Row>
            ))
        ) : (
          <T v="small">None yet. The first mock sets your baseline; a low score is expected and useful.</T>
        )}
        {gs.length >= 2 ? (
          <T v="small" style={{ marginTop: space.sm }}>
            GS trend: {gs.slice(-5).map((h) => Math.round(h.scaled)).join(' → ')}
          </T>
        ) : null}
      </Section>

      <Section title="Prelims cutoffs" hint="General category, GS Paper I out of 200.">
        {CUT.y.map((y, k) => (
          <Row key={y} style={{ marginTop: 6, alignItems: 'center' }}>
            <T v="small" style={{ width: 44 }}>
              {y}
            </T>
            <View style={{ flex: 1 }}>
              <Bar value={(CUT.pre[k] - 50) / 60} color={p.band} />
            </View>
            <T v="h3" style={{ width: 56, textAlign: 'right' }}>
              {CUT.pre[k]}
            </T>
          </Row>
        ))}
      </Section>

      <Section title="The series" hint={`${SCHEDULE.length} dates to Mains 2028`}>
        {shown.map((m) => (
          <Row key={m.d + m.n} style={{ marginTop: space.sm, alignItems: 'flex-start' }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: color[m.k] }} />
            <View style={{ flex: 1 }}>
              <T v="h3">{m.n}</T>
              <T v="small">
                {fd(m.d)} · {KIND_LABEL[m.k]} · {m.ph}
              </T>
            </View>
          </Row>
        ))}
        {upcoming.length > 6 ? <Button kind="quiet" small label={all ? 'Show fewer' : `Show all ${upcoming.length}`} onPress={() => setAll(!all)} style={{ marginTop: space.sm }} /> : null}
      </Section>

      <Why
        items={[
          ['Same hall every time', 'Real timings, an OMR sheet and bells make exam day familiar, so stress has less to grab on to (context-dependent recall).'],
          ['A band, not a fake rank', 'The app has no thousands of test-takers, so it reads your score against known cutoffs and qualifier counts, 8 marks either side.'],
          ['Misses become cards', 'Every wrong, blank or lucky-guess answer goes to tomorrow’s revision (hypercorrection).'],
        ]}
      />
    </Screen>
  );
}

/* ---------------- pre-paper checklist ---------------- */
function Check({ paper, onBack, onEnter }: { paper: PaperId; onBack: () => void; onEnter: () => void }) {
  const p = usePalette();
  const P = PAPERS[paper];
  const CHECK: [string, string][] = [
    ['Phone in another room', 'Or on airplane mode, face down, out of reach.'],
    ['Black ball pen and rough sheet', 'Do rough work on paper, as in the hall.'],
    ['Water, washroom done', 'No breaks once the paper opens.'],
    ['Start at the real time', `Mocks on mock days start at ${P.real}, to train your body clock.`],
  ];
  const [ok, setOk] = useState<boolean[]>(CHECK.map(() => false));
  const fixes = load<string[]>('mock-fixes', []);
  const all = ok.every(Boolean);
  return (
    <Screen title={P.name} onBack={onBack}>
      <T v="small" style={{ marginTop: space.md }}>
        {paperQuestions(paper).length} questions · {Math.round(paperSeconds(paper) / 60)} min · OMR · a full paper is {P.full}
      </T>
      {fixes.length ? (
        <Box tone="amber" style={{ marginTop: space.md }}>
          <T v="label">You said you would fix</T>
          {fixes.map((f) => (
            <T key={f} v="body">
              · {f}
            </T>
          ))}
        </Box>
      ) : null}
      <Section title="Before the paper opens">
        {CHECK.map(([b, s], k) => (
          <Pressable key={b} onPress={() => setOk(ok.map((x, j) => (j === k ? !x : x)))} accessibilityRole="checkbox" accessibilityState={{ checked: ok[k] }} accessibilityLabel={b}>
            <Row style={{ marginTop: space.sm, alignItems: 'center', padding: space.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: ok[k] ? p.done : p.line, backgroundColor: ok[k] ? p.doneSoft : 'transparent' }}>
              <T v="h3" color={ok[k] ? p.done : p.mute}>
                {ok[k] ? '✓' : '○'}
              </T>
              <View style={{ flex: 1 }}>
                <T v="h3">{b}</T>
                <T v="small">{s}</T>
              </View>
            </Row>
          </Pressable>
        ))}
      </Section>
      <Section title="Hall rules">
        {[
          'The clock runs without pause from the moment the paper opens.',
          'Tick answers in the booklet, then shade the OMR sheet. Only the sheet is marked.',
          'A shaded bubble cannot be erased. Two shaded on one question count as wrong.',
          `Wrong answers cost a third of the marks: −${f2(MARKING[paper].w)}. Blank costs nothing.`,
          'Bells at 30 and 10 minutes left, scaled to this short paper. At zero the sheet is collected.',
        ].map((r) => (
          <T key={r} v="body" style={{ marginTop: 6 }}>
            · {r}
          </T>
        ))}
      </Section>
      <View style={{ marginTop: space.xl }}>
        <Button kind="next" disabled={!all} label={all ? 'Enter the hall' : 'Tick all four to enter'} onPress={onEnter} />
      </View>
    </Screen>
  );
}

/* ---------------- exam hall ---------------- */
function ExamHall({ h, onDone }: { h: Hall; onDone: (R: Analysis, sent: number) => void }) {
  const p = usePalette();
  const [, force] = useState(0);
  const redraw = () => force((x) => x + 1);
  const t0 = useRef(now());
  const qT = useRef(now());
  const bells = useRef<Record<string, boolean>>({});
  const [i, setI] = useState(0);
  const [tab, setTab] = useState<'bk' | 'omr'>('bk');
  const [note, setNote] = useState('Paper open. ' + mmss(h.dur) + ' on the clock.');
  const [confirm, setConfirm] = useState<null | { kind: 'hand' } | { kind: 'second'; q: number; j: number }>(null);
  const finished = useRef(false);
  const left = () => h.dur - (now() - t0.current) / 1000;

  const bank = () => {
    h.book[i].time += (now() - qT.current) / 1000;
    qT.current = now();
  };
  const collect = (timeUp: boolean) => {
    if (finished.current) return;
    finished.current = true;
    bank();
    h.used = Math.min(h.dur, (now() - t0.current) / 1000);
    const R = analyse(h);
    let sent = 0;
    for (const r of R.miss) if (addCard({ ...questionCard(r.q, `Mock · ${isPyq(r.q) ? 'PYQ ' + r.q.src : 'Practice'}`), paper: deckPaperOfTopic(r.q.t[0]) })) sent++;
    save('mock-history', [...load<MockRecord[]>('mock-history', []), { d: dayNo(), paper: h.paper, scaled: R.scaled, net: R.net, max: R.max }].slice(-60));
    // per-question detail for the review: what was shaded on the OMR, with the booklet's confidence and cuts
    logAttempts(R.rows.map((r) => ({ src: 'mock' as const, qid: r.q.id, p: r.q.p, t: r.q.t, ty: qType(r.q), res: r.res === 'right' ? 'right' : r.res === 'skip' ? 'blank' : 'wrong', cf: r.cf, cut: h.book[r.i].cut.length, secs: Math.round(h.book[r.i].time) })));
    const wk = load<Record<string, { n: number; miss: number }>>('quiz-weak', {});
    for (const r of R.rows) for (const id of r.q.t) {
      const w = wk[id] ?? { n: 0, miss: 0 };
      wk[id] = { n: w.n + 1, miss: w.miss + (r.res === 'right' ? 0 : 1) };
    }
    save('quiz-weak', wk);
    if (timeUp) setNote('Time. Pens down, the sheet is collected.');
    onDone(R, sent);
  };

  useEffect(() => {
    const id = setInterval(() => {
      const l = left();
      const scale = h.dur / 7200;
      for (const [s, lbl] of [
        [1800, '30'],
        [600, '10'],
      ] as [number, string][]) {
        if (!bells.current[lbl] && l <= s * scale) {
          bells.current[lbl] = true;
          setNote(`Bell: ${Math.max(1, Math.round((s * scale) / 60))} min left (the ${lbl}-minute bell). Shade your sheet.`);
        }
      }
      if (l <= 0) collect(true);
      redraw();
    }, 500);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const q = h.qs[i];
  const a = h.book[i];
  const n = h.qs.length;
  const l = left();
  const shaded = h.omr.filter((o) => o.length).length;
  const go = (k: number) => {
    bank();
    setI(k);
  };
  const shade = (qi: number, j: number) => {
    h.omr[qi].push(j);
    if (h.omrAt[qi] == null) h.omrAt[qi] = (now() - t0.current) / 1000;
    redraw();
  };
  const unTransferred = h.book.filter((b, k) => b.tick >= 0 && !h.omr[k].length).length;

  return (
    <Screen title={PAPERS[h.paper].name}>
      <Row style={{ marginTop: space.md, justifyContent: 'space-between', alignItems: 'center' }}>
        <T v="num" color={l <= 600 * (h.dur / 7200) ? p.est : p.ink} accessibilityLabel={`${mmss(l)} left`}>
          {mmss(l)}
        </T>
        <T v="small">
          {shaded} / {n} on sheet
        </T>
      </Row>
      <Bar value={1 - l / h.dur} color={p.sun} />
      <T v="small" style={{ marginTop: 6 }} accessibilityLiveRegion="polite">
        {note}
      </T>
      <Row style={{ marginTop: space.md }}>
        <Chip label={`Booklet · ${h.book.filter((b) => b.tick >= 0).length} ticked`} selected={tab === 'bk'} onPress={() => (bank(), setTab('bk'))} />
        <Chip label={`OMR sheet · ${shaded} shaded`} selected={tab === 'omr'} onPress={() => (bank(), setTab('omr'))} />
      </Row>

      {tab === 'bk' ? (
        <>
          <Row style={{ marginTop: space.md, flexWrap: 'wrap', gap: 4 }}>
            {h.qs.map((_, k) => (
              <Pressable key={k} onPress={() => go(k)} accessibilityLabel={`Question ${k + 1}`} style={{ width: 22, height: 8, borderRadius: 4, backgroundColor: k === i ? p.sun : h.book[k].tick >= 0 ? p.band : p.line }} />
            ))}
          </Row>
          <T v="label" style={{ marginTop: space.md }}>
            Q {i + 1} of {n} · {isPyq(q) ? 'UPSC ' + q.src : 'Practice'}
          </T>
          <QuestionBody q={q} />
          {q.o.map((o, j) => {
            const on = a.tick === j;
            const cut = a.cut.includes(j);
            return (
              <Row key={j} style={{ marginTop: 8, alignItems: 'center' }}>
                <Pressable
                  onPress={() => {
                    a.tick = on ? -1 : j;
                    a.cut = a.cut.filter((x) => x !== j);
                    redraw();
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  style={{ flex: 1, flexDirection: 'row', gap: 10, padding: space.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: on ? p.band : p.line, backgroundColor: on ? p.soft : 'transparent', opacity: cut ? 0.4 : 1 }}>
                  <T v="h3" color={on ? p.band : p.mute}>
                    ({LET[j]})
                  </T>
                  <T v="body" style={{ flex: 1, textDecorationLine: cut ? 'line-through' : 'none' }}>
                    {o}
                  </T>
                </Pressable>
                <Pressable
                  onPress={() => {
                    a.cut = cut ? a.cut.filter((x) => x !== j) : [...a.cut, j];
                    if (a.tick === j) a.tick = -1;
                    redraw();
                  }}
                  accessibilityLabel={`Strike out option ${LET[j]}`}
                  style={{ padding: space.md }}>
                  <T v="h3" color={p.mute}>
                    ✕
                  </T>
                </Pressable>
              </Row>
            );
          })}
          {a.tick >= 0 ? (
            <Row style={{ marginTop: space.md }}>
              {(
                [
                  ['sure', 'Sure'],
                  ['half', '50:50'],
                  ['guess', 'Guess'],
                ] as [Confidence, string][]
              ).map(([k, lbl]) => (
                <Button key={k} small kind={a.cf === k ? 'primary' : 'quiet'} label={lbl} onPress={() => ((a.cf = a.cf === k ? null : k), redraw())} />
              ))}
            </Row>
          ) : null}
          <Row style={{ marginTop: space.lg }}>
            {i > 0 ? <Button kind="quiet" label="‹ Back" onPress={() => go(i - 1)} /> : null}
            <View style={{ flex: 1 }}>{i < n - 1 ? <Button label="Next ›" onPress={() => go(i + 1)} /> : <Button label="Go to the OMR sheet" onPress={() => (bank(), setTab('omr'))} />}</View>
          </Row>
        </>
      ) : (
        <Box style={{ marginTop: space.md }}>
          <T v="small">Shade one bubble per question. A shaded bubble cannot be erased. Faint rings show your booklet ticks.</T>
          {h.qs.map((_, k) => {
            const f = h.omr[k];
            const tk = h.book[k].tick;
            return (
              <Row key={k} style={{ marginTop: 8, alignItems: 'center' }}>
                <T v="h3" style={{ width: 28 }} color={f.length > 1 ? p.est : p.ink}>
                  {k + 1}
                </T>
                {[0, 1, 2, 3].map((j) => {
                  const filled = f.includes(j);
                  return (
                    <Pressable
                      key={j}
                      onPress={() => {
                        if (filled) return setNote('Shaded bubbles cannot be erased.');
                        if (f.length) setConfirm({ kind: 'second', q: k, j });
                        else shade(k, j);
                      }}
                      accessibilityLabel={`Question ${k + 1} option ${LET[j]}${filled ? ', shaded' : ''}`}
                      style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: filled ? p.ink : tk === j ? p.band : p.line, backgroundColor: filled ? p.ink : 'transparent', borderStyle: tk === j && !filled ? 'dashed' : 'solid' }}>
                      <T v="h3" color={filled ? p.bg : p.mute}>
                        {LET[j]}
                      </T>
                    </Pressable>
                  );
                })}
              </Row>
            );
          })}
        </Box>
      )}

      <View style={{ marginTop: space.xl }}>
        <Button kind="ghost" label="Hand in the sheet" onPress={() => setConfirm({ kind: 'hand' })} />
      </View>

      <Sheet open={!!confirm} onClose={() => setConfirm(null)} title={confirm?.kind === 'second' ? 'Shade a second bubble?' : 'Hand in the sheet?'}>
        {confirm?.kind === 'second' ? (
          <T v="body">Question {confirm.q + 1} already has ({LET[h.omr[confirm.q][0]]}) shaded. Two bubbles make it wrong, and neither can be erased.</T>
        ) : (
          <T v="body">
            {mmss(l)} still on the clock. {shaded} of {n} questions shaded.
            {unTransferred ? ` ${unTransferred} booklet tick${unTransferred > 1 ? 's are' : ' is'} not on the sheet; they will score nothing.` : ''}
          </T>
        )}
        <Row style={{ marginTop: space.lg }}>
          <View style={{ flex: 1 }}>
            <Button kind="quiet" label={confirm?.kind === 'second' ? 'Cancel' : 'Keep writing'} onPress={() => setConfirm(null)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label={confirm?.kind === 'second' ? 'Shade anyway' : 'Hand in'}
              onPress={() => {
                const c = confirm;
                setConfirm(null);
                if (c?.kind === 'second') shade(c.q, c.j);
                else collect(false);
              }}
            />
          </View>
        </Row>
      </Sheet>
    </Screen>
  );
}

/* ---------------- results ---------------- */
function Results({ h, R, sent, onHome }: { h: Hall; R: Analysis; sent: number; onHome: () => void }) {
  const p = usePalette();
  const n = R.rows.length;
  const c = (k: string) => R.rows.filter((r) => r.res === k).length;
  const gs = h.paper === 'GS';
  const sc = R.scaled;
  const [lo, hi] = preRankBand(sc);
  const [fixes, setFixes] = useState<string[]>(suggestFixes(R));
  const [saved, setSaved] = useState(false);
  const cleared = CUT.pre.filter((v) => sc >= v).length;
  const slips = R.rows.filter((r) => r.xfer);
  const L: Record<Confidence, string> = { sure: 'Sure', half: '50:50', guess: 'Guess' };

  return (
    <Screen title="Results" onBack={onHome}>
      <View style={{ backgroundColor: p.bandBg, borderRadius: radius.lg, padding: space.xl, marginTop: space.lg }}>
        <T v="label" color={p.sun}>
          {PAPERS[h.paper].name} · {n} questions · {mmss(h.used)} of {mmss(h.dur)}
        </T>
        <Row style={{ marginTop: space.md, alignItems: 'center', gap: space.lg }}>
          <Ring value={Math.max(0, R.net) / R.max} size={96} color={p.sun}>
            <T v="h3" color="#fff">
              {Math.round((Math.max(0, R.net) / R.max) * 100)}%
            </T>
          </Ring>
          <View style={{ flex: 1 }}>
            <T v="hero" color="#fff">
              {f2(sc)}
            </T>
            <T v="small" color="#c9d0ff">
              out of 200, scaled from {f2(R.net)} of {f2(R.max)}
              {gs ? '' : ' · 66.67 needed to qualify'}
            </T>
            <T v="small" color="#c9d0ff">
              {R.lost ? `Negatives cost −${f2(R.lost)}` : 'No marks lost to negatives'}
            </T>
          </View>
        </Row>
      </View>

      <Row style={{ marginTop: space.lg, justifyContent: 'space-between' }}>
        {[
          [n - c('skip'), 'attempted', p.ink],
          [c('right'), 'right', p.done],
          [c('wrong') + c('multi'), 'wrong', p.est],
          [`${Math.round((c('right') / Math.max(1, n - c('skip'))) * 100)}%`, 'accuracy', p.ink],
        ].map(([v, l, col]) => (
          <View key={String(l)} style={{ alignItems: 'center', flex: 1 }}>
            <T v="h2" color={String(col)}>
              {v}
            </T>
            <T v="small">{l}</T>
          </View>
        ))}
      </Row>

      {gs ? (
        <Section title="Against the cutoffs">
          <T v="body">
            {cleared === 7
              ? 'Above all seven recent cutoffs.'
              : cleared
                ? `Above ${cleared} of the last 7 cutoffs. ${f2(Math.abs(sc - CUT.pre[6]))} ${sc >= CUT.pre[6] ? 'above' : 'short of'} 2025.`
                : `Below all seven recent cutoffs, ${f2(CUT.pre[6] - sc)} short of 2025.`}{' '}
            Aim to clear the highest ({Math.max(...CUT.pre)}) by a margin.
          </T>
          <Box tone="soft" style={{ marginTop: space.md }}>
            <T v="label">Estimated rank band</T>
            <T v="h1">
              {inr(lo)} to {inr(hi)}
            </T>
            <T v="small">
              {hi <= CLEAR_PRELIMS ? 'Inside the qualifying range even on a bad day.' : lo <= CLEAR_PRELIMS ? 'On the line: a good day clears, a bad day does not. Widen the margin.' : 'Outside the qualifying range for now. Each mock is a reading, not a verdict.'} About 14,000 to 15,000 clear Prelims each year; your score is read 8 marks either side.
            </T>
          </Box>
        </Section>
      ) : (
        <Section title="Qualifying">
          <T v="body">{sc >= 200 / 3 ? `Qualified: ${f2(sc)} against 66.67 needed. CSAT is pass or fail; it adds nothing to rank.` : `Not yet qualifying: ${f2(sc)} against 66.67 needed. CSAT alone can end the attempt, so it gets a weekly slot until you clear it every time.`}</T>
        </Section>
      )}

      <Section title="What if">
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="body">As shaded on the sheet</T>
          <T v="h3">{f2(R.net)}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
          <T v="body">If every booklet tick had reached the sheet</T>
          <T v="h3">{f2(R.bookNet)}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
          <T v="body">If blind guesses had been left blank</T>
          <T v="h3">{f2(R.noGuess)}</T>
        </Row>
        <T v="small" style={{ marginTop: space.sm }}>
          {R.bookNet > R.net ? `Transfer cost you ${f2(R.bookNet - R.net)}. Shade in blocks of ten, not all at the end.` : R.noGuess > R.net ? `Blind guesses cost ${f2(R.noGuess - R.net)}. Guess only after cutting two options.` : 'Your attempts were well judged this time.'}
        </T>
      </Section>

      <Section title="How sure you were">
        {(Object.keys(L) as Confidence[]).map((k) => (
          <Row key={k} style={{ justifyContent: 'space-between', marginTop: 4 }}>
            <T v="body" style={{ width: 70 }}>
              {L[k]}
            </T>
            <T v="small">
              {R.B[k].n} tried · {R.B[k].r} right
            </T>
            <T v="h3" color={R.B[k].net > 0 ? p.done : R.B[k].net < 0 ? p.est : p.mute}>
              {R.B[k].n ? (R.B[k].net > 0 ? '+' : '') + f2(R.B[k].net) : '–'}
            </T>
          </Row>
        ))}
        <T v="small" style={{ marginTop: space.sm }}>
          {verdict(R)}
        </T>
      </Section>

      <Section title="OMR sheet">
        <T v="body">
          {slips.length === 0
            ? R.late > n / 3
              ? `Sheet clean, but ${R.late} shaded in the last ten minutes. In a 100-question paper that is where marks vanish.`
              : 'Sheet clean. Your transfer habit holds.'
            : `Transfer slips on Q ${slips.map((r) => r.i + 1).join(', ')}. Shade every ten questions and check the number before you fill.`}
        </T>
      </Section>

      <Section title="To revise" hint={R.miss.length ? `${sent} new card${sent === 1 ? '' : 's'} for tomorrow${sent < R.miss.length ? ` (${R.miss.length - sent} already in your deck)` : ''}` : 'Nothing missed. No new cards.'}>
        {R.miss.map((r) => (
          <Box key={r.q.id} style={{ marginTop: space.sm }}>
            <T v="label">
              Q {r.i + 1} · {r.res === 'skip' ? 'Blank' : r.res === 'multi' ? 'Two bubbles' : r.res === 'wrong' ? `Shaded (${LET[h.omr[r.i][0]]})` : 'Right, a guess'}
            </T>
            <T v="body" numberOfLines={3}>
              {r.q.q}
            </T>
            <T v="small" style={{ marginTop: 4 }}>
              Answer ({LET[r.q.a]}) {r.q.o[r.q.a]}. {r.q.x}
            </T>
          </Box>
        ))}
      </Section>

      {fixes.length ? (
        <Section title="One thing to fix next time" hint="Shown on the checklist before your next mock (implementation intention).">
          {fixes.map((f) => (
            <Row key={f} style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
              <T v="body" style={{ flex: 1 }}>
                · {f}
              </T>
              <Button kind="quiet" small label="Drop" onPress={() => setFixes(fixes.filter((x) => x !== f))} />
            </Row>
          ))}
          <Button kind={saved ? 'done' : 'ghost'} label={saved ? 'Saved for the next mock' : 'Keep these for the next mock'} onPress={() => (save('mock-fixes', fixes), setSaved(true))} style={{ marginTop: space.sm }} />
        </Section>
      ) : null}

      <View style={{ marginTop: space.xl, gap: space.sm }}>
        <Button label="Revise the misses now" onPress={() => router.push('/revise')} />
        <Button kind="quiet" label="Back to the series" onPress={onHome} />
      </View>
    </Screen>
  );
}

/* ---------------- Mains paper (write on paper, time each answer) ---------------- */
function MainsMock({ onDone }: { onDone: () => void }) {
  const p = usePalette();
  const DUR = 3 * 3600;
  const [start, setStart] = useState<number | null>(null);
  const [doneQ, setDoneQ] = useState<boolean[]>(MAINS_QS.map(() => false));
  const [, tick] = useState(0);
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (!start || over) return;
    const id = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [start, over]);
  const used = start ? Math.min(DUR, (now() - start) / 1000) : 0;
  const l = DUR - used;
  const written = doneQ.filter(Boolean).length;
  const finish = () => {
    setOver(true);
    save('mock-history', [...load<MockRecord[]>('mock-history', []), { d: dayNo(), paper: 'MAINS', scaled: 0, net: written, max: 20 }].slice(-60));
  };
  if (start && l <= 0 && !over) finish();
  // budget: where you should be by now
  let budget = 0;
  let shouldBe = 0;
  for (let k = 0; k < MAINS_QS.length; k++) {
    budget += mainsMeta(k).min * 60;
    if (budget <= used) shouldBe = k + 1;
  }

  return (
    <Screen title="Mains GS Paper I" onBack={onDone}>
      {!start ? (
        <>
          <T v="body" style={{ marginTop: space.lg }}>
            20 questions, 250 marks, 3 hours. Write on paper, as in the hall. Q1 to 10: 10 marks, 150 words, 7 minutes. Q11 to 20: 15 marks, 250 words, 11 minutes.
          </T>
          <T v="small" style={{ marginTop: space.sm }}>
            App-written questions, not past papers. When you finish, each answer can be reviewed one by one in Write an answer.
          </T>
          <View style={{ marginTop: space.xl }}>
            <Button kind="next" label="Open the paper" onPress={() => setStart(now())} />
          </View>
        </>
      ) : (
        <>
          <Row style={{ marginTop: space.md, justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="num">{mmss(l)}</T>
            <T v="small">
              {written} of 20 written · pace says Q{Math.min(20, shouldBe + 1)}
            </T>
          </Row>
          <Bar value={used / DUR} color={written >= shouldBe ? p.done : p.sun} />
          {over ? (
            <Box tone="done" style={{ marginTop: space.md }}>
              <T v="h3">Pens down. {written} of 20 answered.</T>
              <T v="small">Photograph your pages and review them one by one in Write an answer. A missed question costs more marks than a weak one, so aim to attempt all 20.</T>
              <Button kind="primary" label="Review answers in Write" onPress={() => router.push('/answer')} style={{ marginTop: space.md }} />
            </Box>
          ) : null}
          {MAINS_QS.map((q, k) => {
            const m = mainsMeta(k);
            return (
              <Pressable key={k} onPress={() => !over && setDoneQ(doneQ.map((x, j) => (j === k ? !x : x)))} accessibilityRole="checkbox" accessibilityState={{ checked: doneQ[k] }}>
                <Box tone={doneQ[k] ? 'done' : undefined} style={{ marginTop: space.sm }}>
                  <T v="label">
                    Q{k + 1} · {m.marks} marks · {m.words} words · {m.min} min {doneQ[k] ? '· written ✓' : ''}
                  </T>
                  <T v="body">{q}</T>
                </Box>
              </Pressable>
            );
          })}
          {!over ? (
            <View style={{ marginTop: space.xl }}>
              <Button kind="ghost" label="Pens down" onPress={finish} />
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}
