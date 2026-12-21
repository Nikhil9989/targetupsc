import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Presenter, SlidePager, useWidth } from '@/components/slides';
import { Button, Row, Screen, T, Why } from '@/components/ui';
import { unitById } from '@/content/books';
import { slideUrl, useDecks } from '@/content/decks';
import { radius, space, usePalette } from '@/theme/tokens';

/**
 * One slide deck, read through at your own pace: swipe or tap through the slides, jump with the strip below, or
 * Present to show it full screen in landscape (to yourself, or cast to a TV).
 */
export default function DeckScreen() {
  const p = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useDecks().find((x) => x.id === String(id));
  const [i, setI] = useState(0);
  const [presenting, setPresenting] = useState(false);
  const [w, onLayout] = useWidth();

  if (!d)
    return (
      <Screen back="Back" title="Slides">
        <T v="body" style={{ marginTop: space.lg }}>
          This deck is not here. If it was added just now, check your connection and open it again.
        </T>
      </Screen>
    );
  const u = d.unit ? unitById(d.unit) : undefined;
  const h = w ? (w * d.h) / d.w : 0;
  return (
    <Screen back={u ? 'Unit' : 'Back'} title="Slides">
      <T v="label" style={{ marginTop: space.lg }}>
        {d.label ? `${d.label} deck · ` : ''}
        {d.slides} slides · made {d.made}
      </T>
      <T v="h1">{d.title}</T>
      <View onLayout={onLayout} style={{ marginTop: space.md, borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#000', height: h || undefined, aspectRatio: h ? undefined : d.w / d.h }}>
        <SlidePager d={d} index={i} onIndex={setI} width={w} height={h} />
      </View>
      <Row style={{ marginTop: space.md, alignItems: 'center' }} gap={space.sm}>
        <Button small kind="quiet" label="‹" accessibilityLabel="Previous slide" disabled={i === 0} onPress={() => setI(i - 1)} />
        <T v="h3" style={{ minWidth: 64, textAlign: 'center' }} accessibilityLiveRegion="polite">
          {i + 1} / {d.slides}
        </T>
        <Button small kind="quiet" label="›" accessibilityLabel="Next slide" disabled={i === d.slides - 1} onPress={() => setI(i + 1)} />
        <View style={{ flex: 1 }} />
        <Button small label="Present" onPress={() => setPresenting(true)} />
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: space.md }} contentContainerStyle={{ gap: space.sm, paddingVertical: 2 }}>
        {Array.from({ length: d.slides }, (_, k) => (
          <Pressable key={k} accessibilityRole="button" accessibilityLabel={`Slide ${k + 1}`} accessibilityState={{ selected: k === i }} onPress={() => setI(k)} style={{ borderRadius: radius.sm + 2, borderWidth: 2, borderColor: k === i ? p.sun : 'transparent' }}>
            <Image source={{ uri: slideUrl(d, k) }} style={{ width: 112, aspectRatio: d.w / d.h, borderRadius: radius.sm, backgroundColor: p.line }} contentFit="cover" cachePolicy="disk" />
            <T v="small" color="#fff" style={{ position: 'absolute', left: 5, bottom: 4, backgroundColor: 'rgba(0,0,0,0.65)', paddingHorizontal: 5, borderRadius: 4, overflow: 'hidden' }}>
              {k + 1}
            </T>
          </Pressable>
        ))}
      </ScrollView>
      {u ? (
        <Pressable accessibilityRole="link" onPress={() => router.push(`/unit/${u.id}`)} style={{ marginTop: space.lg }}>
          <T v="note">
            Check every number against the unit: <T v="note" color={p.band}>live data in {u.title}</T>
          </T>
        </Pressable>
      ) : null}
      <Why
        items={[
          ['Swipe, or tap the right side', 'Moving on is one small action, so the slides keep pace with your thinking (low friction).'],
          ['The whole deck in a strip', 'Seeing every slide at once tells you where you are and how much is left (orientation, goal-gradient).'],
          ['Present turns the phone', 'Full screen on black leaves only the slide to look at (attention, cognitive load).'],
        ]}
      />
      {presenting ? (
        <Presenter
          d={d}
          start={i}
          onClose={(at) => {
            setPresenting(false);
            setI(at);
          }}
        />
      ) : null}
    </Screen>
  );
}
