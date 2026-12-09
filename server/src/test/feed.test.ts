import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';

process.env.APP_KEY = 'test-key';
delete process.env.ANTHROPIC_API_KEY;
delete process.env.ANTHROPIC_AUTH_TOKEN;
const { handler } = await import('../index.js');
const { parseRss, prefilter, keywordTag, setFetcher, clean } = await import('../feed.js');

const rss = (items: string) => `<?xml version="1.0"?><rss version="2.0"><channel><title>IE</title>${items}</channel></rss>`;
const item = (t: string, link: string, d = 'A teaser.', cat = '') =>
  `<item><title><![CDATA[${t}]]></title><link>${link}</link><pubDate>Wed, 09 Dec 2026 06:30:00 +0530</pubDate><description><![CDATA[<p>${d}</p>]]></description>${cat ? `<category>${cat}</category>` : ''}</item>`;

const SYL = [
  { id: 'GS2.POL.03', title: 'Federal structure: Centre-State relations, Governor, finance commission' },
  { id: 'GS3.ECO.06', title: 'Inflation, monetary policy and the RBI' },
  { id: 'GS3.ENV.02', title: 'Climate change: emissions, COP negotiations, adaptation' },
];

test('reads an RSS feed: CDATA, entities and HTML are cleaned', () => {
  const it = parseRss(rss(item('RBI keeps repo rate at 5.25% &amp; cuts CRR', 'https://indianexpress.com/article/business/economy/rbi-repo-1/', 'Inflation <b>eases</b> to 1.5%', 'Economy')), 'business');
  assert.equal(it.length, 1);
  assert.equal(it[0].title, 'RBI keeps repo rate at 5.25% & cuts CRR');
  assert.equal(it[0].summary, 'Inflation eases to 1.5%');
  assert.deepEqual(it[0].categories, ['Economy']);
  assert.equal(it[0].published, '2026-12-09T01:00:00.000Z');
  assert.equal(clean('a&#39;b &#x2014; c'), "a'b — c");
});

test('sport, entertainment and duplicates are dropped; UPSC section is always kept', () => {
  const items = [
    ...parseRss(rss(item('India win the series', 'https://indianexpress.com/article/sports/cricket/x/') + item('Supreme Court on Governor assent to Bills', 'https://indianexpress.com/article/india/sc-governor/') + item('Supreme Court on Governor assent to Bills', 'https://indianexpress.com/article/india/sc-governor/?ref=x') + item('A family dinner story', 'https://indianexpress.com/article/india/dinner/')), 'india'),
    ...parseRss(rss(item('Knowledge nugget: Ramsar sites', 'https://indianexpress.com/article/upsc-current-affairs/ramsar/')), 'upsc'),
  ];
  const kept = prefilter(items).map((i) => i.title);
  assert.deepEqual(kept, ['Supreme Court on Governor assent to Bills', 'Knowledge nugget: Ramsar sites']);
});

test('keyword tagging finds the syllabus topic', () => {
  const [it] = parseRss(rss(item('RBI holds repo rate as inflation cools', 'https://indianexpress.com/article/business/rbi/', 'Monetary policy committee')), 'business');
  assert.deepEqual(keywordTag(it, SYL).slice(0, 1), ['GS3.ECO.06']);
});

async function withServer(fn: (base: string) => Promise<void>) {
  const s = createServer(handler);
  await new Promise<void>((r) => s.listen(0, r));
  try {
    await fn(`http://127.0.0.1:${(s.address() as { port: number }).port}`);
  } finally {
    s.close();
  }
}
const post = (base: string, path: string, body: unknown) => fetch(base + path, { method: 'POST', headers: { 'x-app-key': 'test-key' }, body: JSON.stringify(body) });

test('feed route: tagged with keywords when no Claude key is set; one failed feed does not sink the rest', async () => {
  setFetcher(async (url) => {
    if (url.includes('/world/')) throw new Error('down');
    if (url.includes('/business/')) return rss(item('RBI holds repo rate as inflation cools', 'https://indianexpress.com/article/business/rbi/', 'Monetary policy'));
    if (url.includes('/explained/')) return rss(item('Explained: what COP31 means for India’s emissions', 'https://indianexpress.com/article/explained/cop31/'));
    return rss(item('Film review', 'https://indianexpress.com/article/entertainment/film/'));
  });
  await withServer(async (base) => {
    const r = await post(base, '/v1/feed/indianexpress', { syllabus: SYL });
    assert.equal(r.status, 200);
    const d = (await r.json()) as { items: { title: string; topicIds: string[]; papers: string[]; feedName: string }[]; tagger: string; failed: string[] };
    assert.equal(d.tagger, 'keywords');
    assert.deepEqual(d.failed, ['world']);
    assert.deepEqual(d.items.map((i) => i.title).sort(), ['Explained: what COP31 means for India’s emissions', 'RBI holds repo rate as inflation cools']);
    const rbi = d.items.find((i) => i.title.startsWith('RBI'))!;
    assert.deepEqual(rbi.topicIds, ['GS3.ECO.06']);
    assert.deepEqual(rbi.papers, ['GS3']);
  });
  setFetcher(null);
});

test('mapping an article needs its text (signed in) or at least a teaser', async () => {
  await withServer(async (base) => {
    const r = await post(base, '/v1/article/map', { url: 'https://indianexpress.com/article/x/', title: 'T', text: 'too short' });
    assert.equal(r.status, 400);
  });
});

test('PIB feed: releases keep their PRID, courtesy releases are dropped, all PIB items rank high', async () => {
  setFetcher(async (url) => {
    assert.match(url, /pib\.gov\.in\/RssMain\.aspx\?ModId=6&Lang=1/);
    return rss(
      item('Cabinet approves Rs 1,000 crore scheme to raise inflation-indexed farm credit', 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2101') +
        item('Cabinet approves extension of climate change mission on emissions', 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2102') +
        item('PM greets citizens on the festival', 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2103'),
    );
  });
  await withServer(async (base) => {
    const r = await post(base, '/v1/feed/govt', { syllabus: SYL });
    assert.equal(r.status, 200);
    const d = (await r.json()) as { items: { id: string; link: string; feedName: string; relevance: number }[] };
    assert.equal(d.items.length, 2); // two PRIDs on the same page path are two items; the greeting is gone
    assert.notEqual(d.items[0].id, d.items[1].id);
    assert.ok(d.items.every((i) => i.feedName === 'PIB' && i.relevance >= 4 && i.id.startsWith('pib-')));
  });
  setFetcher(null);
});

test('govt document mapping: needs text or an official PDF, except 2nd ARC reports', async () => {
  const { OFFICIAL } = await import('../govt.js');
  assert.ok(OFFICIAL.test('https://www.indiabudget.gov.in/economicsurvey/doc/eschapter/echap05.pdf'));
  assert.ok(!OFFICIAL.test('https://example.com/echap05.pdf'));
  assert.ok(!OFFICIAL.test('https://indiabudget.gov.in.evil.com/x.pdf'));
  await withServer(async (base) => {
    const notOfficial = await post(base, '/v1/govt/map', { kind: 'survey', title: 'Inflation', url: 'https://example.com/a.pdf' });
    assert.equal(notOfficial.status, 400);
    const badKind = await post(base, '/v1/govt/map', { kind: 'novel', title: 'x' });
    assert.equal(badKind.status, 400);
  });
});
