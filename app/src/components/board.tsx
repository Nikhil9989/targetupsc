/**
 * The board: diagrams drawn the way a teacher draws them while explaining, one element at a time, right beside
 * the text they explain. Specs come from Studio (content/diagrams.ts); nothing here is sample content.
 *
 * Why it looks and behaves like this:
 *  - Words and a picture of the same idea, side by side (dual coding, spatial contiguity): the board sits under
 *    the points it explains, never on a separate screen.
 *  - Drawn piece by piece at the learner's pace (segmenting, pacing): each tap adds one element, so working memory
 *    holds one new thing at a time, as when a teacher draws a line and talks about it.
 *  - "Say what comes next before you tap" turns watching into predicting (generation effect).
 *  - One line on what to notice, shown when the drawing is done (signalling).
 *  - Where it was drawn from is always shown, so a figure can be trusted or checked.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';

import { AddCards } from '@/components/add-cards';
import { FlowChain } from '@/components/lesson-visuals';
import { Button, Row, T } from '@/components/ui';
import { steps, structureOrder, type BoardItem, type Diagram } from '@/content/diagrams';
import { boardCard } from '@/core/pictures';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/** Ids of diagrams already drawn through once; they open whole next time, with Draw again. */
export const BOARD_KEY = 'board-drawn';

const KIND: Record<Diagram['type'], string> = {
  flow: 'Process',
  cycle: 'Cycle',
  cause: 'Cause and effect',
  timeline: 'Timeline',
  compare: 'Side by side',
  structure: 'Structure',
  bars: 'In numbers',
};

/** Fades a newly drawn element in, like chalk appearing. */
function Appear({ children }: { children: ReactNode }) {
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(o, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, [o]);
  return <Animated.View style={{ opacity: o }}>{children}</Animated.View>;
}

export function Board({ d, color }: { d: Diagram; color?: string }) {
  const p = usePalette();
  const c = color ?? p.band;
  const [drawn, setDrawn] = useKV<Record<string, true>>(BOARD_KEY, {});
  const total = steps(d);
  const [n, setN] = useState(drawn[d.id] ? total : 1);
  const done = n >= total;
  useEffect(() => {
    if (done && !drawn[d.id]) setDrawn((x) => ({ ...x, [d.id]: true }));
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View accessibilityLabel={`Board diagram: ${d.title}`} style={{ backgroundColor: p.soft, borderRadius: radius.md, padding: space.md }}>
      <T v="label" color={c}>
        On the board · {KIND[d.type]}
      </T>
      <T v="h3" style={{ marginTop: 2 }}>
        {d.title}
      </T>
      <View style={{ marginTop: space.md }}>
        <Drawing d={d} n={n} color={c} />
      </View>
      {done && d.look ? (
        <Appear>
          <T v="note" color={p.ink} style={{ marginTop: space.md, fontFamily: fonts.bodyBold }}>
            {d.look}
          </T>
        </Appear>
      ) : null}
      <Row style={{ marginTop: space.md, flexWrap: 'wrap' }}>
        {!done ? (
          <>
            <Button small label={`Draw next, ${n + 1} of ${total}`} onPress={() => setN(n + 1)} />
            <Button small kind="ghost" label="Show all" onPress={() => setN(total)} />
          </>
        ) : total > 1 ? (
          <Button small kind="ghost" label="Draw again" onPress={() => setN(1)} />
        ) : null}
      </Row>
      {!done && n === 1 && !drawn[d.id] ? (
        <T v="note" style={{ marginTop: 6 }}>
          Say what comes next before you tap.
        </T>
      ) : null}
      {done && total > 1 ? <AddCards small cards={[boardCard(d)]} what="diagrams" /> : null}
      <T v="label" color={p.mute} style={{ marginTop: space.sm }}>
        {d.from?.length ? `Drawn from your material: ${d.from.join(', ')}` : 'Standard textbook knowledge'}
        {d.type === 'bars' && d.asOf ? `. Figures as of ${d.asOf}` : ''}
      </T>
    </View>
  );
}

/** The diagram with its first n elements drawn. */
export function Drawing({ d, n, color }: { d: Diagram; n: number; color: string }) {
  switch (d.type) {
    case 'flow':
      return <FlowChain onSoft steps={d.steps.slice(0, n).map((s, i) => ({ e: String(i + 1), t: s.label, s: s.note }))} />;
    case 'cycle':
      return <CycleDrawing steps={d.steps} n={n} color={color} />;
    case 'cause':
      return <CauseDrawing d={d} n={n} color={color} />;
    case 'timeline':
      return <TimelineDrawing events={d.events.slice(0, n)} color={color} />;
    case 'compare':
      return <CompareDrawing cols={d.cols} rows={d.rows.slice(0, n)} color={color} />;
    case 'structure':
      return <StructureDrawing d={d} n={n} color={color} />;
    case 'bars':
      return <BarsDrawing d={d} n={n} color={color} />;
  }
}

/* ---------- Cycle: a loop drawn on a ring, then the steps as a numbered list ---------- */

function wrap(s: string, w: number, max = 2): string[] {
  const out: string[] = [];
  let cur = '';
  for (const x of s.split(/\s+/)) {
    if (!cur) cur = x;
    else if ((cur + ' ' + x).length <= w) cur += ' ' + x;
    else {
      out.push(cur);
      cur = x;
    }
  }
  if (cur) out.push(cur);
  if (out.length > max) {
    const keep = out.slice(0, max);
    keep[max - 1] = keep[max - 1].slice(0, w - 1) + '…';
    return keep;
  }
  return out;
}

function CycleDrawing({ steps: all, n, color }: { steps: BoardItem[]; n: number; color: string }) {
  const p = usePalette();
  const W = 340,
    H = 290,
    cx = 170,
    cy = 145,
    rx = 112,
    ry = 100,
    k = all.length;
  const ang = (i: number) => (-90 + (360 / k) * i) * (Math.PI / 180);
  const at = (a: number) => ({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
  const gap = Math.min(0.42, Math.PI / k - 0.12);
  // The arc from node i to node i+1, stopping short of both labels, with an arrowhead at the end.
  const arc = (i: number) => {
    const a0 = ang(i) + gap,
      a1 = ang(i + 1) - gap;
    const pts = Array.from({ length: 13 }, (_, j) => at(a0 + ((a1 - a0) * j) / 12));
    const d = pts.map((q, j) => `${j ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(' ');
    const e = pts[12],
      b = pts[11];
    const t = Math.atan2(e.y - b.y, e.x - b.x);
    const h = (s: number) => `${(e.x + 8 * Math.cos(t + s)).toFixed(1)} ${(e.y + 8 * Math.sin(t + s)).toFixed(1)}`;
    return { d, head: `M${e.x.toFixed(1)} ${e.y.toFixed(1)} L${h(Math.PI * 0.85)} L${h(-Math.PI * 0.85)} Z` };
  };
  return (
    <View>
      <View style={{ width: '100%', aspectRatio: W / H, maxWidth: 440, alignSelf: 'center' }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
          {all.slice(0, n).map((_, i) => {
            // The arrow out of a step appears with the next one; the closing arrow only when the loop is complete.
            if (i + 1 >= n && !(n === k && i === k - 1)) return null;
            const a = arc(i);
            return (
              <G key={'a' + i}>
                <Path d={a.d} stroke={color} strokeOpacity={0.55} strokeWidth={2} fill="none" />
                <Path d={a.head} fill={color} fillOpacity={0.8} />
              </G>
            );
          })}
          {all.slice(0, n).map((s, i) => {
            const { x, y } = at(ang(i));
            const lines = wrap(s.label, 12);
            const w = 92,
              h = 22 + lines.length * 16;
            return (
              <G key={'n' + i}>
                <Rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={10} fill={p.bg} stroke={color} strokeWidth={2} />
                <SvgText x={x} y={y - h / 2 + 15} textAnchor="middle" fontFamily={fonts.head} fontSize={11} fill={color}>
                  {i + 1}
                </SvgText>
                {lines.map((l, j) => (
                  <SvgText key={j} x={x} y={y - h / 2 + 31 + j * 16} textAnchor="middle" fontFamily={fonts.head} fontSize={13} fill={p.ink}>
                    {l}
                  </SvgText>
                ))}
              </G>
            );
          })}
          {n === k ? <Circle cx={cx} cy={cy} r={4} fill={color} fillOpacity={0.4} /> : null}
        </Svg>
      </View>
      {all.slice(0, n).some((s) => s.note) ? (
        <View style={{ marginTop: space.sm }}>
          {all.slice(0, n).map((s, i) =>
            s.note ? (
              <Row key={i} gap={8} style={{ marginTop: 4, alignItems: 'flex-start' }}>
                <T v="note" color={color} style={{ fontFamily: fonts.bodyBold, width: 18 }}>
                  {i + 1}
                </T>
                <T v="note" color={p.ink} style={{ flex: 1 }}>
                  {s.note}
                </T>
              </Row>
            ) : null,
          )}
        </View>
      ) : null}
    </View>
  );
}

/* ---------- Cause and effect: causes funnel into one effect, which fans out ---------- */

function Down({ color }: { color: string }) {
  return (
    <View style={{ alignItems: 'center', height: 26 }}>
      <View style={{ flex: 1, width: 2, backgroundColor: color, opacity: 0.5 }} />
      <Svg width={12} height={8}>
        <Path d="M0 0 L6 8 L12 0 Z" fill={color} />
      </Svg>
    </View>
  );
}

function Pill({ it, tone, color }: { it: BoardItem; tone: 'soft' | 'strong'; color: string }) {
  const p = usePalette();
  const strong = tone === 'strong';
  return (
    <View style={{ backgroundColor: strong ? color : p.bg, borderRadius: radius.sm, paddingVertical: 8, paddingHorizontal: 12, borderWidth: strong ? 0 : 1.5, borderColor: color, marginTop: 6 }}>
      <T v="h3" color={strong ? '#fff' : p.ink}>
        {it.label}
      </T>
      {it.note ? (
        <T v="note" color={strong ? '#fff' : p.ink}>
          {it.note}
        </T>
      ) : null}
    </View>
  );
}

function CauseDrawing({ d, n, color }: { d: Extract<Diagram, { type: 'cause' }>; n: number; color: string }) {
  const p = usePalette();
  const c = d.causes.length;
  return (
    <View>
      <T v="label" color={p.mute}>
        {c === 1 ? 'Cause' : 'Causes'}
      </T>
      {d.causes.slice(0, n).map((x, i) => (
        <Appear key={'c' + i}>
          <Pill it={x} tone="soft" color={p.mute} />
        </Appear>
      ))}
      {n > c ? (
        <Appear>
          <Down color={color} />
          <Pill it={d.effect} tone="strong" color={color} />
        </Appear>
      ) : null}
      {n > c + 1 ? (
        <Appear>
          <Down color={color} />
          <T v="label" color={p.mute}>
            Leads to
          </T>
        </Appear>
      ) : null}
      {d.effects.slice(0, Math.max(0, n - c - 1)).map((x, i) => (
        <Appear key={'e' + i}>
          <Pill it={x} tone="soft" color={color} />
        </Appear>
      ))}
    </View>
  );
}

/* ---------- Timeline ---------- */

function TimelineDrawing({ events, color }: { events: (BoardItem & { when: string })[]; color: string }) {
  const p = usePalette();
  return (
    <View>
      {events.map((e, i) => (
        <Appear key={i}>
          <View style={{ flexDirection: 'row' }}>
            <View style={{ width: 22, alignItems: 'center' }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color, marginTop: 6 }} />
              {i < events.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: color, opacity: 0.35 }} /> : null}
            </View>
            <View style={{ flex: 1, paddingLeft: space.sm, paddingBottom: i < events.length - 1 ? space.md : 0 }}>
              <T v="h3" color={color} style={{ fontVariant: ['tabular-nums'] }}>
                {e.when}
              </T>
              <T v="read">{e.label}</T>
              {e.note ? <T v="note">{e.note}</T> : null}
            </View>
          </View>
        </Appear>
      ))}
    </View>
  );
}

/* ---------- Side by side ---------- */

function CompareDrawing({ cols, rows, color }: { cols: string[]; rows: { k: string; v: string[] }[]; color: string }) {
  const p = usePalette();
  return (
    <View>
      <Row gap={8} style={{ alignItems: 'flex-end' }}>
        {cols.map((c, i) => (
          <T key={i} v="h3" color={color} style={{ flex: 1 }}>
            {c}
          </T>
        ))}
      </Row>
      <View style={{ height: 2, backgroundColor: color, opacity: 0.5, marginTop: 4 }} />
      {rows.map((r, i) => (
        <Appear key={i}>
          <View style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: p.line }}>
            <T v="label" color={p.mute}>
              {r.k}
            </T>
            <Row gap={8} style={{ alignItems: 'flex-start', marginTop: 2 }}>
              {r.v.map((v, j) => (
                <T key={j} v="body" style={{ flex: 1 }}>
                  {v}
                </T>
              ))}
            </Row>
          </View>
        </Appear>
      ))}
    </View>
  );
}

/* ---------- Structure: a body and its parts, each part hung from its parent ---------- */

function StructureDrawing({ d, n, color }: { d: Extract<Diagram, { type: 'structure' }>; n: number; color: string }) {
  const p = usePalette();
  const byId = new Map(d.parts.map((x) => [x.id, x]));
  const order = structureOrder(d.parts).slice(0, n);
  return (
    <View>
      <View style={{ alignSelf: 'flex-start', backgroundColor: color, borderRadius: radius.sm, paddingVertical: 8, paddingHorizontal: 12 }}>
        <T v="h3" color="#fff">
          {d.root}
        </T>
      </View>
      {order.map((o) => {
        const x = byId.get(o.id)!;
        return (
          <Appear key={o.id}>
            <View style={{ flexDirection: 'row', marginLeft: 10 + o.depth * 22 }}>
              {/* The rail and tick join each part to its parent (Gestalt connectedness). */}
              <View style={{ width: 16, borderLeftWidth: 2, borderColor: color, opacity: 0.5 }}>
                <View style={{ marginTop: 18, height: 2, backgroundColor: color }} />
              </View>
              <View style={{ flex: 1, paddingVertical: 6, paddingLeft: 4 }}>
                <T v={o.depth === 0 ? 'h3' : 'body'} style={o.depth === 0 ? undefined : { fontFamily: fonts.bodyBold }}>
                  {x.label}
                </T>
                {x.note ? <T v="note">{x.note}</T> : null}
              </View>
            </View>
          </Appear>
        );
      })}
    </View>
  );
}

/* ---------- Bars ---------- */

function BarsDrawing({ d, n, color }: { d: Extract<Diagram, { type: 'bars' }>; n: number; color: string }) {
  const p = usePalette();
  // The scale is set by all the bars from the start, so a bar never changes length as the next one is drawn.
  const max = Math.max(...d.bars.map((b) => b.value), 1);
  return (
    <View>
      {d.unit ? (
        <T v="label" color={p.mute}>
          {d.unit}
        </T>
      ) : null}
      {d.bars.slice(0, n).map((b, i) => (
        <Appear key={i}>
          <View style={{ marginTop: space.sm }} accessibilityLabel={`${b.label}: ${b.value} ${d.unit}`}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="body" style={{ fontFamily: fonts.bodyBold, flex: 1 }}>
                {b.label}
              </T>
              <T v="body" style={{ fontFamily: fonts.bodyBold, fontVariant: ['tabular-nums'] }}>
                {b.value.toLocaleString('en-IN')}
              </T>
            </Row>
            <View style={{ marginTop: 4, height: 12, borderRadius: 3, backgroundColor: p.bg }}>
              <View style={{ width: `${(b.value / max) * 100}%`, height: 12, borderRadius: 3, backgroundColor: color }} />
            </View>
          </View>
        </Appear>
      ))}
    </View>
  );
}

/** Several boards one under the other, or nothing when there are none (no placeholder: the text stands alone). */
export function Boards({ ds, color, style }: { ds: Diagram[]; color?: string; style?: object }) {
  if (!ds.length) return null;
  return (
    <View style={style}>
      {ds.map((d, i) => (
        <View key={d.id} style={{ marginTop: i ? space.md : 0 }}>
          <Board d={d} color={color} />
        </View>
      ))}
    </View>
  );
}
