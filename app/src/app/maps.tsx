/**
 * Maps practice. Design choices:
 * - Recall over recognition: most questions give a name and ask you to tap the spot (generation effect);
 *   "pick the name" questions are the warm-up, and ordering questions copy how Prelims asks maps.
 * - Two taps: the first zooms in where you tapped, the second drops the pin, so a finger can be precise.
 * - Feedback is spatial and immediate: your pin, the true spot, the distance, and one line on why it is
 *   asked (elaboration). Misses go to the revision deck; no red, mistakes are amber.
 * - Rounds of ten, weakest places first, with mastery per set: short, finishable, and aimed at the gaps.
 */
import { useMemo, useRef, useState } from 'react';
import { Platform, Pressable, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { Box, Button, Chip, Row, Screen, T, Why } from '@/components/ui';
import { RIVER_FACTS, SETS, type Place } from '@/content/maps/places';
import { addCard } from '@/core/deck';
import { INDIA, WORLD, getStats, judge, mapOf, mastery, ordered, place, record, river, round, toLatLon, toXY, type Proj, type Q, type Topic } from '@/core/maps';
import { useKV } from '@/data/kv';
import { radius, space, usePalette } from '@/theme/tokens';

type Answer = { verdict: 'right' | 'close' | 'off'; km?: number; pin?: { lat: number; lon: number }; picked?: number; order?: string[] };
const ZOOM = 3.2;
const SET_ORDER: Topic[] = ['rivers', 'passes', 'peaks', 'parks', 'wetlands', 'ports', 'coast', 'straits', 'news'];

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
                    {m.known} of {m.total} known · {SETS[s].map === 'india' ? 'India' : 'World'} map
                  </T>
                </View>
                <T v="h3" color={p.band}>
                  ›
                </T>
              </Row>
            </Pressable>
          );
        })}
        <Why
          items={[
            ['Tap, don’t pick', 'Finding a place yourself builds a stronger memory than recognising it among options (generation effect).'],
            ['See how far off', 'The distance and both spots on the map correct the picture in your head at once.'],
            ['Weakest first', 'Each round starts with what you miss most; what you know well comes back less often.'],
          ]}
        />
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
    missed.forEach((id) => {
        const pl = place(id);
        const rv = river(id);
        const name = pl?.name ?? rv?.name ?? id;
        addCard({ id: 'map-' + id, q: `Map: where is ${name}?`, a: pl ? `${pl.state ? pl.state + '. ' : ''}${pl.f}` : `River ${name}. ${RIVER_FACTS[name] ?? 'Trace it on the India map.'}`, src: 'map', sj: 'Maps · ' + SETS[set].t, topics: SETS[set].topics, paper: SETS[set].topics[0].startsWith('PRE') ? 'PRE' : SETS[set].topics[0].split('.')[0] });
      });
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
  const marks: { id: string; x: number; y: number; label?: string; tone: 'ask' | 'true' }[] = [];
  if (q.kind === 'name' && set !== 'rivers') marks.push({ id: q.id, ...target(q.id)!, tone: 'ask' });
  if (a && q.kind === 'find' && set !== 'rivers') marks.push({ id: q.id, ...target(q.id)!, tone: 'true' });
  if (a && q.kind === 'order') ordered(q.ids, q.dir).forEach((id, k) => marks.push({ id, ...target(id)!, label: String(k + 1), tone: 'true' }));

  return (
    <Screen back="Practice" title={SETS[set].t}>
      <Row style={{ marginTop: space.md, justifyContent: 'space-between' }}>
        <T v="label">
          {SETS[set].t} · {i + 1} of {qs.length}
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

function MapCanvas({
  proj,
  world,
  showRivers,
  highlight,
  marks,
  pin,
  zoom,
  onZoom,
  onTap,
}: {
  proj: Proj;
  world: boolean;
  showRivers: boolean;
  highlight: string | null;
  marks: { id: string; x: number; y: number; label?: string; tone: 'ask' | 'true' }[];
  pin?: { lat: number; lon: number };
  zoom: { x: number; y: number } | null;
  onZoom: (z: { x: number; y: number } | null) => void;
  onTap?: (lat: number, lon: number) => void;
}) {
  const p = usePalette();
  const [w, setW] = useState(0);
  const z = zoom ? ZOOM : 1;
  const vw = proj.w / z;
  const vh = proj.h / z;
  const vx = zoom ? Math.max(0, Math.min(proj.w - vw, zoom.x - vw / 2)) : 0;
  const vy = zoom ? Math.max(0, Math.min(proj.h - vh, zoom.y - vh / 2)) : 0;
  const h = w ? (w * proj.h) / proj.w : 0;
  const unit = proj.w / z / Math.max(1, w); // svg units per screen pixel
  const land = useMemo(() => (world ? WORLD.land : null), [world]);

  const box = useRef<{ measure?: (cb: (x: number, y: number, w: number, h: number, px: number, py: number) => void) => void } | null>(null);
  const at = (lx: number, ly: number) => {
    const sx = vx + lx * (vw / w);
    const sy = vy + ly * (vh / h);
    if (!zoom) return onZoom({ x: sx, y: sy });
    const ll = toLatLon(proj, sx, sy);
    onZoom(null); // after the pin, show the whole map with both spots
    onTap!(ll.lat, ll.lon);
  };
  const press = (e: GestureResponderEvent) => {
    if (!w || !onTap) return;
    const { pageX, pageY, locationX, locationY } = e.nativeEvent;
    // Phones give the tap position inside the map; on the web, work it out from the page position.
    if (Platform.OS === 'web' && box.current?.measure)
      box.current.measure((_x, _y, _w, _h, px, py) => (Number.isFinite(px) && Number.isFinite(pageX) ? at(pageX - px, pageY - py) : at(locationX, locationY)));
    else at(locationX, locationY);
  };
  const pinXY = pin ? toXY(proj, pin.lat, pin.lon) : null;
  const trueMark = marks.find((m) => m.tone === 'true' && !m.label);

  return (
    <View testID="map" ref={box as never} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ marginTop: space.md, borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: p.line }}>
      <Pressable onPress={press} accessibilityRole="image" accessibilityLabel={onTap ? (zoom ? 'Map, zoomed in: tap to drop the pin' : 'Map: tap near the place to zoom in') : 'Map'}>
        <Svg width={w} height={h} viewBox={`${vx} ${vy} ${vw} ${vh}`}>
          <Rect x={0} y={0} width={proj.w} height={proj.h} fill="#dcecfb" />
          {land ? (
            land.map((c, k) => <Path key={k} d={c.d} fill={c.ind ? '#fff2cc' : '#eceef3'} stroke="#9aa1b5" strokeWidth={0.5 * unit} />)
          ) : (
            <G>
              {INDIA.others.map((c, k) => (
                <Path key={k} d={c.d} fill="#eceef3" stroke="#9aa1b5" strokeWidth={0.8 * unit} />
              ))}
              <Path d={INDIA.india} fill="#fff2cc" stroke="#3b4256" strokeWidth={1.2 * unit} />
              {INDIA.rivers.map((r) =>
                showRivers || 'river-' + r.id === highlight ? (
                  <Path key={r.id} d={r.d} fill="none" stroke={'river-' + r.id === highlight ? p.sun : '#5b8fd9'} strokeWidth={('river-' + r.id === highlight ? 3.5 : 1) * unit} opacity={'river-' + r.id === highlight ? 1 : 0.55} />
                ) : null,
              )}
            </G>
          )}
          {pinXY && trueMark ? <Line x1={pinXY.x} y1={pinXY.y} x2={trueMark.x} y2={trueMark.y} stroke={p.amber} strokeWidth={1.5 * unit} strokeDasharray={`${4 * unit},${3 * unit}`} /> : null}
          {marks.map((m) => (
            <G key={m.id}>
              <Circle cx={m.x} cy={m.y} r={7 * unit} fill={m.tone === 'ask' ? p.sun : p.done} stroke="#fff" strokeWidth={2 * unit} />
              {m.label ? (
                <SvgText x={m.x + 9 * unit} y={m.y + 4 * unit} fontSize={13 * unit} fontWeight="bold" fill="#121629">
                  {m.label}
                </SvgText>
              ) : null}
            </G>
          ))}
          {pinXY ? <Circle cx={pinXY.x} cy={pinXY.y} r={6 * unit} fill={p.amber} stroke="#fff" strokeWidth={2 * unit} /> : null}
        </Svg>
      </Pressable>
      <T v="small" style={{ fontSize: 11, padding: 4, textAlign: 'right' }}>
        Natural Earth, India’s official boundaries
      </T>
    </View>
  );
}

