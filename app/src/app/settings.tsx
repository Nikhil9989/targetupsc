import { useState } from 'react';
import { Pressable, Share, TextInput, View } from 'react-native';

import { aiConfigured, getAiServer, health, setAiServer } from '@/ai/client';
import { Box, Button, Chip, Row, Screen, Section, T } from '@/components/ui';
import { useProfile } from '@/core/profile';
import { exportAll } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/** Settings (phase 1 essentials). Phase 4 brings the full onboarding and the Studio Wi-Fi sync. */
export default function Settings() {
  const p = usePalette();
  const [profile, setProfile] = useProfile();
  const [ai, setAi] = useState(getAiServer());
  const [status, setStatus] = useState<string>(aiConfigured() ? 'Saved' : 'Not set up');
  const input = { borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink, marginTop: 4, marginBottom: space.md };

  return (
    <Screen back="Today" title="Settings">
      <Section title="You" hint="The plan is built around these.">
        <Box tone="soft">
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="body">Target</T>
            <T v="h3">{profile.target}, one attempt</T>
          </Row>
          <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
            <T v="body">Paper A language</T>
            <T v="h3">{profile.paperA}</T>
          </Row>
          <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
            <T v="body">Optional lock-in</T>
            <T v="h3">{profile.lockIn}</T>
          </Row>
        </Box>
        <T v="label" style={{ marginTop: space.lg }}>
          Wake time
        </T>
        <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
          {['04:30', '05:00', '05:30', '06:00', '06:30', '07:00'].map((w) => (
            <Chip key={w} label={w} selected={profile.wake === w} onPress={() => setProfile({ wake: w })} />
          ))}
        </Row>
        <T v="small">The day plan starts 30 minutes after you wake.</T>
        <T v="label" style={{ marginTop: space.lg }}>
          Optional
        </T>
        <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
          <Chip label="Both until lock-in" selected={!profile.chosenOptional} onPress={() => setProfile({ chosenOptional: null })} />
          <Chip label="PSIR" color={p.psir} selected={profile.chosenOptional === 'PSIR'} onPress={() => setProfile({ chosenOptional: 'PSIR' })} />
          <Chip label="Statistics" color={p.stat} selected={profile.chosenOptional === 'Statistics'} onPress={() => setProfile({ chosenOptional: 'Statistics' })} />
        </Row>
      </Section>

      <Section title="Claude (AI)" hint="Grading your explanations, the tutor and card making go through your own small server, so the API key never sits on this phone.">
        <T v="label">Server address</T>
        <TextInput value={ai.url} onChangeText={(url) => setAi({ ...ai, url })} placeholder="https://your-server or http://192.168.x.x:8787" placeholderTextColor={p.mute} autoCapitalize="none" autoCorrect={false} style={input} />
        <T v="label">App key</T>
        <TextInput value={ai.key} onChangeText={(key) => setAi({ ...ai, key })} placeholder="The APP_KEY you set on the server" placeholderTextColor={p.mute} autoCapitalize="none" autoCorrect={false} secureTextEntry style={input} />
        <Row>
          <Button
            small
            label="Save and test"
            onPress={async () => {
              setAiServer(ai);
              setStatus('Testing…');
              try {
                const h = await health();
                setStatus(h.ok ? (h.ai ? `Connected · ${h.model}` : 'Server up, but it has no Claude key') : 'Server answered, not ok');
              } catch {
                setStatus('Could not reach the server');
              }
            }}
          />
          <T v="small">{status}</T>
        </Row>
      </Section>

      <Section title="TeachMeBetter Studio" hint="Wi-Fi sync with the desktop lecture engine arrives in phase 4. Packs already stored on this phone show in the revision inbox and on topic pages.">
        <View />
      </Section>

      <Section title="Your data" hint="Everything is stored on this phone. Export a backup now and then.">
        <Pressable accessibilityRole="button" onPress={() => Share.share({ message: JSON.stringify(exportAll()), title: 'UPSC Prepare backup' })}>
          <T v="h3" color={p.band}>
            Export a backup
          </T>
        </Pressable>
      </Section>
    </Screen>
  );
}
