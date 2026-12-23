/**
 * Current affairs → Govt: PIB releases as a tagged feed, and the documents toppers quote (Economic Survey,
 * Union Budget, 2nd ARC reports, Yojana), each mapped to the syllabus the same way as a newspaper article and
 * saved into the same notes, deck and news revision. Design choices:
 * - Finite collections with a count ("6 of 17 chapters mapped"): a visible end makes a long document set
 *   feel finishable (goal gradient), unlike an endless feed.
 * - Official PDFs are read on the server from their government link: one tap, nothing to copy.
 * - The same answer-first map view as articles, so the habit is identical whatever the source.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, TextInput, View } from 'react-native';

import { aiConfigured, fetchGovtFeed, mapGovtDoc, noteAiCall, type ArticleMap, type FeedItem } from '@/ai/client';
import { ArticleMapView } from '@/components/article-map';
import { Box, Button, Chip, Row, Section, Sheet, T } from '@/components/ui';
import { ARC, BUDGET, GOVT_LABEL, PIB_HOME, SURVEY, YOJANA_HOME, yojanaUrl, type GovtDoc, type GovtKind } from '@/content/govt';
import { localFeed } from '@/content/feed-local';
import { anchorsForAi, noteByUrl, optionalsNow, saveArticle, syllabusForAi } from '@/content/reading';
import { topic } from '@/content/syllabus';
import { today as todayPlan } from '@/core/schedule';
import { fmt, isoDay } from '@/core/time';
import { useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

export const PIB_KEY = 'pib-feed';
type Tab = 'pib' | GovtKind;
const COLLECTION: Record<Exclude<GovtKind, 'yojana'>, { docs: GovtDoc[]; unit: string; hint: string }> = {
  survey: {
    docs: SURVEY,
    unit: 'chapters',
    hint: 'Economic Survey 2025-26. Numbers and arguments for GS III; “the Survey notes…” lifts an answer.',
  },
  budget: {
    docs: BUDGET,
    unit: 'documents',
    hint: 'Union Budget 2026-27. Allocations, fiscal numbers, new schemes: Prelims facts and GS III.',
  },
  arc: {
    docs: ARC,
    unit: 'reports',
    hint: 'Second Administrative Reforms Commission. Its recommendations are the standard “way forward” in GS II and GS IV.',
  },
};

/** Where a document's notes are saved. ARC reports share one home page, so each gets its own key. */
export const noteUrl = (d: GovtDoc) => (d.kind === 'arc' ? `${d.url}?issue=${d.id}` : d.url);

export function GovtSources() {
  const p = usePalette();
  const [tab, setTab] = useState<Tab>('pib');
  useKV('news-notes', {}); // re-render when a note is saved
  const [open, setOpen] = useState<{
    title: string;
    url: string;
    kind: GovtKind | 'pib';
    map: ArticleMap;
    source?: string;
  } | null>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const plan = todayPlan();

  const map = async (kind: GovtKind, title: string, url: string, opts: { pdf?: string; text?: string }) => {
    const old = noteByUrl(url);
    if (old?.map) return setOpen({ title: old.title, url, kind, map: old.map });
    setBusy(url);
    setErr('');
    try {
      const m = await mapGovtDoc({
        kind,
        title,
        url: opts.pdf,
        text: opts.text,
        syllabus: syllabusForAi(),
        anchors: anchorsForAi(),
        todayAnchor: plan.anchor.id,
        optionals: optionalsNow(),
      });
      noteAiCall('govt-map');
      setOpen({ title, url, kind, map: m, source: m.source });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not map this document.');
    } finally {
      setBusy('');
    }
  };

  const existing = open ? noteByUrl(open.url) : undefined;
  const savedIdx = (k: 'c' | 'd') => (existing?.cardIds ?? []).filter((id) => id.startsWith(existing!.id + '-' + k)).map((id) => +id.split('-' + k).pop()!);

  return (
    <View>
      <T v="h1" style={{ marginTop: space.lg }}>
        Government sources
      </T>
      <T v="small">The government’s own words: PIB daily, the Survey and Budget yearly, ARC for governance answers, Yojana monthly.</T>
      <Row style={{ marginTop: space.md, flexWrap: 'wrap' }}>
        {(['pib', 'survey', 'budget', 'arc', 'yojana'] as Tab[]).map((k) => (
          <Chip key={k} label={GOVT_LABEL[k]} selected={tab === k} onPress={() => setTab(k)} />
        ))}
      </Row>
      {!aiConfigured() ? (
        <Box tone="amber" style={{ marginTop: space.md }}>
          <T v="small">Set up the Claude server in Settings to tag PIB releases and map documents to your syllabus. The links below still open.</T>
        </Box>
      ) : null}
      {err ? (
        <T v="small" color={p.amber} style={{ marginTop: 6 }}>
          {err}
        </T>
      ) : null}

      {tab === 'pib' ? (
        <PibFeed />
      ) : tab === 'yojana' ? (
        <Yojana busy={!!busy} onMap={(title, month, text) => map('yojana', title, yojanaUrl(month, title), { text })} />
      ) : (
        <Collection tab={tab} busy={busy} onMap={(d) => map(d.kind, d.title, noteUrl(d), { pdf: d.pdf })} />
      )}

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.title}>
        {open ? (
          <>
            {open.source === 'knowledge' ? (
              <Box tone="amber" style={{ marginBottom: space.sm }}>
                <T v="small">Mapped from the report’s well-known recommendations, not its full text. Check a point against the report before quoting it.</T>
              </Box>
            ) : null}
            {existing ? (
              <Box tone="done" style={{ marginBottom: space.sm }}>
                <T v="small">
                  Saved {existing.date}. {existing.cardIds.length} cards in your deck.
                </T>
              </Box>
            ) : null}
            <ArticleMapView
              key={open.url + (existing ? '-saved' : '')}
              map={open.map}
              todayAnchor={plan.anchor.id}
              saved={existing ? { cards: savedIdx('c'), drills: savedIdx('d') } : undefined}
              onSave={(c, d) => {
                saveArticle({
                  url: open.url,
                  title: open.title,
                  map: open.map,
                  keepCards: c,
                  keepDrills: d,
                  src: GOVT_LABEL[open.kind],
                });
                setOpen(null);
              }}
            />
          </>
        ) : null}
      </Sheet>
    </View>
  );
}

function Collection({ tab, busy, onMap }: { tab: Exclude<GovtKind, 'yojana'>; busy: string; onMap: (d: GovtDoc) => void }) {
  const p = usePalette();
  const c = COLLECTION[tab];
  const done = c.docs.filter((d) => noteByUrl(noteUrl(d))).length;
  return (
    <Section title={`${done} of ${c.docs.length} ${c.unit} mapped`} hint={c.hint}>
      {c.docs.map((d) => {
        const saved = !!noteByUrl(noteUrl(d));
        return (
          <Box key={d.id} tone={saved ? 'soft' : undefined} style={{ marginTop: space.sm }}>
            <T v="label" color={saved ? p.done : p.mute}>
              {saved ? '✓ Mapped, ' : ''}
              {GOVT_LABEL[d.kind]}
              {d.year ? ', ' + d.year : ''}
            </T>
            <T v="h3">{d.title}</T>
            <Row style={{ flexWrap: 'wrap', marginTop: 4 }}>
              {d.topics.slice(0, 3).map((t) => (
                <Chip key={t} label={t} color={p.mute} onPress={() => router.push({ pathname: '/topic/[id]', params: { id: t } })} />
              ))}
            </Row>
            <Row style={{ marginTop: space.sm }}>
              {busy === noteUrl(d) ? (
                <Row>
                  <ActivityIndicator color={p.band} />
                  <T v="small">Reading the {d.kind === 'arc' ? 'report' : 'PDF'}… up to a minute</T>
                </Row>
              ) : (
                <Button small kind={saved ? 'quiet' : 'primary'} label={saved ? 'Open notes' : 'Map to syllabus'} disabled={!saved && (!aiConfigured() || !!busy)} onPress={() => onMap(d)} />
              )}
              <Button small kind="ghost" label={d.kind === 'arc' ? 'DARPG site' : 'Open PDF'} onPress={() => Linking.openURL(d.url)} />
            </Row>
          </Box>
        );
      })}
    </Section>
  );
}

function PibFeed() {
  const p = usePalette();
  const [feed, setFeed] = useKV<{
    day: string;
    items: FeedItem[];
    tagger: string;
  } | null>(PIB_KEY, null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const fresh = feed?.day === isoDay();
  const items = feed?.items ?? [];
  const get = async () => {
    setBusy(true);
    setErr('');
    try {
      const r = aiConfigured()
        ? await fetchGovtFeed({ syllabus: syllabusForAi(), optionals: optionalsNow() }).then(
            (x) => (noteAiCall('pib-feed'), x),
            () => localFeed('pib'),
          )
        : await localFeed('pib');
      setFeed({ day: isoDay(), items: r.items, tagger: r.tagger });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load PIB.');
    } finally {
      setBusy(false);
    }
  };
  const open = (s: { link: string; title: string; summary: string }) =>
    router.push({
      pathname: '/reader',
      params: { url: s.link, title: s.title, teaser: s.summary },
    });
  return (
    <Section
      title={items.length ? `${items.length} release${items.length === 1 ? '' : 's'} worth your time, ${items.filter((s) => noteByUrl(s.link)).length} mapped` : 'Press Information Bureau'}
      hint="Cabinet decisions, schemes, MoUs, reports and data, tagged to your syllabus. Courtesy releases are left out."
    >
      <Row style={{ flexWrap: 'wrap' }}>
        {busy ? <ActivityIndicator color={p.band} /> : <Button small label={fresh ? 'Refresh' : 'Get today’s releases'} kind={fresh ? 'quiet' : 'primary'} onPress={get} />}
        <Button small kind="ghost" label="Open PIB" onPress={() => router.push({ pathname: '/reader', params: { url: PIB_HOME } })} />
      </Row>
      {err ? (
        <T v="small" color={p.amber}>
          {err}
        </T>
      ) : null}
      {feed && !fresh ? <T v="small">From {feed.day}.</T> : null}
      {items.map((s) => {
        const done = !!noteByUrl(s.link);
        return (
          <Pressable key={s.id} onPress={() => open(s)} accessibilityRole="button" accessibilityLabel={`${s.title}${done ? ', mapped' : ''}`}>
            <Box tone={done ? 'soft' : undefined} style={{ marginTop: space.sm }}>
              <T v="label" color={done ? p.done : p.mute}>
                {done ? '✓ Mapped, ' : ''}PIB
                {s.published
                  ? ', ' +
                    fmt(Date.parse(s.published), {
                      day: 'numeric',
                      month: 'short',
                    })
                  : ''}
                {s.relevance >= 5 ? ', ★ high value' : ''}
              </T>
              <T v="h3">{s.title}</T>
              {s.why ? <T v="small">{s.why}</T> : null}
              {s.topicIds.length ? (
                <Row style={{ flexWrap: 'wrap', marginTop: 6 }}>
                  {s.topicIds.map((t) => (
                    <Chip key={t} label={`${t}: ${(topic(t)?.title ?? '').split(':')[0].slice(0, 26)}`} />
                  ))}
                </Row>
              ) : null}
            </Box>
          </Pressable>
        );
      })}
    </Section>
  );
}

function Yojana({ busy, onMap }: { busy: boolean; onMap: (title: string, month: string, text: string) => void }) {
  const p = usePalette();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const month = isoDay().slice(0, 7);
  const input = {
    borderWidth: 1,
    borderColor: p.line,
    borderRadius: radius.sm,
    padding: space.md,
    fontFamily: fonts.body,
    fontSize: 16,
    color: p.ink,
    marginTop: 4,
  };
  return (
    <Section title="Yojana" hint="One themed issue a month. Read an article, then paste it here to map it: one article at a time keeps the notes sharp.">
      <Button small kind="ghost" label="Open Yojana (Publications Division)" onPress={() => Linking.openURL(YOJANA_HOME)} style={{ alignSelf: 'flex-start' }} />
      <T v="label" style={{ marginTop: space.md }}>
        Article title
      </T>
      <TextInput value={title} onChangeText={setTitle} placeholder="e.g. Cooperative federalism in practice" placeholderTextColor={p.mute} style={input} />
      <T v="label" style={{ marginTop: space.sm }}>
        Article text
      </T>
      <TextInput value={text} onChangeText={setText} multiline placeholder="Paste the article" placeholderTextColor={p.mute} style={[input, { minHeight: 120, textAlignVertical: 'top' }]} />
      {busy ? (
        <ActivityIndicator color={p.band} style={{ marginTop: space.sm }} />
      ) : (
        <Button
          style={{ marginTop: space.sm }}
          label={`Map to syllabus, ${month}`}
          disabled={!aiConfigured() || title.trim().length < 3 || text.trim().length < 300}
          onPress={() => onMap(title.trim(), month, text.trim())}
        />
      )}
      {text && text.trim().length < 300 ? <T v="small">Paste the whole article (at least a few paragraphs).</T> : null}
    </Section>
  );
}
