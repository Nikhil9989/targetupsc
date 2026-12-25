import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, TextInput, View } from 'react-native';

import { aiConfigured, getAiServer, parsePairLink, ping, pingError, pingMessage, setAiServer } from '@/ai/client';
import { CloudBackupSection } from '@/components/cloud-backup';
import { RemindersSection } from '@/components/reminders';
import { Box, Button, Chip, LinkRow, Row, Screen, Section, T } from '@/components/ui';
import { getDeck, reviewLoad, setDeckMaxGap } from '@/core/deck';
import { getMaxGap, MAX_GAP_CHOICES } from '@/core/fsrs';
import { useProfile } from '@/core/profile';
import { fmt } from '@/core/time';
import { getSync, OUTBOX_KEY, parseLink, setLink, syncStudio, type SyncState } from '@/content/studio';
import { exportAll, useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

/** Settings: profile, Claude server, TeachMeBetter Studio Wi-Fi sync, backup. */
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
            <T v="h3">{fmt(Date.parse(profile.lockIn + 'T00:00:00+05:30'), { day: 'numeric', month: 'short', year: 'numeric' })}</T>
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
          Study hours a day
        </T>
        <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
          {[6, 7, 8, 9, 10, 11, 12].map((h) => (
            <Chip key={h} label={`${h} h`} selected={profile.hoursPerDay === h} onPress={() => setProfile({ hoursPerDay: h })} />
          ))}
        </Row>
        <T v="small">The Optionals keep their 2½ hours; every other block grows or shrinks to fit.</T>
        <T v="label" style={{ marginTop: space.lg }}>
          Optional
        </T>
        <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
          <Chip label="Both until lock-in" selected={!profile.chosenOptional} onPress={() => setProfile({ chosenOptional: null })} />
          <Chip label="PSIR" color={p.psir} selected={profile.chosenOptional === 'PSIR'} onPress={() => setProfile({ chosenOptional: 'PSIR' })} />
          <Chip label="Statistics" color={p.stat} selected={profile.chosenOptional === 'Statistics'} onPress={() => setProfile({ chosenOptional: 'Statistics' })} />
        </Row>
      </Section>

      <Section title="Claude (AI)" hint="Runs on your PC with your own Claude sign-in. Scan the QR code the PC shows, or paste its pairing link here.">
        <LinkRow label="How to connect your PC" hint="What it does, what works without it, the steps" href="/connect" />
        <T v="label">Server address</T>
        <TextInput
          value={ai.url}
          onChangeText={(url) => {
            const pair = parsePairLink(url);
            if (pair) {
              setAi(pair);
              setStatus('Filled in from the pairing link. Tap Save and test.');
            } else setAi({ ...ai, url });
          }}
          placeholder="https://your-pc.your-tailnet.ts.net, or paste the pairing link"
          placeholderTextColor={p.mute}
          autoCapitalize="none"
          autoCorrect={false}
          style={input}
        />
        <T v="label">App key</T>
        <TextInput value={ai.key} onChangeText={(key) => setAi({ ...ai, key })} placeholder="APP_KEY from server\.env on the PC" placeholderTextColor={p.mute} autoCapitalize="none" autoCorrect={false} secureTextEntry style={input} />
        <Row>
          <Button
            small
            label="Save and test"
            onPress={async () => {
              setAiServer(ai);
              setStatus('Testing…');
              try {
                setStatus(pingMessage(await ping()));
              } catch (e) {
                setStatus(pingError(e));
              }
            }}
          />
          <T v="small">{status}</T>
        </Row>
      </Section>

      <Section title="Focus lock" hint="Other apps stay closed during study blocks and at night until the work is done.">
        <LinkRow label="Focus lock" hint="Locks, apps that stay open, emergency contacts" href="/focus" />
      </Section>

      <RemindersSection />

      <RevisionGapSection />

      <CloudBackupSection />

      <StudioSection />

      <Section title="Indian Express" hint="Your subscription, inside the app. Sign in once in the reader and it stays signed in on this phone. Only your notes and the links are saved, never the articles.">
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/reader', params: { url: 'https://indianexpress.com/' } })}>
          <T v="h3" color={p.band}>
            Open the paper and sign in
          </T>
        </Pressable>
      </Section>

      <Section title="Help">
        <LinkRow label="Words used here" hint="Exam and app terms in plain words" href="/glossary" />
        <LinkRow label="The exam, paper by paper" href="/exam" />
      </Section>

      <Section title="Setup">
        <Pressable accessibilityRole="button" onPress={() => router.push('/onboarding')}>
          <T v="h3" color={p.band}>
            Run first-time setup again
          </T>
        </Pressable>
      </Section>

      <Section title="Your data" hint="A plain copy you keep yourself, besides the cloud backup. Device settings, keys and photos are left out.">
        <Pressable accessibilityRole="button" onPress={() => Share.share({ message: JSON.stringify(exportAll()), title: 'UPSC Prepare backup' })}>
          <T v="h3" color={p.band}>
            Export a copy
          </T>
        </Pressable>
      </Section>
    </Screen>
  );
}

/** How far apart a card's reviews may grow. Shows the cost of each choice before it is picked. */
function RevisionGapSection() {
  const [cap, setCap] = useState(getMaxGap());
  const deck = getDeck();
  return (
    <Section title="Revision cards" hint="The longest a card can go between reviews. Shorter keeps everything fresher but means more reviews each day.">
      <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
        {MAX_GAP_CHOICES.map((d) => (
          <Chip
            key={d}
            label={`${d} days`}
            selected={cap === d}
            onPress={() => {
              setDeckMaxGap(d);
              setCap(d);
            }}
          />
        ))}
      </Row>
      <T v="small">
        At {cap} days: about {reviewLoad(deck, cap)} reviews a day with your {deck.length} cards. Every card comes back at least every {cap} days, so nothing goes stale before an exam.
      </T>
    </Section>
  );
}

const ago = (t: number) => {
  if (!t) return 'never';
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

function StudioSection() {
  const p = usePalette();
  const [st] = useKV<SyncState>('tmb-sync', getSync());
  const [outbox] = useKV<unknown[]>(OUTBOX_KEY, []);
  const [link, setL] = useState(getSync().link);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const sync = async () => {
    if (!parseLink(link)) return setMsg('That is not a Studio link. It ends with #k= and a key.');
    setLink(link);
    setBusy(true);
    setMsg('Syncing…');
    try {
      const r = await syncStudio();
      setMsg(r.got ? `Got ${r.got} new or changed${r.news ? ` (${r.news} Indian Express article${r.news === 1 ? '' : 's'})` : ''}, ${r.n} lectures and books${r.sent ? `, sent ${r.sent} card edits` : ''}` : `Up to date, ${r.n} lectures and books`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Sync failed');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section title="TeachMeBetter Studio" hint="Lectures, PDFs, the Indian Express articles you read on your computer, and notes from the YouTube channels and websites you follow (📡 Daily sources). On the computer open Studio → 📱 Phone, switch it on and copy the link (the https …/studio one works away from home too). Syncs by itself when you open the app.">
      <TextInput
        value={link}
        onChangeText={setL}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="https://your-pc.ts.net/studio/phone/#k=…"
        placeholderTextColor={p.mute}
        accessibilityLabel="Studio pairing link"
        style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 15, color: p.ink }}
      />
      <Row style={{ marginTop: space.sm, alignItems: 'center' }}>
        <Button small label={busy ? 'Syncing…' : 'Sync now'} disabled={busy || !link.trim()} onPress={sync} />
        <T v="small" style={{ flex: 1 }}>
          {msg || (st.err ? st.err : st.at ? `Last sync ${ago(st.at)}, ${st.packs} lectures and books` : 'Not linked yet')}
        </T>
      </Row>
      {outbox.length ? (
        <T v="small" style={{ marginTop: 4 }}>
          {outbox.length} card rewrite{outbox.length === 1 ? '' : 's'} waiting to go to Studio.
        </T>
      ) : null}
    </Section>
  );
}
