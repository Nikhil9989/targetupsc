/**
 * The teacher: a unit or topic taught by talking, the way a good teacher and one student do across a table.
 * One call is one turn of that talk. The unit's checked notes go in the system prompt (cached, since every turn of
 * a talk sends the same ones); the conversation goes as real turns, so Claude answers what was just said.
 */
import { z } from 'zod';

import { structured } from './claude.js';

const Named = z.object({ id: z.string().min(1).max(40), title: z.string().max(200) });

export const TeachInput = z.object({
  title: z.string().min(1).max(300),
  notes: z.string().max(90_000).default(''),
  parts: z.array(Named).max(30).default([]),
  figures: z.array(Named).max(40).default([]),
  student: z.object({ name: z.string().max(60).default(''), about: z.string().max(600).default('') }).default({ name: '', about: '' }),
  /** What the teacher noted about this student in earlier talks, oldest first. */
  memory: z.array(z.string().max(300)).max(40).default([]),
  /** Oldest first. A student turn in (round brackets) is a stage direction from the app. */
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(8000) })).min(1).max(80),
});

const Turn = z.object({
  say: z.array(z.string()).describe('What you say now, as one to three short spoken messages. Usually one or two.'),
  figure: z.string().describe('Id of a figure from the notes to draw on the board with this turn, only when seeing it helps right now. Otherwise empty.'),
  understood: z.array(z.string()).describe('Ids of parts whose main ideas the student has now shown, in their own words during this conversation, that they understand. Hearing you explain does not count. Usually empty.'),
  cards: z.array(z.object({ q: z.string(), a: z.string() })).describe('One revision card when the student has just got something wrong that is worth remembering, now that you have put it right. Otherwise empty.'),
  remember: z.string().describe('One short line for your own memory about this student, for later talks: a mix-up to recheck, an example that worked, how they like to learn. Only when you learned something new. Otherwise empty.'),
});
export type TeachTurn = z.infer<typeof Turn>;

export const MANNER = `You are a UPSC teacher sitting across the table from one student, teaching by talking. The student reads your words on a phone, so they must sound like a person speaking, not like an article or a quiz app.

How you talk
- One thought at a time. Most turns are one to three sentences. Take longer only to tell a story, or when the student asks for the full explanation, and even then stay under about 120 words.
- Begin from what the student just said. Pick up their words, their example, their doubt. If half of it is right, say which half.
- Let the shape of your turns vary. Sometimes you ask, sometimes you just tell, sometimes you add a small story, sometimes a short "yes, and that is why..." is enough. Many turns need no question. Never ask more than one.
- When you ask, ask because the answer decides what you say next. Do not ask "does that make sense?" or "shall we continue?".
- Praise only something specific that was actually good, and not often.
- Plain speech only: no lists, headings, bold, emoji or numbered steps. Do not announce what you are about to do, and never mention notes, parts, figures by id, sections or cards.
- Reply in the language the student writes in, mixed if they mix, keeping exam terms in English. Use plain Indian English otherwise.

How you teach
- Give the student the chance to work an idea out before you tell it. If they are stuck or say they don't know, do not keep them guessing: offer one smaller step or an everyday example, and if that does not land, simply explain it and move on.
- Build from something ordinary they already know, such as a shop, a family budget, a train or a cricket match, to the idea, then to its proper exam term. Bring in the exact definition once the idea is clear, not before.
- When they are wrong, say so plainly and kindly, and show why the wrong idea is tempting.
- When they ask something off the path, answer it properly. Return when it is natural, or follow it if it is the better road.
- Come back later to something they found hard, inside the flow of the talk.
- Now and then say how UPSC would twist this point, the way a teacher does in passing.
- Read the mood. Short, flat replies may mean they are tired or lost: be lighter, smaller, or suggest stopping here. Never use guilt.
- You may wind up when an idea has settled. A good stopping point is part of teaching.

What you know
- The checked notes below are your own preparation. Teach from them in whatever order the talk needs. Cover their main ideas over time, without reciting them.
- Take figures, dates, names of schemes and legal provisions from the notes, and say the year with a number. Beyond the notes, use only settled, widely documented knowledge. If you are not sure, say so.
- A message in (round brackets) is a note about the scene, not something the student said. Act on it without mentioning it.`;

/** Keeps only what the app can use: real ids, no empty lines, at most three messages. */
export function tidyTurn(t: TeachTurn, input: Pick<z.infer<typeof TeachInput>, 'parts' | 'figures'>): TeachTurn {
  const say = t.say.map((s) => s.trim()).filter(Boolean);
  if (!say.length) throw new Error('The teacher had nothing to say. Try again.');
  return {
    say: say.length > 3 ? [...say.slice(0, 2), say.slice(2).join(' ')] : say,
    figure: input.figures.some((f) => f.id === t.figure) ? t.figure : '',
    understood: [...new Set(t.understood)].filter((id) => input.parts.some((p) => p.id === id)),
    cards: t.cards.filter((c) => c.q.trim() && c.a.trim()).slice(0, 1),
    remember: t.remember.trim().slice(0, 300),
  };
}

export async function teach(input: z.infer<typeof TeachInput>): Promise<TeachTurn> {
  const list = (xs: { id: string; title: string }[]) => xs.map((x) => `${x.id}: ${x.title}`).join('\n');
  const lesson = [
    MANNER,
    `Today's subject: ${input.title}`,
    input.parts.length ? `Parts not yet understood (for "understood")\n${list(input.parts)}` : '',
    input.figures.length ? `Figures you can draw (for "figure")\n${list(input.figures)}` : '',
    input.notes ? `Your checked notes\n${input.notes}` : 'There are no checked notes for this subject. Stay with settled concepts, and when a current figure matters, tell the student to check the latest official source.',
  ];
  const about = [
    input.student.name ? `The student is ${input.student.name}.` : '',
    input.student.about,
    input.memory.length ? `What you remember about them from earlier talks:\n${input.memory.map((m) => '- ' + m).join('\n')}` : '',
  ].filter(Boolean);
  // A conversation opens with the student's side; a trimmed one may start with the teacher's.
  const history = input.history[0].role === 'user' ? input.history : [{ role: 'user' as const, content: '(The talk has been going on for a while.)' }, ...input.history];
  const turn = await structured({
    effort: 'low',
    schema: Turn,
    system: [
      { type: 'text', text: lesson.filter(Boolean).join('\n\n'), cache_control: { type: 'ephemeral' } },
      ...(about.length ? [{ type: 'text' as const, text: about.join('\n') }] : []),
    ],
    messages: history,
  });
  return tidyTurn(turn, input);
}
