import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, TextInput, View } from 'react-native';

import { aiConfigured, fetchNews, noteAiCall } from '@/ai/client';
import { Bar, Box, Button, Chip, Row, Screen, Section, Sheet, T, Why } from '@/components/ui';
import { addCard, deckPaperOfTopic, getDeck } from '@/core/deck';
import { useProfile } from '@/core/profile';
import { today as todayPlan } from '@/core/schedule';
import { dkey, isoDay } from '@/core/time';
import { GovtSources } from '@/components/govt-sources';
import { IeFeed } from '@/components/ie-feed';
import { NewsRevise } from '@/components/news-revise';
import { logStory } from '@/content/reading';
import { DIMS, fromLive, liveArchive, newsMonths, PAPER_NAME, type NewsMonth, type Story } from '@/content/news';
import { anchor, topic, TOPICS } from '@/content/syllabus';
import { load, save, useKV } from '@/data/kv';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

type NewsView = 'day' | 'ie' | 'govt' | 'revise' | 'month';
const VIEWS: NewsView[] = ['day', 'ie', 'govt', 'revise', 'month'];

const fd = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Current affairs: five stories a day, each tied to the syllabus, a card in your words and a Mains angle. */
export default function News() {
  const p = usePalette();
  const [profile] = useProfile();
  const plan = todayPlan();
  const [live, setLive] = useKV<Story[] | null>('ca-live-' + dkey(), null);
  const [ca, setCa] = useKV<{ read: string[]; card: string[] }>('hub-ca-' + dkey(), { read: [], card: [] });
  const [mainsQ, setMainsQ] = useKV<string[]>('ca-mains', []);
  const params = useLocalSearchParams<{ view?: string }>();
  // Open on the view that has something to show: Indian Express works without any setup, today's five need a fetch.
  const [view, setView] = useState<NewsView>(VIEWS.includes(params.view as NewsView) ? (params.view as NewsView) : live ? 'day' : 'ie');
  const [cur, setCur] = useState<number | null>(null);
  const [mi, setMi] = useState<number | null>(null);
  const [fil, setFil] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [quiz, setQuiz] = useState<{ it: Story[]; i: number; show: boolean; ok: number } | null>(null);

  const stories = live ?? [];
  // Month compilations come only from days you fetched (live is listed so today's fetch shows at once).
  const months = useMemo(() => newsMonths(liveArchive(), isoDay()), [live]); // eslint-disable-line react-hooks/exhaustive-deps
  const mIdx = mi ?? months.length - 1;
  const read = (id: string) => ca.read.includes(id);
  const done = stories.filter((s) => read(s.id)).length;
  const nextIdx = stories.findIndex((s) => !read(s.id));

  const getLive = async () => {
    setBusy(true);
    setErr('');
    try {
      const optionals = profile.chosenOptional ? [profile.chosenOptional] : profile.optionals;
      const syllabus = TOPICS.filter((t) => !t.optional || optionals.some((o) => t.paper.startsWith(o === 'PSIR' ? 'PSIR' : 'STAT'))).map((t) => ({ id: t.id, title: t.title }));
      const res = await fetchNews({ date: isoDay(), optionals, syllabus });
      noteAiCall('news');
      setLive(res.stories.slice(0, 5).map((s, i) => fromLive(s, i, isoDay(), (id) => topic(id)?.anchors ?? [])));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not fetch today’s news.');
    } finally {
      setBusy(false);
    }
  };

  const markRead = (id: string) => {
    if (!read(id)) setCa({ ...ca, read: [...ca.read, id] });
  };

  return (
    <Screen back="Today" title="News">
      <Row style={{ marginTop: space.lg, flexWrap: 'wrap' }}>
        <Chip label="Indian Express" selected={view === 'ie'} onPress={() => setView('ie')} />
        <Chip label="PIB & govt" selected={view === 'govt'} onPress={() => setView('govt')} />
        <Chip label="Today’s five" selected={view === 'day'} onPress={() => setView('day')} />
        <Chip label="Revise" selected={view === 'revise'} onPress={() => setView('revise')} />
        <Chip label="Month" selected={view === 'month'} onPress={() => setView('month')} />
      </Row>

      {view === 'day' && !live ? (
        <>
          <T v="h1" style={{ marginTop: space.lg }}>
            Today’s five are not in yet
          </T>
          <T v="body" style={{ marginTop: space.sm }}>
            {aiConfigured()
              ? 'Claude searches today’s news and ties five stories to your syllabus. Every day you fetch is kept and builds your month compilation.'
              : 'Set up the Claude server in Settings and the app fetches five real stories a day, each tied to your syllabus. Until then, map the articles you read in the Indian Express tab.'}
          </T>
          {aiConfigured() ? (
            busy ? (
              <ActivityIndicator color={p.band} style={{ marginTop: space.md }} />
            ) : (
              <Button kind="next" label="Fetch today’s five" onPress={getLive} style={{ marginTop: space.md }} />
            )
          ) : (
            <Button kind="quiet" label="Open Settings" onPress={() => router.push('/settings')} style={{ marginTop: space.md }} />
          )}
          {err ? (
            <T v="small" color={p.amber} style={{ marginTop: 6 }}>
              {err}
            </T>
          ) : null}
          {months.length ? (
            <T v="small" style={{ marginTop: space.md }}>
              {months.reduce((n, m) => n + m.items.length, 0)} stories kept from earlier days, in Month and Revise.
            </T>
          ) : null}
        </>
      ) : view === 'day' ? (
        <>
          <Row style={{ marginTop: space.lg, justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}>
              <T v="h1">{done === stories.length ? 'All five read' : `${stories.length - done} to read`}</T>
              <T v="small">About 4 minutes each. Five, then stop: the rest can wait for the month test.</T>
            </View>
            <T v="h2" color={p.band}>
              {done}/{stories.length}
            </T>
          </Row>
          <View style={{ marginTop: space.sm }}>
            <Bar value={stories.length ? done / stories.length : 0} color={done === stories.length ? p.done : p.band} />
          </View>

          <Section title="Where today’s news lands" hint="Tap a paper to filter">
            <Row style={{ flexWrap: 'wrap' }}>
              {Object.keys(PAPER_NAME)
                .filter((k) => stories.some((s) => s.papers.includes(k)))
                .map((k) => (
                  <Chip key={k} label={`${PAPER_NAME[k]} (${stories.filter((s) => s.papers.includes(k)).length})`} selected={fil === k} onPress={() => setFil(fil === k ? null : k)} />
                ))}
            </Row>
          </Section>

          {stories.map((s, i) =>
            fil && !s.papers.includes(fil) ? null : (
              <Pressable key={s.id} onPress={() => setCur(i)} accessibilityRole="button" accessibilityLabel={`${s.h}${read(s.id) ? ', read' : ''}`}>
                <Box tone={i === nextIdx ? undefined : read(s.id) ? 'soft' : undefined} style={{ marginTop: space.sm, borderColor: i === nextIdx ? p.band : p.line, borderWidth: i === nextIdx ? 2 : 1 }}>
                  <T v="label" color={read(s.id) ? p.done : p.mute}>
                    {read(s.id) ? '✓ Read, ' : i === nextIdx ? 'Next, ' : ''}
                    {fd(s.date)}, {s.papers.map((k) => PAPER_NAME[k] ?? k).join(', ')}
                    {s.anchors.includes(plan.anchor.id) ? ', Today’s theme' : ''}
                  </T>
                  <T v="h3">{s.h}</T>
                </Box>
              </Pressable>
            ),
          )}
          {nextIdx >= 0 ? <Button kind="next" label={done ? 'Next story' : 'Start reading'} onPress={() => setCur(nextIdx)} style={{ marginTop: space.lg }} /> : null}
        </>
      ) : view === 'ie' ? (
        <IeFeed />
      ) : view === 'govt' ? (
        <GovtSources />
      ) : view === 'revise' ? (
        <NewsRevise todayAnchor={plan.anchor.id} />
      ) : (
        <MonthView months={months} mi={mIdx} setMi={setMi} onTest={(it) => setQuiz({ it, i: 0, show: false, ok: 0 })} />
      )}

      <Why
        items={[
          ['Five, then stop', 'A fixed small number ends the endless scroll and the guilt of not reading everything (bounded task).'],
          ['News on static pegs', 'Each story names the syllabus topic and theme it belongs to, so it is stored where it will be needed (elaboration).'],
          ['Your words on the card', 'Writing the back yourself makes it stick better than saving a summary (generation effect).'],
        ]}
      />

      <Sheet open={cur != null} onClose={() => setCur(null)}>
        {cur != null && stories[cur] ? (
          <StoryView
            s={stories[cur]}
            i={cur}
            n={stories.length}
            todayAnchor={plan.anchor.id}
            inMains={mainsQ.includes(stories[cur].id)}
            toggleMains={() => {
              const id = stories[cur].id;
              setMainsQ(mainsQ.includes(id) ? mainsQ.filter((x) => x !== id) : [...mainsQ, id]);
            }}
            onCard={(q, a) => {
              const s = stories[cur];
              if (addCard({ id: s.id, q, a, src: 'news', sj: 'News, ' + fd(s.date), topics: s.topics, paper: s.topics[0] ? deckPaperOfTopic(s.topics[0]) : undefined })) {
                setCa({ ...load('hub-ca-' + dkey(), ca), card: [...ca.card, s.id] });
                logStory(s, s.id);
              }
            }}
            onDone={() => {
              const id = stories[cur].id;
              markRead(id);
              const nx = stories.findIndex((x, j) => j !== cur && !read(x.id));
              setCur(nx >= 0 ? nx : null);
            }}
          />
        ) : null}
      </Sheet>

      <Sheet open={!!quiz} onClose={() => setQuiz(null)} title={`${months[mIdx]?.n ?? 'Month'}, test`}>
        {quiz && quiz.i < quiz.it.length ? (
          <>
            <T v="label">
              {quiz.i + 1} of {quiz.it.length}
            </T>
            <T v="h3" style={{ marginTop: 4 }}>
              {quiz.it[quiz.i].card.q}
            </T>
            {quiz.show ? (
              <>
                <Box tone="soft" style={{ marginTop: space.md }}>
                  <T v="body">{quiz.it[quiz.i].card.a}</T>
                </Box>
                <Row style={{ marginTop: space.md }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      kind="quiet"
                      label="Missed it"
                      onPress={() => {
                        const s = quiz.it[quiz.i];
                        addCard({ id: s.id, q: s.card.q, a: s.card.a, src: 'news', sj: 'News, ' + fd(s.date), topics: s.topics });
                        setQuiz({ ...quiz, i: quiz.i + 1, show: false });
                      }}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button kind="done" label="Knew it" onPress={() => setQuiz({ ...quiz, i: quiz.i + 1, show: false, ok: quiz.ok + 1 })} />
                  </View>
                </Row>
              </>
            ) : (
              <Button label="Show answer" onPress={() => setQuiz({ ...quiz, show: true })} style={{ marginTop: space.md }} />
            )}
          </>
        ) : quiz ? (
          <>
            <T v="h2">
              {quiz.ok} of {quiz.it.length} recalled
            </T>
            <T v="body">The ones you missed are now revision cards for tomorrow.</T>
            <Button label="Close" onPress={() => setQuiz(null)} style={{ marginTop: space.md }} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function StoryView({ s, i, n, todayAnchor, inMains, toggleMains, onCard, onDone }: { s: Story; i: number; n: number; todayAnchor: string; inMains: boolean; toggleMains: () => void; onCard: (q: string, a: string) => void; onDone: () => void }) {
  const p = usePalette();
  const [front, setFront] = useState(s.card.q);
  const [back, setBack] = useState('');
  const [hint, setHint] = useState(false);
  const [picks, setPicks] = useState<string[]>([]);
  const [shown, setShown] = useState(false);
  const inDeck = getDeck().some((c) => c.id === s.id);
  const [, bump] = useState(0);
  const angles = s.mains?.angles ?? [];

  return (
    <View key={s.id}>
      <T v="label">
        Story {i + 1} of {n}, {fd(s.date)}
        {s.src ? `, ${s.src}` : ''}
      </T>
      <T v="h2" style={{ marginTop: 4 }}>
        {s.h}
      </T>
      {s.url ? (
        <Pressable onPress={() => (/^https:\/\//.test(s.url!) ? router.push({ pathname: '/reader', params: { url: s.url!, title: s.h } }) : Linking.openURL(s.url!))} accessibilityRole="link">
          <T v="small" color={p.band}>
            Read it in the app
          </T>
        </Pressable>
      ) : null}

      <Section title="What happened">
        {s.facts.map((f, k) =>
          Array.isArray(f) ? (
            <Row key={k} style={{ marginTop: 6, alignItems: 'flex-start' }}>
              <T v="h3" style={{ width: 92 }} color={p.band}>
                {f[0]}
              </T>
              <T v="body" style={{ flex: 1 }}>
                {f[1]}
              </T>
            </Row>
          ) : (
            <T key={k} v="body" style={{ marginTop: 6 }}>
             • {f}
            </T>
          ),
        )}
      </Section>

      {s.stat ? (
        <Section title="The static idea behind it" hint="What the exam asks through this news.">
          <Box tone="soft">
            <T v="body">{s.stat}</T>
          </Box>
          <Row style={{ flexWrap: 'wrap', marginTop: space.sm }}>
            {s.topics.map((t) => (
              <Chip key={t} label={`${t}: ${topic(t)?.title.split(':')[0] ?? ''}`} onPress={() => router.push({ pathname: '/topic/[id]', params: { id: t } })} />
            ))}
          </Row>
          {s.anchors.map((a) => (
            <T key={a} v="small" style={{ marginTop: 4 }}>
              {a} {anchor(a)?.title ?? ''}, {a === todayAnchor ? 'Today’s theme: use this story in today’s answer' : 'Saved as a current example for this theme (Ring 4)'}
            </T>
          ))}
        </Section>
      ) : null}

      <Section title="Make a card" hint="Returns tomorrow">
        {inDeck ? (
          <Box tone="done">
            <T v="label">✓ In your deck</T>
            <T v="body">{getDeck().find((c) => c.id === s.id)?.q}</T>
          </Box>
        ) : (
          <>
            <T v="small">Write the answer yourself. It sticks better than a saved one.</T>
            <TextInput value={front} onChangeText={setFront} accessibilityLabel="Card front" style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.sm, marginTop: 6, fontFamily: fonts.body, fontSize: 15, color: p.ink }} />
            <TextInput
              multiline
              value={back}
              onChangeText={setBack}
              placeholder="Back, in your words"
              placeholderTextColor={p.mute}
              accessibilityLabel="Card back"
              style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.sm, marginTop: 6, minHeight: 70, fontFamily: fonts.body, fontSize: 15, color: p.ink, textAlignVertical: 'top' }}
            />
            {hint ? (
              <T v="small" style={{ marginTop: 6 }}>
                Suggested: {s.card.a}
              </T>
            ) : null}
            <Row style={{ marginTop: space.sm }}>
              <View style={{ flex: 1 }}>
                <Button kind="quiet" small label="Check" disabled={hint} onPress={() => setHint(true)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button small label="Add to deck" onPress={() => (onCard(front.trim() || s.card.q, back.trim() || s.card.a), bump((x) => x + 1))} />
              </View>
            </Row>
          </>
        )}
      </Section>

      {s.mains ? (
        <Section title="Mains angle" hint={s.mains.m}>
          <Box tone="soft">
            <T v="label">Practice question</T>
            <T v="body">{s.mains.q}</T>
          </Box>
          {angles.length ? (
            <>
              <T v="small" style={{ marginTop: space.sm }}>
                {shown ? 'Green: you had it. Amber: worth adding.' : 'Which angles would you cover? Tap yours first.'}
              </T>
              <Row style={{ flexWrap: 'wrap', marginTop: 4 }}>
                {DIMS.map((d) => {
                  const inA = angles.some((a) => a[0] === d);
                  const pk = picks.includes(d);
                  return <Chip key={d} label={d} selected={pk} color={shown ? (pk && inA ? p.done : inA ? p.amber : undefined) : undefined} onPress={shown ? undefined : () => setPicks(pk ? picks.filter((x) => x !== d) : [...picks, d])} />;
                })}
              </Row>
              {!shown ? (
                <Button small kind="ghost" label="Show the angles" disabled={!picks.length} onPress={() => setShown(true)} style={{ marginTop: space.sm }} />
              ) : (
                <>
                  <T v="h3" style={{ marginTop: space.sm }}>
                    {angles.filter((a) => picks.includes(a[0])).length} of {angles.length} angles spotted
                  </T>
                  {angles.map((a) => (
                    <T key={a[0]} v="body" style={{ marginTop: 4 }}>
                      {picks.includes(a[0]) ? '✓ ' : '○ '}
                      <T v="body" style={{ fontFamily: fonts.bodyBold }}>
                        {a[0]}.
                      </T>{' '}
                      {a[1]}
                    </T>
                  ))}
                </>
              )}
            </>
          ) : null}
          <Button small kind={inMains ? 'done' : 'quiet'} label={inMains ? '✓ In answer practice' : '+ Add to answer practice'} onPress={toggleMains} style={{ marginTop: space.sm }} />
        </Section>
      ) : null}

      <Button kind="next" label={`Done, ${i === n - 1 ? 'finish' : 'next story'}`} onPress={onDone} style={{ marginTop: space.xl }} />
    </View>
  );
}

function MonthView({ months, mi, setMi, onTest }: { months: NewsMonth[]; mi: number; setMi: (n: number) => void; onTest: (it: Story[]) => void }) {
  const p = usePalette();
  const M = months[mi];
  if (!M)
    return (
      <>
        <T v="h2" style={{ marginTop: space.lg }}>
          Your first month starts with your first fetch
        </T>
        <T v="body" style={{ marginTop: space.sm }}>
          Each day’s five you fetch lands here, grouped by paper, with a test for the month. Nothing is pre-filled: every story here is one you read.
        </T>
      </>
    );
  const it = M.items;
  const deck = new Set(getDeck().map((c) => c.id));
  const groups: [string, string][] = [
    ['GS2', 'Polity, governance and IR'],
    ['GS3', 'Economy, environment, science'],
    ['GS1', 'Society, culture, geography'],
  ];
  const used = new Set<string>();
  return (
    <>
      <Row style={{ marginTop: space.lg, justifyContent: 'space-between', alignItems: 'center' }}>
        <Button small kind="quiet" label="‹" disabled={mi === 0} onPress={() => setMi(mi - 1)} />
        <View style={{ alignItems: 'center' }}>
          <T v="h2">{M.n}</T>
          <T v="small">{M.sofar ? 'So far, grows as you read' : 'Compilation'}</T>
        </View>
        <Button small kind="quiet" label="›" disabled={mi === months.length - 1} onPress={() => setMi(mi + 1)} />
      </Row>
      <T v="small" style={{ marginTop: space.sm }}>
        {it.length} stories, {it.filter((s) => deck.has(s.id)).length} in your deck
      </T>
      <Button label={`Test yourself on ${it.length}`} onPress={() => onTest(it)} style={{ marginTop: space.md }} />
      {groups.map(([k, n]) => {
        const g = it.filter((s) => s.papers.includes(k) && !used.has(s.id));
        g.forEach((s) => used.add(s.id));
        return g.length ? (
          <Section key={k} title={n}>
            {g.map((s) => (
              <Box key={s.id} style={{ marginTop: space.sm }}>
                <T v="label">
                  {fd(s.date)}
                  {deck.has(s.id) ? ', ✓ card' : ''}
                </T>
                <T v="h3">{s.h}</T>
                {typeof s.facts[0] === 'string' ? <T v="small">{s.facts[0] as string}</T> : null}
              </Box>
            ))}
          </Section>
        ) : null;
      })}
      {it.some((s) => !used.has(s.id)) ? (
        <Section title="Also">
          {it
            .filter((s) => !used.has(s.id))
            .map((s) => (
              <T key={s.id} v="body" style={{ marginTop: 4 }} color={p.ink}>
                {fd(s.date)}, {s.h}
              </T>
            ))}
        </Section>
      ) : null}
    </>
  );
}
