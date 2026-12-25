import { useMemo, useRef, useState } from 'react';
import { Platform, Pressable, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { T } from '@/components/ui';
import { INDIA, toLatLon, toXY, WORLD, type Proj } from '@/core/maps';
import { radius, space, usePalette } from '@/theme/tokens';

export interface MapMark {
  id: string;
  x: number;
  y: number;
  label?: string;
  tone: 'ask' | 'true';
}
const ZOOM = 3.2;

/** The outline map of India or the world, shared by Maps practice and picture cards. First tap zooms, second drops the pin. */
export function MapCanvas({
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
  marks: MapMark[];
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
          {/* Under the true spot, so a right pin reads as green. */}
          {pinXY ? <Circle cx={pinXY.x} cy={pinXY.y} r={6 * unit} fill={p.amber} stroke="#fff" strokeWidth={2 * unit} /> : null}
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
        </Svg>
      </Pressable>
      <T v="small" style={{ fontSize: 11, padding: 4, textAlign: 'right' }}>
        Natural Earth, India’s official boundaries
      </T>
    </View>
  );
}

