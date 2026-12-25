/**
 * Past papers: every real UPSC question in the bank, by subject or by year and paper.
 * By subject opens first: one table shows what each subject gets every year, so effort follows marks
 * (salience, preattentive tint). Subjects are ordered by how much they are asked.
 * One question open at a time (progressive disclosure); Prelims asks for a pick before revealing the answer
 * (retrieval before feedback); each answer says whose it is, so trust is earned, not assumed.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Box, Button, Chip, Row, Screen, Section, T } from '@/components/ui';
import { allPapers, answerSource, asQuizQuestion, isRoman, NUMERALS, PAPER_NAMES, paperLabel, stats, type PyqPaper, type PyqQ } from '@/content/pyq';
import { breakup, type Stage } from '@/content/pyq-subjects';
import { topic } from '@/content/syllabus';
import { addMiss, MISS_NOTE, type MissAdded } from '@/core/misses';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

const LET = ['a', 'b', 'c', 'd'];
const NAME_W = 92;

export default function Pyq() {
  const p = usePalette();
  const papers = allPapers();
  const st = stats();
  const [view, setView] = useState<'subject' | 'year'>('subject');
  const [stage, setStage] = useState<Stage>('prelims');
  const years = useMemo(() => [...new Set(papers.filter((x) => x.stage === stage).map((x) => x.year))].sort((a, b) => b - a), [papers, stage]);
  const [year, setYear] = useState<number | null>(null);
  const y = year && years.includes(year) ? year : years[0];
  const inYear = papers.filter((x) => x.stage === stage && x.year === y);
  const [paperId, setPaperId] = useState<string | null>(null);
  const paper = inYear.find((x) => x.id === paperId) ?? inYear[0];

  if (!papers.length) {
    return (
      <Screen back="Practice" title="Past papers">
        <Box tone="soft" style={{ marginTop: space.lg }}>
          <T v="h3">The past-paper bank is being built</T>
          <T v="body" style={{ marginTop: 4 }}>
            Real Prelims and Mains papers from upsc.gov.in are being read in, question by question. Until then, Quiz has a starter set of past questions.
          </T>
        </Box>
      </Screen>
    );
  }

  return (
    <Screen back="Practice" title="Past papers">
      <T v="small" style={{ marginTop: space.md }}>
        {st.prelimsQuestions.toLocaleString('en-IN')} Prelims and {st.mainsQuestions.toLocaleString('en-IN')} Mains questions from UPSC’s own papers
      </T>
      <Row style={{ marginTop: space.md }}>
        <Button small kind={view === 'subject' ? 'primary' : 'quiet'} label="By subject" onPress={() => setView('subject')} />
        <Button small kind={view === 'year' ? 'primary' : 'quiet'} label="By year" onPress={() => setView('year')} />
      </Row>
      <Row style={{ marginTop: space.md }}>
        <Chip label="Prelims" selected={stage === 'prelims'} onPress={() => (setStage('prelims'), setPaperId(null))} />
        <Chip label="Mains" selected={stage === 'mains'} onPress={() => (setStage('mains'), setPaperId(null))} />
      </Row>
      {view === 'subject' ? <SubjectTable key={stage} stage={stage} /> : null}
      {view === 'year' ? (
        <>
          <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
            {years.map((yy) => (
              <Chip key={yy} label={String(yy)} selected={yy === y} onPress={() => (setYear(yy), setPaperId(null))} />
            ))}
          </Row>
          {stage === 'mains' ? (
            <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
              {inYear.map((x) => (
                <Chip key={x.id} label={PAPER_NAMES[x.paper] ?? x.paper} selected={x.id === paper?.id} onPress={() => setPaperId(x.id)} />
              ))}
            </Row>
          ) : null}
          {paper ? <PaperView key={paper.id} paper={paper} /> : null}
        </>
      ) : null}
      <T v="small" style={{ marginTop: space.lg, color: p.mute }}>
        Text is transcribed from UPSC’s scans. Anything marked ⚑ didn’t match a second reading; tap it to open the original.
      </T>
    </Screen>
  );
}

/** Subject by year, a number in every cell; the tint only repeats the number (one hue, light to dark). */
function SubjectTable({ stage }: { stage: Stage }) {
  const p = usePalette();
  const b = useMemo(() => breakup(stage), [stage]);
  const missing = b.years.length ? Array.from({ length: b.years[b.years.length - 1] - b.years[0] }, (_, i) => b.years[0] + i).filter((y) => !b.years.includes(y)) : [];
  const years = b.years.map((y) => `’${String(y).slice(2)}`);
  return (
    <Section title="Questions by subject and year" hint="Most asked first. Tap a subject for its topics and questions.">
      <Row gap={2}>
        <View style={{ width: NAME_W }} />
        {years.map((y) => (
          <T key={y} v="label" style={{ flex: 1, textAlign: 'center', fontSize: 12 }}>
            {y}
          </T>
        ))}
      </Row>
      {b.rows.map((r) => (
        <Pressable
          key={r.subject.id}
          accessibilityRole="button"
          accessibilityLabel={`${r.subject.name}, ${r.total} questions`}
          onPress={() => router.push({ pathname: '/past-subject/[id]', params: { id: r.subject.id, stage } })}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'stretch', gap: 2, marginTop: 2, minHeight: 44, opacity: pressed ? 0.7 : 1 })}>
          <View style={{ width: NAME_W, justifyContent: 'center', paddingRight: 4 }}>
            <T v="label" color={p.band} style={{ fontSize: 14, lineHeight: 17 }}>
              {r.subject.name}
            </T>
            <T v="label" style={{ fontFamily: fonts.body, lineHeight: 16 }}>
              {r.total}
            </T>
          </View>
          {r.byYear.map((n, k) => {
            const share = Math.min(1, n / b.max);
            return (
              <View key={years[k]} style={{ flex: 1, justifyContent: 'center', borderRadius: radius.sm, overflow: 'hidden', backgroundColor: p.soft }}>
                <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: p.gs, opacity: n ? 0.08 + 0.42 * share : 0 }} />
                <T v="label" color={n ? p.ink : p.mute} style={{ textAlign: 'center', fontVariant: ['tabular-nums'] }}>
                  {n || '–'}
                </T>
              </View>
            );
          })}
        </Pressable>
      ))}
      {missing.length ? (
        <T v="small" style={{ marginTop: space.md }}>
          {missing.join(', ')} is not here: UPSC has taken that paper off its website.
        </T>
      ) : null}
    </Section>
  );
}

function PaperView({ paper }: { paper: PyqPaper }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Section title={paperLabel(paper)} hint={`${paper.questions.length} questions, ${paper.stage === 'prelims' ? (paper.answers === 'official' ? 'answers from UPSC’s key' : 'answers worked out by Claude, not yet checked against UPSC’s key') : 'tap one to write it'}`}>
      {paper.questions.map((q) => (
        <QRow key={q.id} paper={paper} q={q} open={open === q.id} onToggle={() => setOpen(open === q.id ? null : q.id)} />
      ))}
    </Section>
  );
}

/** A closed row for “Consider the following statements:” shows the first statement, or every row would read the same. */
const preview = (q: PyqQ) => (q.st?.length && q.q.length < 60 && q.q.endsWith(':') ? `${q.q} ${q.st[0]}` : q.q);

/** One question. `from` names its paper when the list mixes papers. */
export function QRow({ paper, q, from, open, onToggle }: { paper: PyqPaper; q: PyqQ; from?: string; open: boolean; onToggle: () => void }) {
  const p = usePalette();
  const [pick, setPick] = useState<number | null>(null);
  const roman = isRoman(q);
  const [miss, setMiss] = useState<MissAdded | null>(null);
  const choose = (k: number) => {
    setPick(k);
    const quizQ = asQuizQuestion(paper, q);
    if (quizQ && k !== quizQ.a) setMiss(addMiss(quizQ, `Past paper, PYQ ${paper.year}`));
  };
  const num = `${from ? `${from}, ` : ''}Q${q.n}${q.part ? ` (${q.part})` : ''}`;
  return (
    <View style={{ borderBottomWidth: 1, borderColor: p.line, paddingVertical: space.sm }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${num}: ${q.q.slice(0, 80)}`} onPress={onToggle}>
        <T v="label">
          {num}
          {q.marks ? `, ${q.marks} marks` : ''}
          {q.check ? ', ⚑' : ''}
        </T>
        <T v="body" numberOfLines={open ? undefined : 2}>
          {open ? q.q : preview(q)}
        </T>
      </Pressable>
      {open ? (
        <View style={{ marginTop: space.sm }}>
          {q.st?.map((s, k) => (
            <T key={k} v="body" style={{ marginTop: 4 }}>
              {roman ? NUMERALS[k] : k + 1}. {s}
            </T>
          ))}
          {q.tail ? (
            <T v="body" style={{ marginTop: 6 }}>
              {q.tail}
            </T>
          ) : null}
          {paper.stage === 'prelims' && q.o?.length ? (
            <View style={{ marginTop: space.sm }}>
              {q.o.map((o, k) => {
                const shown = pick != null;
                const right = q.a === k;
                return (
                  <Pressable key={k} accessibilityRole="button" accessibilityLabel={`Option ${LET[k]}`} disabled={shown} onPress={() => choose(k)}>
                    <Box tone={shown && right ? 'done' : shown && pick === k ? 'amber' : 'soft'} style={{ marginTop: 6, padding: space.sm }}>
                      <T v="body">
                        ({LET[k]}) {o}
                      </T>
                    </Box>
                  </Pressable>
                );
              })}
              {pick != null ? (
                <>
                  <T v="h3" style={{ marginTop: space.sm }}>
                    {q.ans?.dropped ? 'Not marked in the exam' : q.a == null ? 'No answer on record' : pick === q.a ? 'Right' : `Answer: (${LET[q.a]})`}
                  </T>
                  {q.x ? <T v="body">{q.x}</T> : null}
                  <T v="small" style={{ marginTop: 4 }}>
                    {answerSource(q)}
                  </T>
                  {miss ? (
                    <T v="small" style={{ marginTop: 4 }}>
                      {MISS_NOTE[miss]}
                    </T>
                  ) : null}
                </>
              ) : (
                <T v="small" style={{ marginTop: 6 }}>
                  Pick one before you see the answer.
                </T>
              )}
            </View>
          ) : null}
          {paper.stage === 'mains' ? (
            <>
              {q.gist ? (
                <T v="small" style={{ marginTop: 4 }}>
                  {q.directive ? `${q.directive}: ` : ''}
                  {q.gist}
                </T>
              ) : null}
              <Row style={{ marginTop: space.sm, flexWrap: 'wrap' }}>
                <Button small label="Write this answer" onPress={() => router.push({ pathname: '/answer', params: { q: q.id } })} />
              </Row>
            </>
          ) : null}
          {q.t?.length ? (
            <Row style={{ flexWrap: 'wrap', marginTop: space.sm }}>
              {q.t.map((t) => (
                <Chip key={t} label={topic(t)?.title ?? t} onPress={() => router.push({ pathname: '/topic/[id]', params: { id: t } })} />
              ))}
            </Row>
          ) : null}
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(paper.source.url)}>
            <T v="small" color={p.band} style={{ marginTop: 6 }}>
              {q.check ? '⚑ This one didn’t match a second reading. ' : ''}Open UPSC’s paper (page {q.pages.join(', ')})
            </T>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
