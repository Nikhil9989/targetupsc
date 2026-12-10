import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { aiConfigured } from '@/ai/client';
import { writeLesson } from '@/content/lesson-writer';
import { ncertChapter } from '@/content/syllabus';

import { Box, Button, LinkRow, Row, Screen, Section, T, Why } from '@/components/ui';
import { dayReady, readyLine, type DayReady } from '@/core/prepare';
import { fmt, now } from '@/core/time';
import { getSync, syncStudio } from '@/content/studio';
import { useKV } from '@/data/kv';
import { fonts, space, usePalette } from '@/theme/tokens';

const LESSON_TEXT: Record<NonNullable<DayReady['lesson']>, string> = {
  studio: 'Lesson written from your material',
  written: 'Hand-written lesson',
  outline: 'Outline only, no lesson yet',
};

/**
 * Prepare tomorrow: the evening block of the daily material loop. Shows tomorrow's theme, which topics already
 * have material from Studio and which are gaps, the three steps in Studio, and a sync button. Psychology: one
 * concrete next action (implementation intention), progress shown as topics covered (goal gradient), and gaps
 * framed as "not yet" rather than as failures.
 */
export default function Prepare() {
  const p = usePalette();
  const [packsKV] = useKV('tmb-packs', {});
  const [lessonsKV] = useKV('tmb-lessons', {});
  const [writtenKV] = useKV('lesson-written', {});
  const [writing, setWriting] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => dayReady(i + 1, now())), [packsKV, lessonsKV, writtenKV]); // eslint-disable-line react-hooks/exhaustive-deps
  const d = days[0];
  const linked = !!getSync().link;
  const covered = d.topics.length - d.gaps;
  const title = d.t.kind === 'sweep' ? 'Sunday gap sweep' : d.t.anchor.title;

  const sync = async () => {
    setBusy(true);
    setMsg('');
    try {
      const r = await syncStudio();
      setMsg(r.got ? `Synced: ${r.got} new or updated from Studio.` : 'Synced. Nothing new in Studio yet.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };

  const ai = aiConfigured();
  const outlines = days.filter((x) => x.lesson === 'outline');
  const writeWeek = async () => {
    const ids = [...new Set(outlines.map((x) => x.t.anchor.id))];
    let ok = 0;
    for (const [k, id] of ids.entries()) {
      setWriting(`Writing ${k + 1} of ${ids.length} on your PC…`);
      if ((await writeLesson(id)).ok) ok++;
    }
    setWriting(`${ok} of ${ids.length} lessons written.`);
  };
  const next = !linked
    ? d.lesson === 'outline'
      ? ai
        ? 'Have Claude write tomorrow’s lesson below, then look over the question and chapters.'
        : 'Look over tomorrow’s question and NCERT chapters below.'
      : 'Lesson ready. Look over tomorrow’s question and chapters, then revise.'
    : d.gaps
      ? `Find material for ${d.topics.find((x) => !x.sections)!.title.split(':')[0]}.`
      : d.lesson === 'outline'
        ? 'In Studio, press “Write the lesson from my material”, then sync.'
        : 'Done for tonight. Revise, then sleep on time.';

  return (
    <Screen title="Prepare tomorrow" back="Today">
      <T v="label">Tomorrow, {fmt(Date.parse(d.iso + 'T00:00:00+05:30'), { weekday: 'long', day: 'numeric', month: 'short' })}</T>
      <T v="h1">{title}</T>
      {d.t.kind !== 'sweep' ? <T v="small">{d.t.anchor.question}</T> : null}

      <Box tone={d.ready ? 'done' : 'soft'} style={{ marginTop: space.md }}>
        <T v="h3">{readyLine(d)}</T>
        <T v="small" style={{ marginTop: 4 }}>
          {covered} of {d.topics.length} topics have material{d.lesson ? `, ${LESSON_TEXT[d.lesson]}` : ''}
        </T>
        <View style={{ flexDirection: 'row', marginTop: space.sm, height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: p.line }}>
          <View style={{ flex: covered, backgroundColor: p.done }} />
          <View style={{ flex: d.gaps }} />
        </View>
        <T v="body" style={{ marginTop: space.sm }}>
          Next: {next}
        </T>
      </Box>

      {d.t.kind !== 'sweep' ? (
        <Section title="Look at tomorrow" hint="Five minutes now makes tomorrow start faster: you know the question and where to read.">
          <Box tone="soft">
            <T v="label">Tomorrow’s question</T>
            <T v="h3" style={{ marginTop: 2 }}>
              {d.t.anchor.question}
            </T>
          </Box>
          <T v="label" style={{ marginTop: space.md }}>
            NCERT chapters
          </T>
          {d.t.anchor.ncert_daily.slice(0, 3).map((ref) => {
            const n = ncertChapter(ref);
            return (
              <View key={ref} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: p.line }}>
                <T v="body">{n.chapter}</T>
                <T v="small">
                  {n.label}
                </T>
                {n.url ? (
                  <Pressable accessibilityRole="link" onPress={() => Linking.openURL(n.url!)}>
                    <T v="small" color={p.band} style={{ fontFamily: fonts.bodyBold }}>
                      Open the book on ncert.nic.in
                    </T>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
          {ai && outlines.length ? (
            <View style={{ marginTop: space.md }}>
              <Row>
                {d.lesson === 'outline' ? (
                  <Button
                    label={writing ? 'Writing…' : 'Write tomorrow’s lesson'}
                    disabled={!!writing && !/written\.$/.test(writing)}
                    onPress={async () => {
                      setWriting('Claude is writing it on your PC, a few minutes…');
                      const r = await writeLesson(d.t.anchor.id);
                      setWriting(r.ok ? 'Tomorrow’s lesson written.' : `Not written: ${r.problems[0]}`);
                    }}
                  />
                ) : null}
                <Button kind="ghost" label={`Write the week’s ${outlines.length}`} disabled={!!writing && !/written\.$/.test(writing)} onPress={writeWeek} />
              </Row>
              {writing ? (
                <T v="small" style={{ marginTop: space.sm }}>
                  {writing}
                </T>
              ) : null}
            </View>
          ) : null}
        </Section>
      ) : null}

      <Section title="Topics" hint="Each topic with the sections that cover it. Not yet means nothing synced covers it so far.">
        {d.topics.map((x) => (
          <LinkRow
            key={x.id}
            label={x.title}
            hint={x.sections ? `${x.sections} section${x.sections === 1 ? '' : 's'} from your material` : `Not yet${x.ncert.length ? `, start with NCERT: ${x.ncert.join('; ')}` : ''}`}
            right={x.sections ? '✓' : undefined}
            href={{ pathname: '/topic/[id]', params: { id: x.id } }}
          />
        ))}
      </Section>

      <Section title={linked ? 'In Studio, on the computer' : 'With Studio on the PC (optional)'} hint={linked ? 'About 30 minutes, alongside your evening revision.' : 'Studio turns your own classes and PDFs into the lesson. See Settings, How to connect your PC.'}>
        <Box>
          <T v="body">1. Open 🌙 Prepare tomorrow. It shows the same topics.</T>
          <T v="body" style={{ marginTop: 6 }}>2. For each gap, record a class or video, or import a PDF or chapter photos.</T>
          <T v="body" style={{ marginTop: 6 }}>3. Press “Write the lesson from my material”. Claude writes tomorrow’s lesson from it.</T>
          <T v="body" style={{ marginTop: 6 }}>4. Sync here. Learn opens on that lesson tomorrow.</T>
        </Box>
        <Row style={{ marginTop: space.md }}>
          {linked ? <Button label={busy ? 'Syncing…' : 'Sync now'} disabled={busy} onPress={sync} /> : <Button label="Pair Studio in Settings" onPress={() => router.push('/settings')} />}
          {d.t.kind !== 'sweep' ? <Button kind="ghost" label="Preview the lesson" onPress={() => router.push({ pathname: '/learn', params: { anchor: d.t.anchor.id } })} /> : null}
        </Row>
        {msg ? (
          <T v="small" style={{ marginTop: space.sm }}>
            {msg}
          </T>
        ) : null}
      </Section>

      <Section title="The week ahead" hint="Material you add early is ready when the day comes.">
        {days.slice(1).map((x) => (
          <LinkRow
            key={x.iso}
            label={`${fmt(Date.parse(x.iso + 'T00:00:00+05:30'), { weekday: 'short', day: 'numeric', month: 'short' })}, ${x.t.kind === 'sweep' ? 'Gap sweep' : x.t.anchor.title}`}
            hint={`${x.topics.length - x.gaps} of ${x.topics.length} topics have material${x.lesson ? `, ${LESSON_TEXT[x.lesson].toLowerCase()}` : ''}`}
            right={x.ready ? '✓' : undefined}
            onPress={x.t.kind === 'sweep' ? undefined : () => router.push({ pathname: '/learn', params: { anchor: x.t.anchor.id } })}
          />
        ))}
      </Section>

      <Why
        items={[
          ['Why the evening?', 'Material gathered the night before means tomorrow starts with learning, not searching. Deciding what to read now saves willpower for the morning.'],
          ['Why from your own material?', 'A lesson built from the class you sat through links new ideas to memories you already have, so it sticks faster.'],
          ['Gaps are normal', 'Not every topic needs a class. The outline and NCERT carry a topic until you find something better.'],
        ]}
      />
    </Screen>
  );
}
