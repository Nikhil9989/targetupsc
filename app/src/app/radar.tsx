/**
 * Gap radar: every syllabus topic and how well your sources cover it (none, thin, covered), per paper. What no source
 * has covered is made visible instead of discovered in the exam hall; the Sunday sweep takes those first.
 * Psychology: one summary number first (overview before detail), a stacked bar per paper so the weak paper stands out
 * pre-attentively, amber (not red) for thin, and every row one tap from its topic page (no dead ends).
 */
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Bar, Box, Button, Chip, LinkRow, Row, Screen, Section, T } from '@/components/ui';
import { getCov } from '@/core/coverage';
import { useProfile } from '@/core/profile';
import { radarAll, radarByPaper, sweepRank, type RadarState } from '@/core/radar';
import { paperShort, topic } from '@/content/syllabus';
import { KIND_LABEL } from '@/content/topic-trees';
import { useKV } from '@/data/kv';
import { space, usePalette } from '@/theme/tokens';

type Filter = 'gaps' | RadarState | 'all';
const FILTERS: [Filter, string][] = [
  ['gaps', 'No source + thin'],
  ['none', 'No source'],
  ['thin', 'Thin'],
  ['covered', 'Covered'],
];

export default function Radar() {
  const p = usePalette();
  const [profile] = useProfile();
  const [packs] = useKV('tmb-packs', {});
  const [notes] = useKV('news-notes', {});
  const [trees] = useKV('tmb-trees', {});
  const [lessons] = useKV('tmb-lessons', {});
  const rows = useMemo(() => radarAll(), [packs, notes, trees, lessons]); // eslint-disable-line react-hooks/exhaustive-deps
  const opts = profile.chosenOptional ? [profile.chosenOptional] : profile.optionals;
  const papers = radarByPaper(rows, opts);
  const [filter, setFilter] = useState<Filter>('gaps');
  const [paper, setPaper] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const total = papers.reduce((a, x) => a + x.total, 0);
  const covered = papers.reduce((a, x) => a + x.covered, 0);
  const thin = papers.reduce((a, x) => a + x.thin, 0);
  const wanted = new Set(papers.map((x) => x.paper.id));
  const list = [...rows.values()].filter((r) => wanted.has(r.paper) && (!paper || r.paper === paper) && (filter === 'all' || (filter === 'gaps' ? r.state !== 'covered' : r.state === filter)));
  // Thin first (a source exists: one more closes it), then topics with no source.
  list.sort((a, b) => (a.state === b.state ? 0 : a.state === 'thin' ? -1 : b.state === 'thin' ? 1 : 0));
  const shown = more ? list : list.slice(0, 40);
  const sweep = sweepRank(getCov(), rows);

  return (
    <Screen back="Back" title="Gap radar">
      <T v="h1" style={{ marginTop: space.lg }}>
        {covered + thin} of {total} topics have a source
      </T>
      <T v="small">
        {covered} covered, {thin} thin, {total - covered - thin} with nothing yet. Thin means only a passing mention, only news, or under eight points.
      </T>

      <Section title="By paper" hint="Green is covered, amber is thin. Tap a paper to list its topics.">
        {papers.map((x) => (
          <View key={x.paper.id} style={{ marginBottom: space.md, opacity: paper && paper !== x.paper.id ? 0.5 : 1 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="label" color={paper === x.paper.id ? p.band : p.ink} onPress={() => setPaper(paper === x.paper.id ? null : x.paper.id)}>
                {paperShort(x.paper.id)}
              </T>
              <T v="label">
                {x.covered} covered, {x.thin} thin, {x.none} none
              </T>
            </Row>
            <View style={{ marginTop: 4 }}>
              <Bar value={(x.covered + x.thin) / x.total} color={p.amber} height={10} />
              <View style={{ marginTop: -10 }}>
                <Bar value={x.covered / x.total} color={p.done} height={10} track="transparent" />
              </View>
            </View>
          </View>
        ))}
      </Section>

      <Section title="Next Sunday's sweep" hint="Topics no source covers first, then thin ones; those no theme has reached yet before the rest.">
        {sweep.map((id) => (
          <LinkRow key={id} label={topic(id)?.title ?? id} hint={`${paperShort(id.split('.')[0])}, ${rows.get(id)?.reasons.join('. ')}`} href={{ pathname: '/topic/[id]', params: { id } }} />
        ))}
      </Section>

      <Section title="Topics">
        <Row style={{ flexWrap: 'wrap', marginBottom: space.sm }}>
          {FILTERS.map(([f, label]) => (
            <Chip key={f} label={label} selected={filter === f} onPress={() => setFilter(f)} />
          ))}
          {paper ? <Chip label={`${paperShort(paper)} ✕`} selected color={p.band} onPress={() => setPaper(null)} /> : null}
        </Row>
        {list.length ? (
          shown.map((r) => (
            <LinkRow
              key={r.id}
              label={topic(r.id)?.title ?? r.id}
              hint={
                r.sources.length
                  ? `${r.id}. ${Object.entries(r.sources.reduce<Record<string, number>>((a, s) => ({ ...a, [KIND_LABEL[s.kind]]: (a[KIND_LABEL[s.kind]] ?? 0) + 1 }), {}))
                      .map(([k, n]) => `${n} ${k}`)
                      .join(', ')}${r.state === 'thin' ? `. ${r.reasons.join('. ')}` : ''}${r.conflicts ? `. ⚠ ${r.conflicts} disagreement${r.conflicts === 1 ? '' : 's'}` : ''}`
                  : `${r.id}. No source yet`
              }
              right={r.state === 'covered' ? 'covered' : r.state === 'thin' ? 'thin' : ''}
              href={{ pathname: '/topic/[id]', params: { id: r.id } }}
            />
          ))
        ) : (
          <Box tone="done">
            <T v="body">Nothing here.</T>
          </Box>
        )}
        {list.length > shown.length ? <Button small kind="quiet" label={`Show all ${list.length}`} onPress={() => setMore(true)} /> : null}
      </Section>
    </Screen>
  );
}
