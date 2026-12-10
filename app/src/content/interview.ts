/**
 * Personality Test (interview) prep: DAF lines, a question bank built from them, an opinion journal and a
 * mock board scored on UPSC's seven qualities. From prototype/screens/interview-prep.html.
 * Opens after the Mains result (estimated 5 Nov 2028); a preview of the same screens, with your own entries
 * only, is always available. The form starts blank except Paper A (Telugu, your choice).
 */
import data from './practice/interview.json';

export type Seat = 'ch' | 'm1' | 'm2' | 'm3' | 'm4';
export const SEATS = data.SEATS as { id: Seat; who: string; area: string }[];
export const DAF = data.DAF as { g: string; f: { id: string; l: string; ph: string; v?: string }[] }[];
const TOK = data.TOK as Record<string, string>;
export interface IQ {
  id: string;
  s: Seat;
  t: string;
  fu?: string;
  n?: string;
  j?: string;
  opt?: 'PSIR' | 'STAT';
}
export const QUESTIONS = data.QS as IQ[];
export const JOURNAL_TOPICS = data.TOPICS as { id: string; t: string; s: Seat }[];
export const LEAN = data.LEAN as string[];
export const QUALITIES = data.QUAL as { id: string; t: string }[];
export const MAINS_RESULT = Date.parse('2028-11-05T00:00:00+05:30');

export const dafValue = (daf: Record<string, string>, id: string) => daf[id] ?? DAF.flatMap((g) => g.f).find((f) => f.id === id)?.v ?? '';
/** Fill {tokens} from the form; blanks show as the field name so the question still reads. */
export const fill = (t: string, daf: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k) => dafValue(daf, k).trim() || TOK[k] || k);
export const questionsFor = (opt: 'PSIR' | 'STAT') => QUESTIONS.filter((q) => !q.opt || q.opt === opt);

export interface BankEntry {
  r: 0 | 1 | 2;
  p: string[];
}
export const readiness = (bank: Record<string, BankEntry>, opt: 'PSIR' | 'STAT', seat?: Seat) => {
  const l = questionsFor(opt).filter((q) => !seat || q.s === seat);
  return l.length ? l.filter((q) => bank[q.id]?.r === 2).length / l.length : 0;
};

/** Eight questions: the chair opens, then each seat, weakest-prepared first, skipping questions whose form line is blank. */
export function pickMock(bank: Record<string, BankEntry>, daf: Record<string, string>, opt: 'PSIR' | 'STAT', rnd = Math.random) {
  const l = questionsFor(opt);
  const order: Seat[] = ['m1', 'm2', 'm3', 'm4', 'ch', 'm2', 'm4'];
  const used = new Set(['q1']);
  const out = ['q1'];
  for (const s of order) {
    const pool = l
      .filter((q) => q.s === s && !used.has(q.id) && (!q.n || dafValue(daf, q.n).trim()))
      .map((q) => ({ q, k: (bank[q.id]?.r ?? 0) + rnd() * 0.5 }))
      .sort((a, b) => a.k - b.k);
    if (pool[0]) {
      used.add(pool[0].q.id);
      out.push(pool[0].q.id);
    }
  }
  return out;
}

export interface MockLog {
  q: string; // question as asked
  a: string;
  fu: boolean;
}
/** Offline feedback on the seven qualities, from simple checks on each answer. */
export function judge(log: MockLog[]) {
  const pts: Record<string, number> = Object.fromEntries(QUALITIES.map((q) => [q.id, 2]));
  const notes: { q: string; n: string[] }[] = [];
  const has = (a: string, re: RegExp) => re.test(a);
  for (const e of log) {
    const a = e.a;
    const w = (a.match(/\S+/g) ?? []).length;
    const n: string[] = [];
    const idk = /don['’]?t know|not aware|not sure|i do not know/i.test(a);
    if (idk) {
      pts.integ += 0.6;
      n.push('Honest “I don’t know”. Next time add what you do know nearby.');
    } else if (w < 15) n.push('Very short. Give a reason or an example.');
    else if (w > 170) n.push('Long. Lead with your point; the board may cut in.');
    else {
      pts.clear += 0.4;
      n.push('Good length.');
    }
    if (has(a, /however|on the other hand|at the same time|but |both|while /i)) {
      pts.bal += 0.5;
      n.push('Saw both sides.');
    } else if (w >= 15 && !idk) n.push('Add the other side in one line.');
    if (has(a, /\d|for example|for instance|in my (district|village|town|college)/i)) {
      pts.depth += 0.4;
      pts.assim += 0.3;
      n.push('Concrete fact or example.');
    }
    if (has(a, /people|community|team|we |together|citizens/i)) pts.lead += 0.3;
    if (has(a, /rule|law|report|transparen|accountab|duty/i)) pts.integ += 0.3;
    if (e.fu && w >= 10) pts.alert += 0.5;
    if (has(a, /i think|i believe|in my view|my view/i)) pts.assim += 0.2;
    notes.push({ q: e.q, n });
  }
  const k = Math.max(1, log.length / 3);
  for (const q of QUALITIES) pts[q.id] = Math.max(1, Math.min(5, 2 + ((pts[q.id] - 2) / k) * 1.6));
  return { pts, notes };
}
export const TIPS: Record<string, string> = {
  alert: 'Pause one breath, then answer the follow-up directly before adding context.',
  assim: 'Restate the question in your own words in the first line.',
  clear: 'Point first, reason second, example third.',
  bal: 'Give the strongest opposing point before your view.',
  depth: 'Bring one number or one example from your district or project.',
  lead: 'Show how people work together in your answer, not just what you would order.',
  integ: 'Say “I don’t know” plainly when you don’t; never bluff.',
};
