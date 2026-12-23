import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, View, useWindowDimensions, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { T, useSheetClose } from '@/components/ui';
import { slideUrl, type Deck } from '@/content/decks';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/**
 * Slides swiped one at a time. A tap on the left third goes back, anywhere else goes forward, as on a clicker;
 * `onTap` hears the tap first (the presenter uses it to show its controls).
 */
export function SlidePager({ d, index, onIndex, width, height, onTap }: { d: Deck; index: number; onIndex: (i: number) => void; width: number; height: number; onTap?: () => void }) {
  const list = useRef<FlatList<number>>(null);
  const shown = useRef(index);
  useEffect(() => {
    if (index !== shown.current && width > 0) {
      shown.current = index;
      list.current?.scrollToIndex({ index, animated: true });
    }
  }, [index, width]);
  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== shown.current && i >= 0 && i < d.slides) {
      shown.current = i;
      onIndex(i);
    }
  };
  if (width <= 0) return null;
  return (
    <FlatList
      ref={list}
      // A new width (turning the phone) remounts the list at the same slide.
      key={`${d.id}-${Math.round(width)}`}
      data={Array.from({ length: d.slides }, (_, i) => i)}
      keyExtractor={(i) => String(i)}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      initialScrollIndex={index}
      getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
      onMomentumScrollEnd={settle}
      onScrollEndDrag={Platform.OS === 'web' ? settle : undefined}
      windowSize={3}
      initialNumToRender={2}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="image"
          accessibilityLabel={`Slide ${item + 1} of ${d.slides}`}
          accessibilityHint="Tap the right side for the next slide, the left side for the previous one"
          onPress={(e) => {
            onTap?.();
            const back = e.nativeEvent.locationX < width / 3;
            const to = Math.max(0, Math.min(d.slides - 1, item + (back ? -1 : 1)));
            if (to !== item) onIndex(to);
          }}
          style={{ width, height, justifyContent: 'center' }}>
          <Image source={{ uri: slideUrl(d, item) }} style={{ width, height }} contentFit="contain" cachePolicy="disk" transition={120} recyclingKey={`${d.id}-${item}`} />
        </Pressable>
      )}
    />
  );
}

/** Full screen on black, turned to landscape. Controls show on a tap and fade after 2.5 s; Back exits. */
export function Presenter({ d, start, onClose }: { d: Deck; start: number; onClose: (at: number) => void }) {
  const { width, height } = useWindowDimensions();
  const [i, setI] = useState(start);
  const [awake, setAwake] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wake = () => {
    setAwake(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAwake(false), 2500);
  };
  useEffect(() => {
    wake();
    if (Platform.OS !== 'web' && d.w > d.h) ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    return () => {
      if (timer.current) clearTimeout(timer.current);
      if (Platform.OS !== 'web') ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => onClose(i);
  const go = (n: number) => {
    setI(Math.max(0, Math.min(d.slides - 1, n)));
    wake();
  };
  return (
    <Modal visible animationType="fade" supportedOrientations={['portrait', 'landscape']} onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <StatusBar hidden />
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <SlidePager d={d} index={i} onIndex={go} width={width} height={height} onTap={wake} />
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.12)' }}>
          <View style={{ width: `${((i + 1) / d.slides) * 100}%`, height: 3, backgroundColor: '#ff8a1f' }} />
        </View>
        {awake ? (
          <View style={{ position: 'absolute', bottom: 16, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(20,22,36,0.85)', borderRadius: radius.pill, padding: 6 }}>
            <Ctl label="‹" a11y="Previous slide" onPress={() => go(i - 1)} />
            <T v="note" color="#fff" style={{ minWidth: 64, textAlign: 'center', fontFamily: fonts.head }}>
              {i + 1} / {d.slides}
            </T>
            <Ctl label="›" a11y="Next slide" onPress={() => go(i + 1)} />
            <Ctl label="Exit" a11y="Stop presenting" onPress={close} wide />
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

function Ctl({ label, a11y, onPress, wide }: { label: string; a11y: string; onPress: () => void; wide?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} hitSlop={6} style={({ pressed }) => ({ minWidth: 48, minHeight: 48, paddingHorizontal: wide ? 16 : 0, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? 'rgba(255,255,255,0.15)' : 'transparent' })}>
      <T v={wide ? 'note' : 'h2'} color="#fff" style={{ fontFamily: fonts.head }}>
        {label}
      </T>
    </Pressable>
  );
}

/** A deck as one row: its first slide, its name and size, then Present. The row opens it to read through. */
export function DeckRow({ d, title }: { d: Deck; title?: string }) {
  const p = usePalette();
  const [presenting, setPresenting] = useState(false);
  const closeSheet = useSheetClose();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: p.soft, borderRadius: radius.md, padding: space.sm, paddingRight: space.md, marginTop: space.sm }}>
      <Pressable accessibilityRole="link" accessibilityLabel={`Open the slides: ${title ?? d.title}`} onPress={() => (closeSheet(), router.push(`/slides/${d.id}`))} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Image source={{ uri: slideUrl(d, 0) }} style={{ width: 88, aspectRatio: d.w / d.h, borderRadius: radius.sm, backgroundColor: p.line }} contentFit="cover" cachePolicy="disk" />
        <View style={{ flex: 1 }}>
          <T v="h3" numberOfLines={2}>
            {title ?? (d.label ? `Slides: ${d.label}` : 'Slides')}
          </T>
          <T v="small">{d.slides} slides</T>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Present full screen" onPress={() => setPresenting(true)} style={({ pressed }) => ({ backgroundColor: p.bandBg, borderRadius: radius.pill, paddingHorizontal: 16, minHeight: 40, justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
        <T v="note" color={p.onBand} style={{ fontFamily: fonts.head }}>
          Present
        </T>
      </Pressable>
      {presenting ? <Presenter d={d} start={0} onClose={() => setPresenting(false)} /> : null}
    </View>
  );
}

/** Measures the width it is given, for a pager inside a padded screen. */
export function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(0);
  return [w, (e) => setW(e.nativeEvent.layout.width)];
}
