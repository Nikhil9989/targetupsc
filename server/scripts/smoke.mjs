#!/usr/bin/env node
/**
 * Live smoke test: calls every Claude route on a running server with realistic input and checks the
 * shape of each answer. Spends a few cents of API credit.
 *
 *   BASE=https://targetupsc-server.vercel.app APP_KEY=... node scripts/smoke.mjs [route ...]
 *
 * Exit code 0 only when every route answers 200 with the fields the app reads.
 */
import { readFileSync } from 'node:fs';

const BASE = (process.env.BASE || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const KEY = process.env.APP_KEY || '';
const only = process.argv.slice(2);

const page = readFileSync(new URL('./fixtures/answer-page.jpg', import.meta.url)).toString('base64');
const rubric = [
  ['Demand', 'Answers what the directive asks'],
  ['Structure', 'Intro, body, conclusion'],
  ['Content', 'Accurate facts, causes, effects'],
  ['Examples', 'Data, cases, places'],
  ['Balance', 'Multiple dimensions'],
  ['Conclusion', 'Forward-looking way ahead'],
];
const answerBase = {
  question: 'Explain the mechanism of the Indian south-west monsoon and its significance for the economy.',
  paper: 'GS I',
  kind: 'gs',
  marks: 10,
  words: 150,
  directive: 'Explain',
  rubric,
  points: ['Differential heating', 'ITCZ shift', 'Tibetan plateau', 'El Nino / IOD', 'Kharif and GDP link'],
};

const cases = {
  '/v1/explain/grade': {
    body: {
      concept: 'Indian south-west monsoon',
      keyIdeas: ['Differential heating of land and sea', 'Northward shift of the ITCZ', 'Tibetan plateau heating', 'Somali jet', 'El Nino weakens it'],
      misconceptions: ['The monsoon is caused only by land heating'],
      links: ['GS III agriculture', 'Kharif sowing'],
      explanation: 'In summer the land gets hotter than the sea, so low pressure forms over India and the wet winds from the sea come in and bring rain. The ITCZ moves north. El Nino makes the monsoon stronger.',
    },
    check: (r) => [0, 1, 2, 3, 4, 5].includes(r.accuracy) && Array.isArray(r.missing) && typeof r.studentQuestion === 'string' && Array.isArray(r.gapCards),
  },
  '/v1/tutor': {
    body: { topic: 'Basic structure doctrine', topicId: 'GS2-POL-03', message: 'Why did Kesavananda Bharati matter so much?', profile: { level: 'beginner' } },
    check: (r) => typeof r.reply === 'string' && r.reply.length > 40 && typeof r.checkQuestion === 'string',
  },
  '/v1/cards': {
    body: { topic: 'Fundamental Duties', count: 3 },
    check: (r) => Array.isArray(r.cards) && r.cards.length >= 1 && r.cards.every((c) => c.q && c.a),
  },
  '/v1/answer/review': {
    body: { ...answerBase, text: 'The monsoon is a seasonal reversal of winds. In summer, land heats faster than sea, creating low pressure over the north-west. Moist south-west winds bring rain from June to September. The ITCZ moves north. El Nino weakens it. It matters because half of farm area is rain-fed and kharif output drives rural demand. Way ahead: better forecasts and micro-irrigation.' },
    check: (r) => Array.isArray(r.rows) && r.rows.length === 6 && Array.isArray(r.covered) && typeof r.oneFix === 'string',
  },
  '/v1/answer/review#photo': {
    path: '/v1/answer/review',
    body: { ...answerBase, pages: [{ mediaType: 'image/jpeg', data: page }] },
    check: (r) => Array.isArray(r.rows) && r.rows.length === 6 && /monsoon/i.test(r.transcript),
  },
  '/v1/interview/feedback': {
    body: {
      profile: 'B.Tech, software engineer, from Andhra Pradesh, hobbies: chess',
      log: [
        { q: 'Why civil services after a software job?', a: 'I want work where the impact reaches people directly, like the district data projects I saw in Guntur.', fu: false },
        { q: 'What is the Elo rating system?', a: 'I am not sure of the exact formula, sir, but it updates ratings based on expected versus actual results.', fu: true },
      ],
    },
    check: (r) => Array.isArray(r.qualities) && r.qualities.length === 7 && Array.isArray(r.answers),
  },
  '/v1/news': {
    body: { date: new Date().toISOString().slice(0, 10), optionals: ['PSIR'], syllabus: [{ id: 'GS2-IR-01', title: 'India and its neighbourhood' }, { id: 'GS3-ECO-01', title: 'Indian economy: growth and planning' }] },
    timeout: 290_000,
    check: (r) => Array.isArray(r.stories) && r.stories.length >= 3 && r.stories.every((s) => s.title && s.url),
  },
};

async function hit(path, body, timeout = 200_000) {
  const t = Date.now();
  const ctl = AbortSignal.timeout(timeout);
  const res = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-app-key': KEY }, body: JSON.stringify(body), signal: ctl });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, ms: Date.now() - t };
}

let failed = 0;
const h = await fetch(BASE + '/health').then((r) => r.json());
console.log('health', JSON.stringify(h));
if (!h.ai) {
  console.log('FAIL the server has no ANTHROPIC_API_KEY');
  process.exit(1);
}
const unauth = await fetch(BASE + '/v1/cards', { method: 'POST', body: '{}' });
console.log(unauth.status === 401 ? 'ok   no app key -> 401' : `FAIL no app key -> ${unauth.status}`);
if (unauth.status !== 401) failed++;

const names = Object.keys(cases).filter((n) => !only.length || only.some((o) => n.includes(o)));
await Promise.all(
  names.map(async (name) => {
    const c = cases[name];
    try {
      const r = await hit(c.path || name, c.body, c.timeout);
      const ok = r.status === 200 && c.check(r.data);
      if (!ok) failed++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${r.status} ${(r.ms / 1000).toFixed(1)}s ${JSON.stringify(r.data).slice(0, ok ? 160 : 600)}`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${name} ${e.message}`);
    }
  }),
);
console.log(failed ? `${failed} failed` : 'all routes ok');
process.exit(failed ? 1 : 0);
