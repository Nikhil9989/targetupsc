import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import type { ArticleMap } from '@/ai/client';
import News from '@/app/news';
import Reader from '@/app/reader';
import { getDeck, rate } from '@/core/deck';
import { dayNo, isoDay } from '@/core/time';
import { canon, cardsOf, coverage, drillCard, getNotes, isArticle, isIndianExpress, noteByUrl, notesForTopic, notesIn, reviewSet, saveArticle, saveTagged } from '@/content/reading';
import { TOPICS } from '@/content/syllabus';
import { memoryBackend, save, setBackend } from '@/data/kv';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({ url: 'https://indianexpress.com/article/explained/rbi-repo-rate-1234/', title: 'RBI holds the repo rate' }),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
/** The WebView answers extract() with a signed-in article page. */
jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    WebView: React.forwardRef((props: { onMessage: (e: unknown) => void }, ref: React.Ref<unknown>) => {
      React.useImperativeHandle(ref, () => ({
        injectJavaScript: () =>
          setTimeout(() => props.onMessage({ nativeEvent: { data: JSON.stringify({ type: 'article', url: 'https://indianexpress.com/article/explained/rbi-repo-rate-1234/', title: 'RBI holds the repo rate', text: 'Paragraph of the article. '.repeat(30) }) } }), 0),
        goBack: () => {},
      }));
      return <View />;
    }),
  };
});

const ECO = TOPICS.find((t) => t.paper === 'GS3' && /inflation|monetary|money|bank/i.test(t.title))!.id;
const POL = TOPICS.find((t) => t.paper === 'GS2')!.id;

const MAP: ArticleMap = {
  gist: 'The RBI kept the policy rate unchanged.',
  chain: [
    { step: 'News', text: 'RBI holds the repo rate' },
    { step: 'Concept', text: 'Monetary policy transmission' },
    { step: 'Syllabus', text: 'GS III: inflation and monetary policy' },
    { step: 'Asked as', text: 'Prelims tools of monetary policy; Mains on inflation targeting' },
  ],
  mapping: [
    { paper: 'GS3', subject: 'Economy', topicId: ECO, how: 'Inflation targeting in action' },
    { paper: 'GS2', subject: 'Polity', topicId: POL, how: 'Statutory body under the RBI Act' },
    { paper: 'GS3', subject: 'Economy', topicId: 'NOT.A.TOPIC', how: 'ignored' },
  ],
  anchorIds: [],
  staticConcept: { title: 'Repo rate', explain: 'The rate at which the RBI lends to banks.' },
  keyFacts: [{ label: '4%', fact: 'CPI target, band 2 to 6' }],
  keyTerms: [{ term: 'MPC', meaning: 'Six-member committee' }],
  prelimsDrills: [{ q: 'Who sets the repo rate?', options: ['RBI Board', 'MPC', 'Finance Ministry', 'SEBI'], answer: 1, why: 'Section 45ZB of the RBI Act.' }],
  mainsQuestions: [{ q: 'Examine inflation targeting in India.', paper: 'GS3', marks: 10, directive: 'Examine', angles: [{ dim: 'Economy', point: 'Growth vs prices' }], intro: 'Since 2016...', wayForward: 'Review the band.' }],
  cards: [
    { q: 'CPI inflation target?', a: '4%, band 2 to 6' },
    { q: 'MPC size?', a: 'Six members' },
  ],
  essayHook: '',
  revisit: 'The next MPC meeting',
};

beforeEach(() => {
  setBackend(memoryBackend());
  save('ai-server', { url: 'http://server', key: 'k' });
});

test('url helpers: Indian Express articles are recognised and canonicalised', () => {
  expect(isIndianExpress('https://indianexpress.com/article/x/')).toBe(true);
  expect(isIndianExpress('https://indianexpress.com.evil.in/')).toBe(false);
  expect(isArticle('https://indianexpress.com/article/india/x-1/')).toBe(true);
  expect(isArticle('https://indianexpress.com/section/india/')).toBe(false);
  expect(canon('https://indianexpress.com/article/x/?ref=rss#top')).toBe('https://indianexpress.com/article/x');
  expect(drillCard(MAP.prelimsDrills[0]).a).toBe('(b) MPC. Section 45ZB of the RBI Act.');
});

test('saving a mapped article keeps notes and links only, and puts picked cards and drills in the FSRS deck', () => {
  const n = saveArticle({ url: 'https://indianexpress.com/article/explained/rbi-repo-rate-1234/?ref=rss', title: 'RBI holds the repo rate', map: MAP, keepCards: [0], keepDrills: [0] });
  expect(n.topics).toEqual([ECO, POL]);
  expect(n.papers).toEqual(['GS3', 'GS2']);
  expect(n.url).toBe('https://indianexpress.com/article/explained/rbi-repo-rate-1234');
  expect(JSON.stringify(getNotes())).not.toContain('Paragraph of the article');
  const deck = getDeck().filter((c) => c.id.startsWith(n.id));
  expect(deck.map((c) => c.id)).toEqual([n.id + '-c0', n.id + '-d0']);
  expect(deck.every((c) => c.src === 'news' && c.due === dayNo() && c.topics?.[0] === ECO)).toBe(true);
  expect(noteByUrl('https://indianexpress.com/article/explained/rbi-repo-rate-1234/')?.id).toBe(n.id);
  expect(notesForTopic(POL).map((x) => x.id)).toEqual([n.id]);
  // saving again with one more card adds it, no duplicates
  saveArticle({ url: n.url!, title: n.title, map: MAP, keepCards: [0, 1], keepDrills: [0] });
  expect(getNotes()[n.id].cardIds).toHaveLength(3);
  expect(getDeck().filter((c) => c.id.startsWith(n.id))).toHaveLength(3);
});

test('revision: today shows due news cards, the month test brings the weakest first', () => {
  const n = saveArticle({ url: 'https://indianexpress.com/article/a/', title: 'A', map: MAP, keepCards: [0, 1], keepDrills: [] });
  expect(notesIn('day').map((x) => x.id)).toEqual([n.id]);
  expect(notesIn('month', isoDay()).length).toBe(1);
  expect(reviewSet('day').map((c) => c.id).sort()).toEqual([n.id + '-c0', n.id + '-c1']);
  rate(n.id + '-c0', 2);
  rate(n.id + '-c1', 0);
  expect(reviewSet('day').map((c) => c.id)).toEqual([n.id + '-c1']);
  expect(reviewSet('month')[0].id).toBe(n.id + '-c1');
  expect(cardsOf(notesIn('year'))).toHaveLength(2);
  expect(coverage(notesIn('year')).byPaper).toEqual({ GS3: 1, GS2: 1 });
});

test('reader: map the article on screen, pick cards, save', async () => {
  const fetchMock = jest.fn(async (_url: string, init: { body: string }) => ({ ok: true, status: 200, json: async () => MAP, init }));
  global.fetch = fetchMock as unknown as typeof fetch;
  await render(<Reader />);
  await fireEvent.press(screen.getByText('Map this article'));
  await waitFor(() => expect(screen.getByText('Article against the syllabus')).toBeTruthy());
  const body = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(fetchMock.mock.calls[0][0]).toBe('http://server/v1/article/map');
  expect(body.text).toContain('Paragraph of the article');
  expect(body.syllabus.length).toBeGreaterThan(100);
  // answer the drill wrong: it is kept as a card automatically
  await fireEvent.press(screen.getByLabelText('Drill 1 option a'));
  expect(screen.getByText(/Answer \(b\)/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Save notes, 3 cards'));
  const note = Object.values(getNotes())[0];
  expect(note.cardIds).toHaveLength(3);
  expect(screen.getByText('✓ Mapped, open notes')).toBeTruthy();
});

test('current affairs has the Indian Express feed and the revise views', async () => {
  saveArticle({ url: 'https://indianexpress.com/article/a/', title: 'Saved story', map: MAP, keepCards: [0], keepDrills: [] });
  save('ie-feed', { day: isoDay(), tagger: 'claude', fetchedAt: '', items: [{ id: 'ie-1', title: 'Supreme Court on Governor assent', link: 'https://indianexpress.com/article/india/sc/', published: '', summary: '', feed: 'india', feedName: 'India', papers: ['GS2'], topicIds: [POL], relevance: 5, why: 'Federalism: Article 200' }] });
  await render(<News />);
  // Opens on Indian Express when today's five are not fetched: the view that works without setup.
  expect(screen.getAllByText('Indian Express').length).toBe(2);
  expect(screen.getByText('Supreme Court on Governor assent')).toBeTruthy();
  expect(screen.getByText('Federalism: Article 200')).toBeTruthy();
  await fireEvent.press(screen.getByText('Revise'));
  expect(screen.getByText('Saved story')).toBeTruthy();
  expect(screen.getByText('Revise 1 due card')).toBeTruthy();
  await fireEvent.press(screen.getByText('This month'));
  expect(screen.getByText('Test this month, 1 card')).toBeTruthy();
  expect(screen.getByText(/Examine inflation targeting in India/)).toBeTruthy();
});

test('without a PC: the reader files the article under topics found on the phone, with your own line as a card', async () => {
  save('ai-server', { url: '', key: '' });
  global.fetch = jest.fn() as unknown as typeof fetch;
  await render(<Reader />);
  await fireEvent.press(screen.getByText('Check and save'));
  await waitFor(() => expect(screen.getByText('Where this fits')).toBeTruthy());
  expect(screen.getByLabelText('Money, banking and monetary policy')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Add a syllabus topic'), 'statutory');
  await fireEvent.press(screen.getByLabelText('Add Statutory, regulatory and quasi-judicial bodies'));
  await fireEvent.changeText(screen.getByLabelText('Your link in one line'), 'Inflation targeting at work');
  await fireEvent.press(screen.getByText(/^Save under \d topics$/));
  const n = noteByUrl('https://indianexpress.com/article/explained/rbi-repo-rate-1234/')!;
  expect(n.topics).toEqual(expect.arrayContaining(['GS3.ECO.05', 'GS2.STR.10']));
  expect(n).toMatchObject({ mine: 'Inflation targeting at work', cardIds: [n.id + '-m'] });
  expect(JSON.stringify(n)).not.toContain('Paragraph of the article');
  expect(getDeck().find((c) => c.id === n.id + '-m')?.a).toContain('Inflation targeting at work');
  expect(global.fetch).not.toHaveBeenCalled();
  expect(screen.getByText('✓ Saved under')).toBeTruthy();
  expect(screen.getByText('Edit topics')).toBeTruthy();
});

test('full notes added later keep your topics, line and card', () => {
  const url = 'https://indianexpress.com/article/a/';
  const t = saveTagged({ url, title: 'A', topics: ['GS2.CON.06'], mine: 'My link' });
  const n = saveArticle({ url, title: 'A', map: MAP, keepCards: [0], keepDrills: [] });
  expect(n.topics).toEqual(['GS2.CON.06', ECO, POL]);
  expect(n.mine).toBe('My link');
  expect(n.cardIds).toEqual([t.id + '-m', t.id + '-c0']);
});

test('without a PC: the reader files the article under topics found on the phone, with your own line as a card', async () => {
  save('ai-server', { url: '', key: '' });
  global.fetch = jest.fn() as unknown as typeof fetch;
  await render(<Reader />);
  await fireEvent.press(screen.getByText('Check and save'));
  await waitFor(() => expect(screen.getByText('Where this fits')).toBeTruthy());
  expect(screen.getByLabelText('Money, banking and monetary policy')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Add a syllabus topic'), 'statutory');
  await fireEvent.press(screen.getByLabelText('Add Statutory, regulatory and quasi-judicial bodies'));
  await fireEvent.changeText(screen.getByLabelText('Your link in one line'), 'Inflation targeting at work');
  await fireEvent.press(screen.getByText(/^Save under \d topics$/));
  const n = noteByUrl('https://indianexpress.com/article/explained/rbi-repo-rate-1234/')!;
  expect(n.topics).toEqual(expect.arrayContaining(['GS3.ECO.05', 'GS2.STR.10']));
  expect(n).toMatchObject({ mine: 'Inflation targeting at work', cardIds: [n.id + '-m'] });
  expect(JSON.stringify(n)).not.toContain('Paragraph of the article');
  expect(getDeck().find((c) => c.id === n.id + '-m')?.a).toContain('Inflation targeting at work');
  expect(global.fetch).not.toHaveBeenCalled();
  expect(screen.getByText('✓ Saved under')).toBeTruthy();
  expect(screen.getByText('Edit topics')).toBeTruthy();
});

test('full notes added later keep your topics, line and card', () => {
  const url = 'https://indianexpress.com/article/a/';
  const t = saveTagged({ url, title: 'A', topics: ['GS2.CON.06'], mine: 'My link' });
  const n = saveArticle({ url, title: 'A', map: MAP, keepCards: [0], keepDrills: [] });
  expect(n.topics).toEqual(['GS2.CON.06', ECO, POL]);
  expect(n.mine).toBe('My link');
  expect(n.cardIds).toEqual([t.id + '-m', t.id + '-c0']);
});
