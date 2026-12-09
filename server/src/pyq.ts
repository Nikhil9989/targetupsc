/**
 * Build-time helpers for the PYQ bank (scripts/pyq/). UPSC publishes its papers as page scans, so:
 *  - /v1/pyq/page reads one scanned page of a Prelims paper into structured questions (vision);
 *  - /v1/pyq/tag maps questions to syllabus topic IDs and, for Prelims, works out an answer with a short
 *    reason. Those answers are marked "claude" in the bank; only answers from UPSC's own key are "official".
 * The app never calls these; they spend a little API credit once per paper.
 */
import { z } from 'zod';

import { structured } from './claude.js';

export const PageInput = z.object({
  stage: z.enum(['prelims', 'mains']),
  year: z.number().int().min(2000).max(2100),
  paper: z.string().max(20).describe('GS1, CSAT, GS1-4, ESSAY, PSIR1, STAT2...'),
  page: z.number().int().min(1).max(200),
  image: z.object({ mediaType: z.enum(['image/jpeg', 'image/png']), data: z.string().max(3_000_000) }),
});

const PageQuestions = z.object({
  english: z.boolean().describe('False if the page has no English question text (cover, Hindi-only page, blank)'),
  questions: z
    .array(
      z.object({
        n: z.number().int().describe('Question number as printed'),
        part: z.string().describe('Sub-part letter as printed, e.g. "a"; with sub-sub-parts write "a-i"; empty if none'),
        section: z.string().describe('Section letter (A or B) when the paper has sections, else empty'),
        q: z.string().describe('The English question stem exactly as printed. For a Mains case study, the full case text. For an essay, the topic. Mathematical notation in plain text or LaTeX-lite (x^2, sum_{i=1}^n, theta)'),
        st: z.array(z.string()).describe('Prelims: numbered statements, pairs or table rows (I., II., 1., 2. ...), without the numbering; a table row as "left - middle - right". Mains: empty'),
        tail: z.string().describe('Prelims: the line after the statements (e.g. "Which of the statements given above is/are correct?"); else empty'),
        o: z.array(z.string()).describe('Prelims: options (a) to (d) in order, without letters. Mains: empty'),
        marks: z.number().describe('Mains: marks printed against this question or part, 0 if not shown. Prelims: 0'),
        words: z.number().describe('Mains: word limit if printed, else 0. Prelims: 0'),
        complete: z.boolean().describe('False if the question starts on an earlier page or continues on the next page'),
      }),
    )
    .describe('Every question or sub-part on this page, in printed order; a Mains case study with sub-questions: one entry for the case (part empty) and one per sub-question'),
});

export function readPage(input: z.infer<typeof PageInput>) {
  return structured({
    effort: 'medium',
    schema: PageQuestions,
    maxTokens: 16000,
    system:
      'You transcribe one scanned page of an official UPSC Civil Services question paper. Papers print every question in Hindi and English; copy only the English, exactly as printed: same words, numbers, punctuation and spelling. ' +
      'Do not correct, summarise, translate or answer anything. Skip instructions, headers, footers and rough-work boxes. If text is cut off at the page edge, copy what is visible and mark complete false.',
    user: [
      { type: 'image', source: { type: 'base64', media_type: input.image.mediaType, data: input.image.data } },
      { type: 'text', text: `UPSC CSE ${input.stage === 'prelims' ? 'Preliminary' : 'Main'} examination ${input.year}, paper ${input.paper}, scan page ${input.page}.` },
    ],
  });
}

export const TagInput = z.object({
  stage: z.enum(['prelims', 'mains']),
  year: z.number().int(),
  paper: z.string().max(20),
  syllabus: z.array(z.object({ id: z.string().max(20), title: z.string().max(160) })).min(1).max(400),
  questions: z
    .array(
      z.object({
        id: z.string().max(40),
        q: z.string().max(4000),
        st: z.array(z.string().max(800)).max(12).default([]),
        tail: z.string().max(400).default(''),
        o: z.array(z.string().max(400)).max(4).default([]),
      }),
    )
    .min(1)
    .max(25),
});

const Tagged = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      topicIds: z.array(z.string()).describe('1 to 3 syllabus topic IDs from the list given, best first'),
      answer: z.number().int().min(-1).max(3).describe('Prelims: index 0-3 of the correct option; -1 for Mains or when you cannot be sure'),
      confidence: z.enum(['high', 'medium', 'low']).describe('Prelims: how sure you are of the answer; Mains: "high"'),
      why: z.string().describe('Prelims: one or two sentences explaining the answer, with the key fact; Mains: what the question is really asking, in one sentence'),
      directive: z.string().describe('Mains: the directive word (Discuss, Examine, Critically analyse...); Prelims: empty'),
      text: z
        .string()
        .describe(
          'Mains: the English question exactly as printed, recovered from OCR: drop stray fragments of garbled Hindi, page furniture, marks and word limits; fix only obvious OCR misspellings. Never reword. Prelims: empty',
        ),
    }),
  ),
});

export function tagQuestions(input: z.infer<typeof TagInput>) {
  return structured({
    effort: 'high',
    schema: Tagged,
    maxTokens: 16000,
    system: [
      `You index real UPSC Civil Services ${input.stage === 'prelims' ? 'Preliminary' : 'Main'} examination questions (${input.year}, ${input.paper}) for an aspirant's question bank.`,
      'Map each question to the syllabus topic IDs given (only IDs from the list; 1 to 3, best first).',
      input.stage === 'prelims'
        ? 'Also work out the correct option the way an expert would, as of the exam year, and give the deciding fact. Use confidence "low" when the question is contested, depends on facts you are not sure of, or more than one option looks defensible; never guess silently.'
        : 'The question text comes from OCR of a bilingual scan and may start with garbled Hindi. Recover the English question exactly as printed in "text". Name the directive word and say in one sentence what the question is really asking. Set answer to -1.',
      'Return one item per question, same ids, same order.',
    ].join(' '),
    user: JSON.stringify({ syllabus: input.syllabus, questions: input.questions }),
  });
}
