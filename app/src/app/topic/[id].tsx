import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { TeacherAdds } from '@/components/teacher-adds';
import { Box, Button, Chip, LinkRow, Row, Screen, Section, T } from '@/components/ui';
import { ENRICH_KEY, teacherPoints, type EnrichPack } from '@/content/enrich';
import { getCov, markDepth, markLinked } from '@/core/coverage';
import { sectionsForTopic } from '@/content/packs';
import { byTopic, paperLabel } from '@/content/pyq';
import { notesForTopic } from '@/content/reading';
import { anchor, linkedTopics, ncertChapter, paper, paperShort, RINGS, topic, treePlace } from '@/content/syllabus';
import { useKV } from '@/data/kv';
import { unitsForTopic } from '@/content/books';
import { TopicTreeView } from '@/components/topic-tree';
import { Boards } from '@/components/board';
import { diagramsForTopic, LESSONS_KEY } from '@/content/lesson-packs';
import { radarAll } from '@/core/radar';
import { fonts, paperColor, radius, space, usePalette } from '@/theme/tokens';

const PYQ = { H: 'Asked most years', M: 'Asked every few years', L: 'Rare' };

/** One hub per syllabus topic: what to read at each ring, where it links, and your lectures on it. */
export default function TopicPage() {
  const p = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = topic(String(id));
  const [cov] = useKV('syl-cov', getCov());
  useKV('tmb-packs', {});
  useKV('news-notes', {});
  const [enrich] = useKV<Record<string, EnrichPack>>(ENRICH_KEY, {});
  useKV('tmb-trees', {});
  useKV(LESSONS_KEY, {});
  const [notes, setNotes] = useKV<Record<string, string>>('lib-notes', {});
  if (!t) {
    return (
      <Screen back="Back" title="Topic">
        <T v="body" style={{ marginTop: space.xl }}>
          No topic with ID {id}.
        </T>
      </Screen>
    );
  }
  const c = cov[t.id];
  const lectures = sectionsForTopic(t.id);
  const boards = diagramsForTopic(t.id);
  const reading = notesForTopic(t.id);
  const pc = paperColor(p, t.paper);
  const place = treePlace(t.id);
  const linked = linkedTopics(t.id);
  const rad = radarAll().get(t.id)!;
  return (
    <Screen back="Back" title={t.id}>
      {place ? <Breadcrumb paperId={t.paper} section={t.section} heading={place.section?.heading ?? t.section} n={place.index + 1} of={place.siblings.length} /> : null}
      <Row style={{ marginTop: space.lg, flexWrap: 'wrap' }}>
        <Chip label={paperShort(t.paper)} color={pc} selected />
        <Chip label={`PYQ: ${PYQ[t.pyq]}`} color={t.pyq === 'H' ? p.sun : p.mute} />
        {t.depth ? <Chip label="Needs a depth slot" color={p.band} /> : null}
        <Chip label={rad.state === 'covered' ? 'Sources: covered' : rad.state === 'thin' ? 'Sources: thin' : 'No source yet'} color={rad.state === 'covered' ? p.done : rad.state === 'thin' ? p.amber : p.mute} onPress={() => router.push('/radar')} />
      </Row>
      <T v="h1" style={{ marginTop: space.sm }}>
        {t.title}
      </T>
      <T v="small">{paper(t.paper)?.name}</T>

      <Box tone={c?.d ? 'done' : 'soft'} style={{ marginTop: space.lg }}>
        <T v="label">{c?.d ? 'Studied in depth' : c?.l ? 'Linked by a theme' : 'Not reached yet'}</T>
        <Row style={{ marginTop: space.sm }}>
          {!c?.l ? <Button small kind="ghost" label="Mark linked" onPress={() => markLinked([t.id])} /> : null}
          {!c?.d ? <Button small label="Mark studied in depth" onPress={() => markDepth(t.id)} /> : null}
        </Row>
      </Box>

      <Row style={{ marginTop: space.lg, flexWrap: 'wrap' }}>
        <Button small kind="next" label="Talk it through" onPress={() => router.push({ pathname: '/tutor', params: { topic: t.id, from: 'topic' } })} />
        {t.anchors[0] ? <Button small kind="ghost" label="Learn its theme" onPress={() => router.push({ pathname: '/theme', params: { anchor: t.anchors[0] } })} /> : null}
      </Row>

      <PastQuestions id={t.id} />

      <Section
        title="One tree from all your sources"
        hint={rad.tree ? 'Every lecture, video, book and article on this topic, merged. Revise this once instead of each source.' : undefined}>
        {rad.tree ? (
          <TopicTreeView tree={rad.tree} />
        ) : (
          <T v="small">
            {rad.sources.length > 0
              ? `${rad.sources.length} source${rad.sources.length === 1 ? '' : 's'} so far (${rad.sources.map((s) => s.title).slice(0, 3).join('; ')}). Studio merges them into one tree; it arrives with the next sync.`
              : 'No lecture, video, PDF or article has covered this topic yet. Start with the NCERT chapters below, or add a class in Studio.'}
          </T>
        )}
        {rad.state !== 'covered' && rad.sources.length ? (
          <Box tone="amber" style={{ marginTop: space.sm }}>
            <T v="label" color={p.amber}>
              Thin so far
            </T>
            <T v="small">{rad.reasons.join('. ')}. It is on the gap radar for a Sunday sweep.</T>
          </Box>
        ) : null}
      </Section>

      <Section title="Your notes" hint="In your own words. Saved on this phone, searchable in the Library.">
        <TextInput
          multiline
          value={notes[t.id] ?? ''}
          onChangeText={(v) => setNotes({ ...notes, [t.id]: v })}
          placeholder="What matters here, in your words"
          placeholderTextColor={p.mute}
          style={{ minHeight: 100, borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink, textAlignVertical: 'top' }}
        />
      </Section>

      <Section title="Four rings" hint="Each pass goes one ring deeper. A ring opens at 70% of the one inside.">
        {RINGS.map((r) => (
          <View key={r.ring} style={{ marginBottom: space.md }}>
            <T v="h3" color={r.ring === t.entry_ring ? p.band : p.ink}>
              {r.ring}. {r.name}
              {r.ring === t.entry_ring ? ', start here' : ''}
            </T>
            {(t.rings[String(r.ring)] ?? []).map((s) => (
              <T key={s} v="small">
                • {s}
              </T>
            ))}
            <T v="small" style={{ fontSize: 12.5, fontStyle: 'italic' }}>
              Done when: {r.done_when}
            </T>
          </View>
        ))}
      </Section>

      {t.ncert.length ? (
        <Section title="NCERT chapters">
          {t.ncert.map((ref) => {
            const n = ncertChapter(ref);
            return (
              <T key={ref} v="body" style={{ marginBottom: 4 }}>
                {n.chapter}
                <T v="small">, {n.label}</T>
              </T>
            );
          })}
        </Section>
      ) : null}

      {unitsForTopic(t.id).length ? (
        <Section title="Taught from the book" hint="Units that teach this topic from zero: learn, see it, go deeper, test yourself.">
          {unitsForTopic(t.id).map((u) => (
            <LinkRow key={u.id} label={u.title} hint={`Book pages ${u.pages} · ${u.cards.length} cards, ${u.mcqs.length} questions`} onPress={() => router.push(`/unit/${u.id}`)} />
          ))}
        </Section>
      ) : null}

      {t.anchors.length ? (
        <Section title="Themes that reach it">
          {t.anchors.map((a) => (
            <LinkRow key={a} label={anchor(a)?.title ?? a} hint={anchor(a)?.question} onPress={() => router.push({ pathname: '/theme', params: { anchor: a } })} />
          ))}
        </Section>
      ) : null}

      {linked.length ? (
        <Section title="Linked topics" hint="Topics that share a theme with this one, in other papers too. Link them in your answers.">
          {linked.map((l) => (
            <LinkRow
              key={l.id}
              label={topic(l.id)?.title ?? l.id}
              hint={`${paperShort(l.id.split('.')[0])}, through ${l.via.map((a) => anchor(a)?.title ?? a).join(' and ')}`}
              href={{ pathname: '/topic/[id]', params: { id: l.id } }}
            />
          ))}
        </Section>
      ) : null}

      {boards.length ? (
        <Section title="On the board" hint="Diagrams from your lessons on this topic, drawn a step at a time.">
          <Boards ds={boards} />
        </Section>
      ) : null}

      <Section title="From your lectures" hint="Sections TeachMeBetter Studio tagged with this topic.">
        {lectures.length ? (
          lectures.map(({ pack, section }) => (
            <Box key={pack.sourceId + section.id} style={{ marginBottom: space.sm }}>
              <T v="label">{pack.title}</T>
              <T v="h3">{section.title}</T>
              {section.summary ? <T v="small">{section.summary}</T> : null}
            </Box>
          ))
        ) : (
          <T v="small">Nothing yet. Lectures and PDFs you process in Studio show up here after a sync.</T>
        )}
      </Section>

      {t ? (
        Object.values(enrich)
          .sort((a, b) => a.anchorId.localeCompare(b.anchorId)) // theme order, not the order they synced
          .filter((e) => teacherPoints(e, [t.id]).length)
          .map((e) => (
            <TeacherAdds key={e.anchorId} items={teacherPoints(e, [t.id])} anchorId={e.anchorId} themeTitle={e.title} researchedOn={e.researchedOn} title={`Teacher adds, from ${anchor(e.anchorId)?.title ?? e.title}`} />
          ))
      ) : null}

      <Section title="In the news" hint="Articles you mapped to this topic: the current examples for your answers.">
        {reading.length ? (
          reading.slice(0, 12).map((n) => {
            const m = n.map?.mapping.find((x) => x.topicId === t.id);
            return (
              <LinkRow
                key={n.id}
                label={n.title}
                hint={`${n.date}, ${n.src}${m ? ', ' + m.how : n.mine ? ', ' + n.mine : ''}`}
                onPress={() => (n.url ? router.push({ pathname: '/reader', params: { url: n.url, title: n.title } }) : undefined)}
              />
            );
          })
        ) : (
          <T v="small">Nothing yet. Map an Indian Express article in News and it is linked here.</T>
        )}
      </Section>

      {place && place.siblings.length > 1 ? (
        <Section title="Same section" hint={`${place.section?.heading ?? t.section}: ${place.siblings.filter((x) => cov[x.id]?.l != null).length} of ${place.siblings.length} reached.`}>
          {place.siblings.map((x) => (
            <LinkRow
              key={x.id}
              label={(x.id === t.id ? 'You are here: ' : '') + x.title}
              hint={cov[x.id]?.d != null ? 'Studied in depth' : cov[x.id]?.l != null ? 'Linked by a theme' : 'Not reached yet'}
              onPress={x.id === t.id ? undefined : () => router.replace({ pathname: '/topic/[id]', params: { id: x.id } })}
            />
          ))}
          <Row style={{ marginTop: space.md, justifyContent: 'space-between' }}>
            {place.prev ? <Button small kind="ghost" label="Previous topic" onPress={() => router.replace({ pathname: '/topic/[id]', params: { id: place.prev!.id } })} /> : <View />}
            {place.next ? <Button small kind="next" label="Next topic" onPress={() => router.replace({ pathname: '/topic/[id]', params: { id: place.next!.id } })} /> : null}
          </Row>
        </Section>
      ) : null}
    </Screen>
  );
}

/** Where the topic sits: paper, section, place in the section. Orientation first (hierarchy before network). */
function Breadcrumb({ paperId, section, heading, n, of }: { paperId: string; section: string; heading: string; n: number; of: number }) {
  const p = usePalette();
  return (
    <View style={{ marginTop: space.md }}>
      <Row gap={6}>
        <Pressable accessibilityRole="link" hitSlop={6} onPress={() => router.push({ pathname: '/paper/[id]', params: { id: paperId } })}>
          <T v="small" color={paperColor(p, paperId)}>
            {paperShort(paperId)}
          </T>
        </Pressable>
        <T v="small">›</T>
        <Pressable accessibilityRole="link" hitSlop={6} onPress={() => router.push({ pathname: '/syllabus', params: { paper: paperId, section } })} style={{ flexShrink: 1 }}>
          <T v="small" numberOfLines={1} color={p.ink}>
            {heading}
          </T>
        </Pressable>
      </Row>
      <T v="small">
        Topic {n} of {of} in this section
      </T>
    </View>
  );
}

/** Real UPSC questions on this topic, newest first: what the examiner has actually asked. */
function PastQuestions({ id }: { id: string }) {
  const p = usePalette();
  const [all, setAll] = useState(false);
  const hits = byTopic(id);
  if (!hits.length) return null;
  const shown = all ? hits : hits.slice(0, 4);
  return (
    <Section title={`Asked by UPSC, ${hits.length}`} hint="From the official papers. Mains ones open in Write an answer.">
      {shown.map(({ paper: pp, q }) => (
        <Pressable
          key={q.id}
          accessibilityRole="button"
          onPress={() => (pp.stage === 'mains' ? router.push({ pathname: '/answer', params: { q: q.id } }) : router.push('/pyq'))}
          style={{ paddingVertical: 6, borderBottomWidth: 1, borderColor: p.line }}>
          <T v="label">
            {paperLabel(pp)}, Q{q.n}
            {q.part ? ` (${q.part})` : ''}
          </T>
          <T v="body" numberOfLines={3}>
            {q.q}
          </T>
        </Pressable>
      ))}
      {hits.length > 4 ? <Button small kind="quiet" label={all ? 'Show fewer' : `Show all ${hits.length}`} onPress={() => setAll(!all)} /> : null}
    </Section>
  );
}
