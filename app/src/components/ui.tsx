/** Shared building blocks. Labels, not paragraphs; one hint per section; details one tap away. */
import { router, type Href } from 'expo-router';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  PanResponder,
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

import { fonts, radius, space, type as ts, usePalette, type Palette } from '@/theme/tokens';

type Variant = 'hero' | 'h1' | 'h2' | 'h3' | 'body' | 'read' | 'small' | 'note' | 'label' | 'num';

const variantStyle = (p: Palette, v: Variant): TextStyle =>
  (({
    // Numerals are the one loud thing: heavy, tight, tabular so counts don't jitter as they change.
    hero: { fontFamily: fonts.headHeavy, fontSize: ts.hero, lineHeight: ts.hero + 2, color: p.ink, letterSpacing: -2, fontVariant: ['tabular-nums'] },
    h1: { fontFamily: fonts.headHeavy, fontSize: ts.h1, lineHeight: 33, color: p.ink, letterSpacing: -0.5 },
    h2: { fontFamily: fonts.head, fontSize: ts.h2, lineHeight: 26, color: p.ink, letterSpacing: -0.2 },
    h3: { fontFamily: fonts.head, fontSize: ts.h3, lineHeight: 22, color: p.ink },
    body: { fontFamily: fonts.body, fontSize: ts.body, lineHeight: 24, color: p.ink },
    // Study reading: one step up and a 1.65 line, so a paragraph of lesson text never feels like a wall.
    read: { fontFamily: fonts.body, fontSize: ts.read, lineHeight: 28, color: p.ink },
    small: { fontFamily: fonts.body, fontSize: ts.small, lineHeight: 21, color: p.mute },
    note: { fontFamily: fonts.body, fontSize: ts.note, lineHeight: 22, color: p.mute },
    // Labels stay in sentence case: quieter than the heading they sit near, never shouting.
    label: { fontFamily: fonts.bodyBold, fontSize: ts.label, lineHeight: 18, color: p.mute },
    num: { fontFamily: fonts.headHeavy, fontSize: ts.num, lineHeight: 28, color: p.ink, letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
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
    <View style={[{ maxWidth: 560, width: '100%', alignSelf: 'center' }, !scroll && { flex: 1 }, pad && { paddingHorizontal: space.lg }]}>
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
    <View style={[{ marginTop: space.xxl }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <T v="h2">{title}</T>
        {right}
      </View>
      {hint ? (
        <T v="small" style={{ marginTop: 4, marginBottom: space.md }}>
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
  // A box is a soft tile, never an outlined card: fewer lines on screen, and the tone alone says what it holds.
  const bg = tone === 'band' ? p.bandBg : tone === 'amber' ? p.amberSoft : tone === 'done' ? p.doneSoft : p.soft;
  return (
    <View style={[{ backgroundColor: bg, borderRadius: radius.md, padding: space.lg }, style]}>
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
          paddingVertical: small ? 8 : 14,
          paddingHorizontal: small ? 14 : 22,
          minHeight: small ? 36 : 48,
          justifyContent: 'center',
          alignItems: 'center',
          borderWidth: kind === 'ghost' ? 1.5 : 0,
          borderColor: p.band,
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        },
        style,
      ]}>
      <Text style={{ fontFamily: fonts.head, fontSize: small ? 14 : 16, color: fg, textAlign: 'center' }}>{label}</Text>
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
        paddingVertical: 6,
        paddingHorizontal: 12,
        backgroundColor: selected ? c : 'transparent',
        borderWidth: 1,
        borderColor: c,
        marginRight: 6,
        marginBottom: 6,
      }}>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: ts.label, color: selected ? '#fff' : c }}>{label}</Text>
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

/** Closes the sheet a row or button sits in, so a new screen never opens underneath it. No-op outside a sheet. */
const SheetClose = createContext<() => void>(() => {});
export const useSheetClose = () => useContext(SheetClose);

/**
 * On-demand detail: slides up over the screen it belongs to. Closes on the ✕, a tap outside, a pull down on the
 * top edge, or Android's back. The title stays put while the content scrolls.
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const p = usePalette();
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  const [pull] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 8 && g.dy > Math.abs(g.dx),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 40) close.current();
      },
    }),
  );
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <SheetClose.Provider value={onClose}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(23,27,61,0.45)' }} onPress={onClose} accessibilityLabel="Close" />
          <View style={{ backgroundColor: p.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: '85%', paddingBottom: 24 }}>
            <View {...pull.panHandlers}>
              <View style={{ alignItems: 'center', paddingTop: 10 }}>
                <View style={{ width: 40, height: 4, borderRadius: 4, backgroundColor: p.line }} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: space.lg, paddingRight: space.sm, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
                <T v="h2" style={{ flex: 1 }}>
                  {title}
                </T>
                <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close panel" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <T v="h3" color={p.mute}>
                    ✕
                  </T>
                </Pressable>
              </View>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, paddingTop: space.sm, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
              {children}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </SheetClose.Provider>
    </Modal>
  );
}

export function Row({ children, style, gap = space.sm }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

/** A tappable row that goes somewhere, or opens a sheet. `due` marks the right-hand word when it needs you. */
export function LinkRow({ label, hint, href, right, due, onPress }: { label: string; hint?: string; href?: Href; right?: string; due?: boolean; onPress?: () => void }) {
  const p = usePalette();
  const closeSheet = useSheetClose();
  return (
    <Pressable
      accessibilityRole={href ? 'link' : 'button'}
      onPress={() => {
        if (onPress) return onPress();
        closeSheet();
        if (href) router.push(href);
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        minHeight: 52,
        borderBottomWidth: StyleSheet.hairlineWidth * 2,
        borderBottomColor: p.line,
        opacity: pressed ? 0.7 : 1,
      })}>
      <View style={{ flex: 1 }}>
        <T v="h3">{label}</T>
        {hint ? <T v="small">{hint}</T> : null}
      </View>
      {right ? (
        <T v="small" color={due ? p.amber : undefined} style={{ marginRight: 8, maxWidth: 130, textAlign: 'right', ...(due ? { fontFamily: fonts.bodyBold } : null) }}>
          {right}
        </T>
      ) : null}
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
