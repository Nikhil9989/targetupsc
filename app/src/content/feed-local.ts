/**
 * Indian Express and PIB lists read by the phone itself, straight from their public RSS feeds, and tagged with
 * core/article-tag.ts. Used when no PC is paired, and when the paired PC does not answer. The feeds and filters
 * mirror server/src/feed.ts: change both together. Web browsers block reading another site's feed, so on the web
 * build this works only through the PC.
 */
import type { FeedItem } from '@/ai/client';
import { hashUrl, optionalsNow, paperKey } from '@/content/reading';
import { tagArticle } from '@/core/article-tag';

export interface LocalFeed {
  items: FeedItem[];
  fetchedAt: string;
  tagger: 'phone';
  failed: string[];
}
interface Source {
  id: string;
  name: string;
  url: string;
}
const ie = (id: string, name: string, section = id): Source => ({ id, name, url: `https://indianexpress.com/section/${section}/feed/` });
export const IE_FEEDS: Source[] = [
  ie('upsc', 'UPSC Essentials', 'upsc-current-affairs'),
  ie('explained', 'Explained'),
  ie('opinion', 'Opinion'),
  ie('india', 'India'),
  ie('world', 'World'),
  ie('business', 'Business'),
  ie('politics', 'Political Pulse', 'political-pulse'),
  ie('technology', 'Technology'),
];
export const PIB_FEEDS: Source[] = [{ id: 'pib', name: 'PIB', url: 'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3' }];

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…' };
const clean = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) => {
      if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m;
      const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    })
    .replace(/\s+/g, ' ')
    .trim();
const tag = (block: string, name: string) => clean(block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))?.[1] ?? '');

export interface RssItem {
  title: string;
  link: string;
  published: string;
  summary: string;
  feed: string;
}
export function parseRss(xml: string, feed: string): RssItem[] {
  return [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].flatMap(([, b]) => {
    const link = (tag(b, 'link') || tag(b, 'guid')).replace(/^http:/, 'https:');
    const title = tag(b, 'title');
    if (!title || !/^https:\/\//.test(link)) return [];
    const d = Date.parse(tag(b, 'pubDate') || tag(b, 'dc:date'));
    return [{ title, link, published: Number.isFinite(d) ? new Date(d).toISOString() : '', summary: tag(b, 'description').slice(0, 400), feed }];
  });
}

/** Sections that never carry UPSC news, and PIB's courtesy releases. */
const SKIP = /\/(sports?|entertainment|lifestyle|horoscope|astrology|web-stories|photos|videos|audio|games|auto|brand-?wire|trending|food-wine|fashion|parenting|books-and-literature|cricket|bollywood|television)\//i;
const COURTESY = /\b(greet|condol|wishes|felicitat|pays tribute|interacts? with|calls on)/i;
/** Written for the exam or to explain: kept even when no topic word is found. */
const KEEP = new Set(['upsc', 'explained']);

async function read(url: string): Promise<string> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15_000);
  try {
    const res = await fetch(url, { headers: { accept: 'application/rss+xml, application/xml, text/xml' }, signal: ctl.signal });
    if (!res.ok) throw new Error(`${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function localFeed(which: 'ie' | 'pib', limit = 25): Promise<LocalFeed> {
  const list = which === 'ie' ? IE_FEEDS : PIB_FEEDS;
  const res = await Promise.allSettled(list.map(async (f) => parseRss(await read(f.url), f.id)));
  const failed = list.filter((_, i) => res[i].status === 'rejected').map((f) => f.id);
  const found = res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  if (!found.length) throw new Error(`Could not load the ${which === 'ie' ? 'Indian Express' : 'PIB'} list. Check your connection, or open the ${which === 'ie' ? 'paper' : 'site'} and map a story from there.`);
  const seen = new Set<string>();
  const optionals = optionalsNow();
  const items = found.flatMap((it): FeedItem[] => {
    const prid = /[?&]PRID=(\d+)/i.exec(it.link)?.[1];
    const key = it.link.split(/[?#]/)[0] + (prid ? `?PRID=${prid}` : '');
    if (seen.has(key) || SKIP.test(it.link) || (which === 'pib' && COURTESY.test(it.title))) return [];
    seen.add(key);
    const tags = tagArticle(it.title, it.summary, { optionals, max: 3 });
    if (!tags.length && !KEEP.has(it.feed)) return [];
    const topicIds = tags.map((t) => t.id);
    return [
      {
        id: (which === 'pib' ? 'pib-' : 'ie-') + hashUrl(key),
        title: it.title,
        link: it.link,
        published: it.published,
        summary: it.summary,
        feed: it.feed,
        feedName: list.find((f) => f.id === it.feed)!.name,
        papers: [...new Set(topicIds.map(paperKey))],
        topicIds,
        relevance: KEEP.has(it.feed) && tags.length ? 4 : 3,
        why: tags.length ? 'Mentions ' + tags[0].hits.slice(0, 3).join(', ') : '',
      },
    ];
  });
  items.sort((a, b) => b.relevance - a.relevance || (b.published > a.published ? 1 : -1));
  return { items: items.slice(0, limit), fetchedAt: new Date().toISOString(), tagger: 'phone', failed };
}
