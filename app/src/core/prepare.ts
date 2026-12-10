/**
 * Prepare tomorrow: the daily material loop. Each evening, while revising, Nikhil gets tomorrow's theme ready in
 * TeachMeBetter Studio (a class, a video or a PDF for each topic, then a lesson written from it). This works out,
 * from what has synced, how ready a day is: which topics have material and whether a Studio lesson exists.
 */
import { lessonSource } from '@/content/lessons';
import { sectionsForTopic } from '@/content/packs';
import { ncertChapter, topic } from '@/content/syllabus';

import { sweepFor } from './radar';
import { today, type Today } from './schedule';
import { DAY, isoDay, now } from './time';

export interface TopicReady {
  id: string;
  title: string;
  sections: number;
  /** First NCERT chapters, as a place to start when nothing covers the topic yet. */
  ncert: string[];
}
export interface DayReady {
  iso: string;
  t: Today;
  topics: TopicReady[];
  gaps: number;
  lesson: 'studio' | 'written' | 'outline' | null;
  ready: boolean;
}

/** How ready the day `offset` days from now is (1 = tomorrow). */
export function dayReady(offset = 1, ms = now()): DayReady {
  const at = ms + offset * DAY;
  const t = today(at);
  const ids = t.kind === 'sweep' ? sweepFor(isoDay(at)) : t.anchor.topics;
  const topics = ids.map((id) => {
    const tp = topic(id);
    return { id, title: tp?.title ?? id, sections: sectionsForTopic(id).length, ncert: [...new Set((tp?.ncert ?? []).map((r) => ncertChapter(r).chapter))].slice(0, 2) };
  });
  const gaps = topics.filter((x) => !x.sections).length;
  const lesson = t.kind === 'sweep' ? null : lessonSource(t.anchor.id);
  return { iso: isoDay(at), t, topics, gaps, lesson, ready: t.kind === 'sweep' ? gaps === 0 : lesson !== 'outline' };
}

/** One line for Today: "Tomorrow: ready" or what is missing. */
export function readyLine(d: DayReady): string {
  if (d.t.kind === 'sweep') return d.gaps ? `Tomorrow is the gap sweep: ${d.gaps} of ${d.topics.length} topics have no material yet` : 'Tomorrow is the gap sweep: every topic has material';
  const name = d.t.anchor.title;
  if (d.lesson === 'studio') return `Tomorrow, ${name}: lesson ready from your material${d.gaps ? ` (${d.gaps} topic${d.gaps === 1 ? '' : 's'} still without)` : ''}`;
  if (d.lesson === 'written') return `Tomorrow, ${name}: lesson ready`;
  return `Tomorrow, ${name}: ${d.gaps ? `${d.gaps} of ${d.topics.length} topics need material` : 'material in, lesson not written yet'}`;
}
