import { ScrollView, Text, View } from 'react-native';

import { T } from '@/components/ui';
import { spans, type Block } from '@/content/books';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/** Layer colours: one per reading pass (concepts first, then India's system, then live data). */
export function useLayerColors() {
  const p = usePalette();
  return { 1: p.done, 2: p.band, 3: p.amber } as Record<number, string>;
}

/** One line of unit text with its **bold** kept (definitions stand out: the words to learn exactly). */
export function Rich({ s, v = 'read', color }: { s: string; v?: 'read' | 'body' | 'small' | 'h3'; color?: string }) {
  return (
    <T v={v} color={color}>
      {spans(s).map((x, i) =>
        x.b ? (
          <Text key={i} style={{ fontFamily: fonts.head }}>
            {x.s}
          </Text>
        ) : (
          x.s
        ),
      )}
    </T>
  );
}

/** Renders a unit section's blocks: headings, paragraphs, nested lists, tables, quotes and preformatted boards. */
export function Blocks({ blocks }: { blocks: Block[] }) {
  const p = usePalette();
  return (
    <View style={{ gap: space.sm }}>
      {blocks.map((b, i) => {
        if (b.t === 'h') return <Rich key={i} s={b.s} v="h3" />;
        if (b.t === 'p') return <Rich key={i} s={b.s} />;
        if (b.t === 'quote')
          return (
            <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: p.sun, paddingLeft: space.md }}>
              <Rich s={b.s} />
            </View>
          );
        if (b.t === 'li')
          return (
            <View key={i} style={{ flexDirection: 'row', paddingLeft: b.d * 18 }}>
              <T v="read" color={p.mute} style={{ width: 24 }}>
                {b.n ? `${b.n}.` : b.d ? '–' : '•'}
              </T>
              <View style={{ flex: 1 }}>
                <Rich s={b.s} />
              </View>
            </View>
          );
        if (b.t === 'pre')
          return (
            <ScrollView key={i} horizontal style={{ backgroundColor: p.soft, borderRadius: radius.md }} contentContainerStyle={{ padding: space.md }}>
              <Text style={{ fontFamily: 'monospace', fontSize: 13, lineHeight: 19, color: p.ink }}>{b.s}</Text>
            </ScrollView>
          );
        if (b.t !== 'table') return null;
        // table: first row is the header; each row reads as a card on a phone (no side-scrolling grid).
        const [head, ...rows] = b.rows;
        return (
          <View key={i} style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.md, overflow: 'hidden' }}>
            {rows.map((r, j) => (
              <View key={j} style={{ padding: space.md, borderTopWidth: j ? 1 : 0, borderTopColor: p.line, backgroundColor: j % 2 ? p.soft : 'transparent', gap: 2 }}>
                <Rich s={r[0]} v="h3" />
                {r.slice(1).map((c, k) =>
                  c ? (
                    <T key={k} v="body">
                      <Text style={{ color: p.mute }}>{head[k + 1] ? head[k + 1] + ': ' : ''}</Text>
                      {spans(c).map((x, m) => (x.b ? <Text key={m} style={{ fontFamily: fonts.head }}>{x.s}</Text> : x.s))}
                    </T>
                  ) : null,
                )}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}
