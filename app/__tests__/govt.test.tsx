import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import type { ArticleMap } from '@/ai/client';
import News from '@/app/news';
import { noteUrl } from '@/components/govt-sources';
import { ARC, BUDGET, isPib, SURVEY, yojanaUrl } from '@/content/govt';
import { canon, getNotes, noteByUrl } from '@/content/reading';
import { topic, TOPICS } from '@/content/syllabus';
import { isoDay } from '@/core/time';
import { memoryBackend, save, setBackend } from '@/data/kv';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const ECO = 'GS3.ECO.06';
const MAP: ArticleMap = {
  gist: 'The Survey says inflation is anchored.',
  chain: [
    { step: 'News', text: 'Headline inflation fell' },
    { step: 'Concept', text: 'Inflation targeting' },
    { step: 'Syllabus', text: 'GS III inflation' },
    { step: 'Asked as', text: 'Mains on food inflation' },
  ],
  mapping: [{ paper: 'GS3', subject: 'Economy', topicId: ECO, how: 'Survey data on CPI' }],
  anchorIds: [],
  staticConcept: { title: 'CPI', explain: 'Consumer price index.' },
  keyFacts: [{ label: '4%', fact: 'Target' }],
  keyTerms: [],
  prelimsDrills: [],
  mainsQuestions: [],
  cards: [{ q: 'CPI target?', a: '4%' }],
  essayHook: '',
  revisit: '',
};

beforeEach(() => {
  setBackend(memoryBackend());
  save('ai-server', { url: 'http://server', key: 'k' });
});

test('the catalogue uses real topic ids and official links', () => {
  const all = [...SURVEY, ...BUDGET, ...ARC];
  expect(SURVEY).toHaveLength(17);
  expect(ARC).toHaveLength(15);
  expect(new Set(all.map((d) => d.id)).size).toBe(all.length);
  all.flatMap((d) => d.topics).forEach((t) => expect(topic(t)).toBeTruthy());
  [...SURVEY, ...BUDGET].forEach((d) => expect(d.pdf).toMatch(/^https:\/\/www\.indiabudget\.gov\.in\/.+\.pdf$/));
  expect(new Set(ARC.map(noteUrl)).size).toBe(15); // each report saves on its own
  expect(TOPICS.length).toBeGreaterThan(300);
});

test('links that name their page keep that part: PIB release ids, pasted Yojana articles', () => {
  expect(canon('https://www.pib.gov.in/PressReleasePage.aspx?PRID=2101&utm=x')).toBe('https://www.pib.gov.in/PressReleasePage.aspx?PRID=2101');
  expect(canon('https://www.pib.gov.in/PressReleasePage.aspx?PRID=2101')).not.toBe(canon('https://www.pib.gov.in/PressReleasePage.aspx?PRID=2102'));
  expect(canon(yojanaUrl('2026-12', 'Cooperative federalism'))).toContain('issue=2026-12-cooperative-federalism');
  expect(isPib('https://www.pib.gov.in/PressReleasePage.aspx?PRID=1')).toBe(true);
  expect(isPib('https://pib.gov.in.evil.com/')).toBe(false);
});

test('map an Economic Survey chapter from its official PDF, save it, and the count moves', async () => {
  const fetchMock = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ ...MAP, source: 'pdf' }) }));
  global.fetch = fetchMock as unknown as typeof fetch;
  await render(<News />);
  await fireEvent.press(screen.getByText('PIB & govt'));
  await fireEvent.press(screen.getByText('Economic Survey'));
  expect(screen.getByText('0 of 17 chapters mapped')).toBeTruthy();
  await fireEvent.press(screen.getAllByText('Map to syllabus')[4]); // chapter 5, inflation
  await waitFor(() => expect(screen.getByText('Article against the syllabus')).toBeTruthy());
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, { body: string }];
  expect(url).toBe('http://server/v1/govt/map');
  const body = JSON.parse(init.body);
  expect(body).toMatchObject({ kind: 'survey', url: 'https://www.indiabudget.gov.in/economicsurvey/doc/eschapter/echap05.pdf' });
  await fireEvent.press(screen.getByText('Save notes, 1 card'));
  const note = noteByUrl(SURVEY[4].url)!;
  expect(note.src).toBe('Economic Survey');
  expect(note.topics).toEqual([ECO]);
  expect(screen.getByText('1 of 17 chapters mapped')).toBeTruthy();
});

test('a 2nd ARC report maps from Claude’s knowledge and says so', async () => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ ...MAP, source: 'knowledge' }) })) as unknown as typeof fetch;
  await render(<News />);
  await fireEvent.press(screen.getByText('PIB & govt'));
  await fireEvent.press(screen.getByText('2nd ARC'));
  await fireEvent.press(screen.getAllByText('Map to syllabus')[3]); // 4. Ethics in governance
  await waitFor(() => expect(screen.getByText(/not its full text/)).toBeTruthy());
  await fireEvent.press(screen.getByText('Save notes, 1 card'));
  expect(Object.values(getNotes())[0].url).toBe('https://darpg.gov.in?issue=arc2-4');
});

test('PIB releases show with their syllabus tags', async () => {
  save('pib-feed', { day: isoDay(), tagger: 'claude', items: [{ id: 'pib-1', title: 'Cabinet approves a new fisheries scheme', link: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1', published: '', summary: '', feed: 'pib', feedName: 'PIB', papers: ['GS3'], topicIds: ['GS3.AGR.07'], relevance: 5, why: 'Allied sectors: fisheries' }] });
  await render(<News />);
  await fireEvent.press(screen.getByText('PIB & govt'));
  expect(screen.getByText('Cabinet approves a new fisheries scheme')).toBeTruthy();
  expect(screen.getByText('Allied sectors: fisheries')).toBeTruthy();
  expect(screen.getByText(/1 release worth your time, 0 mapped/)).toBeTruthy();
});
