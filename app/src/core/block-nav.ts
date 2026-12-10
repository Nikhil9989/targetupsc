/** Where each block of the day plan opens. Theme blocks open Learn on the matching step. */
import type { Href } from 'expo-router';

import type { Block } from './schedule';

const ACT: Record<NonNullable<Block['act']>, Href> = {
  revise: '/revise',
  ncert: { pathname: '/learn', params: { step: 'ncert' } },
  learn: { pathname: '/learn', params: { step: 'ask' } },
  news: '/news',
  quiz: '/round', // the end-of-day quiz: today's cumulative round
  depth: { pathname: '/learn', params: { step: 'depth' } },
  close: { pathname: '/learn', params: { step: 'close' } },
  sweep: '/syllabus',
  optional: '/optional',
  prepare: '/prepare',
};
/** Where a block's Start goes. Each Optional block opens its own subject. */
export const hrefOf = (b: Block): Href => (b.act === 'optional' ? { pathname: '/optional', params: { o: b.kind === 'stat' ? 'Statistics' : 'PSIR' } } : ACT[b.act ?? 'learn']);

