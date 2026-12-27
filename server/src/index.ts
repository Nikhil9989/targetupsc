/**
 * targetupsc server: holds the Claude API key and answers the app's AI calls.
 *
 *   ANTHROPIC_API_KEY=...  APP_KEY=<a long random string>  PORT=8787  node dist/index.js
 *
 * The phone sends APP_KEY in the x-app-key header. Run it on any small host, or on the desktop next to
 * TeachMeBetter Studio and reach it over Wi-Fi.
 */
import { timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { pathToFileURL } from 'node:url';

import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';

import { aiReady, aiSource, detectLogin, envCredential } from './auth.js';
import { PAIR_HTML } from './pair-page.js';
import { EthicsInput, ethicsBreakdown } from './ethics.js';
import { LessonInput, writeLesson } from './lesson.js';
import { TeachInput, teach } from './teach.js';
import { PageInput, TagInput, readPage, tagQuestions } from './pyq.js';
import { GetInput, PutInput, VaultInput, deleteVault, getBackup, listBackups, putBackup } from './backup.js';
import { AnswerInput, CardsInput, Declined, GradeInput, InterviewInput, MODEL, NewsInput, RoundInput, TutorInput, gradeExplanation, interviewFeedback, makeCards, news, reviewAnswer, roundQuestions, tutor } from './claude.js';
import { FeedInput, MapInput, feed, govtFeed, mapArticle } from './feed.js';
import { GovtInput, mapGovt } from './govt.js';

const APP_KEY = process.env.APP_KEY || '';
const PORT = +(process.env.PORT || 8787);
const DAILY_LIMIT = +(process.env.DAILY_LIMIT || 300);

let day = '';
let used = 0;

type Handler = (body: unknown) => Promise<unknown>;
const routes: Record<string, Handler> = {
  '/v1/explain/grade': (b) => gradeExplanation(GradeInput.parse(b)),
  '/v1/tutor': (b) => tutor(TutorInput.parse(b)),
  '/v1/teach': (b) => teach(TeachInput.parse(b)),
  '/v1/cards': (b) => makeCards(CardsInput.parse(b)),
  '/v1/answer/review': (b) => reviewAnswer(AnswerInput.parse(b)),
  '/v1/news': (b) => news(NewsInput.parse(b)),
  '/v1/interview/feedback': (b) => interviewFeedback(InterviewInput.parse(b)),
  '/v1/round': (b) => roundQuestions(RoundInput.parse(b)),
  '/v1/ethics/breakdown': (b) => ethicsBreakdown(EthicsInput.parse(b)),
  '/v1/feed/indianexpress': (b) => feed(FeedInput.parse(b)),
  '/v1/article/map': (b) => mapArticle(MapInput.parse(b)),
  '/v1/feed/govt': (b) => govtFeed(FeedInput.parse(b)),
  '/v1/govt/map': (b) => mapGovt(GovtInput.parse(b)),
  // Build-time tools for the PYQ bank (scripts/pyq/build_pyq.py), not called by the app.
  '/v1/pyq/page': (b) => readPage(PageInput.parse(b)),
  '/v1/pyq/tag': (b) => tagQuestions(TagInput.parse(b)),
  // Build-time: anchor lessons (scripts/lessons/build_lessons.py).
  '/v1/lesson/write': (b) => writeLesson(LessonInput.parse(b)),
};
/** Encrypted backup mailbox: no AI call, so these don't count against DAILY_LIMIT. */
const backupRoutes: Record<string, Handler> = {
  '/v1/backup/put': (b) => putBackup(PutInput.parse(b)),
  '/v1/backup/list': (b) => listBackups(VaultInput.parse(b)),
  '/v1/backup/get': (b) => getBackup(GetInput.parse(b)),
  '/v1/backup/delete': (b) => deleteVault(VaultInput.parse(b)),
};
/** Page photos make answer reviews large; backups carry the whole encrypted store. Vercel caps bodies at 4.5 MB. */
const MAX_BODY: Record<string, number> = { '/v1/teach': 1_000_000, '/v1/answer/review': 4_500_000, '/v1/backup/put': 4_500_000, '/v1/pyq/page': 4_500_000, '/v1/pyq/tag': 1_000_000, '/v1/lesson/write': 1_000_000, '/v1/article/map': 400_000, '/v1/govt/map': 500_000 };

function send(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, {
    'content-type': 'application/json',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type, x-app-key',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
  });
  res.end(JSON.stringify(data));
}

class TooLarge extends Error {}

async function readJson(req: IncomingMessage, max = 256_000): Promise<unknown> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > max) throw new TooLarge();
    chunks.push(c as Buffer);
  }
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
}

/** Constant-time check of the x-app-key header. */
export function keyOk(sent: unknown, expected = APP_KEY): boolean {
  if (!expected || typeof sent !== 'string') return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * The route the app asked for. On Vercel every path is rewritten to the one function at /api with the
 * original path in ?p= (see vercel.json); run directly, the path is the URL's own.
 */
export function routePath(rawUrl: string | undefined): string {
  const u = new URL(rawUrl || '/', 'http://local');
  if (u.pathname === '/api' || u.pathname.startsWith('/api/')) {
    const p = u.searchParams.get('p');
    if (p) return p.startsWith('/') ? p : '/' + p;
    return u.pathname.slice(4) || '/';
  }
  return u.pathname;
}

/** Returns a promise that settles once the response is sent, so serverless hosts keep the function alive until then. */
export function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  return (async () => {
    if (req.method === 'OPTIONS') return send(res, 204, null);
    const url = routePath(req.url);
    if (url === '/pair' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
      return void res.end(PAIR_HTML);
    }
    if (url === '/health') return send(res, 200, { ok: true, model: MODEL, ai: aiReady(), auth: aiSource() });
    if (!keyOk(req.headers['x-app-key'])) return send(res, 401, { error: 'Wrong or missing app key' });
    if (url === '/v1/ping') return send(res, 200, { ok: true, model: MODEL, ai: aiReady(), auth: aiSource() });
    const route = routes[url] ?? backupRoutes[url];
    if (!route || req.method !== 'POST') return send(res, 404, { error: 'Not found' });
    if (routes[url]) {
      const today = new Date().toISOString().slice(0, 10);
      if (today !== day) {
        day = today;
        used = 0;
      }
      if (++used > DAILY_LIMIT) return send(res, 429, { error: `Daily limit of ${DAILY_LIMIT} AI calls reached` });
    }
    try {
      send(res, 200, await route(await readJson(req, MAX_BODY[url])));
    } catch (e) {
      if (e instanceof z.ZodError) return send(res, 400, { error: 'Bad request', issues: e.issues.slice(0, 5) });
      if (e instanceof Declined) return send(res, 422, { error: e.message });
      if (e instanceof TooLarge) return send(res, 413, { error: 'Request too large' });
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
        if (!envCredential()) void detectLogin();
        return send(res, 503, { error: 'Claude sign-in on the PC has expired. On the PC run: ant auth login' });
      }
      if (e instanceof SyntaxError) return send(res, 400, { error: 'Body is not JSON' });
      console.error(e);
      send(res, 502, { error: e instanceof Error ? e.message : 'AI call failed' });
    }
  })().catch((e) => {
    console.error(e);
    if (!res.headersSent) send(res, 500, { error: 'Server error' });
  });
}

if (!process.env.VERCEL && process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!APP_KEY) console.warn('APP_KEY is not set: every AI call will be refused. Set a long random string.');
  // HOST=127.0.0.1 on the PC: only Tailscale Funnel (and this computer) can reach it.
  const host = process.env.HOST || '0.0.0.0';
  createServer(handler).listen(PORT, host, () => console.log(`targetupsc server on ${host}:${PORT}, model ${MODEL}`));
  if (!envCredential()) {
    setInterval(() => void detectLogin(), 30 * 60_000).unref();
    detectLogin().then((ok) => console.log(ok ? 'Claude: using your `ant auth login` sign-in.' : 'Claude: no sign-in found. Run `ant auth login`; this server notices within 30 minutes. Until then the app uses its offline checks.'));
  }
}
