/**
 * Opened by the QR that server/pc/setup.ps1 prints on Nikhil's PC (targetupsc://pair?u=…&k=…).
 * Asks once before switching the AI server (a scanned code should never re-point the app silently),
 * then tests the connection so the result is visible right away.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { getAiServer, parsePair, ping, pingError, pingMessage, setAiServer } from '@/ai/client';
import { Box, Button, Screen, T } from '@/components/ui';
import { space, usePalette } from '@/theme/tokens';


export default function Pair() {
  const p = usePalette();
  const { u, k } = useLocalSearchParams<{ u?: string; k?: string }>();
  const pair = parsePair(typeof u === 'string' ? u : undefined, typeof k === 'string' ? k : undefined);
  const current = getAiServer().url;
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  if (!pair)
    return (
      <Screen back="Today" title="Connect to your PC">
        <T v="h2" style={{ marginTop: space.lg }}>
          This code is not a pairing code
        </T>
        <T v="small">Run server\pc\setup.ps1 on the PC and scan the QR code it shows.</T>
        <Button label="Open Settings" onPress={() => router.replace('/settings')} style={{ marginTop: space.lg }} />
      </Screen>
    );

  const connect = async () => {
    setAiServer(pair);
    setBusy(true);
    setStatus('Testing…');
    try {
      setStatus(pingMessage(await ping()));
    } catch (e) {
      setStatus(pingError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen back="Today" title="Connect to your PC">
      <T v="h2" style={{ marginTop: space.lg }}>
        Use this PC for Claude?
      </T>
      <Box tone="soft" style={{ marginTop: space.md }}>
        <T v="label">Address</T>
        <T v="h3">{pair.url.replace('https://', '')}</T>
        {current && current !== pair.url ? (
          <T v="small" style={{ marginTop: 6 }}>
            Replaces {current.replace('https://', '')}
          </T>
        ) : null}
      </Box>
      <T v="small" style={{ marginTop: space.sm }}>
        Grading, the tutor, news mapping and the other Claude features will run on your PC with your own sign-in. When the PC is off, the app falls back to its offline checks.
      </T>
      {status ? (
        <T v="body" color={status.startsWith('Connected') ? p.done : p.amber} style={{ marginTop: space.md }}>
          {status}
        </T>
      ) : null}
      {status.startsWith('Connected') ? (
        <Button kind="next" label="Done" onPress={() => router.replace('/')} style={{ marginTop: space.lg }} />
      ) : (
        <Button kind="next" label={busy ? 'Connecting…' : 'Connect'} disabled={busy} onPress={connect} style={{ marginTop: space.lg }} />
      )}
    </Screen>
  );
}
