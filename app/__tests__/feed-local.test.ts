import { localFeed, parseRss } from '@/content/feed-local';
import { memoryBackend, setBackend } from '@/data/kv';

jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
beforeEach(() => setBackend(memoryBackend()));

const item = (title: string, link: string, d = '') => `<item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>Wed, 23 Dec 2026 05:57:00 +0000</pubDate><description><![CDATA[<p>${d}</p>]]></description></item>`;
const rss = (x: string) => `<?xml version="1.0"?><rss><channel>${x}</channel></rss>`;

test('reads a feed: entities, CDATA and dates', () => {
  const [a] = parseRss(rss('<item><title>Centre &amp; states &#8217;26</title><link>https://indianexpress.com/article/x/</link><pubDate>Wed, 23 Dec 2026 05:57:00 +0000</pubDate></item>'), 'india');
  expect(a).toMatchObject({ title: 'Centre & states ’26', published: '2026-12-23T05:57:00.000Z' });
});

test('the phone builds the Indian Express list alone: tagged, sport left out, one feed down is fine', async () => {
  global.fetch = jest.fn(async (u: string) => {
    if (u.includes('/world/')) throw new Error('down');
    const body = u.includes('upsc-current') ? item('RBI holds the repo rate at 5.25%', 'https://indianexpress.com/article/upsc-current-affairs/rbi-1/', 'Inflation eased') : u.includes('/india/') ? item('Cricket: India win', 'https://indianexpress.com/article/sports/cricket/x-2/') + item('Actor buys a flat', 'https://indianexpress.com/article/india/flat-3/') : '';
    return { ok: true, status: 200, text: async () => rss(body) };
  }) as unknown as typeof fetch;
  const f = await localFeed('ie');
  expect(f.failed).toEqual(['world']);
  expect(f.items).toHaveLength(1);
  expect(f.items[0]).toMatchObject({ feedName: 'UPSC Essentials', papers: expect.arrayContaining(['GS3']), why: expect.stringContaining('repo rate') });
  expect(f.items[0].topicIds[0]).toBe('GS3.ECO.05');
});

test('offline says what to do next', async () => {
  global.fetch = jest.fn(async () => Promise.reject(new Error('x'))) as unknown as typeof fetch;
  await expect(localFeed('pib')).rejects.toThrow(/open the site and map a story from there/);
});
