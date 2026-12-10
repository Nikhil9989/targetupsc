/**
 * The lesson writer. Writes one Learn lesson for an anchor theme in the same shape as the hand-written A01
 * (monsoon) lesson, from the syllabus map's own data. Called by scripts/lessons/build_lessons.py (which commits
 * the JSON) and by the app itself (app/src/content/lesson-writer.ts, "Write this lesson" in Learn and Prepare),
 * which keeps the lesson on the phone. Studio packs override it.
 */
import { z } from 'zod';

import { structured } from './claude.js';

const Topic = z.object({ id: z.string().max(20), paper: z.string().max(10), title: z.string().max(200), pyq: z.string().max(2).optional() });

export const LessonInput = z.object({
  anchor: z.object({
    id: z.string().regex(/^A\d\d$/),
    cluster: z.string().max(80),
    title: z.string().max(120),
    question: z.string().max(300),
    triggers: z.array(z.string().max(120)).max(12).default([]),
  }),
  topics: z.array(Topic).min(1).max(20),
  stretch: z.array(Topic).max(6).default([]),
  ncert: z.array(z.object({ cl: z.string().max(6), b: z.string().max(80), t: z.string().max(120) })).max(14),
  depthId: z.string().max(20),
  depthSrc: z.string().max(400),
  fix: z.array(z.string().max(300)).max(20).default([]).describe('Problems the last attempt had, to fix this time'),
  exemplar: z.string().max(40000).describe('The A01 lesson JSON, as a model of the shape, tone and depth'),
});

const Card = z.object({ q: z.string(), a: z.string() });
const Concept = z.object({
  id: z.string().describe('Short slug, e.g. "mech"'),
  t: z.string().describe('2–4 word title'),
  home: z.string().describe('Paper it lives in, e.g. "GS I", "GS III economy", "Statistics"'),
  prompt: z.string().describe('The question the student explains in their own words'),
  topicIds: z.array(z.string()).describe('Syllabus topic ids this concept covers (from the given list only)'),
  keys: z
    .array(
      z.object({
        k: z.string().describe('One key idea a good explanation must contain, as a short sentence'),
        re: z.string().describe('Lowercase JavaScript regex source (no slashes, no flags) that matches the idea in a lowercased student answer; use alternatives for synonyms'),
        card: Card,
      }),
    )
    .describe('4–6 key ideas'),
  mis: z.array(z.object({ re: z.string().describe('Lowercase regex source matching a common misconception'), fix: z.string() })).describe('1–3 common misconceptions'),
  model: z.string().describe('A model explanation in plain words, 70–110 words, as a strong student would say it'),
});

const LessonOut = z.object({
  answerQ: z.string().describe('A Mains-style 150-word question on the whole theme, ending "(150 words)"'),
  guess: z.array(z.object({ k: z.string(), t: z.string(), e: z.string().describe('One emoji') })).describe('3 one-word guesses the student picks before the chain is shown'),
  chain: z
    .array(z.object({ e: z.string().describe('One emoji'), t: z.string().describe('2–3 words'), s: z.string().describe('One plain sentence, under 80 characters'), k: z.string().describe('The guess key this step confirms, or empty') }))
    .describe('4–6 steps of cause and effect that answer the theme question'),
  angles: z
    .array(
      z.object({
        p: z.string().describe('Paper id from the topics (GS1, GS2, GS3, GS4, PRE, CSAT, ESSAY, PSIR1, PSIR2, STAT1, STAT2)'),
        ids: z.array(z.string()).describe('Topic ids of this paper covered here'),
        str: z.array(z.string()).describe('Only for a stretch link: the stretch topic ids; else empty'),
        pts: z.array(z.string()).describe('2–3 points, one or two plain sentences each, with real names, numbers, articles or acts'),
        sq: z.string().describe('One self-check question'),
        sa: z.string().describe('Its answer'),
        di: z.boolean().describe('True only on the CSAT angle when the data table below is used'),
      }),
    )
    .describe('One angle per paper the theme reaches, plus PRE (static facts) and at most one stretch angle'),
  di: z
    .object({
      title: z.string().describe('What the table shows, with units'),
      cols: z.array(z.string()).describe('Exactly 2 column names, e.g. ["Actual", "Normal"]'),
      rows: z.array(z.object({ label: z.string(), a: z.number(), b: z.number() })).describe('3–5 rows of realistic data'),
      q: z.string().describe('One CSAT-style question about the table, answered by picking one row'),
      a: z.number().int().describe('Index of the correct row'),
      why: z.string().describe('One or two sentences working it out'),
    })
    .describe('A small data-interpretation table tied to the theme'),
  facts: z.array(z.object({ q: z.string(), a: z.string() })).describe('5 NCERT-level recall facts'),
  depthCps: z.array(z.string()).describe('3 checkpoints for the 90-minute deep read of the depth topic'),
  map: z
    .array(
      z.object({
        k: z.string().describe('1–2 words'),
        a: z.string().describe('Under 40 characters'),
        pts: z.array(z.string()).describe('0–2 short points that belong to the branch itself, one plain sentence each'),
        kids: z
          .array(
            z.object({
              k: z.string().describe('2–4 words'),
              pts: z.array(z.string()).describe('1–3 short points, one plain sentence each, with a real fact'),
              kids: z.array(z.object({ k: z.string(), pts: z.array(z.string()) })).describe('Usually empty; sub-nodes only where a sub-idea needs its own points'),
            }),
          )
          .describe('2–4 sub-ideas'),
      }),
    )
    .describe('5–7 branches of a mind map of the theme. Any node can carry points, not only the leaves'),
  cards: z.array(Card).describe('8 flashcards across the papers: short question, precise answer'),
  links: z.array(z.object({ p: z.string().describe('Short label like "GS III farms"'), re: z.string().describe('Lowercase regex source of words that show this paper is being linked') })).describe('One per angle'),
  explain: z.array(Concept).describe('3 concepts, from the theme’s 2–3 main papers'),
  teach: Concept.describe('The whole theme as one explanation (id "whole", home "Essay"), prompt = the answer question in short'),
});
export type LessonOut = z.infer<typeof LessonOut>;

export function writeLesson(input: z.infer<typeof LessonInput>) {
  const list = (ts: z.infer<typeof Topic>[]) => ts.map((t) => `${t.id} [${t.paper}${t.pyq ? `, PYQ frequency ${t.pyq}` : ''}] ${t.title}`).join('\n');
  return structured({
    effort: 'high',
    schema: LessonOut,
    maxTokens: 32000,
    system:
      'You write one day’s Learn lesson for a UPSC Civil Services aspirant (CSE 2028; optionals PSIR and Statistics; Telugu for the language paper). ' +
      'Each day has one anchor theme that ties topics from several papers together around one big question. The lesson must match the example lesson in shape, depth and tone: ' +
      'plain, short sentences a tired student can read; concrete facts (years, numbers, articles, acts, places, committees) that a UPSC topper would cite; no fluff, no filler adjectives. ' +
      'Be accurate. If you are not sure of a number, use a safer fact you are sure of. Do not invent data, schemes, reports or quotations; data for the table can be illustrative but realistic, and its title must say so if it is. ' +
      'Use only the topic ids given. Regex sources are lowercase JavaScript, matched against a lowercased answer, so never use uppercase or lookbehind.',
    user: [
      {
        type: 'text',
        text:
          `Example lesson (A01, the monsoon), in the app’s storage format:\n${input.exemplar}\n\n` +
          `Write the lesson for anchor ${input.anchor.id}: “${input.anchor.title}” (cluster: ${input.anchor.cluster}).\n` +
          `Theme question: ${input.anchor.question}\n` +
          (input.anchor.triggers.length ? `Current-affairs triggers: ${input.anchor.triggers.join('; ')}\n` : '') +
          `\nTopics in today’s map:\n${list(input.topics)}\n` +
          (input.stretch.length ? `\nStretch topics (optional link, mark with str):\n${list(input.stretch)}\n` : '') +
          `\nNCERT reading for the day:\n${input.ncert.map((n) => `Class ${n.cl}, ${n.b}: ${n.t}`).join('\n')}\n` +
          `\nDepth topic for the 90-minute read: ${input.depthId} (sources: ${input.depthSrc}).` +
          (input.fix.length ? `\n\nYour last attempt failed these checks; fix them:\n- ${input.fix.join('\n- ')}` : ''),
      },
    ],
  });
}
