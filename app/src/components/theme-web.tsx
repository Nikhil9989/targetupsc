import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';

import { paperShort, type Anchor } from '@/content/syllabus';
import { fonts, paperColor, usePalette } from '@/theme/tokens';

/** Today's theme as a web of papers; thicker lines mean more topics (schema building, elaboration). */
export function ThemeWeb({ anchor, onPaper, selected }: { anchor: Anchor; onPaper?: (paper: string) => void; selected?: string }) {
  const p = usePalette();
  const papers = Object.keys(anchor.by_paper);
  const W = 340,
    H = 300,
    cx = 170,
    cy = 150,
    R = 108;
  return (
    <View style={{ width: '100%', aspectRatio: W / H, maxWidth: 420, alignSelf: 'center' }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        {papers.map((k, i) => {
          const a = (-90 + (360 / papers.length) * i) * (Math.PI / 180);
          const x = cx + R * Math.cos(a),
            y = cy + R * Math.sin(a);
          return <Line key={'l' + k} x1={cx} y1={cy} x2={x} y2={y} stroke={paperColor(p, k)} strokeOpacity={0.5} strokeWidth={1.5 + anchor.by_paper[k].length * 1.6} />;
        })}
        <Circle cx={cx} cy={cy} r={44} fill={p.bandBg} />
        <SvgText x={cx} y={cy + 5} textAnchor="middle" fontFamily={fonts.head} fontSize={13} fill="#fff">
          {anchor.title.length > 14 ? anchor.title.slice(0, 13) + '…' : anchor.title}
        </SvgText>
        {papers.map((k, i) => {
          const a = (-90 + (360 / papers.length) * i) * (Math.PI / 180);
          const x = cx + R * Math.cos(a),
            y = cy + R * Math.sin(a);
          const c = paperColor(p, k);
          const on = selected === k;
          return (
            <G key={k} onPress={() => onPaper?.(k)}>
              <Circle cx={x} cy={y} r={30} fill={on ? c : p.bg} stroke={c} strokeWidth={2.5} />
              <SvgText x={x} y={y + 4} textAnchor="middle" fontFamily={fonts.head} fontSize={11.5} fill={on ? '#fff' : c}>
                {paperShort(k)}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}
