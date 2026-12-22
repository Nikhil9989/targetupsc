/** Where each block of the day plan opens. Blocks on the book open today's unit; the rest open their own screen. */
import type { Href } from 'expo-router';

import type { Block } from './schedule';

const ACT: Record<NonNullable<Block['act']>, Href> = {
  book: '/book',
  ahead: '/book',
  topic: '/syllabus',
  revise: '/revise',
  ncert: { pathname: '/theme', params: { step: 'ncert' } },
  learn: { pathname: '/theme', params: { step: 'ask' } },
  news: '/news',
  quiz: '/round', // the end-of-day quiz: today's cumulative round
  depth: { pathname: '/theme', params: { step: 'depth' } },
  close: { pathname: '/theme', params: { step: 'close' } },
  sweep: '/syllabus',
  optional: '/optional',
  prepare: '/prepare',
};
export function hrefOf(b: Block): Href {
  // Each Optional block opens its own subject.
  if (b.act === 'optional') return { pathname: '/optional', params: { o: b.kind === 'stat' ? 'Statistics' : 'PSIR' } };
  if (b.act === 'topic' && b.topic) return { pathname: '/topic/[id]', params: { id: b.topic } };
  if (b.unit && b.act === 'close') return { pathname: '/unit/[id]', params: { id: b.unit, g: 'test' } };
  // The unit opens on its next unfinished step; its NCERT chapters are listed at the top.
  if (b.unit && (b.act === 'book' || b.act === 'ncert')) return { pathname: '/unit/[id]', params: { id: b.unit } };
  return ACT[b.act ?? 'book'];
}
