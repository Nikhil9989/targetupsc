/**
 * Cumulative revision rounds: the end-of-day quiz, then monthly, quarterly and yearly rounds, each
 * covering everything studied in its window (themes closed, topics reached, cards made, news cards).
 * Each round has a Prelims part (MCQs with negative marking), a recall part (cards from the deck)
 * and a Mains part (short outlines checked against key points). Misses go back into the FSRS deck,
 * so every round feeds the spacing that follows it.
 */
import { aiConfigured, noteAiCall, roundQuestions } from '@/ai/client';
import { QUESTIONS, type AwQuestion, type Kind } from '@/content/answers';
import { BANK, MARKING, isPyq, questionCard, score, type Answer, type Question } from '@/content/quiz';
import { anchor, ANCHORS, topic } from '@/content/syllabus';
import { load, save } from '@/data/kv';

import { attemptsOf, getAttempts, logAttempts, qType, type AttemptSrc, type QType } from './attempts';
import { getCov } from './coverage';
import { addCard, deckPaperOfTopic, getDeck, rate, type Card } from './deck';
import { OUTLINE_KEY, getOutlines } from './gaps';
import { startedQuestions, stepOn, unitQuestions, unitsIn } from './book-plan';
import { weeklyMix } from './mix';
import { planStartIso } from './profile';
import { today as todayOf } from './schedule';
import { DAY, dayNo, dayNoOfIso, dkey, fmt, istDate, now } from './time';

export type RoundKind = 'daily' | 'monthly' | 'quarterly' | 'yearly';
export const KINDS: RoundKind[] = ['daily', 'monthly', 'quarterly', 'yearly'];
export const ROUND_LABEL: Record<RoundKind, string> = { daily: 'Daily', monthly: 'Monthly', quarterly: 'Quarterly', yearly: 'Yearly' };
/** MCQs, cards, Mains outlines per round. Bigger windows, bigger rounds; still one sitting. */
export const SIZES: Record<RoundKind | 'drill', { mcq: number; cards: number; mains: number; min: number }> = {
  daily: { mcq: 5, cards: 3, mains: 1, min: 12 },
  monthly: { mcq: 12, cards: 6, mains: 2, min: 30 },
  quarterly: { mcq: 20, cards: 8, mains: 3, min: 45 },
  yearly: { mcq: 30, cards: 10, mains: 4, min: 70 },
  drill: { mcq: 10, cards: 0, mains: 0, min: 12 },
};
export const REPAIR_PER_DAY = 2;
/** Days a closed window's round stays open after it ends, so a missed month-end can still be done. */
export const GRACE: Record<RoundKind, number> = { daily: 0, monthly: 7, quarterly: 10, yearly: 15 };
/** Days before a window ends that its round is due (the month's last day, a quarter's last 3 days…). */
export const LEAD: Record<RoundKind, number> = { daily: 0, monthly: 0, quarterly: 2, yearly: 6 };

export interface Window {
  kind: RoundKind;
  key: string;
  from: number; // first day number
  to: number; // last day number
  label: string;
}

const ymd = (dn: number) => {
  const d = istDate(dn * DAY);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() };
};
const dnOf = (y: number, m: number, d: number) => Math.floor(Date.UTC(y, m, d) / DAY);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The window of a given kind that contains day dn. */
export function windowOf(kind: RoundKind, dn = dayNo()): Window {
  const { y, m } = ymd(dn);
  if (kind === 'daily') return { kind, key: 'D-' + dkey(dn * DAY), from: dn, to: dn, label: 'Today' };
  if (kind === 'monthly') return { kind, key: `M-${y}-${m + 1}`, from: dnOf(y, m, 1), to: dnOf(y, m + 1, 1) - 1, label: `${MONTHS[m]} ${y}` };
  if (kind === 'quarterly') {
    const q = Math.floor(m / 3);
    return { kind, key: `Q-${y}-${q + 1}`, from: dnOf(y, q * 3, 1), to: dnOf(y, q * 3 + 3, 1) - 1, label: `${MONTHS[q * 3]}–${MONTHS[q * 3 + 2]} ${y}` };
  }
  return { kind, key: `Y-${y}`, from: dnOf(y, 0, 1), to: dnOf(y + 1, 0, 1) - 1, label: String(y) };
}

export interface RoundRecord {
  key: string;
  kind: RoundKind | 'drill';
  at: number;
  label: string;
  mcq: { n: number; right: number; marks: number; max: number };
  cards: { n: number; ok: number };
  mains: { n: number; cov: number | null };
  sent: number; // cards added or sent back
}
export const ROUND_HISTORY = 'round-history';
export const getRoundHistory = () => load<RoundRecord[]>(ROUND_HISTORY, []);
export const doneRound = (key: string) => getRoundHistory().find((r) => r.key === key);

export type RoundState = 'due' | 'open' | 'done';
export interface RoundSlot {
  w: Window;
  state: RoundState;
  rec?: RoundRecord;
  /** For an open round: the day it falls due. */
  dueOn: number;
}

/**
 * A quarter or year that was more than half over when the plan began has too little in it for its own round:
 * the monthly round covers it, so it never falls due (and a year can't fall due before its December round).
 */
export function tooShort(w: Pick<Window, 'kind' | 'from' | 'to'>, startDn = dayNoOfIso(planStartIso())) {
  return (w.kind === 'quarterly' || w.kind === 'yearly') && startDn > w.from + Math.floor((w.to - w.from) / 2);
}

/** Each kind's round right now: the window just closed (inside its grace days) if not done, else the current one. */
export function slots(dn = dayNo()): RoundSlot[] {
  return KINDS.map((kind) => {
    const cur = windowOf(kind, dn);
    const prev = windowOf(kind, cur.from - 1);
    // a closed window stays due for a few grace days, but only if something was studied in it
    if (kind !== 'daily' && dn - prev.to <= GRACE[kind] && !doneRound(prev.key) && !tooShort(prev) && !studied(prev, dn).fallback) return { w: prev, state: 'due', dueOn: prev.to };
    const rec = doneRound(cur.key);
    const dueOn = cur.to - LEAD[kind];
    const empty = kind !== 'daily' && (tooShort(cur) || studied(cur, dn).fallback);
    return { w: cur, state: rec ? 'done' : dn >= dueOn && !empty ? 'due' : 'open', rec, dueOn };
  });
}

/** The one round to take now: the widest one due, else today's. */
export function recommended(dn = dayNo()): RoundSlot {
  const s = slots(dn);
  return [...s].reverse().find((x) => x.state === 'due') ?? s[0];
}

/* ---------- what was studied in a window ---------- */
export interface Studied {
  topics: string[];
  anchors: string[];
  cards: Card[];
  fallback: boolean; // nothing logged yet: today's book unit (or theme) stands in
}

export function studied(w: Pick<Window, 'from' | 'to' | 'kind'>, dn = dayNo(), fallbackOk = w.kind === 'daily'): Studied {
  const inW = (d?: number) => d != null && d >= w.from && d <= w.to;
  const topics = new Set<string>();
  const cov = getCov();
  for (const [id, c] of Object.entries(cov)) if (inW(c.l) || inW(c.d)) topics.add(id);
  const closed = load<Record<string, number>>('themes-closed', {});
  const anchors = Object.entries(closed)
    .filter(([, d]) => inW(d))
    .map(([id]) => id);
  for (const a of anchors) for (const t of anchor(a)?.topics ?? []) topics.add(t);
  for (const u of unitsIn(w.from, w.to)) for (const t of u.syllabus) topics.add(t);
  for (const a of getAttempts()) if (inW(a.d)) a.t.forEach((t) => topics.add(t));
  const cards = getDeck().filter((c) => !c.sus && (inW(c.born) || inW(c.from?.at != null ? dayNo(c.from.at) : undefined) || (w.kind === 'yearly' && c.born == null)));
  for (const c of cards) c.topics?.forEach((t) => topics.add(t));
  let fallback = false;
  if (!topics.size && !cards.length) {
    fallback = true;
    if (!fallbackOk) return { topics: [], anchors, cards, fallback };
    const unit = stepOn(dn)?.unit;
    if (unit) unit.syllabus.forEach((x) => topics.add(x));
    else {
      const t = todayOf(dn * DAY + 12 * 3600e3);
      t.anchor.topics.forEach((x) => topics.add(x));
      anchors.push(t.anchor.id);
    }
  }
  return { topics: [...topics], anchors, cards, fallback };
}

/* ---------- building a round ---------- */
export type Item =
  | { k: 'mcq'; q: Question; why: 'new' | 'missed' | 'again' | 'repair' }
  | { k: 'card'; card: Card }
  | { k: 'mains'; id: string; q: string; t: Kind; topics: string[]; points: string[]; directive?: string };

export interface Round {
  key: string;
  kind: RoundKind | 'drill';
  label: string;
  items: Item[];
  topics: string[];
  fallback: boolean;
}

/** Small seeded random, so a round opened twice shows the same questions. */
export function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Weighted draw without replacement: higher weight, earlier pick. */
export function draw<T>(xs: T[], weight: (x: T) => number, n: number, rand: () => number): T[] {
  return xs
    .map((x) => ({ x, k: Math.pow(rand(), 1 / Math.max(0.01, weight(x))) }))
    .sort((a, b) => b.k - a.k)
    .slice(0, n)
    .map((e) => e.x);
}

/** Questions Claude wrote for earlier rounds, kept so later rounds can reuse them. */
export interface BankedQ extends Question {
  born: number;
}
export const ROUND_BANK = 'round-bank';
export const getRoundBank = () => load<BankedQ[]>(ROUND_BANK, []);
/** The PYQ and practice bank, Claude's kept questions, and the questions of every book unit you have started. */
export const allQuestions = (): Question[] => [...BANK, ...getRoundBank(), ...startedQuestions()];

/** Mains prompts: written questions on the window's topics, then each closed theme's own question. */
function mainsPool(topics: Set<string>, anchors: string[]): Extract<Item, { k: 'mains' }>[] {
  const fromBank = QUESTIONS.filter((q) => q.topics?.some((t) => topics.has(t))).map((q: AwQuestion) => ({ k: 'mains' as const, id: q.id, q: q.q, t: q.t, topics: q.topics ?? [], points: q.pts.map((p) => p[0]), directive: q.d }));
  const fromAnchors = anchors
    .map((id) => anchor(id))
    .filter((a): a is NonNullable<typeof a> => !!a)
    .map((a) => ({ k: 'mains' as const, id: 'anc-' + a.id, q: a.question, t: 'gs' as Kind, topics: a.topics, points: [] as string[] }));
  const ai = load<Extract<Item, { k: 'mains' }>[]>('round-mains', []).filter((m) => m.topics.some((t) => topics.has(t)));
  return [...fromBank, ...ai, ...fromAnchors];
}

export function buildRound(w: Window, dn = dayNo()): Round {
  const S = studied(w, dn);
  const topics = new Set(S.topics);
  const size = SIZES[w.kind];
  const rand = rng(w.key);
  const hist = getAttempts();
  const last = new Map<string, 'right' | 'wrong' | 'blank'>();
  const missedEver = new Set<string>();
  for (const a of hist) {
    last.set(a.qid, a.res);
    if (a.res !== 'right') missedEver.add(a.qid);
  }
  const pool = allQuestions().filter((q) => q.t.some((t) => topics.has(t)));
  // questions written for the units worked on in this window come first: they test exactly what was read
  const onUnits = new Set(unitsIn(w.from, w.to).flatMap((u) => unitQuestions(u).map((q) => q.id)));
  const weightQ = (q: Question) => {
    const l = last.get(q.id);
    return (l === undefined ? 2 : l !== 'right' ? 4 : missedEver.has(q.id) ? 2 : 1) * (onUnits.has(q.id) ? 4 : 1);
  };
  // up to half the round is kept for misses: with a full past-paper bank, weight alone would lose them in the crowd
  const wrong = pool.filter((q) => last.has(q.id) && last.get(q.id) !== 'right');
  const picked = draw(wrong, weightQ, Math.ceil(size.mcq / 2), rand);
  picked.push(...draw(pool.filter((q) => !picked.includes(q)), weightQ, size.mcq - picked.length, rand));
  // short of questions on the window's topics: earlier questions come round again (missed ones most),
  // and a daily round with no history yet tops up with PYQs, so the evening quiz is never empty
  if (picked.length < size.mcq) {
    const rest = allQuestions().filter((q) => !picked.includes(q) && (last.has(q.id) || w.kind === 'daily'));
    picked.push(...draw(rest, (q) => (!last.has(q.id) ? (isPyq(q) ? 0.5 : 0.2) : last.get(q.id) !== 'right' ? 4 : 1), size.mcq - picked.length, rand));
  }
  const items: Item[] = picked.map((q) => ({ k: 'mcq', q, why: !last.has(q.id) ? 'new' : last.get(q.id) !== 'right' ? 'missed' : 'again' }));
  // the daily round carries two repair questions from this week's weak topics (interleaving, spacing)
  if (w.kind === 'daily') {
    const repair = new Set(weeklyMix(dn).repair);
    const extra = draw(
      allQuestions().filter((q) => !picked.includes(q) && q.t.some((t) => repair.has(t))),
      weightQ,
      REPAIR_PER_DAY,
      rand,
    );
    items.push(...extra.map((q) => ({ k: 'mcq' as const, q, why: 'repair' as const })));
  }
  const cards = draw(S.cards, (c) => 1 + (c.lapses ?? 0) * 2 + (c.due != null && c.due <= dn ? 1 : 0), size.cards, rand);
  items.push(...cards.map((card) => ({ k: 'card' as const, card })));
  const outlinesDone = new Set(getOutlines().filter((o) => o.d >= w.from).map((o) => o.qid));
  const mp = mainsPool(topics, S.anchors);
  items.push(...draw(mp, (m) => (outlinesDone.has(m.id) ? 0.3 : m.points.length ? 2 : 1), size.mains, rand));
  return { key: w.key, kind: w.kind, label: `${ROUND_LABEL[w.kind]} round · ${w.label}`, items, topics: S.topics, fallback: S.fallback };
}

/** A targeted drill from the review: by topics, by question type, or the weakest mix. */
export function buildDrill(opts: { topics?: string[]; ty?: QType; label: string }, dn = dayNo()): Round {
  const rand = rng('drill-' + dn + '-' + opts.label);
  const hist = getAttempts();
  const missed = new Set(hist.filter((a) => a.res !== 'right').map((a) => a.qid));
  let pool = allQuestions();
  if (opts.topics?.length) pool = pool.filter((q) => q.t.some((t) => opts.topics!.includes(t)));
  if (opts.ty) pool = pool.filter((q) => qType(q) === opts.ty);
  if (!opts.topics?.length && !opts.ty) pool = pool.filter((q) => missed.has(q.id));
  const picked = draw(pool, (q) => (missed.has(q.id) ? 3 : 1), SIZES.drill.mcq, rand);
  return { key: `drill-${dn}-${opts.label}`, kind: 'drill', label: opts.label, items: picked.map((q) => ({ k: 'mcq', q, why: missed.has(q.id) ? 'missed' : 'new' })), topics: opts.topics ?? [], fallback: false };
}

/* ---------- finishing a round ---------- */
export interface Outline {
  text: string;
  got: boolean[]; // key points covered (self-checked against the reveal), or the four generic checks
}
export const GENERIC_CHECKS = ['Opened with a fact, definition or number', 'Three or more dimensions', 'One named example or data point', 'A concrete way forward'];

/** Key points found in the typed outline, as a first guess the aspirant can correct. */
export function autoTick(text: string, points: string[]) {
  const t = text.toLowerCase();
  return points.map((p) =>
    p
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 4)
      .some((w) => t.includes(w.slice(0, 6))),
  );
}

export function finishRound(
  r: Round,
  ans: Record<string, Answer>,
  recall: Record<string, boolean>,
  outlines: Record<string, Outline>,
  secs: Record<string, number> = {},
  dn = dayNo(),
): RoundRecord {
  const mcqs = r.items.filter((i): i is Extract<Item, { k: 'mcq' }> => i.k === 'mcq').map((i) => i.q);
  const s = score(mcqs, ans);
  const src: AttemptSrc = r.kind === 'drill' ? 'drill' : 'round';
  logAttempts(attemptsOf(mcqs, ans, src, secs), dn);
  let sent = 0;
  // misses, blanks and lucky guesses become cards (hypercorrection), as in the quiz
  for (const q of mcqs) {
    const a = ans[q.id];
    if (!a || a.pick !== q.a || a.conf === 'guess') if (addCard({ ...questionCard(q, `${r.kind === 'drill' ? 'Drill' : ROUND_LABEL[r.kind as RoundKind] + ' round'} · ${isPyq(q) ? 'PYQ ' + q.src : q.src === 'AI' ? 'Claude' : q.p}`), paper: deckPaperOfTopic(q.t[0]) }, dn)) sent++;
  }
  const weak = load<Record<string, { n: number; miss: number }>>('quiz-weak', {});
  for (const q of mcqs)
    for (const id of q.t) {
      const w = weak[id] ?? { n: 0, miss: 0 };
      weak[id] = { n: w.n + 1, miss: w.miss + (ans[q.id]?.pick === q.a ? 0 : 1) };
    }
  save('quiz-weak', weak);
  // recall: a miss sends the card back to tomorrow (Again); a recall on a due card counts as its review
  const cards = r.items.filter((i): i is Extract<Item, { k: 'card' }> => i.k === 'card');
  let ok = 0;
  for (const { card } of cards) {
    const got = recall[card.id];
    if (got) ok++;
    if (got === false) {
      rate(card.id, 0, dn);
      sent++;
    } else if (got && (card.due ?? dn) <= dn) rate(card.id, 1, dn);
  }
  // Mains outlines: log coverage; the points left out become one card per question
  const mains = r.items.filter((i): i is Extract<Item, { k: 'mains' }> => i.k === 'mains');
  const log = getOutlines();
  const covs: number[] = [];
  for (const m of mains) {
    const o = outlines[m.id];
    if (!o || !o.text.trim()) continue;
    const cov = o.got.length ? o.got.filter(Boolean).length / o.got.length : 0;
    covs.push(cov);
    log.push({ d: dn, qid: m.id, t: m.t, topics: m.topics, cov });
    const missing = (m.points.length ? m.points : GENERIC_CHECKS).filter((_, i) => !o.got[i]);
    if (missing.length && m.points.length && addCard({ id: `outline-${m.id}`, q: `Mains outline: ${m.q}\nWhat are the key points?`, a: m.points.map((p) => '• ' + p).join('\n'), src: 'theme', topics: m.topics, paper: deckPaperOfTopic(m.topics[0]), sj: 'Round · Mains outline' }, dn)) sent++;
  }
  save(OUTLINE_KEY, log.slice(-2000));
  const rec: RoundRecord = { key: r.key, kind: r.kind, at: now(), label: r.label, mcq: { n: mcqs.length, right: s.right, marks: s.marks, max: s.max }, cards: { n: cards.length, ok }, mains: { n: covs.length, cov: covs.length ? covs.reduce((a, b) => a + b, 0) / covs.length : null }, sent };
  save(ROUND_HISTORY, [...getRoundHistory().filter((x) => x.key !== r.key), rec].slice(-400));
  // the weekly trend on Progress reads quiz-history; the Today counter reads hub-qday
  if (mcqs.length) save('quiz-history', [...load<unknown[]>('quiz-history', []), { at: now(), mode: r.label, marks: s.marks, max: s.max }]);
  if (r.kind === 'daily') save('hub-qday-' + dkey(dn * DAY + 12 * 3600e3), Math.max(load('hub-qday-' + dkey(dn * DAY + 12 * 3600e3), 0), mcqs.length));
  return rec;
}

/** Minutes a round takes, from its parts. */
export function roundMinutes(r: Round) {
  let s = 0;
  for (const i of r.items) s += i.k === 'mcq' ? MARKING[i.q.p].pace : i.k === 'card' ? 15 : 180;
  return Math.max(1, Math.round(s / 60));
}

export const fdn = (d: number) => fmt(d * DAY + 6 * 3600e3, { day: 'numeric', month: 'short' });

/** Anchor titles closed in a window, for the round's cover. */
export const anchorsIn = (w: Window) =>
  Object.entries(load<Record<string, number>>('themes-closed', {}))
    .filter(([, d]) => d >= w.from && d <= w.to)
    .map(([id]) => ANCHORS.find((a) => a.id === id)?.title ?? id);
export const topicTitle = (id: string) => topic(id)?.title.split(':')[0] ?? id;

/**
 * With the Claude server set up, a round short of questions is topped up with fresh ones on its own
 * topics. They are kept (round-bank, round-mains), so later monthly and yearly rounds reuse them.
 * Without a server, or on any error, the round simply runs with what the app has.
 */
export async function topUp(r: Round, dn = dayNo()): Promise<Round> {
  if (r.kind === 'drill' || !aiConfigured() || !r.topics.length) return r;
  const size = SIZES[r.kind];
  const haveM = r.items.filter((i) => i.k === 'mcq' && i.why !== 'repair').length;
  const haveW = r.items.filter((i) => i.k === 'mains').length;
  const needM = Math.max(0, size.mcq - haveM);
  const needW = Math.max(0, size.mains - haveW);
  if (!needM && !needW) return r;
  try {
    const topics = r.topics.slice(0, 40).map((id) => ({ id, title: topic(id)?.title ?? id }));
    const notes = r.items.filter((i): i is Extract<Item, { k: 'card' }> => i.k === 'card').map((i) => `${i.card.q} — ${i.card.a}`.slice(0, 600));
    const avoid = allQuestions().filter((q) => q.t.some((t) => r.topics.includes(t))).map((q) => q.q.slice(0, 300)).slice(0, 60);
    const res = await roundQuestions({ kind: r.kind, topics, notes, mcq: Math.min(15, needM), mains: Math.min(4, needW), avoid });
    noteAiCall('round');
    const valid = new Set(r.topics);
    const fresh: BankedQ[] = res.mcq
      .filter((m) => m.options.length === 4 && m.answer >= 0 && m.answer < 4)
      .map((m, k) => ({ id: `ai-${r.key}-${k}`, src: 'AI', p: 'GS', t: [valid.has(m.topicId) ? m.topicId : r.topics[0]], q: m.question, ...(m.statements.length ? { st: m.statements } : {}), ...(m.tail ? { tail: m.tail } : {}), o: m.options, a: m.answer, x: m.explanation, born: dn }));
    const mains = res.mains.map((m, k) => ({ k: 'mains' as const, id: `ai-${r.key}-m${k}`, q: m.question, t: 'gs' as Kind, topics: [valid.has(m.topicId) ? m.topicId : r.topics[0]], points: m.points, directive: m.directive }));
    save(ROUND_BANK, [...getRoundBank().filter((q) => !fresh.some((f) => f.id === q.id)), ...fresh].slice(-1500));
    save('round-mains', [...load<typeof mains>('round-mains', []).filter((q) => !mains.some((f) => f.id === q.id)), ...mains].slice(-300));
    const mcqItems = fresh.map((q) => ({ k: 'mcq' as const, q, why: 'new' as const }));
    const firstCard = r.items.findIndex((i) => i.k !== 'mcq');
    const items = firstCard < 0 ? [...r.items, ...mcqItems] : [...r.items.slice(0, firstCard), ...mcqItems, ...r.items.slice(firstCard)];
    return { ...r, items: [...items, ...mains] };
  } catch {
    return r;
  }
}
