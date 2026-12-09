/**
 * Every Claude call the app makes, in one place. The API key lives only here, on the server
 * (or the desktop running Studio), never on the phone.
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

export const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5';

let client: Anthropic | null = null;
const claude = () => (client ??= new Anthropic());

export class Declined extends Error {}

/**
 * One structured call. Server-side fallbacks ("default") re-run a request a safety classifier declines
 * on a suitable model inside the same call; a refusal that survives the chain is reported, not guessed at.
 */
async function structured<S extends z.ZodType>(opts: {
  system: string;
  user: string;
  schema: S;
  effort?: 'low' | 'medium' | 'high';
  maxTokens?: number;
}): Promise<z.infer<S>> {
  const res = await claude().beta.messages.parse({
    model: MODEL,
    max_tokens: opts.maxTokens ?? 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: opts.effort ?? 'medium', format: betaZodOutputFormat(opts.schema) },
    system: opts.system,
    messages: [{ role: 'user', content: opts.user }],
  });
  if (res.stop_reason === 'refusal') throw new Declined('Claude declined this request.');
  if (res.parsed_output == null) throw new Error('No structured answer came back (stop reason: ' + res.stop_reason + ').');
  return res.parsed_output as z.infer<S>;
}

/* ---------- Explain it in your own words (the app's core feature) ---------- */

export const GradeInput = z.object({
  concept: z.string().min(1).max(300),
  question: z.string().max(600).optional(),
  keyIdeas: z.array(z.string().max(300)).max(12).default([]),
  misconceptions: z.array(z.string().max(300)).max(12).default([]),
  links: z.array(z.string().max(200)).max(12).default([]),
  explanation: z.string().min(1).max(6000),
  audience: z.string().max(80).default('a Class 10 student'),
  previous: z.string().max(6000).optional(),
});

const Grade = z.object({
  accuracy: z.number().int().min(0).max(5),
  completeness: z.number().int().min(0).max(5),
  links: z.number().int().min(0).max(5),
  used: z.array(z.object({ quote: z.string(), idea: z.string() })).describe('Exact phrases from the explanation that land a key idea'),
  missing: z.array(z.string()).describe('Key ideas the explanation left out, most important first'),
  misconceptions: z.array(z.object({ quote: z.string(), fix: z.string() })).describe('Exact phrases that are wrong, with the correct idea'),
  studentQuestion: z.string().describe('A curious follow-up question from the student about the first missing idea'),
  modelExplanation: z.string().describe('A clear model explanation in under 150 words'),
  gapCards: z.array(z.object({ q: z.string(), a: z.string() })).max(5).describe('Recall cards for the missing ideas and misconceptions'),
  verdict: z.string().describe('One encouraging sentence on what to fix next'),
});
export type GradeResult = z.infer<typeof Grade>;

export function gradeExplanation(input: z.infer<typeof GradeInput>) {
  return structured({
    effort: 'medium',
    schema: Grade,
    system: [
      'You grade a UPSC Civil Services aspirant who is explaining a concept in their own words, Feynman style, to ' + input.audience + '.',
      'Score three things from 0 to 5: accuracy (is what they said correct), completeness (how many key ideas they covered), links (do they connect it to other papers, places, numbers or current events).',
      'Quote their exact words when you mark what landed and what is wrong, so the app can highlight them. Never invent quotes.',
      'Be specific and warm. Mistakes are learning, never failure. Indian English, plain words, no jargon the student would not know.',
      'Write the student follow-up question in the voice of a curious Class 10 student named Ravi.',
    ].join(' '),
    user: JSON.stringify({
      concept: input.concept,
      question: input.question,
      rubric: { keyIdeas: input.keyIdeas, misconceptions: input.misconceptions, links: input.links },
      previousAttempt: input.previous,
      explanation: input.explanation,
    }),
  });
}

/* ---------- Teach Me Better: a tutor that breaks a topic down ---------- */

export const TutorInput = z.object({
  topic: z.string().min(1).max(300),
  topicId: z.string().max(40).optional(),
  profile: z
    .object({
      level: z.string().max(80).optional(),
      style: z.string().max(200).optional(),
      knows: z.array(z.string().max(200)).max(20).optional(),
    })
    .default({}),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(8000) })).max(30).default([]),
  message: z.string().min(1).max(4000),
});

const TutorReply = z.object({
  reply: z.string().describe('The answer, short paragraphs, plain Indian English'),
  steps: z.array(z.object({ title: z.string(), body: z.string() })).max(7).describe('The topic broken into small steps, when a breakdown helps'),
  checkQuestion: z.string().describe('One question to check understanding before moving on'),
  upscAngle: z.string().describe('How this shows up in Prelims or Mains, in one or two lines'),
});

export function tutor(input: z.infer<typeof TutorInput>) {
  const convo = input.history.map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content}`).join('\n');
  return structured({
    effort: 'medium',
    schema: TutorReply,
    system:
      'You are Teach Me Better, a patient tutor for a UPSC CSE 2028 aspirant (Optionals PSIR and Statistics). ' +
      'Break hard ideas into small steps, start from what the student already knows, use Indian examples, and end with one check question. ' +
      'Never pad. Never make up facts, dates or numbers; say when you are unsure.',
    user: JSON.stringify({ topic: input.topic, topicId: input.topicId, profile: input.profile, conversation: convo, message: input.message }),
  });
}

/* ---------- Make recall cards from notes or a topic ---------- */

export const CardsInput = z.object({
  topic: z.string().min(1).max(300),
  text: z.string().max(20000).optional(),
  count: z.number().int().min(1).max(15).default(5),
});
const Cards = z.object({ cards: z.array(z.object({ q: z.string(), a: z.string() })) });

export function makeCards(input: z.infer<typeof CardsInput>) {
  return structured({
    effort: 'low',
    schema: Cards,
    system:
      'Write spaced-repetition cards for a UPSC aspirant: one fact, date, definition or cause per card, question on the front, a short precise answer on the back. ' +
      'Only facts you are sure of. No trick questions.',
    user: JSON.stringify(input),
  });
}
