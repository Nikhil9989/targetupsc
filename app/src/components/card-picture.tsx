/**
 * The picture on a revision card. Design choices:
 * - The picture asks: one place, part or branch is missing and has to be recalled before it shows (retrieval practice
 *   on a visual cue, dual coding).
 * - The answer appears in the same spot of the same picture (spatial contiguity), so the eye never has to match a
 *   list to a drawing.
 * - Saffron marks what is asked, green what is right; the question mark carries the meaning without colour.
 */
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';

import { Drawing } from '@/components/board';
import { MapCanvas } from '@/components/map-canvas';
import { Rich } from '@/components/unit-blocks';
import { Row, T } from '@/components/ui';
import { ART_H, ART_W, artById, type ArtDrawing } from '@/content/art';
import { unitById } from '@/content/books';
import { steps, type Diagram } from '@/content/diagrams';
import type { Card } from '@/core/deck';
import { INDIA, judge, mapOf, place, river, toXY, WORLD } from '@/core/maps';
import { picOf, setOf } from '@/core/pictures';
import { useKV } from '@/data/kv';
import { dataKey, PICTURES_KEY, type Picture } from '@/data/pictures';
import { fetchPicture } from '@/data/sync';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/** Give it a key per card shown, so a pin dropped on one card never carries over to the next. */
export function CardPicture({ card, shown }: { card: Card; shown: boolean }) {
  const pic = picOf(card);
  if (!pic) return null;
  return (
    <View style={{ marginTop: space.md }}>
      {pic.k === 'map' ? <MapPicture id={pic.id} shown={shown} /> : null}
      {pic.k === 'art' && artById(pic.id) ? <ArtPicture a={artById(pic.id)!} ask={pic.part} shown={shown} /> : null}
      {pic.k === 'tree' ? <TreePicture unit={pic.unit} branch={pic.branch} shown={shown} /> : null}
      {pic.k === 'board' ? <BoardPicture d={pic.d} shown={shown} /> : null}
      {pic.k === 'photo' ? <PhotoPicture id={pic.id} box={pic.box} shown={shown} /> : null}
    </View>
  );
}

function MapPicture({ id, shown }: { id: string; shown: boolean }) {
  const p = usePalette();
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [pin, setPin] = useState<{ lat: number; lon: number }>();
  const pl = place(id);
  const rv = river(id);
  if (!pl && !rv) return null;
  const world = mapOf(setOf(id)) === 'world';
  const proj = world ? WORLD.proj : INDIA.proj;
  const j = shown && pin ? judge(id, pin) : null;
  return (
    <View>
      <MapCanvas
        proj={proj}
        world={world}
        showRivers={!rv}
        highlight={shown && rv ? id : null}
        marks={shown && pl ? [{ id, ...toXY(proj, pl.lat, pl.lon), tone: 'true' }] : []}
        pin={pin}
        zoom={shown ? null : zoom}
        onZoom={setZoom}
        onTap={shown ? undefined : (lat, lon) => setPin({ lat, lon })}
      />
      <T v="note" color={j ? (j.verdict === 'right' ? p.done : p.amber) : undefined} style={{ marginTop: 6 }}>
        {j ? (j.verdict === 'right' ? 'Your pin is right.' : `Your pin is ${j.km} km off.`) : shown ? '' : pin ? 'Pin dropped. Tap again to move it.' : zoom ? 'Now tap the exact spot.' : 'Tap near the place to zoom in, or picture it in your head.'}
      </T>
    </View>
  );
}

/** A monument drawing. `ask` marks one part; `numbered` labels them all (the study view). */
export function ArtPicture({ a, ask, shown = false, numbered }: { a: ArtDrawing; ask?: string; shown?: boolean; numbered?: boolean }) {
  const p = usePalette();
  const asked = a.parts.find((x) => x.id === ask);
  const mark = shown ? p.done : p.sun;
  const label = numbered ? `${a.title}, parts numbered` : asked ? (shown ? `${a.title}, ${asked.name} marked` : `${a.title}, one part marked`) : 'Drawing of a monument';
  return (
    <View>
      <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: '100%', maxWidth: 460, aspectRatio: ART_W / ART_H, alignSelf: 'center' }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${ART_W} ${ART_H}`}>
          {a.base ? <Path d={a.base} fill={p.soft} stroke={p.mute} strokeWidth={1.2} /> : null}
          {a.parts.map((x) => {
            const on = x === asked;
            return <Path key={x.id} d={x.d} fill={x.line ? 'none' : on ? mark : p.soft} stroke={on ? (x.line ? mark : p.ink) : p.mute} strokeWidth={on ? 2.4 : 1.3} strokeLinejoin="round" />;
          })}
          {a.detail ? <Path d={a.detail} fill="none" stroke={p.mute} strokeWidth={1} /> : null}
          {(numbered ? a.parts : asked ? [asked] : []).map((x) => (
            <Badge key={x.id} at={x.at} s={numbered ? String(a.parts.indexOf(x) + 1) : shown ? '✓' : '?'} fill={numbered ? p.bandBg : mark} ink={numbered || shown ? '#fff' : p.onSun} />
          ))}
        </Svg>
      </View>
      {numbered || shown ? (
        <T v="label" style={{ marginTop: 4 }}>
          Simplified drawing, not to scale. Based on {a.src}.
        </T>
      ) : null}
    </View>
  );
}

function Badge({ at, s, fill, ink }: { at: [number, number]; s: string; fill: string; ink: string }) {
  return (
    <>
      <Circle cx={at[0]} cy={at[1]} r={9.5} fill={fill} stroke="#fff" strokeWidth={1.5} />
      <SvgText x={at[0]} y={at[1] + 4.2} textAnchor="middle" fontFamily={fonts.head} fontSize={12} fill={ink}>
        {s}
      </SvgText>
    </>
  );
}

function TreePicture({ unit, branch, shown }: { unit: string; branch: number; shown: boolean }) {
  const p = usePalette();
  const u = unitById(unit);
  if (!u) return null;
  return (
    <View>
      <View style={{ alignSelf: 'flex-start', backgroundColor: p.bandBg, borderRadius: radius.sm, paddingVertical: 8, paddingHorizontal: 12 }}>
        <T v="h3" color="#fff">
          {u.tree.k}
        </T>
      </View>
      {(u.tree.kids ?? []).map((b, i) => {
        const on = i === branch;
        return (
          <View key={i} style={{ flexDirection: 'row', marginLeft: 10 }}>
            <View style={{ width: 16, borderLeftWidth: 2, borderColor: on ? p.sun : p.line }}>
              <View style={{ marginTop: 18, height: 2, backgroundColor: on ? p.sun : p.line }} />
            </View>
            <View style={{ flex: 1, paddingVertical: 6, paddingLeft: 6 }}>
              <T v={on ? 'h3' : 'body'} color={on ? p.ink : p.mute}>
                {b.k}
              </T>
              {on && !shown ? <Cover s={b.kids?.length ? `${b.kids.length} to recall` : 'Recall it'} /> : null}
              {on && shown ? (
                <View style={{ gap: 4, marginTop: 4 }}>
                  {b.a ? <Rich s={b.a} v="body" /> : null}
                  {(b.kids ?? []).map((k, j) => (
                    <Rich key={j} s={`**${k.k}**${k.a ? `: ${k.a}` : ''}`} v="body" />
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function BoardPicture({ d, shown }: { d: Diagram; shown: boolean }) {
  const p = usePalette();
  const total = steps(d);
  return (
    <View style={{ backgroundColor: p.soft, borderRadius: radius.md, padding: space.md }}>
      <Drawing d={d} n={shown ? total : 1} color={p.band} />
      {shown ? null : <Cover s={total > 1 ? `${total - 1} more to draw` : 'Draw it'} />}
    </View>
  );
}

function Cover({ s }: { s: string }) {
  const p = usePalette();
  return (
    <View style={{ marginTop: 6, borderRadius: radius.sm, borderWidth: 2, borderStyle: 'dashed', borderColor: p.sun, padding: space.sm }}>
      <T v="note">{s}</T>
    </View>
  );
}

export function PhotoPicture({ id, box, shown }: { id: string; box?: number; shown: boolean }) {
  const p = usePalette();
  const [all] = useKV<Record<string, Picture>>(PICTURES_KEY, {});
  const [data] = useKV<string | null>(dataKey(id), null);
  const [state, setState] = useState<'looking' | 'gone'>('looking');
  const pic = all[id];
  useEffect(() => {
    if (data) return;
    let live = true;
    fetchPicture(id)
      .then((ok) => live && !ok && setState('gone'))
      .catch(() => live && setState('gone'));
    return () => {
      live = false;
    };
  }, [id, data]);
  if (!pic || !data)
    return (
      <View style={{ backgroundColor: p.soft, borderRadius: radius.md, padding: space.lg }}>
        <T v="small">{!pic || state === 'gone' ? 'This picture is not on this phone, and the cloud backup could not bring it.' : 'Bringing the picture from your backup…'}</T>
      </View>
    );
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={box == null ? 'Your picture' : shown ? 'Your picture, uncovered' : 'Your picture, parts covered'} style={{ width: '100%', aspectRatio: pic.w / pic.h, borderRadius: radius.md, overflow: 'hidden' }}>
      <Image source={{ uri: 'data:image/jpeg;base64,' + data }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
      {/* Every cover stays on until the answer, or the other labels would give the asked one away. */}
      {box == null ? null : pic.boxes.map((b, i) => (shown && i !== box ? null : <PhotoCover key={i} b={b} asked={i === box} open={shown} />))}
    </View>
  );
}

export function PhotoCover({ b, asked, open, label }: { b: Picture['boxes'][number]; asked?: boolean; open?: boolean; label?: string }) {
  const p = usePalette();
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%`, borderRadius: 4, borderWidth: 2, borderColor: open ? p.done : asked ? p.onSun : p.bg, backgroundColor: open ? 'transparent' : asked ? p.sun : p.bandBg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {open ? null : (
        <T v="h3" color={asked ? p.onSun : '#fff'}>
          {label ?? (asked ? '?' : '')}
        </T>
      )}
    </View>
  );
}

/** Numbered legend under a study drawing. */
export function ArtLegend({ a }: { a: ArtDrawing }) {
  const p = usePalette();
  return (
    <View style={{ gap: space.sm }}>
      {a.parts.map((x, i) => (
        <Row key={x.id} style={{ alignItems: 'flex-start' }}>
          <T v="h3" color={p.band} style={{ width: 24 }}>
            {i + 1}
          </T>
          <View style={{ flex: 1 }}>
            <Rich s={`**${x.name}**. ${x.note}`} v="body" />
          </View>
        </Row>
      ))}
    </View>
  );
}
