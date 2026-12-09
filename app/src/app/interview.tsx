import { useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { aiConfigured, interviewFeedback, noteAiCall } from '@/ai/client';
import { Bar, Box, Button, Chip, Ring, Row, Screen, Section, T, Why } from '@/components/ui';
import { addCard } from '@/core/deck';
import { useProfile } from '@/core/profile';
import { DAY, now } from '@/core/time';
import { DAF, dafValue, fill, JOURNAL_TOPICS, judge, LEAN, MAINS_RESULT, pickMock, QUALITIES, QUESTIONS, questionsFor, readiness, SEATS, TIPS, type BankEntry, type MockLog, type Seat } from '@/content/interview';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

type Step = 'Form' | 'Questions' | 'Journal' | 'Mock board';
interface JEntry {
  lean?: number;
  other?: string;
  mine?: string;
  fact?: string;
  change?: string;
  h?: number[];
}
interface Mock {
  ids: string[];
  i: number;
  fu: boolean;
  log: MockLog[];
  draft: string;
  done?: { pts: Record<string, number>; notes: { q: string; n: string[] }[]; strength?: string; fix?: string; ai: boolean };
}

/** Interview (Personality Test) prep: form, question bank, opinion journal, mock board. */
export default function Interview() {
  const p = usePalette();
  const [profile] = useProfile();
  const [preview, setPreview] = useState(false);
  const [step, setStep] = useState<Step>('Form');
  const [daf, setDaf] = useKV<Record<string, string>>('pt-daf', {});
  const [bank, setBank] = useKV<Record<string, BankEntry>>('pt-bank', {});
  const [jr, setJr] = useKV<Record<string, JEntry>>('pt-journal', {});
  const [mocks, setMocks] = useKV<{ at: number; n: number; avg: number }[]>('pt-mocks', []);
  const open = now() >= MAINS_RESULT;
  const opt: 'PSIR' | 'STAT' = (daf.opt as 'PSIR' | 'STAT') ?? (profile.chosenOptional === 'Statistics' ? 'STAT' : 'PSIR');

  if (!open && !preview) {
    const days = Math.max(0, Math.ceil((MAINS_RESULT - now()) / DAY));
    return (
      <Screen back="Practice" title="Interview">
        <View style={{ alignItems: 'center', marginTop: space.xl }}>
          <T v="hero">🔒</T>
          <T v="h1" style={{ textAlign: 'center' }}>
            Opens after your Mains result
          </T>
          <T v="hero" color={p.band}>
            {days.toLocaleString('en-IN')}
          </T>
          <T v="small">days, if the result comes around 5 Nov 2028 (estimate)</T>
        </View>
        <Box tone="soft" style={{ marginTop: space.lg }}>
          {[
            ['~Jun 2028', 'Prelims result. Your form (DAF I) opens here.'],
            ['~Nov 2028', 'Mains result. Questions, opinion journal and mock board open.'],
            ['Dec 2028 to Feb 2029', 'Your board. 275 of the final 2,025 marks.'],
          ].map(([d, s]) => (
            <Row key={d} style={{ marginTop: 6 }}>
              <T v="h3" style={{ width: 120 }}>
                {d}
              </T>
              <T v="body" style={{ flex: 1 }}>
                {s}
              </T>
            </Row>
          ))}
        </Box>
        <T v="small" style={{ marginTop: space.md, textAlign: 'center' }}>
          Closed until then so Mains gets all your attention.
        </T>
        <Button kind="ghost" label="Preview it" onPress={() => setPreview(true)} style={{ marginTop: space.lg }} />
      </Screen>
    );
  }

  const filled = DAF.flatMap((g) => g.f).filter((f) => dafValue(daf, f.id).trim()).length;
  const totalF = DAF.flatMap((g) => g.f).length;
  const jDone = JOURNAL_TOPICS.filter((t) => jr[t.id]?.mine).length;
  const prog: Record<Step, number> = { Form: filled / totalF, Questions: readiness(bank, opt), Journal: jDone / JOURNAL_TOPICS.length, 'Mock board': Math.min(1, mocks.length / 6) };

  return (
    <Screen back="Practice" title="Interview">
      <T v="label" style={{ marginTop: space.lg }}>
        Personality Test · 275 marks{!open ? ' · preview' : ''}
      </T>
      <Row style={{ marginTop: space.md, justifyContent: 'space-between' }}>
        {SEATS.map((s) => (
          <View key={s.id} style={{ alignItems: 'center', width: 64 }}>
            <Ring value={readiness(bank, opt, s.id)} size={52} stroke={6} color={readiness(bank, opt, s.id) >= 0.7 ? p.done : p.band}>
              <T v="small">{Math.round(readiness(bank, opt, s.id) * 100)}%</T>
            </Ring>
            <T v="small" style={{ fontSize: 10.5, textAlign: 'center' }} numberOfLines={2}>
              {s.area}
            </T>
          </View>
        ))}
      </Row>
      <T v="small" style={{ textAlign: 'center', marginTop: 4 }}>
        Each ring is how ready you are for that board member.
      </T>
      <Row style={{ marginTop: space.md, flexWrap: 'wrap' }}>
        {(Object.keys(prog) as Step[]).map((k) => (
          <Chip key={k} label={`${k} · ${Math.round(prog[k] * 100)}%`} selected={step === k} onPress={() => setStep(k)} />
        ))}
      </Row>

      {step === 'Form' ? (
        <>
          <T v="h2" style={{ marginTop: space.md }}>
            Your form, line by line
          </T>
          <T v="small">The board reads it before you walk in. Every line is a question.</T>
          <Row style={{ marginTop: space.sm }}>
            <Chip label="PSIR" selected={opt === 'PSIR'} color={p.psir} onPress={() => setDaf({ ...daf, opt: 'PSIR' })} />
            <Chip label="Statistics" selected={opt === 'STAT'} color={p.stat} onPress={() => setDaf({ ...daf, opt: 'STAT' })} />
          </Row>
          {DAF.map((g) => (
            <Section key={g.g} title={g.g}>
              {g.f.map((f) => (
                <View key={f.id} style={{ marginTop: 6 }}>
                  <T v="label">
                    {f.l}
                    {QUESTIONS.filter((q) => q.n === f.id || q.t.includes(`{${f.id}}`)).length ? ` · ${QUESTIONS.filter((q) => q.n === f.id || q.t.includes(`{${f.id}}`)).length} Q` : ''}
                  </T>
                  <TextInput value={dafValue(daf, f.id)} onChangeText={(v) => setDaf({ ...daf, [f.id]: v })} placeholder={f.ph} placeholderTextColor={p.mute} accessibilityLabel={f.l} style={input(p)} />
                </View>
              ))}
            </Section>
          ))}
          <T v="small" style={{ marginTop: space.sm }}>
            {filled} of {totalF} lines filled. The form stays on this phone.
          </T>
        </>
      ) : step === 'Questions' ? (
        <QuestionBank opt={opt} daf={daf} bank={bank} setBank={setBank} />
      ) : step === 'Journal' ? (
        <Journal jr={jr} setJr={setJr} />
      ) : (
        <MockBoard opt={opt} daf={daf} bank={bank} mocks={mocks} setMocks={setMocks} />
      )}

      <Why
        items={[
          ['Three points, not a script', 'Bullet points stay flexible when the board rephrases; a memorised script breaks (retrieval over rereading).'],
          ['The other side first', 'Writing the strongest opposing view before your own trains balance of judgement, which the board scores.'],
          ['Weak seats ask first', 'The mock board starts where you are least ready (desirable difficulty).'],
        ]}
      />
    </Screen>
  );
}

function QuestionBank({ opt, daf, bank, setBank }: { opt: 'PSIR' | 'STAT'; daf: Record<string, string>; bank: Record<string, BankEntry>; setBank: (b: Record<string, BankEntry>) => void }) {
  const p = usePalette();
  const [seat, setSeat] = useState<Seat | null>(null);
  const [openQ, setOpenQ] = useState<string | null>(null);
  const l = questionsFor(opt).filter((q) => !seat || q.s === seat);
  return (
    <>
      <T v="h2" style={{ marginTop: space.md }}>
        Question bank
      </T>
      <T v="small">Built from your form and your Optional. Write three points, not a script.</T>
      <Row style={{ flexWrap: 'wrap', marginTop: space.sm }}>
        <Chip label="All" selected={!seat} onPress={() => setSeat(null)} />
        {SEATS.map((s) => (
          <Chip key={s.id} label={s.area} selected={seat === s.id} onPress={() => setSeat(s.id)} />
        ))}
      </Row>
      {l.map((q) => {
        const b = bank[q.id] ?? { r: 0, p: ['', '', ''] };
        const op = openQ === q.id;
        return (
          <Box key={q.id} style={{ marginTop: space.sm }}>
            <Pressable onPress={() => setOpenQ(op ? null : q.id)} accessibilityRole="button" accessibilityState={{ expanded: op }}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <T v="h3">{fill(q.t, daf)}</T>
                  <T v="small">
                    {SEATS.find((s) => s.id === q.s)?.who}
                    {q.j ? ' · in your journal' : ''}
                  </T>
                </View>
                <T v="label" color={b.r === 2 ? p.done : b.r === 1 ? p.amber : p.mute}>
                  {bank[q.id] ? ['Not yet', 'Shaky', 'Ready'][b.r] : 'Not yet'}
                </T>
              </Row>
            </Pressable>
            {op ? (
              <>
                {[0, 1, 2].map((i) => (
                  <TextInput key={i} value={b.p[i] ?? ''} onChangeText={(v) => setBank({ ...bank, [q.id]: { ...b, p: [0, 1, 2].map((j) => (j === i ? v : (b.p[j] ?? ''))) } })} placeholder={`Point ${i + 1}`} placeholderTextColor={p.mute} accessibilityLabel={`Point ${i + 1}`} style={input(p)} />
                ))}
                {q.fu ? (
                  <T v="small" style={{ marginTop: 6 }}>
                    Likely follow-up: {fill(q.fu, daf)}
                  </T>
                ) : null}
                <Row style={{ marginTop: space.sm }}>
                  {(['Not yet', 'Shaky', 'Ready'] as const).map((lbl, v) => (
                    <View key={lbl} style={{ flex: 1 }}>
                      <Button
                        small
                        kind={bank[q.id]?.r === v ? (v === 2 ? 'done' : 'primary') : 'quiet'}
                        label={lbl}
                        onPress={() => {
                          setBank({ ...bank, [q.id]: { ...b, r: v as 0 | 1 | 2 } });
                          if (v === 1) addCard({ id: `pt-${q.id}`, q: fill(q.t, daf), a: b.p.filter(Boolean).join(' · ') || 'Write three points in the interview question bank.', src: 'theme', sj: 'Interview' });
                        }}
                      />
                    </View>
                  ))}
                </Row>
              </>
            ) : null}
          </Box>
        );
      })}
    </>
  );
}

function Journal({ jr, setJr }: { jr: Record<string, JEntry>; setJr: (j: Record<string, JEntry>) => void }) {
  const p = usePalette();
  const [openT, setOpenT] = useState<string | null>(null);
  return (
    <>
      <T v="h2" style={{ marginTop: space.md }}>
        Opinion journal
      </T>
      <T v="small">Hot topics the board likes. The other side first, then your view. “Not sure yet” is allowed.</T>
      {JOURNAL_TOPICS.map((t) => {
        const e = jr[t.id] ?? {};
        const op = openT === t.id;
        const set = (patch: JEntry) => setJr({ ...jr, [t.id]: { ...e, ...patch } });
        return (
          <Box key={t.id} style={{ marginTop: space.sm }}>
            <Pressable onPress={() => setOpenT(op ? null : t.id)} accessibilityRole="button" accessibilityState={{ expanded: op }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <T v="h3">{t.t}</T>
                  <T v="small">{e.mine ? `${LEAN[e.lean ?? 2]}` : 'Not written yet'}</T>
                </View>
                <T v="label" color={e.mine ? p.done : p.mute}>
                  {e.mine ? 'Written' : 'Open'}
                </T>
              </Row>
            </Pressable>
            {op ? (
              <>
                <T v="label" style={{ marginTop: space.sm }}>
                  Strongest point for the other side
                </T>
                <TextInput multiline value={e.other ?? ''} onChangeText={(other) => set({ other })} accessibilityLabel="Strongest point for the other side" style={[input(p), { minHeight: 60 }]} />
                <T v="label" style={{ marginTop: space.sm }}>
                  Where you stand
                </T>
                <Row style={{ flexWrap: 'wrap', marginTop: 4 }}>
                  {LEAN.map((x, i) => (
                    <Chip key={x} label={x} selected={e.lean === i} onPress={() => set({ lean: i, h: [...(e.h ?? []), i].slice(-6) })} />
                  ))}
                </Row>
                <T v="label" style={{ marginTop: space.sm }}>
                  Your view in one line
                </T>
                <TextInput multiline value={e.mine ?? ''} onChangeText={(mine) => set({ mine })} accessibilityLabel="Your view in one line" style={input(p)} />
                <T v="label" style={{ marginTop: space.sm }}>
                  One fact, number or source
                </T>
                <TextInput value={e.fact ?? ''} onChangeText={(fact) => set({ fact })} accessibilityLabel="One fact" style={input(p)} />
                <T v="label" style={{ marginTop: space.sm }}>
                  What would change your mind
                </T>
                <TextInput value={e.change ?? ''} onChangeText={(change) => set({ change })} accessibilityLabel="What would change your mind" style={input(p)} />
                {e.h && e.h.length > 1 ? (
                  <T v="small" style={{ marginTop: 6 }}>
                    Your view over time: {e.h.map((i) => LEAN[i]).join(' → ')}
                  </T>
                ) : null}
              </>
            ) : null}
          </Box>
        );
      })}
    </>
  );
}

function MockBoard({ opt, daf, bank, mocks, setMocks }: { opt: 'PSIR' | 'STAT'; daf: Record<string, string>; bank: Record<string, BankEntry>; mocks: { at: number; n: number; avg: number }[]; setMocks: (m: { at: number; n: number; avg: number }[]) => void }) {
  const p = usePalette();
  const [m, setM] = useState<Mock | null>(null);
  const [busy, setBusy] = useState(false);

  const finish = async (log: MockLog[]) => {
    const offline = judge(log);
    let done: Mock['done'] = { ...offline, ai: false };
    if (aiConfigured() && log.length) {
      setBusy(true);
      try {
        const fb = await interviewFeedback({ profile: DAF.flatMap((g) => g.f.map((f) => `${f.l}: ${dafValue(daf, f.id)}`)).join('; ') + `; Optional: ${opt}`, log });
        noteAiCall('interview');
        const pts = Object.fromEntries(QUALITIES.map((q) => [q.id, Math.max(1, Math.min(5, fb.qualities.find((x) => x.id === q.id)?.score ?? offline.pts[q.id]))]));
        done = { pts, notes: log.map((e, i) => ({ q: e.q, n: fb.answers[i]?.notes ?? offline.notes[i]?.n ?? [] })), strength: fb.strength, fix: fb.fix, ai: true };
      } catch {
        /* keep the offline feedback */
      }
      setBusy(false);
    }
    const avg = QUALITIES.reduce((s, q) => s + done!.pts[q.id], 0) / QUALITIES.length;
    setMocks([...mocks, { at: now(), n: log.length, avg }]);
    setM((cur) => (cur ? { ...cur, log, done } : cur));
  };

  if (!m)
    return (
      <>
        <T v="h2" style={{ marginTop: space.md }}>
          Mock board
        </T>
        <T v="small">Five members, about 25 minutes, follow-ups included. Weak seats ask first. Type what you would say; aim for 30 to 90 seconds spoken.</T>
        <Button kind="next" label="Enter the room" onPress={() => setM({ ids: pickMock(bank, daf, opt), i: 0, fu: false, log: [], draft: '' })} style={{ marginTop: space.lg }} />
        {mocks.length ? (
          <Section title={`Past mocks · ${mocks.length}`}>
            {mocks
              .slice()
              .reverse()
              .map((x) => (
                <Row key={x.at} style={{ marginTop: 6, alignItems: 'center' }}>
                  <T v="small" style={{ width: 120 }}>
                    {new Date(x.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {x.n} answers
                  </T>
                  <View style={{ flex: 1 }}>
                    <Bar value={x.avg / 5} />
                  </View>
                  <T v="h3" style={{ width: 40, textAlign: 'right' }}>
                    {x.avg.toFixed(1)}
                  </T>
                </Row>
              ))}
          </Section>
        ) : null}
      </>
    );

  if (busy) return <ActivityIndicator color={p.band} style={{ marginTop: space.xl }} />;

  if (m.done) {
    const pts = m.done.pts;
    const sorted = [...QUALITIES].sort((a, b) => pts[b.id] - pts[a.id]);
    return (
      <>
        <T v="h2" style={{ marginTop: space.md }}>
          Board feedback
        </T>
        <T v="small">{m.done.ai ? 'Read by Claude as a board member.' : 'From simple checks on your answers. With the Claude server set up, an AI board reads each answer.'}</T>
        <Box tone="done" style={{ marginTop: space.md }}>
          <T v="h3">Strength: {sorted[0].t}</T>
          <T v="body">{m.done.strength ?? 'Keep doing what you did here.'}</T>
        </Box>
        <Box tone="amber" style={{ marginTop: space.sm }}>
          <T v="h3">One fix for the next mock: {sorted.at(-1)!.t}</T>
          <T v="body">{m.done.fix ?? TIPS[sorted.at(-1)!.id]}</T>
        </Box>
        <Section title="The board’s seven qualities" hint="Out of 5">
          {QUALITIES.map((q) => (
            <Row key={q.id} style={{ marginTop: 6, alignItems: 'center' }}>
              <T v="small" style={{ width: 150 }}>
                {q.t}
              </T>
              <View style={{ flex: 1 }}>
                <Bar value={pts[q.id] / 5} color={pts[q.id] >= 3.5 ? p.done : pts[q.id] >= 2.5 ? p.band : p.sun} />
              </View>
              <T v="h3" style={{ width: 36, textAlign: 'right' }}>
                {pts[q.id].toFixed(1)}
              </T>
            </Row>
          ))}
        </Section>
        <Section title="Answer by answer">
          {m.done.notes.map((x, i) => (
            <View key={i} style={{ marginTop: space.sm }}>
              <T v="h3">{x.q}</T>
              {x.n.map((n) => (
                <T key={n} v="small">
                  · {n}
                </T>
              ))}
            </View>
          ))}
        </Section>
        <Button kind="quiet" label="Back to the board" onPress={() => setM(null)} style={{ marginTop: space.lg }} />
      </>
    );
  }

  const q = QUESTIONS.find((x) => x.id === m.ids[m.i])!;
  const seat = SEATS.find((s) => s.id === q.s)!;
  const say = m.fu ? fill(q.fu!, daf) : fill(q.t, daf);
  const answer = (a: string) => {
    const log = [...m.log, { q: say, a, fu: m.fu }];
    const fu = !m.fu && !!q.fu && Math.random() < 0.6 && a.length > 0;
    if (fu) return setM({ ...m, log, fu: true, draft: '' });
    if (m.i + 1 >= m.ids.length) return void finish(log).then(() => undefined);
    setM({ ...m, log, i: m.i + 1, fu: false, draft: '' });
  };
  return (
    <>
      <Row style={{ marginTop: space.md, justifyContent: 'space-between' }}>
        <T v="h2">In the room</T>
        <T v="small">
          Question {m.i + 1} of {m.ids.length}
        </T>
      </Row>
      <Box tone="soft" style={{ marginTop: space.sm }}>
        <T v="label">
          {seat.who} · {seat.area}
          {m.fu ? ' · follow-up' : ''}
        </T>
        <T v="h3">{say}</T>
      </Box>
      <TextInput multiline value={m.draft} onChangeText={(draft) => setM({ ...m, draft })} placeholder="What you would say, about 60 to 150 words." placeholderTextColor={p.mute} accessibilityLabel="Your answer" style={[input(p), { minHeight: 120, textAlignVertical: 'top' }]} />
      <Row style={{ marginTop: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button kind="quiet" label="“I don’t know, sir”" onPress={() => answer('I don’t know, sir.')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Answer" disabled={!m.draft.trim()} onPress={() => answer(m.draft.trim())} />
        </View>
      </Row>
      <Button kind="quiet" small label="End the interview now" onPress={() => finish(m.log)} style={{ marginTop: space.sm }} />
    </>
  );
}

const input = (p: ReturnType<typeof usePalette>) => ({ borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.sm, marginTop: 4, fontFamily: fonts.body, fontSize: 15, color: p.ink });

