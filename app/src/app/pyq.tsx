/**
 * Past papers: every real UPSC question in the bank, by stage, year and paper.
 * One question open at a time (progressive disclosure); Prelims asks for a pick before revealing the answer
 * (retrieval before feedback); each answer says whose it is, so trust is earned, not assumed.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Box, Button, Chip, Row, Screen, Section, T } from '@/components/ui';
import { allPapers, answerSource, asQuizQuestion, PAPER_NAMES, paperLabel, stats, type PyqPaper, type PyqQ } from '@/content/pyq';
import { topic } from '@/content/syllabus';
import { addMiss, MISS_NOTE, type MissAdded } from '@/core/misses';
import { space, usePalette } from '@/theme/tokens';

const LET = ['a', 'b', 'c', 'd'];

export default function Pyq() {
  const p = usePalette();
  const papers = allPapers();
  const st = stats();
  const [stage, setStage] = useState<'prelims' | 'mains'>('prelims');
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
        {st.prelimsQuestions} Prelims questions ({st.official} with UPSC’s key), {st.mainsQuestions} Mains questions, from UPSC’s own papers
      </T>
      <Row style={{ marginTop: space.md }}>
        <Chip label="Prelims" selected={stage === 'prelims'} onPress={() => (setStage('prelims'), setPaperId(null))} />
        <Chip label="Mains" selected={stage === 'mains'} onPress={() => (setStage('mains'), setPaperId(null))} />
      </Row>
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
      <T v="small" style={{ marginTop: space.lg, color: p.mute }}>
        Text is transcribed from UPSC’s scans. Anything marked ⚑ didn’t match a second reading; tap it to open the original.
      </T>
    </Screen>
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

function QRow({ paper, q, open, onToggle }: { paper: PyqPaper; q: PyqQ; open: boolean; onToggle: () => void }) {
  const p = usePalette();
  const [pick, setPick] = useState<number | null>(null);
  const [miss, setMiss] = useState<MissAdded | null>(null);
  const choose = (k: number) => {
    setPick(k);
    const quizQ = asQuizQuestion(paper, q);
    if (quizQ && k !== quizQ.a) setMiss(addMiss(quizQ, `Past paper, PYQ ${paper.year}`));
  };
  const num = `Q${q.n}${q.part ? ` (${q.part})` : ''}`;
  return (
    <View style={{ borderBottomWidth: 1, borderColor: p.line, paddingVertical: space.sm }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${num}: ${q.q.slice(0, 80)}`} onPress={onToggle}>
        <T v="label">
          {num}
          {q.marks ? `, ${q.marks} marks` : ''}
          {q.check ? ', ⚑' : ''}
        </T>
        <T v="body" numberOfLines={open ? undefined : 2}>
          {q.q}
        </T>
      </Pressable>
      {open ? (
        <View style={{ marginTop: space.sm }}>
          {q.st?.map((s, k) => (
            <T key={k} v="body" style={{ marginTop: 4 }}>
              {k + 1}. {s}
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
                    {q.a == null ? 'No answer on record' : pick === q.a ? 'Right' : `Answer: (${LET[q.a]})`}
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
