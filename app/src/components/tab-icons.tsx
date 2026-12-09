import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Simple line icons, so the tab bar never relies on colour alone. */
export function TabIcon({ name, color, size = 24 }: { name: 'today' | 'learn' | 'practice' | 'countdown'; color: string; size?: number }) {
  const sw = 2;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      {name === 'today' && (
        <>
          <Circle cx={12} cy={12} r={8.5} />
          <Path d="M12 7.5V12l3 2" />
        </>
      )}
      {name === 'learn' && (
        <>
          <Path d="M3 6.5c3-1.5 6-1.5 9 0v12c-3-1.5-6-1.5-9 0z" />
          <Path d="M21 6.5c-3-1.5-6-1.5-9 0v12c3-1.5 6-1.5 9 0z" />
        </>
      )}
      {name === 'practice' && (
        <>
          <Rect x={4} y={3.5} width={16} height={17} rx={2.5} />
          <Path d="M8 9l2 2 4-4M8 15.5h8" />
        </>
      )}
      {name === 'countdown' && (
        <>
          <Path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9" />
        </>
      )}
    </Svg>
  );
}
