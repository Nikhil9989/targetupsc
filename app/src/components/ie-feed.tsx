/**
 * Today's Indian Express, filtered to what the exam can ask and tagged with syllabus topics. Tap a
 * story to read it in the app, signed in, and map it.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { aiConfigured, fetchIeFeed, noteAiCall } from '@/ai/client';
import { Box, Button, Chip, Row, Section, T } from '@/components/ui';
import { localFeed } from '@/content/feed-local';
import { getFeed, IE_HOME, noteByUrl, optionalsNow, setFeed, syllabusForAi } from '@/content/reading';
import { topic } from '@/content/syllabus';
import { fmt, isoDay } from '@/core/time';
import { useKV } from '@/data/kv';
import { space, usePalette } from '@/theme/tokens';

const PAPER: Record<string, string> = { PRE: 'Prelims', GS1: 'GS I', GS2: 'GS II', GS3: 'GS III', GS4: 'GS IV', ESSAY: 'Essay', PSIR: 'PSIR', STAT: 'Statistics' };

const short = (s: string) => (s.length > 30 ? s.slice(0, 28).replace(/\s+\S*$/, '') + '…' : s);

export function IeFeed() {
  const p = usePalette();
  const [feed] = useKV('ie-feed', getFeed());
  useKV('news-notes', {});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [fil, setFil] = useState<string | null>(null);
  const fresh = feed?.day === isoDay();
  const items = feed?.items ?? [];

  const load = async () => {
    setBusy(true);
    setErr('');
    try {
      // The PC's list is chosen by Claude; without it, or when it does not answer, the phone reads and tags the feeds itself.
      const r = aiConfigured()
        ? await fetchIeFeed({ syllabus: syllabusForAi(), optionals: optionalsNow() }).then(
            (x) => (noteAiCall('ie-feed'), x),
            () => localFeed('ie'),
          )
        : await localFeed('ie');
      setFeed({ day: isoDay(), items: r.items, tagger: r.tagger, fetchedAt: r.fetchedAt });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load the feed.');
    } finally {
      setBusy(false);
    }
  };

  const open = (url: string, title?: string, teaser?: string) => router.push({ pathname: '/reader', params: { url, title: title ?? '', teaser: teaser ?? '' } });
  const mapped = items.filter((i) => noteByUrl(i.link)).length;

  return (
    <View>
      <Row style={{ marginTop: space.lg, justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <T v="h1">Indian Express</T>
          <T v="small">{items.length ? `${items.length} exam-worthy stories, ${mapped} mapped` : 'Exam-worthy stories from today’s paper, tagged to your syllabus.'}</T>
        </View>
      </Row>

      <Row style={{ marginTop: space.md, flexWrap: 'wrap' }}>
        {busy ? <ActivityIndicator color={p.band} /> : <Button small label={fresh ? 'Refresh' : 'Get today’s stories'} kind={fresh ? 'quiet' : 'primary'} onPress={load} />}
        <Button small kind="ghost" label="Open the paper" onPress={() => open(IE_HOME)} />
      </Row>
      {err ? (
        <T v="small" color={p.amber} style={{ marginTop: 6 }}>
          {err}
        </T>
      ) : null}
      {feed && !fresh ? (
        <T v="small" style={{ marginTop: 6 }}>
          From {feed.day}. Get today’s for the latest.
        </T>
      ) : null}
      {feed?.tagger === 'phone' && items.length ? (
        <T v="small" style={{ marginTop: 6 }}>
          Tagged on your phone from each headline. Open a story to check its topics against the full text.
        </T>
      ) : null}
      {feed?.tagger === 'keywords' ? (
        <T v="small" style={{ marginTop: 6 }}>
          Tagged by keywords (Claude was unavailable): topic tags are rough.
        </T>
      ) : null}

      {items.length ? (
        <Section title="Where it lands" hint="Tap a paper to filter">
          <Row style={{ flexWrap: 'wrap' }}>
            {Object.keys(PAPER)
              .filter((k) => items.some((s) => s.papers.includes(k)))
              .map((k) => (
                <Chip key={k} label={`${PAPER[k]} (${items.filter((s) => s.papers.includes(k)).length})`} selected={fil === k} onPress={() => setFil(fil === k ? null : k)} />
              ))}
          </Row>
        </Section>
      ) : null}

      {items
        .filter((s) => !fil || s.papers.includes(fil))
        .map((s) => {
          const done = !!noteByUrl(s.link);
          return (
            <Pressable key={s.id} onPress={() => open(s.link, s.title, s.summary)} accessibilityRole="button" accessibilityLabel={`${s.title}${done ? ', mapped' : ''}`}>
              <Box tone={done ? 'soft' : undefined} style={{ marginTop: space.sm }}>
                <T v="label" color={done ? p.done : p.mute}>
                  {done ? '✓ Mapped, ' : ''}
                  {s.feedName}
                  {s.published ? ', ' + fmt(Date.parse(s.published), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''}
                  {s.relevance >= 4 ? ', ★ high value' : ''}
                </T>
                <T v="h3">{s.title}</T>
                {s.why ? <T v="small">{s.why}</T> : null}
                {s.topicIds.length ? (
                  <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
                    {s.topicIds.map((t) => (
                      <Chip key={t} label={`${t}: ${short((topic(t)?.title ?? '').split(':')[0])}`} />
                    ))}
                  </Row>
                ) : null}
              </Box>
            </Pressable>
          );
        })}
    </View>
  );
}
