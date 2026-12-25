import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Bar, Box, Button, LinkRow, Row, Screen, Sheet, T } from '@/components/ui';
import { unitById } from '@/content/books';
import { PATH, placeOf } from '@/core/book-plan';
import { getRate, PLACE_KEY, RATE_KEY, RATES, scriptOf, seconds, startLine, type Place } from '@/core/listen';
import { shortTitle } from '@/core/schedule';
import { useKV } from '@/data/kv';
import { hasVoiceSettings, isLive, listenTo, openVoiceSettings, pause, seek, setRate, useNow } from '@/data/narrator';
import { fonts, space, usePalette } from '@/theme/tokens';

/**
 * Listen mode: a unit read aloud. One sentence at a time on screen, large, with the one before it fading, so a glance
 * finds the place (segmenting). A recall question hides its answer until the voice says it. The one saffron control
 * is play; parts and speed open on demand.
 */
export default function Listen() {
  const { unit } = useLocalSearchParams<{ unit?: string }>();
  const p = usePalette();
  const now = useNow();
  const [last] = useKV<Place | null>(PLACE_KEY, null);
  const [rate] = useKV<number>(RATE_KEY, getRate());
  const [sheet, show] = useState<'parts' | 'speed' | null>(null);
  const hide = () => show(null);

  const live = isLive(now);
  const id = (live || now.status === 'done' ? now.unit : null) ?? unit ?? last?.unit ?? PATH[0].unit.id;
  const u = unitById(id);
  if (!u)
    return (
      <Screen back="Back" title="Listen">
        <T style={{ marginTop: space.lg }}>This unit is not in the app yet.</T>
      </Screen>
    );

  const s = scriptOf(u);
  const at = Math.min(now.unit === id && now.status !== 'idle' ? now.line : startLine(id, last), s.lines.length - 1);
  const line = s.lines[at];
  const before = s.lines[at - 1];
  const part = s.parts[line.part];
  const place = placeOf(id);
  const after = PATH[PATH.findIndex((x) => x.unit.id === id) + 1]?.unit;
  const going = live && now.status !== 'paused';
  const left = Math.max(1, Math.round(seconds(s.lines.slice(at)) / 60 / rate));
  const jump = (n: number) => {
    const to = Math.max(0, Math.min(s.lines.length - 1, n));
    if (live) seek(to);
    else listenTo(id, to);
  };

  return (
    <Screen back="Back" title="Listen">
      {place ? (
        <T v="label" style={{ marginTop: space.lg }}>
          Chapter {place.chapter}, {place.chapterTitle}
        </T>
      ) : null}
      <T v="h2" style={{ marginTop: 2 }}>
        {u.title}
      </T>

      <View style={{ minHeight: 300, justifyContent: 'center', paddingVertical: space.xl }}>
        <T v="note" color={p.band} style={{ fontFamily: fonts.bodyBold, marginBottom: space.sm }}>
          {line.kind === 'q' ? 'Your turn: answer aloud' : part.title}
        </T>
        {before && before.part === line.part ? (
          <T v="body" color={p.mute} numberOfLines={3} style={{ marginBottom: space.md }}>
            {before.show}
          </T>
        ) : null}
        <T v="h1" accessibilityLiveRegion="none" style={{ fontSize: line.show.length > 160 ? 20 : 24, lineHeight: line.show.length > 160 ? 29 : 33, fontFamily: fonts.head }}>
          {line.show}
        </T>
      </View>

      <Bar value={now.status === 'done' ? 1 : at / Math.max(1, s.lines.length - 1)} color={p.done} />
      <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
        <T v="note">
          Part {line.part + 1} of {s.parts.length}
        </T>
        <T v="note">{now.status === 'done' ? 'Finished' : `About ${left} min left`}</T>
      </Row>

      <Row style={{ justifyContent: 'space-evenly', marginTop: space.xl }}>
        <Control label="Say again" onPress={() => jump(at - 1)}>
          <Path d="M12 5V1L6 6l6 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z" fill={p.ink} />
        </Control>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={going ? 'Pause' : 'Play'}
          onPress={() => (going ? pause() : listenTo(id))}
          style={({ pressed }) => ({ width: 84, height: 84, borderRadius: 42, backgroundColor: p.sun, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : now.status === 'loading' ? 0.6 : 1 })}>
          <Svg width={40} height={40} viewBox="0 0 24 24">
            <Path d={going ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5v14l11-7z'} fill={p.onSun} />
          </Svg>
        </Pressable>
        <Control label="Skip" onPress={() => jump(at + 1)}>
          <Path d="M5 5v14l10-7zM17 5h3v14h-3z" fill={p.ink} />
        </Control>
      </Row>

      {now.error ? (
        <Box tone="amber" style={{ marginTop: space.xl }}>
          <T v="h3">{now.error === 'voice' ? 'No English voice answered' : 'The voice could not be played'}</T>
          <T v="body" style={{ marginTop: 4 }}>
            {hasVoiceSettings() ? 'Install “English (India)” in the phone’s text-to-speech settings, then press play.' : 'This browser has no voice to read with. Try the phone app.'}
          </T>
          {hasVoiceSettings() ? <Button small kind="quiet" style={{ marginTop: space.md, alignSelf: 'flex-start' }} label="Open voice settings" onPress={openVoiceSettings} /> : null}
        </Box>
      ) : null}

      <View style={{ marginTop: space.xl }}>
        <LinkRow label="Parts" right={part.title} onPress={() => show('parts')} />
        <LinkRow label="Speed" right={`${rate}×`} onPress={() => show('speed')} />
        <LinkRow label="Read this unit" onPress={() => router.push(`/unit/${id}`)} />
      </View>
      {after ? (
        <T v="note" style={{ marginTop: space.md }}>
          Up next: {shortTitle(after.title)}
        </T>
      ) : null}

      <Sheet open={sheet === 'parts'} onClose={hide} title="Parts">
        {s.parts.map((x, i) => (
          <LinkRow
            key={x.title}
            label={x.title}
            right={i === line.part ? 'Now' : `${Math.max(1, Math.round(seconds(s.lines.slice(x.at, s.parts[i + 1]?.at)) / 60 / rate))} min`}
            onPress={() => {
              hide();
              jump(x.at);
            }}
          />
        ))}
        <T v="note" style={{ marginTop: space.md }}>
          The mind map, the board and the practice questions need your eyes. They are in the unit.
        </T>
      </Sheet>
      <Sheet open={sheet === 'speed'} onClose={hide} title="Speed">
        {RATES.map((r) => (
          <LinkRow
            key={r}
            label={`${r}×`}
            hint={r === 1 ? 'Normal' : undefined}
            right={r === rate ? 'Now' : undefined}
            onPress={() => {
              setRate(r);
              hide();
            }}
          />
        ))}
        {hasVoiceSettings() ? <LinkRow label="Change the voice" hint="Phone settings" onPress={openVoiceSettings} /> : null}
      </Sheet>
    </Screen>
  );
}

function Control({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ width: 84, minHeight: 64, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Svg width={28} height={28} viewBox="0 0 24 24">
        {children}
      </Svg>
      <T v="note" style={{ marginTop: 4 }}>
        {label}
      </T>
    </Pressable>
  );
}
