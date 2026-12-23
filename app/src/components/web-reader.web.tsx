/**
 * Web build of the reader. Newspapers refuse to load inside another site's frame, so on the web the
 * article opens in a new tab, and you paste its text here to map it (the text is used once, not kept).
 */
import { forwardRef, useImperativeHandle, useState } from 'react';
import { Linking, TextInput, View } from 'react-native';

import { Box, Button, T } from '@/components/ui';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

import type { Extracted, Nav, ReaderHandle } from './web-reader';

export const EXTRACT_JS = '';
export type { Extracted, Nav, ReaderHandle };

export const WebReader = forwardRef<ReaderHandle, { url: string; onNav: (n: Nav) => void; onLoaded?: () => void; zoom?: number }>(function WebReader({ url, onNav }, ref) {
  const p = usePalette();
  const [text, setText] = useState('');
  const [cur, setCur] = useState(url);
  useImperativeHandle(ref, () => ({
    extract: async () => ({ url: cur, title: '', text }),
    back: () => {},
    go: (u: string) => {
      setCur(u);
      onNav({ url: u, title: '', canGoBack: false });
    },
  }));
  return (
    <View style={{ flex: 1, padding: space.lg }}>
      <Box tone="soft">
        <T v="body">On the web the paper opens in its own tab. On the Android app it opens right here, signed in.</T>
        <Button small label="Open the article" onPress={() => Linking.openURL(cur)} style={{ marginTop: space.sm, alignSelf: 'flex-start' }} />
      </Box>
      <T v="label" style={{ marginTop: space.lg }}>
        Paste the article text to map it
      </T>
      <TextInput
        multiline
        value={text}
        onChangeText={setText}
        accessibilityLabel="Article text"
        placeholder="Select all in the article, copy, paste here"
        placeholderTextColor={p.mute}
        style={{ flex: 1, minHeight: 160, borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, marginTop: 6, fontFamily: fonts.body, fontSize: 15, color: p.ink, textAlignVertical: 'top' }}
      />
    </View>
  );
});
