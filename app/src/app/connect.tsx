import { router } from 'expo-router';

import { Box, Button, Row, Screen, Section, T, Why } from '@/components/ui';
import { aiConfigured } from '@/ai/client';
import { getSync } from '@/content/studio';
import { space, usePalette } from '@/theme/tokens';

const WITH: [string, string][] = [
  ['Explain it in your own words', 'Claude marks your explanation sentence by sentence.'],
  ['Lessons', 'Claude writes the lesson for a theme that has only an outline.'],
  ['Answer review', 'Photos of a handwritten answer, marked on the UPSC rubric.'],
  ['Tutor', 'Any topic broken down at your level.'],
  ['News', 'Today’s stories, tied to syllabus topics.'],
  ['Revision rounds', 'Fresh questions on what you studied this week.'],
];
const WITHOUT: [string, string][] = [
  ['Day plan, revision cards, quizzes, mocks, maps', 'Work fully offline.'],
  ['Explain and answer writing', 'An offline check looks for the key ideas, and you mark your own answer.'],
  ['Learn', 'The monsoon has a full lesson; other themes show the syllabus outline and each topic’s reading list.'],
];

/** Plain-language guide to the one piece of setup the AI features need: the PC as the app's Claude. */
export default function Connect() {
  const p = usePalette();
  const ai = aiConfigured();
  const studio = !!getSync().link;
  return (
    <Screen back="Settings" title="Connect your PC">
      <Box tone={ai ? 'done' : 'soft'} style={{ marginTop: space.lg }}>
        <T v="h3">{ai ? 'Your PC is connected' : 'Not connected yet'}</T>
        <T v="small" style={{ marginTop: 2 }}>
          {ai ? 'Claude features run on it whenever it is on.' : 'Everything below the line “Without it” already works.'}
        </T>
      </Box>

      <Section title="What it is" hint="About 20 minutes, once.">
        <T v="body">
          The app’s Claude features run on your own Windows PC, signed in with your Claude account. The PC stays on; the phone reaches it from anywhere over a private, secure address. Nothing is paid per use and no API key is needed.
        </T>
      </Section>

      <Section title="With it">
        {WITH.map(([k, v]) => (
          <Row key={k} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: p.line, alignItems: 'flex-start' }}>
            <T v="body" style={{ flex: 1 }}>
              <T v="h3">{k}. </T>
              {v}
            </T>
          </Row>
        ))}
      </Section>

      <Section title="Without it">
        {WITHOUT.map(([k, v]) => (
          <Row key={k} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: p.line, alignItems: 'flex-start' }}>
            <T v="body" style={{ flex: 1 }}>
              <T v="h3">{k}. </T>
              {v}
            </T>
          </Row>
        ))}
      </Section>

      <Section title="Steps, on the PC" hint="Each is one command or one sign-in.">
        <T v="body">1. Install Node.js, Git, Tailscale and the Anthropic command-line tool (ant). Sign in to Tailscale.</T>
        <T v="body" style={{ marginTop: 6 }}>2. Sign in to Claude: open PowerShell and type ant auth login.</T>
        <T v="body" style={{ marginTop: 6 }}>3. Download the targetupsc project and, in its folder, run server\pc\setup.ps1 (the full command is in server\pc\README.md).</T>
        <T v="body" style={{ marginTop: 6 }}>4. A QR code appears. Scan it with the phone camera and tap Open in app. The app tests the link.</T>
        <T v="small" style={{ marginTop: space.sm }}>From then on it starts by itself when you sign in to Windows. Keep the PC on and awake.</T>
      </Section>

      <Section title="Studio, for your own material" hint={studio ? 'Paired.' : 'Optional. Needs the PC set up first.'}>
        <T v="body">
          TeachMeBetter Studio is the desktop app that turns your classes, videos and PDFs into notes, cards and the next day’s lesson. In Studio open Review, then Phone, and paste its link into Settings here.
        </T>
      </Section>

      <Row style={{ marginTop: space.xl }}>
        <Button kind="next" label="Open Settings to pair" onPress={() => router.push('/settings')} />
      </Row>

      <Why
        items={[
          ['What you lose without it, said plainly', 'Knowing exactly what works now removes the worry about what doesn’t (uncertainty reduction).'],
          ['Four numbered steps', 'A one-time job broken into small, concrete actions is easier to start (chunking, implementation intentions).'],
        ]}
      />
    </Screen>
  );
}
