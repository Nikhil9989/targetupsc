/**
 * Settings → Cloud backup. Design choices (docs/design-principles.md):
 * - Loss framing up front, once: what is at risk without a backup, in one line.
 * - One secret, one decision: a generated recovery code rather than a password to invent.
 * - Commitment check: typing the last group back proves the code was written down before it is hidden.
 * - Reassurance as status: "Backed up 12 min ago" replaces any need to think about it again.
 */
import { useState } from 'react';
import { Alert, Platform, TextInput, View } from 'react-native';

import { Box, Button, Row, Section, T } from '@/components/ui';
import { useKV } from '@/data/kv';
import { CFG_KEY, STATE_KEY, type CloudVersion, type SyncCfg, type SyncState, link, listVersions, newRecoveryCode, normalizeCode, restoreVersion, syncNow, unlink } from '@/data/sync';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

export const ago = (iso?: string) => {
  if (!iso) return 'never';
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (m < 48 * 60) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} days ago`;
};
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const kb = (b?: number) => (b ? (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1000))} KB`) : '');

function confirm(title: string, body: string, ok: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(`${title}\n\n${body}`) ?? true);
  return new Promise((res) => Alert.alert(title, body, [{ text: 'Cancel', style: 'cancel', onPress: () => res(false) }, { text: ok, style: 'destructive', onPress: () => res(true) }]));
}

type Step = 'off' | 'new-code' | 'enter-code';

export function CloudBackupSection() {
  const p = usePalette();
  const [cfg] = useKV<SyncCfg | null>(CFG_KEY, null);
  const [st] = useKV<SyncState>(STATE_KEY, {});
  const [step, setStep] = useState<Step>('off');
  const [code, setCode] = useState('');
  const [check, setCheck] = useState('');
  const [device, setDevice] = useState(Platform.OS === 'web' ? 'Laptop' : 'Phone');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [versions, setVersions] = useState<CloudVersion[] | null>(null);
  const input = { borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink, marginTop: 4, marginBottom: space.sm };

  const run = async (label: string, fn: () => Promise<string | void>) => {
    setBusy(label);
    setMsg('');
    try {
      const out = await fn();
      if (out) setMsg(out);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  const doLink = (c: string) =>
    run('Locking your vault…', async () => {
      const r = await link(c, device, (x) => setBusy(`Locking your vault… ${Math.round(x * 100)}%`));
      setStep('off');
      setCode('');
      setCheck('');
      return r.restored ? `Restored from your backup · ${r.pulled} items brought in. This phone now syncs too.` : 'First backup done. It now backs up on its own.';
    });

  if (cfg) {
    return (
      <Section title="Cloud backup" hint="Encrypted on this phone before it leaves. Only your recovery code opens it.">
        <Box tone={st.lastError && (!st.lastAt || st.lastErrorAt! > st.lastAt) ? 'amber' : 'done'}>
          <T v="h3">{st.lastAt ? `Backed up ${ago(st.lastAt)}` : 'Not backed up yet'}</T>
          <T v="small">
            {[cfg.device, kb(st.lastBytes), st.pulled ? `${st.pulled} changes brought in last time` : ''].filter(Boolean).join(' · ')}
          </T>
          {st.lastError && (!st.lastAt || st.lastErrorAt! > st.lastAt) ? <T v="small">Last try {ago(st.lastErrorAt)}: {st.lastError}</T> : null}
        </Box>
        <Row style={{ marginTop: space.sm, flexWrap: 'wrap' }}>
          <Button small label={busy && !busy.startsWith('Load') ? busy : 'Back up now'} disabled={!!busy} onPress={() => run('Backing up…', async () => void (await syncNow()))} />
          <Button small kind="quiet" label={versions ? 'Hide versions' : 'Older versions'} disabled={!!busy} onPress={() => (versions ? setVersions(null) : run('Loading…', async () => setVersions(await listVersions())))} />
        </Row>
        {msg ? <T v="small" style={{ marginTop: 6 }}>{msg}</T> : null}
        {versions ? (
          <View style={{ marginTop: space.sm }}>
            <T v="small">The last {versions.length} backups. Restoring one first saves today's state, so you can undo it.</T>
            {versions.map((v, i) => (
              <Row key={v.id} style={{ justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderColor: p.line }}>
                <T v="body">
                  {when(v.savedAt)} · {v.device} · {kb(v.bytes)}
                  {i === 0 ? ' · latest' : ''}
                </T>
                {i > 0 ? (
                  <Button
                    small
                    kind="ghost"
                    label="Restore"
                    disabled={!!busy}
                    onPress={async () => {
                      if (await confirm('Restore this backup?', `This phone goes back to ${when(v.savedAt)}. Today's state is saved first as its own version.`, 'Restore'))
                        run('Restoring…', async () => {
                          await restoreVersion(v.id);
                          setVersions(await listVersions());
                          return `Restored ${when(v.savedAt)}.`;
                        });
                    }}
                  />
                ) : null}
              </Row>
            ))}
          </View>
        ) : null}
        <Row style={{ marginTop: space.md, flexWrap: 'wrap' }}>
          <Button
            small
            kind="ghost"
            label="Stop on this phone"
            disabled={!!busy}
            onPress={async () => {
              if (await confirm('Stop cloud backup here?', 'Your data stays on this phone and the cloud copies stay safe. Link again any time with your recovery code.', 'Stop')) run('Stopping…', async () => void (await unlink(false)));
            }}
          />
          <Button
            small
            kind="quiet"
            label="Delete cloud copies"
            disabled={!!busy}
            onPress={async () => {
              if (await confirm('Delete every cloud backup?', 'All versions are deleted from the server. This phone keeps its data. This cannot be undone.', 'Delete')) run('Deleting…', async () => void (await unlink(true)));
            }}
          />
        </Row>
      </Section>
    );
  }

  return (
    <Section title="Cloud backup" hint="Today everything lives only on this phone. If it is lost, two years of cards and progress go with it.">
      {step === 'off' ? (
        <>
          <T v="body">Turn on an encrypted backup that also keeps a second phone or the web app in sync. You get one recovery code; write it on paper.</T>
          <Row style={{ marginTop: space.sm, flexWrap: 'wrap' }}>
            <Button
              small
              label="Turn on backup"
              onPress={() => {
                setCode(newRecoveryCode());
                setStep('new-code');
              }}
            />
            <Button small kind="ghost" label="I have a recovery code" onPress={() => setStep('enter-code')} />
          </Row>
        </>
      ) : null}

      {step === 'new-code' ? (
        <>
          <T v="label">Your recovery code</T>
          <Box tone="soft" style={{ marginTop: 4 }}>
            <T v="h2" selectable style={{ letterSpacing: 1, textAlign: 'center' }}>
              {code}
            </T>
          </Box>
          <T v="small" style={{ marginTop: 6 }}>
            Write it on paper and keep it with your documents. It is the only key: nobody, including this app's server, can open your backup without it, and it cannot be reset.
          </T>
          <T v="label" style={{ marginTop: space.md }}>
            Type the last four characters to confirm you wrote it down
          </T>
          <TextInput value={check} onChangeText={setCheck} autoCapitalize="characters" autoCorrect={false} maxLength={4} placeholder="····" placeholderTextColor={p.mute} accessibilityLabel="Last four characters of the code" style={input} />
          <T v="label">Name this device</T>
          <TextInput value={device} onChangeText={setDevice} autoCorrect={false} maxLength={30} accessibilityLabel="Device name" style={input} />
          <Row style={{ flexWrap: 'wrap' }}>
            <Button small label={busy || 'Start backing up'} disabled={!!busy || normalizeCode(check.padStart(24, '0'))?.slice(-4) !== code.replace(/-/g, '').slice(-4)} onPress={() => doLink(code)} />
            <Button small kind="quiet" label="Cancel" disabled={!!busy} onPress={() => setStep('off')} />
          </Row>
        </>
      ) : null}

      {step === 'enter-code' ? (
        <>
          <T v="body">Type the recovery code from your other phone. Your backup comes onto this one, and both stay in sync after that.</T>
          <TextInput value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" placeholderTextColor={p.mute} accessibilityLabel="Recovery code" style={input} />
          <T v="label">Name this device</T>
          <TextInput value={device} onChangeText={setDevice} autoCorrect={false} maxLength={30} accessibilityLabel="Device name" style={input} />
          <Row style={{ flexWrap: 'wrap' }}>
            <Button small label={busy || 'Restore and sync'} disabled={!!busy || !normalizeCode(code)} onPress={() => doLink(code)} />
            <Button small kind="quiet" label="Cancel" disabled={!!busy} onPress={() => setStep('off')} />
          </Row>
        </>
      ) : null}
      {msg ? <T v="small" style={{ marginTop: 6 }}>{msg}</T> : null}
    </Section>
  );
}
