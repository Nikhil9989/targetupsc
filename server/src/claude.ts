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
type UserContent = string | Anthropic.Beta.BetaContentBlockParam[];

export async function structured<S extends z.ZodType>(opts: {
  system: string | Anthropic.Beta.BetaTextBlockParam[];
  /** One question, or a whole conversation in `messages`. */
  user?: UserContent;
  messages?: Anthropic.Beta.BetaMessageParam[];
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
    messages: opts.messages ?? [{ role: 'user', content: opts.user ?? '' }],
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

/* ---------- Mains answer review (typed text or photographed pages) ---------- */

export const AnswerInput = z.object({
  question: z.string().min(1).max(1200),
  paper: z.string().max(40),
  kind: z.enum(['gs', 'eth', 'essay', 'psir', 'stat', 'tel']),
  marks: z.number().min(1).max(250),
  words: z.number().min(0).max(3000),
  directive: z.string().max(60).optional(),
  rubric: z.array(z.tuple([z.string().max(60), z.string().max(300)])).length(6),
  points: z.array(z.string().max(300)).max(12).default([]),
  text: z.string().max(20000).optional(),
  pages: z.array(z.object({ mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']), data: z.string().max(1_500_000) })).max(6).default([]),
  minutesUsed: z.number().min(0).max(300).optional(),
  minutesAllowed: z.number().min(0).max(300).optional(),
});

const AnswerReview = z.object({
  transcript: z.string().describe('For photographed pages, your reading of the handwriting; for typed answers, an empty string'),
  wordCount: z.number().int(),
  rows: z
    .array(z.object({ score: z.number().int().describe('0 missing, 1 partly there, 2 done well'), why: z.string().describe('One sentence, quoting the answer where possible'), tryThis: z.string().describe('One concrete rewrite line for this row, empty if score is 2') }))
    .describe('Exactly six rows, in the order of the rubric given'),
  covered: z.array(z.boolean()).describe('One entry per expected point, in order: did the answer cover it'),
  extraPoints: z.array(z.string()).describe('Good points the answer made that were not in the expected list'),
  oneFix: z.string().describe('The single most valuable thing to change next time'),
  modelOutline: z.array(z.string()).describe('A strong answer as 4 to 7 one-line points'),
});
export type AnswerReviewResult = z.infer<typeof AnswerReview>;

export function reviewAnswer(input: z.infer<typeof AnswerInput>) {
  if (!input.text?.trim() && !input.pages.length) throw new z.ZodError([{ code: 'custom', path: ['text'], message: 'Send the answer text or page photos', input: undefined }]);
  const brief = {
    paper: input.paper,
    question: input.question,
    directive: input.directive,
    marks: input.marks,
    wordLimit: input.words || null,
    time: input.minutesAllowed ? { allowed: input.minutesAllowed, used: input.minutesUsed } : null,
    rubric: input.rubric.map(([name, what]) => ({ name, what })),
    expectedPoints: input.points,
    answer: input.text?.trim() || '(see the photographed pages)',
  };
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...input.pages.map((p) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: p.mediaType, data: p.data } })),
    { type: 'text', text: JSON.stringify(brief) },
  ];
  return structured({
    effort: 'high',
    schema: AnswerReview,
    system: [
      'You are an experienced UPSC Civil Services Mains examiner reviewing one practice answer.',
      'Score each of the six rubric rows 0, 1 or 2, strictly and fairly, the way a real examiner would; most answers earn 1s.',
      input.kind === 'tel' ? 'The answer is in Telugu (qualifying Paper A). Read and judge it in Telugu, and write your feedback in plain English.' : '',
      input.pages.length ? 'The answer is handwritten on the photographed pages, in order. Transcribe what you can read; mark words you cannot read as [?]. Do not penalise handwriting unless it is unreadable.' : '',
      'Quote the answer when you explain a score. Never invent quotes. Be specific and warm: mistakes are how answers improve. Indian English, plain words.',
    ]
      .filter(Boolean)
      .join(' '),
    user: content,
  });
}

/* ---------- Current affairs: today's five, from a live web search ---------- */

export const NewsInput = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  papers: z.array(z.string().max(20)).max(12).default(['GS1', 'GS2', 'GS3', 'GS4']),
  optionals: z.array(z.string().max(30)).max(2).default([]),
  syllabus: z.array(z.object({ id: z.string().max(20), title: z.string().max(120) })).max(400).default([]),
});

const Story = z.object({
  title: z.string(),
  source: z.string().describe('Publisher name'),
  url: z.string(),
  paper: z.string().describe('GS1, GS2, GS3, GS4, PSIR or STAT'),
  topicIds: z.array(z.string()).describe('Matching syllabus topic IDs from the list given, at most 3'),
  what: z.string().describe('What happened, in 2 or 3 plain sentences'),
  why: z.string().describe('Why it matters for UPSC: the static syllabus link, in 1 or 2 sentences'),
  prelimsFact: z.string().describe('One fact Prelims could test'),
  mainsQuestion: z.string().describe('A Mains-style question this story feeds'),
  card: z.object({ q: z.string(), a: z.string() }).describe('One recall card'),
});
const News = z.object({ stories: z.array(Story).describe('Exactly five stories') });
export type NewsResult = z.infer<typeof News>;

const newsCache = new Map<string, Promise<NewsResult>>();

/**
 * Two steps: a web search turn gathers sources (search results carry citations, which structured output
 * cannot return in the same call), then a structured turn writes the five stories from those notes.
 */
export function news(input: z.infer<typeof NewsInput>) {
  const key = input.date + '|' + input.optionals.join(',');
  let p = newsCache.get(key);
  if (!p) {
    p = gatherNews(input).catch((e) => {
      newsCache.delete(key);
      throw e;
    });
    newsCache.set(key, p);
    if (newsCache.size > 20) newsCache.delete(newsCache.keys().next().value!);
  }
  return p;
}

async function gatherNews(input: z.infer<typeof NewsInput>): Promise<NewsResult> {
  const ask = `Find the five most UPSC-relevant Indian and international news stories from the 48 hours before ${input.date} (India time). Favour The Hindu, Indian Express, PIB, Down To Earth, Mint and official sources. Cover government schemes, polity and judgments, economy, environment, science, international relations${input.optionals.length ? ', and anything useful for ' + input.optionals.join(' and ') : ''}. For each story give: headline, publisher, URL, date, and the key facts with numbers.`;
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: ask }];
  let notes = '';
  for (let turn = 0; turn < 4; turn++) {
    const res = await claude().beta.messages.create({
      model: MODEL,
      max_tokens: 8000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 8 }],
      messages,
    });
    if (res.stop_reason === 'refusal') throw new Declined('Claude declined this request.');
    notes += res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    if (res.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: res.content });
  }
  if (!notes.trim()) throw new Error('The news search came back empty.');
  return structured({
    effort: 'low',
    schema: News,
    system: 'You turn news notes into five UPSC current-affairs stories for an aspirant preparing for CSE 2028. Use only facts and URLs present in the notes. Match each story to syllabus topic IDs from the list given; leave topicIds empty if none fit. Plain Indian English.',
    user: JSON.stringify({ date: input.date, papers: input.papers, syllabus: input.syllabus, notes }),
  });
}

/* ---------- Interview (Personality Test) mock board feedback ---------- */

export const InterviewInput = z.object({
  profile: z.string().max(1500).default(''),
  log: z.array(z.object({ q: z.string().max(400), a: z.string().max(3000), fu: z.boolean().default(false) })).min(1).max(20),
});
const InterviewFeedback = z.object({
  qualities: z
    .array(z.object({ id: z.enum(['alert', 'assim', 'clear', 'bal', 'depth', 'lead', 'integ']), score: z.number().describe('1 to 5, one decimal'), why: z.string() }))
    .describe('All seven UPSC qualities, once each'),
  strength: z.string().describe('The clearest strength, one sentence'),
  fix: z.string().describe('The one thing to change for the next mock, one sentence'),
  answers: z.array(z.object({ notes: z.array(z.string()).describe('One to three short notes on this answer') })).describe('One entry per answer, in order'),
});
export type InterviewFeedbackResult = z.infer<typeof InterviewFeedback>;

export function interviewFeedback(input: z.infer<typeof InterviewInput>) {
  return structured({
    effort: 'medium',
    schema: InterviewFeedback,
    system: [
      'You are a UPSC Civil Services Personality Test board member giving feedback after a mock interview.',
      'Judge on the seven qualities UPSC names: mental alertness (alert), critical powers of assimilation (assim), clear and logical exposition (clear), balance of judgement (bal), variety and depth of interest (depth), ability for social cohesion and leadership (lead), intellectual and moral integrity (integ).',
      'Reward honesty: a plain "I don\'t know" is better than a bluff. Be specific, quote briefly, and stay kind. Indian English.',
    ].join(' '),
    user: JSON.stringify(input),
  });
}

/* ---------- Cumulative revision rounds: fresh questions on what was studied ---------- */

export const RoundInput = z.object({
  kind: z.enum(['daily', 'monthly', 'quarterly', 'yearly', 'drill']),
  topics: z.array(z.object({ id: z.string().max(40), title: z.string().max(300) })).min(1).max(40),
  notes: z.array(z.string().max(600)).max(30).default([]),
  mcq: z.number().int().min(0).max(15),
  mains: z.number().int().min(0).max(4),
  avoid: z.array(z.string().max(300)).max(60).default([]),
});
const RoundQuestions = z.object({
  mcq: z.array(
    z.object({
      topicId: z.string().describe('One of the given topic IDs'),
      type: z.enum(['statements', 'howmany', 'match', 'direct']),
      question: z.string(),
      statements: z.array(z.string()).describe('Numbered statements for statement, how-many or match questions; empty for a direct question'),
      tail: z.string().describe('The closing line, e.g. "Which of the statements given above is/are correct?"; empty for a direct question'),
      options: z.array(z.string()).describe('Exactly four options'),
      answer: z.number().int().describe('Index of the correct option, 0 to 3'),
      explanation: z.string().describe('Two or three sentences: why the answer is right and why the strongest distractor is wrong'),
    }),
  ),
  mains: z.array(
    z.object({
      topicId: z.string(),
      question: z.string().describe('A Mains-style question, 10 or 15 marks'),
      directive: z.string().describe('The directive word: Discuss, Examine, Critically analyse…'),
      points: z.array(z.string()).describe('Four to six key points a good outline covers, one short line each'),
    }),
  ),
});
export type RoundQuestionsResult = z.infer<typeof RoundQuestions>;

export function roundQuestions(input: z.infer<typeof RoundInput>) {
  return structured({
    effort: 'medium',
    schema: RoundQuestions,
    system: [
      `Write a ${input.kind} revision round for a UPSC Civil Services aspirant, on the topics they studied in that period (and the notes from their own revision cards).`,
      `Write ${input.mcq} Prelims MCQs and ${input.mains} Mains questions with outline points.`,
      'MCQs follow the current UPSC Prelims style: mostly statement-based and "how many of the above" questions, some match-the-pairs, a few direct questions; four options; one correct answer.',
      'Use only facts that are settled and widely documented (NCERT, the Constitution, standard reference books, official data with a year). Never invent numbers, dates or schemes. If unsure of a fact, do not ask it.',
      'Spread the questions across the topics. Do not repeat any question in the avoid list.',
      'Mains questions mirror UPSC directive words and cut across papers where the topic allows. Indian English, plain words.',
    ].join(' '),
    user: JSON.stringify(input),
  });
}
