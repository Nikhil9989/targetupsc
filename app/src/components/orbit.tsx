import { View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';

import type { Block } from '@/core/schedule';
import { hm } from '@/core/time';
import { fonts, usePalette } from '@/theme/tokens';

/** The day as a clock ring: one arc per study block (picture superiority, goal-gradient). */
export function Orbit({
  plan,
  done,
  nowIdx,
  sel,
  minutes,
  dayStart,
  onSelect,
  children,
}: {
  plan: Block[];
  done: number[];
  nowIdx: number;
  sel: number;
  minutes: number;
  dayStart: number;
  onSelect: (i: number) => void;
  children?: React.ReactNode;
}) {
  const p = usePalette();
  const W = 340,
    H = 320,
    cx = 170,
    cy = 160,
    R = 128;
  const T0 = dayStart,
    T1 = dayStart + 960,
    A0 = 120,
    SP = 300;
  const ang = (t: number) => ((A0 + ((t - T0) / (T1 - T0)) * SP) * Math.PI) / 180;
  const pt = (t: number, r: number) => [cx + r * Math.cos(ang(t)), cy + r * Math.sin(ang(t))];
  const arc = (a: number, b: number, r: number) => {
    const s = pt(a, r),
      e = pt(b, r),
      lg = ((b - a) / (T1 - T0)) * SP > 180 ? 1 : 0;
    return `M${s[0].toFixed(1)} ${s[1].toFixed(1)} A${r} ${r} 0 ${lg} 1 ${e[0].toFixed(1)} ${e[1].toFixed(1)}`;
  };
  const col = { rec: p.rec, gs: p.gs, anc: p.bandBg, psir: p.psir, stat: p.stat };
  const np = pt(Math.min(Math.max(minutes, T0), T1), R);
  const hours = [6, 9, 12, 15, 18, 21].filter((h) => h * 60 >= T0 && h * 60 <= T1);
  return (
    <View style={{ width: '100%', aspectRatio: W / H, alignSelf: 'center', maxWidth: 400 }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        <Path d={arc(T0, T1, R)} stroke={p.soft} strokeWidth={24} strokeLinecap="round" fill="none" />
        {plan.map((b, i) => {
          const c = done.includes(i) ? p.done : i === nowIdx ? p.sun : col[b.kind];
          return (
            <G key={b.id} onPress={() => onSelect(i)}>
              <Path d={arc(hm(b.start) + 3, hm(b.end) - 3, R)} stroke={c} strokeWidth={i === sel ? 32 : 24} fill="none" />
              <Path d={arc(hm(b.start), hm(b.end), R)} stroke="transparent" strokeWidth={44} fill="none" />
            </G>
          );
        })}
        {hours.map((h) => {
          const q = pt(h * 60, R + 27);
          return (
            <SvgText key={h} x={q[0]} y={q[1] + 4} textAnchor="middle" fontSize={12} fontFamily={fonts.head} fill={p.mute}>
              {(h > 12 ? h - 12 : h) + (h < 12 ? 'am' : 'pm')}
            </SvgText>
          );
        })}
        <Circle cx={np[0]} cy={np[1]} r={8} fill={p.bg} stroke={p.ink} strokeWidth={3} />
      </Svg>
      <View style={{ position: 'absolute', left: '22%', right: '22%', top: '24%', bottom: '18%', alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </View>
    </View>
  );
}
