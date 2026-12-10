/**
 * The Optional track: PSIR and Statistics each go through their own syllabus in order, one topic a day in the
 * Optional block, independent of the GS anchor theme. A topic is done after a read from its book and a recall
 * written from memory; finishing it marks the topic studied in depth on the syllabus map.
 */
import { SECTIONS, TOPICS, type Topic } from '@/content/syllabus';
import { load, save } from '@/data/kv';

import { markDepth } from './coverage';
import { dayNo } from './time';

export type Opt = 'PSIR' | 'Statistics';
export const OPT_KEY = 'opt-study';
export interface OptEntry {
  day: number;
  recall: string;
}
export const getOptStudy = () => load<Record<string, OptEntry>>(OPT_KEY, {});

/** The Optional's topics in syllabus order: paper I then II, section by section. */
export const optTopics = (o: Opt): Topic[] => TOPICS.filter((t) => t.optional === o);

export const sectionName = (t: Topic) => SECTIONS.find((s) => s.paper === t.paper && s.code === t.section)?.heading ?? t.section;

/** Today's topic: the one finished today, else the first not yet done. */
export function optToday(o: Opt, study = getOptStudy(), today = dayNo()): { topic: Topic | null; doneToday: boolean; index: number } {
  const ts = optTopics(o);
  const finished = ts.findIndex((t) => study[t.id]?.day === today);
  if (finished >= 0) return { topic: ts[finished], doneToday: true, index: finished };
  const i = ts.findIndex((t) => !study[t.id]);
  return { topic: i >= 0 ? ts[i] : null, doneToday: false, index: i };
}

export function finishOptTopic(id: string, recall: string, today = dayNo()) {
  save(OPT_KEY, { ...getOptStudy(), [id]: { day: today, recall: recall.trim() } });
  markDepth(id, today);
}
