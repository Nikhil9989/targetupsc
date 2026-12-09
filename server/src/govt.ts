/**
 * Government sources into the same news-to-syllabus mapping as the newspaper:
 *  - PIB press releases come in as a feed (feed.ts, /v1/feed/govt) and map like any article;
 *  - documents (Economic Survey chapters, the Budget speech, Yojana issues, 2nd ARC reports) map through
 *    /v1/govt/map. An official PDF is read by Claude straight from its government URL, so nothing has to be
 *    copied onto the phone; pasted text (a Yojana article) works too. 2nd ARC reports are long (often 200+
 *    pages), so they are mapped from Claude's knowledge of the report, and the result says so.
 * These are public documents: notes may quote official numbers and phrases.
 */
import { z } from 'zod';

import { structured } from './claude.js';
import { ArticleMap, tidyMap } from './feed.js';

/** Government hosts whose PDFs Claude may fetch. Anything else must be sent as text. */
export const OFFICIAL = /^https:\/\/(www\.)?(indiabudget\.gov\.in|pib\.gov\.in|static\.pib\.gov\.in|darpg\.gov\.in|arc\.gov\.in|publicationsdivision\.nic\.in|niti\.gov\.in|mospi\.gov\.in|rbi\.org\.in|prsindia\.org)\//i;

export const GovtInput = z.object({
  kind: z.enum(['survey', 'budget', 'arc', 'yojana', 'pib', 'other']),
  title: z.string().min(1).max(400),
  url: z.string().url().max(1000).optional(),
  text: z.string().max(80_000).default(''),
  syllabus: z.array(z.object({ id: z.string().max(20), title: z.string().max(160) })).max(400).default([]),
  anchors: z.array(z.object({ id: z.string().max(8), title: z.string().max(160) })).max(80).default([]),
  todayAnchor: z.string().max(8).optional(),
  optionals: z.array(z.string().max(30)).max(2).default([]),
});

const WHAT: Record<z.infer<typeof GovtInput>['kind'], string> = {
  survey: 'a chapter of the Economic Survey (Ministry of Finance). Pull out the numbers, trends and the Survey’s own arguments and recommendations; they are quoted in Mains answers as “the Economic Survey 2025-26 notes…”',
  budget: 'the Union Budget (speech or documents). Pull out allocations, fiscal numbers (fiscal deficit, capex, tax changes), new schemes and missions, and what each serves',
  arc: 'a report of the Second Administrative Reforms Commission (2005–09, chaired first by M. Veerappa Moily). Pull out its key recommendations: they are the standard “way forward” in GS II governance and GS IV ethics answers',
  yojana: 'an article from Yojana, the government’s development monthly. Pull out the facts, schemes and framing that make good answer material',
  pib: 'a Press Information Bureau release. Pull out the decision, scheme, body or data it announces and the static concept behind it',
  other: 'an official government document',
};

export async function mapGovt(input: z.infer<typeof GovtInput>) {
  const text = input.text.trim();
  const pdf = !text && input.url && OFFICIAL.test(input.url) && /\.pdf(\?|$)/i.test(input.url) ? input.url : null;
  const fromKnowledge = !text && !pdf;
  if (fromKnowledge && input.kind !== 'arc')
    throw new z.ZodError([{ code: 'custom', path: ['text'], message: 'Send the text, or an official PDF link (indiabudget.gov.in, pib.gov.in, …)', input: undefined }]);
  const brief = JSON.stringify({ title: input.title, url: input.url, todayAnchor: input.todayAnchor, syllabus: input.syllabus, anchors: input.anchors });
  const res = await structured({
    effort: 'medium',
    schema: ArticleMap,
    maxTokens: 14000,
    system: [
      `You turn ${WHAT[input.kind]} into UPSC Civil Services study notes for an aspirant preparing for CSE 2028` + (input.optionals.length ? ` (optional: ${input.optionals.join(' and ')})` : '') + '.',
      'Map it to papers, subjects and the exact topic IDs given, name the static concept behind it, and show how it is asked in Prelims and Mains. In the chain, "News" is what this document says or announces.',
      'This is a public government document: you may quote its numbers and short phrases, attributed. Use only topic IDs and anchor IDs from the lists given. Never invent numbers.',
      fromKnowledge
        ? 'You are not given the report’s text: work from what you reliably know of this report. Keep to recommendations and facts you are sure of, and say in the gist that these notes are from the report’s well-known recommendations, to be checked against the report.'
        : '',
      'Prelims drills follow UPSC style. Mains questions use UPSC directives and word limits. Plain Indian English.',
    ].join(' '),
    user: pdf
      ? [
          { type: 'document', source: { type: 'url', url: pdf } },
          { type: 'text', text: brief },
        ]
      : JSON.stringify({ ...JSON.parse(brief), document: text || '(no text: map from your knowledge of this report)' }),
  });
  return { ...tidyMap(res, input, false), source: pdf ? 'pdf' : text ? 'text' : 'knowledge' };
}
