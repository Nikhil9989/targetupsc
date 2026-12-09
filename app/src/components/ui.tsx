/** Shared building blocks. Labels, not paragraphs; one hint per section; details one tap away. */
import { router, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { fonts, radius, space, usePalette, type Palette } from '@/theme/tokens';

type Variant = 'hero' | 'h1' | 'h2' | 'h3' | 'body' | 'small' | 'label' | 'num';

const variantStyle = (p: Palette, v: Variant): TextStyle =>
  (({
    hero: { fontFamily: fonts.headHeavy, fontSize: 64, lineHeight: 68, color: p.ink, letterSpacing: -1.5 },
    h1: { fontFamily: fonts.headHeavy, fontSize: 26, lineHeight: 31, color: p.ink, letterSpacing: -0.4 },
    h2: { fontFamily: fonts.head, fontSize: 19, lineHeight: 24, color: p.ink },
    h3: { fontFamily: fonts.head, fontSize: 16, lineHeight: 21, color: p.ink },
    body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: p.ink },
    small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: p.mute },
    label: { fontFamily: fonts.head, fontSize: 11.5, letterSpacing: 1, textTransform: 'uppercase' as const, color: p.mute },
    num: { fontFamily: fonts.headHeavy, fontSize: 22, color: p.ink },
  }) as Record<Variant, TextStyle>)[v];

export function T({ v = 'body', style, color, ...rest }: TextProps & { v?: Variant; color?: string }) {
  const p = usePalette();
  return <Text {...rest} style={[variantStyle(p, v), color ? { color } : null, style]} />;
}

export function Screen({
  children,
  title,
  back,
  onBack,
  right,
  scroll = true,
  pad = true,
}: {
  children: ReactNode;
  title?: string;
  back?: string;
  /** In-screen back (a step inside one route); shows ‹ Back. */
  onBack?: () => void;
  right?: ReactNode;
  scroll?: boolean;
  pad?: boolean;
}) {
  const p = usePalette();
  const body = (
    <View style={[{ maxWidth: 560, width: '100%', alignSelf: 'center' }, pad && { paddingHorizontal: space.lg }]}>
      {children}
    </View>
  );
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: p.bg }}>
      {(title || back || onBack) && (
        <View style={[styles.header, { borderBottomColor: p.line }]}>
          {back || onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Back' + (back ? ' to ' + back : '')}
              hitSlop={12}
              onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}>
              <T v="h3" color={p.band}>
                ‹ {back ?? 'Back'}
              </T>
            </Pressable>
          ) : (
            <View />
          )}
          {title ? (
            <T v="h3" style={{ position: 'absolute', left: 0, right: 0, textAlign: 'center' }} pointerEvents="none">
              {title}
            </T>
          ) : null}
          <View>{right}</View>
        </View>
      )}
      {scroll ? (
        <ScrollView contentContainerStyle={{ paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{body}</View>
      )}
    </SafeAreaView>
  );
}

export function Section({ title, hint, right, children, style }: { title: string; hint?: string; right?: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginTop: space.xl }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <T v="h2">{title}</T>
        {right}
      </View>
      {hint ? (
        <T v="small" style={{ marginTop: 2, marginBottom: space.md }}>
          {hint}
        </T>
      ) : (
        <View style={{ height: space.md }} />
      )}
      {children}
    </View>
  );
}

export function Box({ children, style, tone }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'soft' | 'band' | 'amber' | 'done' }) {
  const p = usePalette();
  const bg = tone === 'soft' ? p.soft : tone === 'band' ? p.bandBg : tone === 'amber' ? p.amberSoft : tone === 'done' ? p.doneSoft : p.bg;
  return (
    <View style={[{ backgroundColor: bg, borderRadius: radius.md, borderWidth: tone ? 0 : 1, borderColor: p.line, padding: space.lg }, style]}>
      {children}
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  small,
  disabled,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress?: () => void;
  kind?: 'primary' | 'next' | 'ghost' | 'done' | 'quiet';
  small?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const p = usePalette();
  const bg = { primary: p.bandBg, next: p.sun, ghost: 'transparent', done: p.done, quiet: p.soft }[kind];
  const fg = { primary: p.onBand, next: p.onSun, ghost: p.band, done: '#fff', quiet: p.ink }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderRadius: radius.pill,
          paddingVertical: small ? 8 : 13,
          paddingHorizontal: small ? 14 : 22,
          alignItems: 'center',
          borderWidth: kind === 'ghost' ? 1.5 : 0,
          borderColor: p.band,
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        },
        style,
      ]}>
      <Text style={{ fontFamily: fonts.head, fontSize: small ? 14 : 16, color: fg }}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, color, onPress, selected }: { label: string; color?: string; onPress?: () => void; selected?: boolean }) {
  const p = usePalette();
  const c = color ?? p.band;
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={onPress ? { selected } : undefined}
      style={{
        borderRadius: radius.pill,
        paddingVertical: 5,
        paddingHorizontal: 11,
        backgroundColor: selected ? c : 'transparent',
        borderWidth: 1.5,
        borderColor: c,
        marginRight: 6,
        marginBottom: 6,
      }}>
      <Text style={{ fontFamily: fonts.head, fontSize: 12.5, color: selected ? '#fff' : c }}>{label}</Text>
    </Pressable>
  );
}

export function Bar({ value, color, height = 8, track }: { value: number; color?: string; height?: number; track?: string }) {
  const p = usePalette();
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track ?? p.soft, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height, backgroundColor: color ?? p.done, borderRadius: height }} />
    </View>
  );
}

export function Ring({ value, size = 120, stroke = 12, color, children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const p = usePalette();
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={p.soft} strokeWidth={stroke} fill="none" />
        {f > 0 && (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color ?? p.done}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${C * f} ${C}`}
          />
        )}
      </Svg>
      {children}
    </View>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const p = usePalette();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(8,12,30,0.45)' }} onPress={onClose} accessibilityLabel="Close" />
      <View style={{ backgroundColor: p.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: '85%', paddingBottom: 24 }}>
        <View style={{ alignItems: 'center', paddingTop: 10 }}>
          <View style={{ width: 40, height: 4, borderRadius: 4, backgroundColor: p.line }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: space.lg, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
          {title ? (
            <T v="h2" style={{ marginBottom: space.md }}>
              {title}
            </T>
          ) : null}
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

/** "Why it looks like this": the psychology behind the screen, folded away. */
export function Why({ items }: { items: [string, string][] }) {
  const [open, setOpen] = useState(false);
  const p = usePalette();
  return (
    <View style={{ marginTop: space.xxl }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <T v="h3" color={p.band}>
          {open ? '▾' : '▸'} Why it looks like this
        </T>
      </Pressable>
      {open &&
        items.map(([h, b]) => (
          <T key={h} v="small" style={{ marginTop: space.sm }}>
            <T v="small" style={{ fontFamily: fonts.bodyBold, color: p.ink }}>
              {h}.{' '}
            </T>
            {b}
          </T>
        ))}
    </View>
  );
}

export function Row({ children, style, gap = space.sm }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

/** A tappable row that goes somewhere. */
export function LinkRow({ label, hint, href, right, onPress }: { label: string; hint?: string; href?: Href; right?: string; onPress?: () => void }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress ?? (() => href && router.push(href))}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: p.line,
        opacity: pressed ? 0.7 : 1,
      })}>
      <View style={{ flex: 1 }}>
        <T v="h3">{label}</T>
        {hint ? <T v="small">{hint}</T> : null}
      </View>
      {right ? <T v="small" style={{ marginRight: 8 }}>{right}</T> : null}
      <T v="h3" color={p.mute}>
        ›
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 52,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
});
