/**
 * The app's Claude layer. Calls go to the targetupsc server (server/), which runs on Nikhil's PC with his own Claude sign-in;
 * the phone only stores the server address and an app key. Without a server, callers fall back to
 * offline checks (keyword rubrics), so nothing in the app is blocked on a network.
 */
import { load, save } from '@/data/kv';

export interface AiServer {
  url: string;
  key: string;
}
export const AI_KEY = 'ai-server';
/** The AI server is Nikhil's PC (server/pc/setup.ps1), paired by scanning the QR it prints (see /pair). */
export const getAiServer = (): AiServer => load<AiServer>(AI_KEY, { url: '', key: '' });
/** A pairing link from the PC's QR: targetupsc://pair?u=<https address>&k=<app key>. */
export function parsePair(u?: string, k?: string): AiServer | null {
  if (!u || !k) return null;
  const m = /^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)(:\d{2,5})?\/?$/i.exec(u.trim());
  if (!m) return null;
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(k)) return null;
  return { url: `https://${m[1].toLowerCase()}${m[2] ?? ''}`, key: k };
}
/** The whole pairing link pasted as text (targetupsc://pair?u=…&k=… or the PC's https …/pair#u=…&k=… page). */
export function parsePairLink(text: string): AiServer | null {
  const m = /(?:targetupsc:\/\/pair\?|\/pair#)(.+)$/.exec(text.trim());
  if (!m) return null;
  const q: Record<string, string> = {};
  for (const part of m[1].split('&')) {
    const i = part.indexOf('=');
    if (i > 0) {
      try {
        q[part.slice(0, i)] = decodeURIComponent(part.slice(i + 1));
      } catch {
        return null;
      }
    }
  }
  return parsePair(q.u, q.k);
}
export const setAiServer = (s: AiServer) => save(AI_KEY, { url: s.url.trim().replace(/\/+$/, ''), key: s.key.trim() });
export const aiConfigured = () => !!getAiServer().url && !!getAiServer().key;

export class AiError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}

async function call<T>(path: string, body: unknown, timeoutMs = 90_000): Promise<T> {
  const { url, key } = getAiServer();
  if (!url || !key) throw new AiError('No AI server set up. Add one in Settings.');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-app-key': key },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new AiError((data as { error?: string }).error || `AI server answered ${res.status}`, res.status);
    return data as T;
  } catch (e) {
    if (e instanceof AiError) throw e;
    throw new AiError(ctl.signal.aborted ? 'The AI server took too long.' : 'Could not reach the AI server.');
  } finally {
    clearTimeout(timer);
  }
}

export async function health(): Promise<{ ok: boolean; model: string; ai: boolean }> {
  const { url } = getAiServer();
  const res = await fetch(url + '/health');
  return res.json();
}

/** Checks the address and the app key together, without spending an AI call. */
export const ping = () => call<{ ok: boolean; model: string; ai: boolean }>('/v1/ping', {}, 20_000);
export const pingMessage = (h: { ai: boolean; model: string }) => (h.ai ? `Connected to your PC, ${h.model}` : 'Your PC answered, but Claude is not signed in there. On the PC run: ant auth login');
export const pingError = (e: unknown) => (e instanceof AiError && e.status === 401 ? 'Wrong app key' : e instanceof Error ? e.message : 'Could not reach the PC');


export interface GradeResult {
  accuracy: number;
  completeness: number;
  links: number;
  used: { quote: string; idea: string }[];
  missing: string[];
  misconceptions: { quote: string; fix: string }[];
  studentQuestion: string;
  modelExplanation: string;
  gapCards: { q: string; a: string }[];
  verdict: string;
}

export const gradeExplanation = (input: {
  concept: string;
  question?: string;
  keyIdeas: string[];
  misconceptions: string[];
  links: string[];
  explanation: string;
  previous?: string;
}) => call<GradeResult>('/v1/explain/grade', input);

export interface TutorReply {
  reply: string;
  steps: { title: string; body: string }[];
  checkQuestion: string;
  upscAngle: string;
}
export const tutor = (input: {
  topic: string;
  topicId?: string;
  profile?: { level?: string; style?: string; knows?: string[] };
  history?: { role: 'user' | 'assistant'; content: string }[];
  message: string;
}) => call<TutorReply>('/v1/tutor', input);

/** One turn of the teacher's side of a talk (server/src/teach.ts). */
export interface TeachTurn {
  say: string[];
  figure: string;
  understood: string[];
  cards: { q: string; a: string }[];
  remember: string;
}
export interface TeachRequest {
  title: string;
  notes: string;
  parts: { id: string; title: string }[];
  figures: { id: string; title: string }[];
  student: { name: string; about: string };
  memory: string[];
  history: { role: 'user' | 'assistant'; content: string }[];
}
export const teach = (input: TeachRequest) => call<TeachTurn>('/v1/teach', input);

export const makeCards = (input: { topic: string; text?: string; count?: number }) => call<{ cards: { q: string; a: string }[] }>('/v1/cards', input);

/** Model breakdown of a UPSC GS IV case study, in the drill's shape (content/ethics.ts EthCase without id, title, text, topics). */
export interface EthicsBreakdown {
  role: string;
  asks: string[];
  stakeholders: { who: string; stake: string }[];
  issues: { v: string; why: string }[];
  options: { o: string; pro: string; con: string }[];
  best: number;
  course: string[];
  cite: { name: string; line: string }[];
  values: string[];
}
export const ethicsBreakdown = (input: { text: string }) => call<EthicsBreakdown>('/v1/ethics/breakdown', input);

/** Log of AI usage, for the Settings screen. */
export function noteAiCall(kind: string) {
  const log = load<{ t: number; k: string }[]>('ai-log', []);
  save('ai-log', [...log.slice(-500), { t: Date.now(), k: kind }]);
}

export interface AnswerReview {
  transcript: string;
  wordCount: number;
  rows: { score: number; why: string; tryThis: string }[];
  covered: boolean[];
  extraPoints: string[];
  oneFix: string;
  modelOutline: string[];
}
export const reviewAnswer = (input: {
  question: string;
  paper: string;
  kind: string;
  marks: number;
  words: number;
  directive?: string;
  rubric: [string, string][];
  points: string[];
  text?: string;
  pages?: { mediaType: 'image/jpeg' | 'image/png' | 'image/webp'; data: string }[];
  minutesUsed?: number;
  minutesAllowed?: number;
}) => call<AnswerReview>('/v1/answer/review', input, 180_000);

export interface NewsStory {
  title: string;
  source: string;
  url: string;
  paper: string;
  topicIds: string[];
  what: string;
  why: string;
  prelimsFact: string;
  mainsQuestion: string;
  card: { q: string; a: string };
}
export const fetchNews = (input: { date: string; optionals: string[]; syllabus: { id: string; title: string }[] }) => call<{ stories: NewsStory[] }>('/v1/news', input, 240_000);

export interface InterviewFeedback {
  qualities: { id: string; score: number; why: string }[];
  strength: string;
  fix: string;
  answers: { notes: string[] }[];
}
export const interviewFeedback = (input: { profile: string; log: { q: string; a: string; fu: boolean }[] }) => call<InterviewFeedback>('/v1/interview/feedback', input, 120_000);

export interface RoundQuestions {
  mcq: { topicId: string; type: string; question: string; statements: string[]; tail: string; options: string[]; answer: number; explanation: string }[];
  mains: { topicId: string; question: string; directive: string; points: string[] }[];
}
export const roundQuestions = (input: { kind: string; topics: { id: string; title: string }[]; notes?: string[]; mcq: number; mains: number; avoid?: string[] }) =>
  call<RoundQuestions>('/v1/round', input, 150_000);

/* ---------- Indian Express: RSS feed and "Map this article" ---------- */

export interface FeedItem {
  id: string;
  title: string;
  link: string;
  published: string;
  summary: string;
  feed: string;
  feedName: string;
  papers: string[];
  topicIds: string[];
  relevance: number;
  why: string;
}
export const fetchIeFeed = (input: { syllabus: { id: string; title: string }[]; optionals: string[] }) =>
  call<{ items: FeedItem[]; fetchedAt: string; tagger: 'claude' | 'keywords'; failed: string[] }>('/v1/feed/indianexpress', input, 120_000);

export type Dim = 'Economy' | 'Society' | 'Polity' | 'Federal' | 'Global' | 'Environment' | 'Ethics' | 'Data';
export interface ArticleMap {
  gist: string;
  chain: { step: 'News' | 'Concept' | 'Syllabus' | 'Asked as'; text: string }[];
  mapping: { paper: string; subject: string; topicId: string; how: string }[];
  anchorIds: string[];
  staticConcept: { title: string; explain: string };
  keyFacts: { label: string; fact: string }[];
  keyTerms: { term: string; meaning: string }[];
  prelimsDrills: { q: string; options: string[]; answer: number; why: string }[];
  mainsQuestions: { q: string; paper: string; marks: number; directive: string; angles: { dim: Dim; point: string }[]; intro: string; wayForward: string }[];
  cards: { q: string; a: string }[];
  essayHook: string;
  revisit: string;
  partial?: boolean;
}
/** The article text goes to the server for this one call only; it is not stored anywhere. */
export const mapArticle = (input: {
  url: string;
  title: string;
  text: string;
  teaser?: string;
  syllabus: { id: string; title: string }[];
  anchors: { id: string; title: string }[];
  todayAnchor?: string;
  optionals: string[];
}) => call<ArticleMap>('/v1/article/map', input, 180_000);

/* ---------- Government sources: PIB feed and official documents ---------- */

export const fetchGovtFeed = (input: { syllabus: { id: string; title: string }[]; optionals: string[] }) =>
  call<{ items: FeedItem[]; fetchedAt: string; tagger: 'claude' | 'keywords'; failed: string[] }>('/v1/feed/govt', input, 120_000);

/** An official PDF is read by the server from its government link; pasted text works for anything else. */
export const mapGovtDoc = (input: {
  kind: 'survey' | 'budget' | 'arc' | 'yojana' | 'pib' | 'other';
  title: string;
  url?: string;
  text?: string;
  syllabus: { id: string; title: string }[];
  anchors: { id: string; title: string }[];
  todayAnchor?: string;
  optionals: string[];
}) => call<ArticleMap & { source: 'pdf' | 'text' | 'knowledge' }>('/v1/govt/map', input, 240_000);

/** The lesson writer: one Learn lesson for an anchor theme, written by Claude on the PC (server/src/lesson.ts). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const writeLessonAi = (input: unknown) => call<any>('/v1/lesson/write', input, 600_000);
