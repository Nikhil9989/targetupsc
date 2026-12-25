/**
 * Maps practice. Design choices:
 * - Recall over recognition: most questions give a name and ask you to tap the spot (generation effect);
 *   "pick the name" questions are the warm-up, and ordering questions copy how Prelims asks maps.
 * - Two taps: the first zooms in where you tapped, the second drops the pin, so a finger can be precise.
 * - Feedback is spatial and immediate: your pin, the true spot, the distance, and one line on why it is
 *   asked (elaboration). Misses go to the revision deck; no red, mistakes are amber.
 * - Rounds of ten, weakest places first, with mastery per set: short, finishable, and aimed at the gaps.
 */
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { MapCanvas, type MapMark } from '@/components/map-canvas';
import { Box, Button, Chip, Row, Screen, T } from '@/components/ui';
import { RIVER_FACTS, SETS, type Place } from '@/content/maps/places';
import { addCard } from '@/core/deck';
import { INDIA, SET_ORDER, WORLD, getStats, judge, mapOf, mastery, ordered, place, record, river, round, toXY, type Q, type Topic } from '@/core/maps';
import { mapCard } from '@/core/pictures';
import { useKV } from '@/data/kv';
import { radius, space, usePalette } from '@/theme/tokens';

type Answer = { verdict: 'right' | 'close' | 'off'; km?: number; pin?: { lat: number; lon: number }; picked?: number; order?: string[] };

export default function Maps() {
  const p = usePalette();
  const [stats] = useKV('map-stats', {});
  const [set, setSet] = useState<Topic | null>(null);
  const [qs, setQs] = useState<Q[]>([]);
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<(Answer | null)[]>([]);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [orderPick, setOrderPick] = useState<string[]>([]);

  const start = (s: Topic) => {
    const r = round(s);
    setSet(s);
    setQs(r);
    setI(0);
    setAns(r.map(() => null));
    setZoom(null);
    setOrderPick([]);
  };

  if (!set || !qs.length) {
    return (
      <Screen back="Practice" title="Maps">
        <T v="h1" style={{ marginTop: space.lg }}>
          Maps
        </T>
        <T v="small">Rounds of ten, weakest places first. Tap where it is: the first tap zooms in, the second drops the pin.</T>
        {SET_ORDER.map((s) => {
          const m = mastery(s, stats as ReturnType<typeof getStats>);
          return (
            <Pressable key={s} onPress={() => start(s)} accessibilityRole="button" accessibilityLabel={`${SETS[s].t}, ${m.known} of ${m.total} known`}>
              <Row style={{ marginTop: space.sm, padding: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: p.line }}>
                <View style={{ flex: 1 }}>
                  <T v="h3">{SETS[s].t}</T>
                  <T v="small">
                    {m.known} of {m.total} known, {SETS[s].map === 'india' ? 'India' : 'World'} map
                  </T>
                </View>
                <T v="h3" color={p.band}>
                  ›
                </T>
              </Row>
            </Pressable>
          );
        })}
      </Screen>
    );
  }

  const q = qs[i];
  const a = ans[i];
  const done = i >= qs.length;
  const proj = mapOf(set) === 'india' ? INDIA.proj : WORLD.proj;

  const answer = (x: Answer, ids: string[], missed: string[]) => {
    setAns(ans.map((y, k) => (k === i ? x : y)));
    ids.forEach((id) => record(id, !missed.includes(id)));
    missed.forEach((id) => addCard(mapCard(id)));
  };

  const onMapTap = (lat: number, lon: number) => {
    if (a || q.kind !== 'find') return;
    const j = judge(q.id, { lat, lon });
    answer({ verdict: j.verdict, km: j.km, pin: { lat, lon } }, [q.id], j.verdict !== 'right' ? [q.id] : []);
  };

  const next = () => {
    setI(i + 1);
    setZoom(null);
    setOrderPick([]);
  };

  if (done) {
    const right = ans.filter((x) => x?.verdict === 'right').length;
    const missed = ans.filter((x) => x && x.verdict !== 'right').length;
    return (
      <Screen back="Practice" title="Maps">
        <T v="h1" style={{ marginTop: space.lg }}>
          {right} of {qs.length} right
        </T>
        <T v="small">{missed ? `${missed} miss${missed === 1 ? '' : 'es'} went to your revision deck. They come back tomorrow.` : 'Clean round. These come back less often now.'}</T>
        <Row style={{ marginTop: space.lg }}>
          <Button label="Another round" onPress={() => start(set)} />
          <Button kind="quiet" label="Choose a set" onPress={() => setSet(null)} />
        </Row>
      </Screen>
    );
  }

  const target = (id: string) => {
    const pl = place(id);
    return pl ? toXY(proj, pl.lat, pl.lon) : null;
  };
  const highlight = q.kind === 'name' && set === 'rivers' ? q.id : a && q.kind === 'find' && set === 'rivers' ? q.id : null;
  const marks: MapMark[] = [];
  if (q.kind === 'name' && set !== 'rivers') marks.push({ id: q.id, ...target(q.id)!, tone: 'ask' });
  if (a && q.kind === 'find' && set !== 'rivers') marks.push({ id: q.id, ...target(q.id)!, tone: 'true' });
  if (a && q.kind === 'order') ordered(q.ids, q.dir).forEach((id, k) => marks.push({ id, ...target(id)!, label: String(k + 1), tone: 'true' }));

  return (
    <Screen back="Practice" title={SETS[set].t}>
      <Row style={{ marginTop: space.md, justifyContent: 'space-between' }}>
        <T v="label">
          {SETS[set].t}, {i + 1} of {qs.length}
        </T>
        <Chip label="End round" onPress={() => setSet(null)} />
      </Row>

      <Prompt q={q} />

      <MapCanvas
        proj={proj}
        world={mapOf(set) === 'world'}
        showRivers={set !== 'rivers'}
        highlight={highlight}
        marks={marks}
        pin={a?.pin}
        zoom={zoom}
        onZoom={setZoom}
        onTap={q.kind === 'find' && !a ? onMapTap : undefined}
      />
      {zoom && !a ? <Button small kind="quiet" label="Zoom out" onPress={() => setZoom(null)} style={{ alignSelf: 'flex-start', marginTop: 6 }} /> : null}

      {q.kind === 'name' ? (
        <View style={{ marginTop: space.md }}>
          {q.options.map((o, k) => (
            <Button
              key={o}
              kind={!a ? 'quiet' : k === q.answer ? 'done' : k === a.picked ? 'ghost' : 'quiet'}
              disabled={!!a}
              label={o}
              style={{ marginTop: 6 }}
              onPress={() => answer({ verdict: k === q.answer ? 'right' : 'off', picked: k }, [q.id], k !== q.answer ? [q.id] : [])}
            />
          ))}
        </View>
      ) : null}

      {q.kind === 'order' ? (
        <View style={{ marginTop: space.md }}>
          <T v="small">Tap them in order, {q.dir === 'ns' ? 'northernmost first' : 'westernmost first'}.</T>
          <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
            {q.ids.map((id) => {
              const k = orderPick.indexOf(id);
              return (
                <Chip
                  key={id}
                  label={`${k >= 0 ? k + 1 + '. ' : ''}${place(id)!.name}`}
                  selected={k >= 0}
                  onPress={() => {
                    if (a) return;
                    const nx = k >= 0 ? orderPick.filter((x) => x !== id) : [...orderPick, id];
                    setOrderPick(nx);
                    if (nx.length === q.ids.length) {
                      const right = ordered(q.ids, q.dir);
                      answer({ verdict: nx.join() === right.join() ? 'right' : 'off', order: nx }, q.ids, nx.filter((x, j) => right[j] !== x));
                    }
                  }}
                />
              );
            })}
          </Row>
        </View>
      ) : null}

      {a ? <Feedback q={q} a={a} /> : null}
      {a ? <Button kind="next" label={i + 1 < qs.length ? 'Next' : 'See the round'} onPress={next} style={{ marginTop: space.lg }} /> : null}
    </Screen>
  );
}

function Prompt({ q }: { q: Q }) {
  if (q.kind === 'find') {
    const pl = place(q.id);
    return (
      <>
        <T v="h2" style={{ marginTop: space.sm }}>
          Where is {q.name}?
        </T>
        {pl?.state ? <T v="small">Hint: {pl.state}</T> : q.set === 'rivers' ? <T v="small">Tap anywhere on its course.</T> : null}
      </>
    );
  }
  if (q.kind === 'name')
    return (
      <T v="h2" style={{ marginTop: space.sm }}>
        {q.set === 'rivers' ? 'Which river is highlighted?' : 'What is at the marked spot?'}
      </T>
    );
  return (
    <T v="h2" style={{ marginTop: space.sm }}>
      Arrange from {q.dir === 'ns' ? 'north to south' : 'west to east'}
    </T>
  );
}

function Feedback({ q, a }: { q: Q; a: Answer }) {
  const p = usePalette();
  const pl: Place | undefined = q.kind !== 'order' ? place(q.id) : undefined;
  const title =
    q.kind === 'find'
      ? a.verdict === 'right'
        ? `Right${a.km ? `, ${a.km} km off` : ''}`
        : a.verdict === 'close'
          ? `Close: ${a.km} km off`
          : `${a.km} km off. The true spot is marked.`
      : q.kind === 'name'
        ? a.verdict === 'right'
          ? 'Right'
          : `It is ${q.options[q.answer]}`
        : a.verdict === 'right'
          ? 'Right order'
          : `Order: ${ordered(q.ids, q.dir)
              .map((id) => place(id)!.name)
              .join(' → ')}`;
  return (
    <Box tone={a.verdict === 'right' ? 'done' : 'amber'} style={{ marginTop: space.md }}>
      <T v="h3" color={a.verdict === 'right' ? p.done : p.amber}>
        {title}
      </T>
      {pl ? <T v="small">{pl.f}</T> : null}
      {q.kind !== 'order' && river(q.id) ? <T v="small">{RIVER_FACTS[river(q.id)!.name]}</T> : null}
      {a.verdict !== 'right' ? <T v="small">Added to your revision deck.</T> : null}
    </Box>
  );
}
