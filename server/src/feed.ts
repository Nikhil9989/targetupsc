/**
 * Indian Express, inside the app.
 *
 * 1. The RSS feeds (free, public) give headlines, teasers and links. We keep the UPSC-relevant ones
 *    and tag each with syllabus topic IDs and papers: Claude when a key is set, keywords otherwise.
 * 2. "Map this article": the app sends the text of the article Nikhil is reading in the in-app reader,
 *    under his own subscription login. Claude returns derived study notes only (the syllabus mapping,
 *    static concept, key facts, Mains questions, Prelims drills, cards). Neither the server nor the app
 *    keeps the article text: it is used for this one call and dropped, so the paywalled article stays
 *    with the publisher and only his own notes and the link are saved.
 */
import { z } from 'zod';

import { structured } from './claude.js';

/* ---------- RSS ---------- */

export const FEEDS: { id: string; name: string; url: string }[] = [
  { id: 'upsc', name: 'UPSC Essentials', url: 'https://indianexpress.com/section/upsc-current-affairs/feed/' },
  { id: 'explained', name: 'Explained', url: 'https://indianexpress.com/section/explained/feed/' },
  { id: 'opinion', name: 'Opinion', url: 'https://indianexpress.com/section/opinion/feed/' },
  { id: 'india', name: 'India', url: 'https://indianexpress.com/section/india/feed/' },
  { id: 'world', name: 'World', url: 'https://indianexpress.com/section/world/feed/' },
  { id: 'business', name: 'Business', url: 'https://indianexpress.com/section/business/feed/' },
  { id: 'politics', name: 'Political Pulse', url: 'https://indianexpress.com/section/political-pulse/feed/' },
  { id: 'technology', name: 'Technology', url: 'https://indianexpress.com/section/technology/feed/' },
];

/** Government sources with a feed. PIB: all national press releases in English (pib.gov.in/ViewRss.aspx). */
export const GOVT_FEEDS: { id: string; name: string; url: string }[] = [{ id: 'pib', name: 'PIB', url: 'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3' }];

/** Links whose query string names the page (PIB: ?PRID=…) keep it; others drop tracking parameters. */
export const linkKey = (link: string) => {
  const [base, q = ''] = link.split('#')[0].split('?');
  const keep = new URLSearchParams(q);
  const id = keep.get('PRID') ?? keep.get('prid');
  return id ? `${base}?PRID=${id}` : base;
};

export interface RssItem {
  title: string;
  link: string;
  published: string; // ISO
  summary: string;
  feed: string;
  categories: string[];
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…' };
export function clean(s: string) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : m;
      }
      return ENT[e.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

const tag = (block: string, name: string) => {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? clean(m[1]) : '';
};

/** A small RSS 2.0 reader: enough for the publisher's feeds, no dependency. */
export function parseRss(xml: string, feed: string): RssItem[] {
  const out: RssItem[] = [];
  for (const m of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)) {
    const b = m[1];
    const link = tag(b, 'link') || tag(b, 'guid');
    const title = tag(b, 'title');
    if (!title || !/^https?:\/\//.test(link)) continue;
    const d = Date.parse(tag(b, 'pubDate') || tag(b, 'dc:date'));
    out.push({
      title,
      link,
      published: Number.isFinite(d) ? new Date(d).toISOString() : '',
      summary: tag(b, 'description').slice(0, 400),
      feed,
      categories: [...b.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)].map((c) => clean(c[1])).filter(Boolean).slice(0, 6),
    });
  }
  return out;
}

/** Sections that never carry UPSC news. */
const SKIP = /\/(sports?|entertainment|lifestyle|horoscope|astrology|web-stories|photos|videos|audio|games|auto|brand-?wire|trending|food-wine|fashion|parenting|books-and-literature|cricket|bollywood|television)\//i;
/** Words that mark a story as exam-relevant (the UPSC newspaper-reading habit, made explicit). */
const SIGNAL =
  /\b(supreme court|high court|constitution|article \d+|parliament|lok sabha|rajya sabha|bill|act|ordinance|governor|election commission|federal|centre-state|panchayat|scheme|mission|yojana|policy|ministry|niti aayog|rbi|repo|inflation|gdp|fiscal|budget|gst|tax|trade|tariff|export|import|msp|farmer|agricultur|monsoon|climate|emission|cop\d*|biodiversity|tiger|forest|wetland|pollution|isro|space|satellite|nuclear|defence|missile|navy|army|china|pakistan|us |russia|g20|brics|quad|sco|asean|un |unga|who|wto|imf|world bank|treaty|summit|bilateral|census|survey|report|index|ranking|poverty|health|education|nep|tribal|caste|reservation|women|gender|judgment|verdict|rights|cyber|ai |semiconductor|startup|bank|disaster|cyclone|earthquake|heritage|unesco|archaeolog|explained|upsc)/i;

export function prefilter(items: RssItem[]) {
  const seen = new Set<string>();
  return items.filter((it) => {
    const key = linkKey(it.link);
    if (seen.has(key)) return false;
    seen.add(key);
    if (SKIP.test(it.link)) return false;
    if (it.feed === 'upsc' || it.feed === 'explained') return true;
    if (it.feed === 'pib' && /\b(greet|condol|wishes|felicitat|pays tribute|interacts? with|calls on)/i.test(it.title)) return false; // courtesy releases
    if (it.feed === 'pib') return true;
    return SIGNAL.test(it.title + ' ' + it.summary + ' ' + it.categories.join(' '));
  });
}

/* ---------- Keyword tagging (no key, or Claude unavailable) ---------- */

const STOP = new Set('and the of in to for with from its their on at by as or an a is are be into under over between issues related role including india indian its other various development'.split(' '));
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !STOP.has(w));

export function keywordTag(it: RssItem, syllabus: { id: string; title: string }[]) {
  const text = new Set(words(it.title + ' ' + it.summary + ' ' + it.categories.join(' ')));
  const scored = syllabus
    .map((t) => {
      const w = words(t.title);
      const hits = w.filter((x) => text.has(x) || [...text].some((y) => y.length > 5 && (y.startsWith(x.slice(0, 6)) || x.startsWith(y.slice(0, 6))))).length;
      return { id: t.id, s: w.length ? hits / Math.sqrt(w.length) : 0, hits };
    })
    .filter((x) => x.hits >= 1 && x.s > 0.4)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3);
  return scored.map((x) => x.id);
}

export const paperOf = (topicId: string) => {
  const p = topicId.split('.')[0];
  return p.startsWith('PSIR') ? 'PSIR' : p.startsWith('STAT') ? 'STAT' : p;
};

/* ---------- The feed route ---------- */

export const FeedInput = z.object({
  syllabus: z.array(z.object({ id: z.string().max(20), title: z.string().max(160) })).max(400).default([]),
  optionals: z.array(z.string().max(30)).max(2).default([]),
  feeds: z.array(z.string().max(20)).max(12).optional(),
  limit: z.number().int().min(5).max(40).default(25),
});

export interface FeedItem {
  id: string;
  title: string;
  link: string;
  published: string;
  summary: string;
  feed: string;
  feedName: string;
  papers: string[];
  topicIds: string[];
  relevance: number; // 1 to 5
  why: string;
}

const Tagged = z.object({
  items: z
    .array(
      z.object({
        n: z.number().int().describe('The item number given'),
        keep: z.boolean().describe('Worth an aspirant’s time: tests a syllabus line, not gossip, crime or sport'),
        relevance: z.number().int().min(1).max(5),
        papers: z.array(z.string()).describe('From PRE, GS1, GS2, GS3, GS4, ESSAY, PSIR, STAT'),
        topicIds: z.array(z.string()).describe('Up to 3 topic IDs from the syllabus list given'),
        why: z.string().describe('One line: the static syllabus peg this news hangs on'),
      }),
    )
    .describe('One entry per item given'),
});

type Fetcher = (url: string) => Promise<string>;
const defaultFetch: Fetcher = async (url) => {
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (targetupsc personal reader)', accept: 'application/rss+xml, application/xml, text/xml' }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.text();
};
let fetcher: Fetcher = defaultFetch;
/** Tests swap the network out. */
export const setFetcher = (f: Fetcher | null) => {
  fetcher = f ?? defaultFetch;
  feedCache.clear();
};

const feedCache = new Map<string, { at: number; p: Promise<{ items: FeedItem[]; fetchedAt: string; tagger: string; failed: string[] }> }>();
const HOUR = 3600_000;

export async function readFeeds(ids?: string[], from = FEEDS, label = 'Indian Express') {
  const list = from.filter((f) => !ids?.length || ids.includes(f.id));
  const res = await Promise.allSettled(list.map(async (f) => parseRss(await fetcher(f.url), f.id)));
  const failed = list.filter((_, i) => res[i].status === 'rejected').map((f) => f.id);
  const items = res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  if (!items.length) throw new Error(`Could not read the ${label} feeds right now.`);
  return { items, failed };
}

const aiReady = () => !!process.env.ANTHROPIC_API_KEY || !!process.env.ANTHROPIC_AUTH_TOKEN;

const IE = { feeds: FEEDS, label: 'Indian Express', who: 'Indian Express headlines' };
const GOVT = { feeds: GOVT_FEEDS, label: 'PIB', who: 'Press Information Bureau (PIB) releases, the government’s own announcements of schemes, decisions, reports, MoUs and data,' };
type Source = typeof IE;

export const feed = (input: z.infer<typeof FeedInput>) => cachedFeed(input, IE);
export const govtFeed = (input: z.infer<typeof FeedInput>) => cachedFeed(input, GOVT);

function cachedFeed(input: z.infer<typeof FeedInput>, src: Source) {
  const key = [src.label, input.optionals.join(','), (input.feeds ?? []).join(','), input.limit].join('|');
  const hit = feedCache.get(key);
  if (hit && Date.now() - hit.at < HOUR) return hit.p;
  const p = buildFeed(input, src).catch((e) => {
    feedCache.delete(key);
    throw e;
  });
  feedCache.set(key, { at: Date.now(), p });
  return p;
}

async function buildFeed(input: z.infer<typeof FeedInput>, src: Source) {
  const { items, failed } = await readFeeds(input.feeds, src.feeds, src.label);
  const cand = prefilter(items)
    .sort((a, b) => (b.published > a.published ? 1 : -1))
    .slice(0, 45);
  const name = (id: string) => src.feeds.find((f) => f.id === id)?.name ?? id;
  const base = (it: RssItem): FeedItem => ({
    id: (it.feed === 'pib' ? 'pib-' : 'ie-') + hash(linkKey(it.link)),
    title: it.title,
    link: it.link,
    published: it.published,
    summary: it.summary,
    feed: it.feed,
    feedName: name(it.feed),
    papers: [],
    topicIds: [],
    relevance: it.feed === 'upsc' || it.feed === 'explained' || it.feed === 'pib' ? 4 : 3,
    why: '',
  });

  if (aiReady() && input.syllabus.length) {
    try {
      const tagged = await structured({
        effort: 'low',
        schema: Tagged,
        system:
          `You sort ${src.who} for a UPSC CSE 2028 aspirant.` + ' For each numbered item decide if it is worth reading for the exam, rate relevance 1 to 5 (5: a scheme, judgment, report, bill, treaty or concept the exam asks about), and tag it with up to 3 syllabus topic IDs, only from the list given. Keep sport, crime, celebrity and local incidents out unless they raise a syllabus issue.' +
          (input.optionals.length ? ` Optionals: ${input.optionals.join(' and ')}.` : ''),
        user: JSON.stringify({ syllabus: input.syllabus, items: cand.map((it, n) => ({ n, title: it.title, teaser: it.summary.slice(0, 240), section: name(it.feed) })) }),
      });
      const ids = new Set(input.syllabus.map((t) => t.id));
      const out = tagged.items
        .filter((t) => t.keep && cand[t.n])
        .map((t) => {
          const topicIds = t.topicIds.filter((x) => ids.has(x)).slice(0, 3);
          return { ...base(cand[t.n]), relevance: t.relevance, topicIds, papers: uniq([...t.papers.map((x) => x.toUpperCase()), ...topicIds.map(paperOf)]), why: t.why };
        })
        .sort((a, b) => b.relevance - a.relevance || (b.published > a.published ? 1 : -1))
        .slice(0, input.limit);
      return { items: out, fetchedAt: new Date().toISOString(), tagger: 'claude', failed };
    } catch (e) {
      console.error('feed tagging fell back to keywords:', e instanceof Error ? e.message : e);
    }
  }
  const out = cand
    .map((it) => {
      const topicIds = keywordTag(it, input.syllabus);
      return { ...base(it), topicIds, papers: uniq(topicIds.map(paperOf)), relevance: base(it).relevance + (topicIds.length ? 1 : 0) };
    })
    .sort((a, b) => b.relevance - a.relevance || (b.published > a.published ? 1 : -1))
    .slice(0, input.limit);
  return { items: out, fetchedAt: new Date().toISOString(), tagger: 'keywords', failed };
}

const uniq = <T>(a: T[]) => [...new Set(a)];
export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/* ---------- Map this article ---------- */

export const MapInput = z.object({
  url: z.string().url().max(1000),
  title: z.string().min(1).max(400),
  /** The article text from the reader page. Used for this one call only, never stored. */
  text: z.string().max(60_000).default(''),
  teaser: z.string().max(1000).optional(),
  syllabus: z.array(z.object({ id: z.string().max(20), title: z.string().max(160) })).max(400).default([]),
  anchors: z.array(z.object({ id: z.string().max(8), title: z.string().max(160) })).max(80).default([]),
  todayAnchor: z.string().max(8).optional(),
  optionals: z.array(z.string().max(30)).max(2).default([]),
});

const DIMS = ['Economy', 'Society', 'Polity', 'Federal', 'Global', 'Environment', 'Ethics', 'Data'] as const;

export const ArticleMap = z.object({
  gist: z.string().describe('What happened, 2 or 3 sentences, in your own words (never copy the article’s sentences)'),
  chain: z
    .array(z.object({ step: z.enum(['News', 'Concept', 'Syllabus', 'Asked as']), text: z.string() }))
    .describe('The mapping technique, four steps in order: the news in a line, the static concept behind it, the syllabus line it hangs on, how the exam asks it'),
  mapping: z
    .array(z.object({ paper: z.string().describe('PRE, GS1, GS2, GS3, GS4, ESSAY, PSIR or STAT'), subject: z.string().describe('Subject within the paper, e.g. Polity, Economy, IR'), topicId: z.string().describe('A topic ID from the list, or empty'), how: z.string().describe('How this article serves that topic, one line') }))
    .describe('The article against each subject it touches, most important first, at most 5'),
  anchorIds: z.array(z.string()).describe('Anchor themes from the list this story is a current example for, at most 2'),
  staticConcept: z.object({ title: z.string(), explain: z.string().describe('The textbook idea behind the news, 3 to 5 sentences, from standard sources not the article') }),
  keyFacts: z.array(z.object({ label: z.string().describe('Short label, e.g. a number, body or date'), fact: z.string() })).describe('Facts with numbers, names, dates, articles, bodies; 4 to 8'),
  keyTerms: z.array(z.object({ term: z.string(), meaning: z.string() })).describe('Terms the exam could ask about, at most 5'),
  prelimsDrills: z
    .array(z.object({ q: z.string(), options: z.array(z.string()).describe('Exactly four options'), answer: z.number().int().describe('0-based index of the right option'), why: z.string().describe('One line explanation') }))
    .describe('3 to 5 Prelims-style MCQs: statement-based, match-the-pair or "which of the following" as UPSC sets them'),
  mainsQuestions: z
    .array(
      z.object({
        q: z.string(),
        paper: z.string(),
        marks: z.number().int().describe('10 or 15'),
        directive: z.string().describe('Discuss, Examine, Critically analyse, Comment...'),
        angles: z.array(z.object({ dim: z.enum(DIMS), point: z.string() })).describe('3 to 5 angles a good answer covers'),
        intro: z.string().describe('A one-line way to open the answer'),
        wayForward: z.string().describe('One line way forward'),
      }),
    )
    .describe('2 or 3 likely Mains questions this article feeds, across different papers where it fits'),
  cards: z.array(z.object({ q: z.string(), a: z.string() })).describe('4 to 6 spaced-repetition cards: one fact or idea each'),
  essayHook: z.string().describe('One line this story gives an essay or ethics answer, or empty'),
  revisit: z.string().describe('What to watch for next: the follow-up that would make this story come back'),
});
export type ArticleMapResult = z.infer<typeof ArticleMap>;

export async function mapArticle(input: z.infer<typeof MapInput>) {
  const text = input.text.trim();
  if (text.length < 200 && !input.teaser) throw new z.ZodError([{ code: 'custom', path: ['text'], message: 'Open the full article (signed in) before mapping it', input: undefined }]);
  const res = await structured({
    effort: 'medium',
    schema: ArticleMap,
    maxTokens: 12000,
    system: [
      'You turn one newspaper article into UPSC Civil Services study notes for an aspirant preparing for CSE 2028' + (input.optionals.length ? ` (optional: ${input.optionals.join(' and ')})` : '') + '.',
      'The point is to always see how a news story connects to the syllabus: map it to papers, subjects and the exact topic IDs given, name the static concept behind it, and show how it is asked in Prelims and Mains.',
      'The article is from a paid subscription and is shared for the reader’s personal study only. Write every note in your own words. Never reproduce the article’s sentences; quote at most a few words for a name or a term.',
      'Use only topic IDs and anchor IDs from the lists given. Facts must come from the article or be standard textbook knowledge you are sure of; never invent numbers.',
      'Prelims drills follow UPSC style (statement-based "Which of the statements given above is/are correct?", match the pairs, consider the following). Mains questions use UPSC directives and word limits. Plain Indian English.',
    ].join(' '),
    user: JSON.stringify({
      url: input.url,
      title: input.title,
      todayAnchor: input.todayAnchor,
      syllabus: input.syllabus,
      anchors: input.anchors,
      article: text || '(only the teaser is available) ' + (input.teaser ?? ''),
    }),
  });
  return tidyMap(res, input, text.length < 200);
}

/** Keep only ids from the lists sent and well-formed drills. */
export function tidyMap(res: ArticleMapResult, input: { syllabus: { id: string }[]; anchors: { id: string }[] }, partial: boolean) {
  const ids = new Set(input.syllabus.map((t) => t.id));
  const anchorIds = new Set(input.anchors.map((a) => a.id));
  return {
    ...res,
    mapping: res.mapping.slice(0, 5).map((m) => ({ ...m, topicId: ids.has(m.topicId) ? m.topicId : '' })),
    anchorIds: res.anchorIds.filter((a) => anchorIds.has(a)).slice(0, 2),
    prelimsDrills: res.prelimsDrills.filter((d) => d.options.length === 4 && d.answer >= 0 && d.answer < 4).slice(0, 5),
    partial,
  };
}
