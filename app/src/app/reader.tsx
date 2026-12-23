import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { aiConfigured, mapArticle, mapGovtDoc, noteAiCall, type ArticleMap } from '@/ai/client';
import { ArticleMapView } from '@/components/article-map';
import { SyllabusTags } from '@/components/syllabus-tags';
import { Box, Button, Row, Sheet, T } from '@/components/ui';
import { WebReader, type Nav, type ReaderHandle } from '@/components/web-reader';
import { tagArticle, type TopicTag } from '@/core/article-tag';
import { today as todayPlan } from '@/core/schedule';
import { isPib, PIB_HOME } from '@/content/govt';
import { anchorsForAi, canon, IE_HOME, isArticle, isIndianExpress, noteByUrl, optionalsNow, saveArticle, saveTagged, syllabusForAi } from '@/content/reading';
import { useKV } from '@/data/kv';
import { paperShort, topic } from '@/content/syllabus';
import { space, usePalette } from '@/theme/tokens';

/** Text sizes for the page, in percent; null leaves the phone's own setting alone. */
const ZOOMS = [null, 115, 130, 150];

/**
 * The newspaper inside the app. Sign in to Indian Express once here and the login stays. Every article is
 * matched to the syllabus on the phone as it opens: its topics show below it, ready to check and save. With the
 * PC paired, "Map this article" also has Claude write full notes, drills and cards.
 */
export default function Reader() {
  const p = usePalette();
  const params = useLocalSearchParams<{ url?: string; title?: string; teaser?: string }>();
  const start = typeof params.url === 'string' && /^https:\/\//.test(params.url) ? params.url : IE_HOME;
  const web = useRef<ReaderHandle>(null);
  const [nav, setNav] = useState<Nav>({ url: start, title: params.title ?? '', canGoBack: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState<{ url: string; title: string; map: ArticleMap } | null>(null);
  const [notes] = useKV('news-notes', {});
  void notes; // re-render when a note is saved
  const [zoom, setZoom] = useKV<number | null>('reader-zoom', null);
  const [tagged, setTagged] = useState<{ url: string; title: string; tags: TopicTag[]; short: boolean } | null>(null);
  const [filing, setFiling] = useState(false);
  const existing = noteByUrl(nav.url);
  const plan = todayPlan();
  const onPib = isPib(nav.url);
  const story = isArticle(nav.url) || /PRID=/i.test(nav.url) || !!existing || (!isIndianExpress(nav.url) && !onPib);
  const here = tagged && canon(tagged.url) === canon(nav.url) ? tagged : null;
  const topics = useMemo(() => existing?.topics ?? here?.tags.map((t) => t.id) ?? [], [existing, here]);

  /** Reads the page on screen and matches it to the syllabus here on the phone. */
  const tagPage = async () => {
    const page = await web.current!.extract();
    const url = page.url || nav.url;
    const title = page.title || nav.title || params.title || 'Article';
    const teaser = canon(url) === canon(start) ? (params.teaser ?? '') : '';
    const t = { url, title, tags: tagArticle(title, page.text || teaser, { optionals: optionalsNow() }), short: page.text.length < 600 };
    setTagged(t);
    return t;
  };
  const openFiling = async () => {
    setErr('');
    try {
      if (!here || here.short) await tagPage(); // read again: signing in may have opened the full text
      setFiling(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not read this page.');
    }
  };

  const doMap = async () => {
    setErr('');
    if (existing?.map) {
      setResult({ url: nav.url, title: existing.title, map: existing.map });
      return;
    }
    setBusy(true);
    try {
      const page = await web.current!.extract();
      const title = page.title || nav.title || params.title || 'Article';
      const sameAsStart = canon(page.url || nav.url) === canon(start);
      const url = page.url || nav.url;
      const ctx = { syllabus: syllabusForAi(), anchors: anchorsForAi(), todayAnchor: plan.anchor.id, optionals: optionalsNow() };
      // PIB releases are public government text: mapped as a government source and labelled PIB.
      const map = isPib(url)
        ? await mapGovtDoc({ kind: 'pib', title, url, text: page.text, ...ctx })
        : await mapArticle({ url, title, text: page.text, teaser: sameAsStart && params.teaser ? params.teaser : undefined, ...ctx });
      noteAiCall('article-map');
      setResult({ url: page.url || nav.url, title, map });
    } catch (e) {
      setErr((e instanceof Error ? e.message : 'Could not map this article.') + ' You can still save it under its topics.');
    } finally {
      setBusy(false);
    }
  };

  const savedIdx = (kind: 'c' | 'd') => (existing?.cardIds ?? []).filter((id) => id.startsWith(existing!.id + '-' + kind)).map((id) => +id.split('-' + kind).pop()!);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: p.bg }}>
      <Row style={{ paddingHorizontal: space.lg, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: p.line, justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={() => (nav.canGoBack ? web.current?.back() : router.canGoBack() ? router.back() : router.replace('/news'))}>
          <T v="h3" color={p.band}>
            ‹ {nav.canGoBack ? 'Back' : 'Close'}
          </T>
        </Pressable>
        <T v="small" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
          {nav.title || (onPib ? 'PIB' : 'Indian Express')}
        </T>
        {Platform.OS === 'android' ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Text size, now ${zoom ?? 'normal'}`} hitSlop={8} onPress={() => setZoom(ZOOMS[(ZOOMS.indexOf(zoom) + 1) % ZOOMS.length])}>
            <T v="h3" color={p.band}>
              {zoom ? `A ${zoom}%` : 'A+'}
            </T>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel={onPib ? 'PIB home' : 'Indian Express home'} hitSlop={12} onPress={() => web.current?.go(onPib ? PIB_HOME : IE_HOME)}>
          <T v="h3" color={p.band}>
            Home
          </T>
        </Pressable>
      </Row>

      <View style={{ flex: 1 }}>
        <WebReader ref={web} url={start} onNav={setNav} zoom={zoom ?? undefined} onLoaded={() => void (story && !here && tagPage().catch(() => {}))} />
      </View>

      <View style={{ padding: space.md, borderTopWidth: 1, borderTopColor: p.line, backgroundColor: p.bg }}>
        {err ? (
          <T v="small" color={p.amber} style={{ marginBottom: 6 }}>
            {err}
          </T>
        ) : null}
        {story && topics.length ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Syllabus topics for this story" onPress={openFiling} style={{ marginBottom: space.sm }}>
            <T v="label" color={existing ? p.done : p.mute}>
              {existing ? '✓ Saved under' : 'In your syllabus'}
            </T>
            {topics.slice(0, 2).map((id) => (
              <T key={id} v="body" numberOfLines={1}>
                {paperShort(id.split('.')[0])}, {topic(id)?.title}
              </T>
            ))}
            {topics.length > 2 ? <T v="small">and {topics.length - 2} more</T> : null}
          </Pressable>
        ) : null}
        {!story ? (
          <T v="small">Open a story to see where it fits in your syllabus.</T>
        ) : !aiConfigured() && !existing?.map ? (
          <Button kind={existing ? 'quiet' : 'next'} label={existing ? 'Edit topics' : 'Check and save'} onPress={openFiling} />
        ) : busy ? (
          <Row style={{ justifyContent: 'center' }}>
            <ActivityIndicator color={p.band} />
            <T v="small">Mapping to your syllabus… about 30 seconds</T>
          </Row>
        ) : (
          <Button
            kind="next"
            label={existing?.map ? '✓ Mapped, open notes' : isPib(nav.url) ? 'Map this release' : 'Map this article'}
            onPress={doMap}
          />
        )}
      </View>

      <Sheet open={filing && !!here} onClose={() => setFiling(false)} title="Where this fits">
        {here ? (
          <>
            {here.short ? (
              <Box tone="amber" style={{ marginBottom: space.sm }}>
                <T v="small">Only a little of the text could be read. Sign in and open the full story for a better match.</T>
              </Box>
            ) : null}
            <SyllabusTags
              key={here.url}
              title={here.title}
              tags={here.tags}
              saved={existing ? { topics: existing.topics, mine: existing.mine } : undefined}
              onLeave={() => setFiling(false)}
              onSave={(topicIds, mine) => {
                saveTagged({ url: here.url, title: here.title, topics: topicIds, mine, src: isPib(here.url) ? 'PIB' : undefined });
                setFiling(false);
              }}
            />
          </>
        ) : null}
      </Sheet>

      <Sheet open={!!result} onClose={() => setResult(null)} title={result?.title}>
        {result ? (
          <>
            {existing ? (
              <Box tone="done" style={{ marginBottom: space.sm }}>
                <T v="small">Saved {existing.date}. {existing.cardIds.length} cards in your deck. Only these notes and the link are kept, not the article.</T>
              </Box>
            ) : null}
            <ArticleMapView
              key={result.url + (existing ? '-saved' : '')}
              map={result.map}
              todayAnchor={plan.anchor.id}
              saved={existing ? { cards: savedIdx('c'), drills: savedIdx('d') } : undefined}
              onSave={(c, d) => {
                saveArticle({ url: result.url, title: result.title, map: result.map, keepCards: c, keepDrills: d, src: isPib(result.url) ? 'PIB' : undefined });
                setResult(null);
              }}
            />
          </>
        ) : null}
      </Sheet>
    </SafeAreaView>
  );
}
