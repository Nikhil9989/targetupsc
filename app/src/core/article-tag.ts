/**
 * Maps a news story to the syllabus on the phone: no server, no Claude, no waiting. It looks for each topic's
 * words (content/tag-terms.ts) in the headline and the text, and always says which words made the link, so
 * Nikhil can judge it and correct it. The text is read in memory and never kept.
 */
import { TAG_TERMS } from '@/content/tag-terms';
import { topic } from '@/content/syllabus';

export interface TopicTag {
  id: string;
  score: number;
  /** The words in the story that made the link, strongest first. */
  hits: string[];
}

interface Term {
  label: string;
  exact: boolean;
  weak: boolean;
  /** Matching text, normalised, with a leading space: found only at the start of a word. */
  key: string;
  prefix: boolean;
  words: number;
}

/** Apostrophes, hyphens and punctuation become spaces, so "e-NAM", "H-1B" and "President’s" match one way. */
const norm = (s: string) => ' ' + s.replace(/[^A-Za-z0-9.&\u00C0-\u024F]+/g, ' ').replace(/\.(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const parse = (raw: string): Term => {
  const weak = raw.startsWith('~');
  const prefix = raw.endsWith('*');
  const label = raw.replace(/^~|\*$/g, '');
  const letters = label.replace(/[^A-Za-z]/g, '');
  const exact = letters.length > 1 && letters === letters.toUpperCase() && /^[A-Z]/.test(label);
  const k = norm(label).trimEnd();
  return { label, exact, weak, prefix, key: exact ? k : k.toLowerCase(), words: label.split(/[\s-]+/).length };
};
const LEX: [string, Term[]][] = Object.entries(TAG_TERMS).map(([id, t]) => [id, t.split('|').map(parse)]);

/** How often a term starts a word in the text and ends where it should (plural s or es allowed). */
function count(text: string, t: Term): number {
  let n = 0;
  for (let i = text.indexOf(t.key); i >= 0; i = text.indexOf(t.key, i + 1)) {
    const end = i + t.key.length;
    if (t.prefix || text[end] === ' ' || (text[end] === 's' && text[end + 1] === ' ') || text.startsWith('es ', end)) n++;
  }
  return n;
}

/** A full article needs a real presence; a headline with a teaser says each thing once. */
const MIN_LONG = 3;
const MIN_SHORT = 2;

export function tagArticle(title: string, body = '', opts: { optionals?: string[]; max?: number } = {}): TopicTag[] {
  const { optionals = [], max = 5 } = opts;
  const h = norm(fold(title));
  const b = norm(fold(body.slice(0, 60000)));
  const hl = h.toLowerCase();
  const bl = b.toLowerCase();
  const long = b.length > 1200; // a full article, not a teaser: one passing mention is not a link
  const all: TopicTag[] = [];
  for (const [id, terms] of LEX) {
    const t = topic(id);
    if (!t || (t.optional && !optionals.some((o) => t.paper.startsWith(o === 'PSIR' ? 'PSIR' : 'STAT')))) continue;
    let score = 0;
    let strong = false;
    const hits: { label: string; s: number }[] = [];
    for (const term of terms) {
      const inTitle = count(term.exact ? h : hl, term);
      const inBody = count(term.exact ? b : bl, term);
      if (!inTitle && !inBody) continue;
      const w = (term.weak ? 0.4 : 1) * (term.words > 1 ? 1.4 : 1);
      const s = w * ((inTitle ? 3 : 0) + (inBody ? (long ? Math.min(3, Math.log2(inBody) + 0.4) : 1.5) : 0));
      score += s;
      strong ||= !term.weak;
      hits.push({ label: term.label, s });
    }
    if (strong && score >= (long ? MIN_LONG : MIN_SHORT)) all.push({ id, score, hits: hits.sort((x, y) => y.s - x.s).map((x) => x.label) });
  }
  all.sort((x, y) => y.score - x.score || x.id.localeCompare(y.id));
  return spread(all, max);
}

/** Core GS topics first; Prelims and the optionals add at most one each, so the list spans papers but stays short. */
function spread(all: TopicTag[], max: number): TopicTag[] {
  const top = all[0]?.score ?? 0;
  const near = all.filter((x) => x.score >= top * 0.4);
  const kind = (id: string) => (id.startsWith('GS') ? 'GS' : id.replace(/\d?\..*/, ''));
  const room: Record<string, number> = { GS: 3 };
  const out: TopicTag[] = [];
  for (const x of near) {
    const k = kind(x.id);
    const left = room[k] ?? 1;
    if (!left || out.length >= max) continue;
    room[k] = left - 1;
    out.push(x);
  }
  // The first is the one to file under: a Mains GS topic when one is as strong as the rest.
  const gs = out.findIndex((x) => x.id.startsWith('GS') && x.score >= top * 0.6);
  return gs > 0 ? [out[gs], ...out.filter((_, i) => i !== gs)] : out;
}
