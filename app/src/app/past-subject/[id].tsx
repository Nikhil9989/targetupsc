/**
 * One subject's past questions: how many each year, which topics they come from, then the questions.
 * The breakup comes first so he sees where marks sit before he reads (advance organiser); one year or one
 * topic at a time keeps the list short (chunking).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { QRow } from '@/app/pyq';
import { Bar, Button, Chip, Row, Screen, Section, T } from '@/components/ui';
import { PAPER_NAMES } from '@/content/pyq';
import { breakup, inSubject, subject, topicCounts, type Stage } from '@/content/pyq-subjects';
import { topic } from '@/content/syllabus';
import { SUBJECT_SET, triedIn } from '@/core/subject-quiz';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

const TOPICS = 5;
const PAGE = 20;
const BAR_H = 72;

export default function PastSubject() {
  const p = usePalette();
  const { id, stage: want, year: wantYear } = useLocalSearchParams<{ id: string; stage?: string; year?: string }>();
  const s = subject(String(id));
  const stages = useMemo(() => (['prelims', 'mains'] as Stage[]).filter((x) => inSubject(String(id), x).length), [id]);
  const [stagePick, setStage] = useState<Stage | null>(null);
  const stage = stagePick ?? stages.find((x) => x === want) ?? stages[0];
  const hits = useMemo(() => (stage ? inSubject(String(id), stage) : []), [id, stage]);
  const [filter, setFilter] = useState<{ year?: number; topic?: string }>(wantYear ? { year: Number(wantYear) } : {});
  const [allTopics, setAllTopics] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);

  if (!s || !stage) {
    return (
      <Screen back="Past papers" title={s?.name ?? 'Subject'}>
        <T v="body" style={{ marginTop: space.xl }}>
          No past questions here yet.
        </T>
      </Screen>
    );
  }

  const pick = (f: { year?: number; topic?: string }) => {
    setFilter(f);
    setShown(PAGE);
    setOpen(null);
  };
  const years = breakup(stage).years;
  const perYear = years.map((y) => hits.filter((h) => h.paper.year === y).length);
  const top = Math.max(1, ...perYear);
  const topics = topicCounts(hits);
  // With a year or a topic picked, the topic list steps aside so its questions sit right below.
  const topicRows = filter.topic ? topics.filter((t) => t.id === filter.topic) : allTopics ? topics : topics.slice(0, TOPICS);
  const list = hits.filter((h) => (filter.year == null || h.paper.year === filter.year) && (!filter.topic || h.q.t?.[0] === filter.topic));
  const { tried, of } = triedIn(s.id);
  const what = filter.year ? `Questions from ${filter.year}` : filter.topic ? 'Questions on this topic' : 'All questions';

  return (
    <Screen back="Past papers" title={s.name}>
      <T v="h1" style={{ marginTop: space.lg }}>
        {hits.length} questions
      </T>
      <T v="small">
        {stage === 'prelims' ? 'Prelims GS I' : 'Mains'}, {years[0]} to {years[years.length - 1]}
      </T>
      {stages.length > 1 ? (
        <Row style={{ marginTop: space.md }}>
          {stages.map((x) => (
            <Chip key={x} label={x === 'prelims' ? 'Prelims' : 'Mains'} selected={x === stage} onPress={() => (setStage(x), pick({}))} />
          ))}
        </Row>
      ) : null}

      {stage === 'prelims' && of ? (
        <View style={{ marginTop: space.lg }}>
          <Button label={`Practise ${Math.min(SUBJECT_SET, of)} questions`} onPress={() => router.push({ pathname: '/quiz', params: { subject: s.id } })} />
          <T v="small" style={{ marginTop: space.sm, marginBottom: 6 }}>
            {tried ? `${tried} of ${of} tried. New ones come first.` : `None of the ${of} tried yet.`}
          </T>
          <Bar value={tried / of} />
        </View>
      ) : null}

      <Section title="Asked each year" hint="Tap a year to see only its questions.">
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {years.map((y, i) => {
            const on = filter.year === y;
            return (
              <Pressable
                key={y}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${y}: ${perYear[i]} questions`}
                onPress={() => pick(on ? {} : { year: y })}
                style={{ flex: 1, alignItems: 'center' }}>
                <View style={{ height: BAR_H + 20, width: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
                  <T v="label" color={p.ink}>
                    {perYear[i]}
                  </T>
                  <View style={{ width: '78%', maxWidth: 24, height: Math.max(2, (perYear[i] / top) * BAR_H), backgroundColor: p.gs, opacity: filter.year && !on ? 0.35 : 1, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
                </View>
                <T v="label" color={on ? p.band : undefined} style={{ marginTop: 4, ...(on ? { textDecorationLine: 'underline' as const } : null) }}>
                  ’{String(y).slice(2)}
                </T>
              </Pressable>
            );
          })}
        </View>
      </Section>

      {filter.year ? null : (
        <Section title={filter.topic ? 'Topic' : 'Topics asked most'} hint={filter.topic ? undefined : 'Tap a topic to see only its questions.'}>
          {topicRows.map((t) => {
            const on = filter.topic === t.id;
            return (
              <Pressable
                key={t.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => pick(on ? {} : { topic: t.id })}
                style={{ paddingVertical: space.sm, paddingHorizontal: space.sm, marginHorizontal: -space.sm, borderRadius: radius.sm, backgroundColor: on ? p.soft : 'transparent' }}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                  <T v="body" style={{ flex: 1, ...(on ? { fontFamily: fonts.bodyBold } : null) }}>
                    {topic(t.id)?.title ?? t.id}
                  </T>
                  <T v="h3">{t.n}</T>
                </Row>
                <Bar value={t.n / topics[0].n} color={p.gs} height={6} />
              </Pressable>
            );
          })}
          {topics.length > TOPICS && !filter.topic ? (
            <Button small kind="quiet" label={allTopics ? 'Show fewer' : `Show all ${topics.length} topics`} onPress={() => setAllTopics(!allTopics)} style={{ marginTop: space.sm, alignSelf: 'flex-start' }} />
          ) : null}
        </Section>
      )}

      <Section title={what} hint={stage === 'mains' ? 'Tap one to write it.' : 'Tap one to answer it.'} right={filter.year || filter.topic ? <Button small kind="quiet" label="Show all" onPress={() => pick({})} /> : undefined}>
        {!list.length ? <T v="body">None that year.</T> : null}
        {list.slice(0, shown).map(({ paper, q }) => (
          <QRow
            key={q.id}
            paper={paper}
            q={q}
            from={stage === 'prelims' ? String(paper.year) : `${paper.year} ${PAPER_NAMES[paper.paper] ?? paper.paper}`}
            open={open === q.id}
            onToggle={() => setOpen(open === q.id ? null : q.id)}
          />
        ))}
        {list.length > shown ? <Button kind="quiet" label={`Show ${Math.min(PAGE, list.length - shown)} more`} onPress={() => setShown(shown + PAGE)} style={{ marginTop: space.md }} /> : null}
      </Section>
    </Screen>
  );
}
