/**
 * Graphics for study screens (Learn, lectures, the Optional). Each one replaces a block of text with a
 * picture that carries the same structure, so the eye gets the shape first and the words second
 * (dual coding, picture superiority). Text inside stays at reading size; nothing here is decoration.
 */
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { Row, T } from '@/components/ui';
import type { MapNode } from '@/content/lessons';
import { paperShort } from '@/content/syllabus';
import { fonts, paperColor, radius, space, usePalette, type Palette } from '@/theme/tokens';

/* ---------- Bullets ---------- */

/**
 * A list with hanging indents: wrapped lines line up under the text, not under the dot, so each point reads
 * as one chunk (Gestalt proximity). Short gaps between points, never a run-on paragraph.
 */
export function Bullets({ items, color, v = 'read', gap = 6 }: { items: ReactNode[]; color?: string; v?: 'read' | 'body' | 'note'; gap?: number }) {
  const p = usePalette();
  const lh = v === 'read' ? 28 : v === 'body' ? 24 : 22;
  return (
    <View>
      {items.map((x, i) => (
        <View key={i} style={{ flexDirection: 'row', marginTop: i ? gap : 0 }}>
          <View style={{ width: 18, height: lh, justifyContent: 'center' }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color ?? p.band }} />
          </View>
          <View style={{ flex: 1 }}>{typeof x === 'string' ? <T v={v} color={v === 'note' ? p.ink : undefined}>{x}</T> : x}</View>
        </View>
      ))}
    </View>
  );
}

/* ---------- Cause and effect flow ---------- */

/**
 * A causal chain drawn as a flow: one node per link, joined by arrows. A chain is easier to hold than five
 * separate boxes because each step cues the next (chunking, schema building).
 */
export function FlowChain({ steps, highlight, onSoft }: { steps: { e: string; t: string; s: string; k?: string }[]; highlight?: string | null; /** Drawn on a soft tile (the board): white circles so they still stand out. */ onSoft?: boolean }) {
  const p = usePalette();
  return (
    <View accessibilityRole="list">
      {steps.map((c, i) => {
        const on = !!c.k && c.k === highlight;
        const last = i === steps.length - 1;
        return (
          <View key={i} style={{ flexDirection: 'row' }} accessibilityLabel={`${i + 1}. ${c.t}. ${c.s}`}>
            <View style={{ width: 52, alignItems: 'center' }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: on ? p.amberSoft : onSoft ? p.bg : p.soft,
                  borderWidth: on ? 2 : 0,
                  borderColor: p.amber,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <T v="h2" style={{ lineHeight: 26 }}>
                  {c.e}
                </T>
              </View>
              {!last ? (
                <View style={{ flex: 1, alignItems: 'center', minHeight: 22 }}>
                  <View style={{ flex: 1, width: 2, backgroundColor: p.line }} />
                  <Svg width={12} height={8}>
                    <Path d="M0 0 L6 8 L12 0 Z" fill={p.mute} />
                  </Svg>
                </View>
              ) : null}
            </View>
            <View style={{ flex: 1, paddingLeft: space.md, paddingBottom: last ? 0 : space.lg, paddingTop: 2 }}>
              <Row gap={6}>
                <T v="h3">{c.t}</T>
                {on ? (
                  <T v="label" color={p.amber}>
                    your guess
                  </T>
                ) : null}
              </Row>
              <T v="note" color={p.ink} style={{ marginTop: 2 }}>
                {c.s}
              </T>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/* ---------- Data as bars ---------- */

/**
 * A small data table drawn as paired bars with the gap printed beside each row. Comparing lengths is faster
 * and more accurate than comparing digits (Cleveland and McGill), and the table is still there to read.
 */
export function DataBars({
  title,
  cols,
  rows,
  picked,
  answer,
  onPick,
}: {
  title?: string;
  cols?: [string, string];
  rows: [string, number, number][];
  picked?: number;
  answer?: number;
  onPick?: (i: number) => void;
}) {
  const p = usePalette();
  const max = Math.max(...rows.flatMap((r) => [r[1], r[2]]), 1);
  const [ca, cb] = cols ?? ['Actual', 'Normal'];
  const revealed = picked != null && picked >= 0;
  return (
    <View>
      {title ? <T v="h3">{title}</T> : null}
      <Row style={{ marginTop: 6 }} gap={space.lg}>
        <Row gap={6}>
          <View style={{ width: 14, height: 10, borderRadius: 2, backgroundColor: p.band }} />
          <T v="note">{ca}</T>
        </Row>
        <Row gap={6}>
          <View style={{ width: 14, height: 10, borderRadius: 2, borderWidth: 1.5, borderColor: p.mute }} />
          <T v="note">{cb}</T>
        </Row>
      </Row>
      {rows.map((r, i) => {
        const d = r[2] ? Math.round(((r[1] - r[2]) / r[2]) * 100) : 0;
        const isAns = revealed && i === answer;
        const isWrong = revealed && i === picked && i !== answer;
        return (
          <Pressable
            key={r[0]}
            disabled={!onPick || revealed}
            onPress={() => onPick?.(i)}
            accessibilityRole={onPick ? 'button' : undefined}
            accessibilityLabel={`${r[0]}: ${ca} ${r[1]}, ${cb} ${r[2]}${revealed ? `, ${d >= 0 ? '+' : ''}${d}%` : ''}`}
            style={{
              marginTop: space.sm,
              padding: 8,
              borderRadius: radius.sm,
              backgroundColor: isAns ? p.doneSoft : isWrong ? p.amberSoft : 'transparent',
            }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="body" style={{ fontFamily: fonts.bodyBold }}>
                {r[0]}
              </T>
              {/* The gap is the answer to the question below, so it shows only once you have picked (retrieval first). */}
              <T v="note" color={!revealed ? p.ink : d < 0 ? p.amber : p.done} style={{ fontFamily: fonts.bodyBold, fontVariant: ['tabular-nums'] }}>
                {r[1]} vs {r[2]}
                {revealed ? `, ${d >= 0 ? '+' : ''}${d}%` : ''}
              </T>
            </Row>
            <View style={{ marginTop: 4, height: 10, borderRadius: 3, backgroundColor: p.soft }}>
              <View style={{ width: `${(r[1] / max) * 100}%`, height: 10, borderRadius: 3, backgroundColor: p.band }} />
            </View>
            <View style={{ marginTop: 3, height: 10, borderRadius: 3 }}>
              <View style={{ width: `${(r[2] / max) * 100}%`, height: 10, borderRadius: 3, borderWidth: 1.5, borderColor: p.mute }} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- The theme as a web of papers ---------- */

/** Splits a label into lines of at most n characters, on spaces. */
function wrap(s: string, n: number, maxLines = 2): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of s.split(/\s+/)) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= n) cur += ' ' + w;
    else {
      out.push(cur);
      cur = w;
    }
  }
  if (cur) out.push(cur);
  if (out.length > maxLines) {
    const keep = out.slice(0, maxLines);
    keep[maxLines - 1] = keep[maxLines - 1].slice(0, n - 1) + '…';
    return keep;
  }
  return out;
}

/**
 * One idea, every paper, drawn: the theme in the centre, one circle per paper. Thicker spokes mean more
 * topics; done papers turn green; a stretch link is dashed and doesn't count. Seeing the whole web first is
 * the advance organiser for the step (schema building, elaboration).
 */
export function PaperWeb({
  center,
  angles,
  selected,
  done,
  onSelect,
}: {
  center: string;
  angles: { p: string; ids: string[]; str?: string[] }[];
  selected: number;
  done: string[];
  onSelect: (i: number) => void;
}) {
  const p = usePalette();
  const W = 340,
    H = 280,
    cx = 170,
    cy = 140,
    rx = 124,
    ry = 102,
    r = 31;
  const n = angles.length;
  const pos = (i: number) => {
    const a = (-90 + (360 / n) * i) * (Math.PI / 180);
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  };
  const lines = wrap(center, 9, 2);
  return (
    <View style={{ width: '100%', aspectRatio: W / H, maxWidth: 440, alignSelf: 'center' }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        {angles.map((a, i) => {
          const { x, y } = pos(i);
          const c = paperColor(p, a.p);
          return <Line key={'l' + a.p} x1={cx} y1={cy} x2={x} y2={y} stroke={c} strokeOpacity={0.45} strokeWidth={a.str ? 1.5 : 2 + a.ids.length * 1.4} strokeDasharray={a.str ? '5 5' : undefined} />;
        })}
        <Circle cx={cx} cy={cy} r={42} fill={p.bandBg} />
        {lines.map((l, i) => (
          <SvgText key={i} x={cx} y={cy + 5 + (i - (lines.length - 1) / 2) * 16} textAnchor="middle" fontFamily={fonts.head} fontSize={13.5} fill="#fff">
            {l}
          </SvgText>
        ))}
        {angles.map((a, i) => {
          const { x, y } = pos(i);
          const isDone = done.includes(a.p);
          const c = isDone ? p.done : paperColor(p, a.p);
          const on = i === selected;
          const label = paperShort(a.p);
          return (
            <G key={a.p} onPress={() => onSelect(i)}>
              <Circle cx={x} cy={y} r={on ? r + 3 : r} fill={on ? c : p.bg} stroke={c} strokeWidth={on ? 0 : 2.5} strokeDasharray={a.str && !on ? '4 4' : undefined} />
              <SvgText x={x} y={y + (isDone ? 0 : 5)} textAnchor="middle" fontFamily={fonts.head} fontSize={label.length > 7 ? 12 : 14} fill={on ? '#fff' : c}>
                {label}
              </SvgText>
              {isDone ? (
                <SvgText x={x} y={y + 16} textAnchor="middle" fontFamily={fonts.head} fontSize={12} fill={on ? '#fff' : c}>
                  ✓
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

/* ---------- Mind map ---------- */

const clock = (t: number) => (t >= 3600 ? `${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}` : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`);

const BRANCH = (p: Palette) => [p.band, p.stat, p.psir, p.amber, p.done, p.gs, p.essay];

const hasMore = (n: MapNode) => !!(n.pts?.length || n.kids?.length);

/**
 * A mind map in two views: a radial picture of the branches for the whole shape at a glance, and below it the
 * same tree as an outline you open node by node. Every node can hold points; children nest with a coloured
 * rail so depth is visible without reading (dual coding, chunking, progressive disclosure).
 */
export function MindMap({
  center,
  nodes,
  checked,
  onCheck,
  onTime,
  levels,
}: {
  center: string;
  nodes: MapNode[];
  /** Top-level branches ticked as recalled. */
  checked?: number[];
  onCheck?: (i: number) => void;
  /** Nodes with a time (lecture concept trees) show it; tapping it opens the video there. */
  onTime?: (t: number) => void;
  /** Deep trees: open one level at a time, besides Open all (progressive disclosure, then a full pass for revision). */
  levels?: boolean;
}) {
  const p = usePalette();
  const cols = BRANCH(p);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const toggle = (path: string) => setOpen((o) => ({ ...o, [path]: !o[path] }));
  const anyMore = nodes.some(hasMore);
  const allPaths: string[] = [];
  const walk = (ns: MapNode[], pre: string) => ns.forEach((n, i) => hasMore(n) && (allPaths.push(pre + i), walk(n.kids ?? [], pre + i + '.')));
  walk(nodes, '');
  const allOpen = allPaths.length > 0 && allPaths.every((x) => open[x]);
  // Levels: a path's depth is its number of dots. Shown levels = 1 + the deepest depth whose nodes are all open.
  const depthOf = (path: string) => path.split('.').length - 1;
  const maxDepth = allPaths.reduce((m, x) => Math.max(m, depthOf(x)), -1);
  let shown = 0;
  while (shown <= maxDepth && allPaths.filter((x) => depthOf(x) === shown).every((x) => open[x])) shown++;
  const openTo = (d: number) => setOpen(Object.fromEntries(allPaths.filter((x) => depthOf(x) < d).map((x) => [x, true])));

  // Radial overview.
  const W = 340,
    H = 300,
    cx = 170,
    cy = 150,
    rx = 112,
    ry = 108;
  const n = nodes.length;
  const lines = wrap(center, 9, 2);

  const renderNode = (node: MapNode, path: string, depth: number, color: string): ReactNode => {
    const isOpen = !!open[path];
    const more = hasMore(node);
    return (
      <View key={path} style={{ marginTop: depth ? space.sm : 0 }}>
        <Pressable
          disabled={!more}
          onPress={() => toggle(path)}
          accessibilityRole={more ? 'button' : undefined}
          accessibilityState={more ? { expanded: isOpen } : undefined}
          style={{ flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 4 }}>
          {onTime && node.t !== undefined ? (
            <Pressable onPress={() => onTime(node.t!)} accessibilityRole="link" accessibilityLabel={`Watch from ${clock(node.t)}`} hitSlop={6} style={{ marginRight: space.sm, paddingTop: depth ? 2 : 4 }}>
              <T v="label" color={p.band} style={{ fontFamily: fonts.bodyBold }}>
                {clock(node.t)}
              </T>
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <T v={depth ? 'body' : 'h3'} style={depth ? { fontFamily: fonts.bodyBold } : undefined}>
              {node.k}
            </T>
            {node.brief ? (
              <T v="small" color={p.amber} style={{ marginTop: 1 }}>
                Mentioned in passing
              </T>
            ) : null}
            {node.a ? (
              <T v="note" style={{ marginTop: 1 }}>
                {node.a}
              </T>
            ) : null}
          </View>
          {more ? (
            <T v="h3" color={p.mute} style={{ marginLeft: space.sm, width: 18, textAlign: 'center' }}>
              {isOpen ? '−' : '+'}
            </T>
          ) : null}
        </Pressable>
        {isOpen ? (
          <View style={{ marginTop: 4, marginLeft: 2, paddingLeft: space.md, borderLeftWidth: 2, borderLeftColor: color, borderStyle: depth ? 'dashed' : 'solid' }}>
            {node.pts?.length ? <Bullets items={node.pts} color={color} v="body" gap={4} /> : null}
            {(node.kids ?? []).map((k, i) => renderNode(k, path + '.' + i, depth + 1, color))}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View>
      <View style={{ width: '100%', aspectRatio: W / H, maxWidth: 440, alignSelf: 'center' }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
          {nodes.map((b, i) => {
            const a = (-90 + (360 / n) * i) * (Math.PI / 180);
            const x = cx + rx * Math.cos(a),
              y = cy + ry * Math.sin(a);
            return (
              <G key={'b' + i}>
                <Path d={`M${cx} ${cy} Q ${(cx + x) / 2 + 12 * Math.sin(a)} ${(cy + y) / 2 - 12 * Math.cos(a)} ${x} ${y}`} stroke={cols[i % cols.length]} strokeWidth={3} strokeOpacity={0.55} fill="none" />
              </G>
            );
          })}
          <Circle cx={cx} cy={cy} r={40} fill={p.bandBg} />
          {lines.map((l, i) => (
            <SvgText key={i} x={cx} y={cy + 5 + (i - (lines.length - 1) / 2) * 16} textAnchor="middle" fontFamily={fonts.head} fontSize={13.5} fill="#fff">
              {l}
            </SvgText>
          ))}
          {nodes.map((b, i) => {
            const a = (-90 + (360 / n) * i) * (Math.PI / 180);
            const x = cx + rx * Math.cos(a),
              y = cy + ry * Math.sin(a);
            const c = cols[i % cols.length];
            const isOn = checked?.includes(i);
            const ls = wrap(b.k, 12, 2);
            const w = Math.max(...ls.map((l) => l.length)) * 7.6 + 20;
            const h = ls.length * 16 + 12;
            // Dots beyond the label, one per sub-node, show how much sits under a branch before it is opened.
            const kn = Math.min(b.kids?.length ?? 0, 5);
            const out = Math.abs(Math.cos(a)) * (w / 2) + Math.abs(Math.sin(a)) * (h / 2) + 9;
            const dots = Array.from({ length: kn }, (_, j) => {
              const off = (j - (kn - 1) / 2) * 9;
              return { x: x + out * Math.cos(a) - off * Math.sin(a), y: y + out * Math.sin(a) + off * Math.cos(a) };
            });
            return (
              <G key={'n' + i} onPress={() => setOpen((o) => ({ ...o, [String(i)]: true }))}>
                {dots.map((d, j) => (
                  <Circle key={j} cx={d.x} cy={d.y} r={3.2} fill={c} fillOpacity={0.7} />
                ))}
                <Rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={10} fill={isOn ? c : p.bg} stroke={c} strokeWidth={2} />
                {ls.map((l, j) => (
                  <SvgText key={j} x={x} y={y + 5 + (j - (ls.length - 1) / 2) * 16} textAnchor="middle" fontFamily={fonts.head} fontSize={13} fill={isOn ? '#fff' : c}>
                    {l}
                  </SvgText>
                ))}
              </G>
            );
          })}
        </Svg>
      </View>

      {anyMore ? (
        <Row gap={space.lg} style={{ justifyContent: 'flex-end', alignItems: 'baseline', marginTop: space.sm }}>
          {levels && maxDepth > 0 ? (
            <>
              <T v="small" color={p.mute}>
                Level {Math.min(shown + 1, maxDepth + 2)} of {maxDepth + 2}
              </T>
              {!allOpen ? (
                <Pressable onPress={() => openTo(shown + 1)} accessibilityRole="button" hitSlop={8}>
                  <T v="note" color={p.band} style={{ fontFamily: fonts.bodyBold }}>
                    One level deeper
                  </T>
                </Pressable>
              ) : null}
            </>
          ) : null}
          <Pressable onPress={() => setOpen(allOpen ? {} : Object.fromEntries(allPaths.map((x) => [x, true])))} accessibilityRole="button" hitSlop={8}>
            <T v="note" color={p.band} style={{ fontFamily: fonts.bodyBold }}>
              {allOpen ? 'Close all' : 'Open all'}
            </T>
          </Pressable>
        </Row>
      ) : null}

      {nodes.map((b, i) => {
        const c = cols[i % cols.length];
        const isOn = checked?.includes(i);
        return (
          <View key={i} style={{ flexDirection: 'row', marginTop: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: p.line }}>
            <View style={{ width: 4, borderRadius: 2, backgroundColor: c, marginRight: space.md }} />
            <View style={{ flex: 1 }}>{renderNode(b, String(i), 0, c)}</View>
            {onCheck ? (
              <Pressable
                onPress={() => onCheck(i)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: !!isOn }}
                accessibilityLabel={`I recalled the branch ${b.k}`}
                hitSlop={8}
                style={{ width: 36, height: 36, borderRadius: 18, marginLeft: space.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: isOn ? p.done : p.soft }}>
                <T v="h3" color={isOn ? '#fff' : p.mute}>
                  ✓
                </T>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/* ---------- Key terms ---------- */

/** Terms as a two-column glossary: the word you scan for on the left, its meaning on the right. */
export function TermTable({ terms }: { terms: { term: string; meaning: string }[] }) {
  const p = usePalette();
  return (
    <View>
      {terms.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: p.line }}>
          <T v="body" style={{ width: 92, fontFamily: fonts.bodyBold, paddingRight: space.sm }}>
            {t.term}
          </T>
          <T v="body" style={{ flex: 1 }}>
            {t.meaning}
          </T>
        </View>
      ))}
    </View>
  );
}

/* ---------- Reading ladder ---------- */

/**
 * Steps drawn as a ladder: numbered rungs joined by a line, each with what to do there. A real sequence, so
 * it is numbered; the line shows that one step leads to the next (goal-gradient, implementation intentions).
 */
export function Ladder({ rungs, color }: { rungs: { title: string; hint?: string; body?: ReactNode; done?: boolean }[]; color: string }) {
  const p = usePalette();
  return (
    <View>
      {rungs.map((r, i) => {
        const last = i === rungs.length - 1;
        return (
          <View key={i} style={{ flexDirection: 'row' }}>
            <View style={{ width: 36, alignItems: 'center' }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: r.done ? p.done : color, alignItems: 'center', justifyContent: 'center' }}>
                <T v="h3" color="#fff" style={{ lineHeight: 20 }}>
                  {r.done ? '✓' : i + 1}
                </T>
              </View>
              {!last ? <View style={{ flex: 1, width: 2, backgroundColor: p.line, marginVertical: 4 }} /> : null}
            </View>
            <View style={{ flex: 1, paddingLeft: space.md, paddingBottom: last ? 0 : space.xl }}>
              <T v="h2" style={{ lineHeight: 30 }}>
                {r.title}
              </T>
              {r.hint ? <T v="note">{r.hint}</T> : null}
              {r.body ? <View style={{ marginTop: space.sm }}>{r.body}</View> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
