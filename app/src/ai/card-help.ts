/**
 * Help on a revision card: "Explain" and "Ask AI". Both use the tutor route the PC server already has, so nothing
 * needs updating there. Explanations are kept (card-help), so a card explained once opens at once and offline.
 */
import { passagesFor, unitOfCard } from '@/content/books';
import { topic } from '@/content/syllabus';
import type { Card } from '@/core/deck';
import { pictureWords } from '@/core/pictures';
import { load, save } from '@/data/kv';

import { noteAiCall, tutor } from './client';

export const CARD_HELP_KEY = 'card-help';
const KEEP = 200;
interface Saved {
  id: string;
  of: string; // the card's text when it was explained; a rewritten card is explained afresh
  text: string;
  upsc?: string;
}
export interface HelpTurn {
  role: 'user' | 'assistant';
  content: string;
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const textOf = (c: Card) => `${c.q}\n${c.a}`;

export const savedExplanation = (c: Card): Saved | undefined => load<Saved[]>(CARD_HELP_KEY, []).find((x) => x.id === c.id && x.of === textOf(c));

/** The card as the tutor sees it, with the lines of its unit that bear on it. Fits the server's 4,000-character limit. */
function cardMessage(c: Card, ask: string) {
  const u = unitOfCard(c.id);
  const notes = u ? passagesFor(u, textOf(c)).map((x) => '- ' + x.s).join('\n') : '';
  return [
    `I am revising this flashcard.\nQuestion: ${clip(c.q, 1100)}\nAnswer on the card: ${clip(c.a, 800)}`,
    pictureWords(c),
    notes ? `From my checked study notes (${u!.checked}):\n${clip(notes, 900)}` : '',
    ask,
  ]
    .filter(Boolean)
    .join('\n\n');
}

const send = async (c: Card, ask: string, history: HelpTurn[] = []) => {
  const t = topic(c.topics?.[0] ?? '');
  const level = load<{ level?: string }>('tutor-profile', {}).level;
  const r = await tutor({ topic: clip(t?.title ?? c.sj ?? 'UPSC revision card', 300), topicId: t?.id, profile: level ? { level } : {}, history: history.slice(-12), message: cardMessage(c, ask) });
  noteAiCall('card-help');
  return r;
};

const HONEST = 'If the answer on the card looks wrong or out of date, say that first.';

export async function explainCard(c: Card): Promise<Saved> {
  const r = await send(
    c,
    `Explain in "reply", in under 120 words, why this answer is right: the reason behind it, then one Indian example or memory hook. If there are options or statements, say in a line why the others are wrong. ${HONEST} Leave "steps" empty.`,
  );
  const s: Saved = { id: c.id, of: textOf(c), text: r.reply, upsc: r.upscAngle };
  save(CARD_HELP_KEY, [...load<Saved[]>(CARD_HELP_KEY, []).filter((x) => x.id !== c.id), s].slice(-KEEP));
  return s;
}

/** A question about the card. Before the answer is shown, the reply may only nudge: recalling it is what builds the memory. */
export async function askCard(c: Card, question: string, shown: boolean, history: HelpTurn[]): Promise<string> {
  const rule = shown ? HONEST : 'I have not turned the card over yet. Help me recall it myself: do not state or give away the answer.';
  const r = await send(c, `My question: ${clip(question, 500)}\n\nReply in "reply", in under 100 words. Leave "steps" empty. ${rule}`, history);
  return r.reply;
}
