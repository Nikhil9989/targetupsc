/**
 * GS IV case breakdown for the app's ethics drill. Given a UPSC case study's text, returns the model breakdown
 * in the same shape as the app's authored cases (app/src/content/ethics.ts): stakeholders, values in conflict,
 * options weighed, the course of action in order, and what to cite. The app keeps the result, so each past-paper
 * case costs one call, once.
 */
import { z } from 'zod';

import { structured } from './claude.js';

export const VALUES = [
  'Integrity', 'Impartiality', 'Objectivity', 'Accountability', 'Transparency', 'Compassion', 'Empathy', 'Rule of law', 'Public interest', 'Conflict of interest',
  'Probity', 'Courage of conviction', 'Loyalty', 'Duty of care', 'Justice and fairness', 'Non-partisanship', 'Confidentiality', 'Dedication to public service', 'Sustainability', 'Professional ethics',
] as const;

export const EthicsInput = z.object({ text: z.string().min(80).max(6000) });

const Breakdown = z.object({
  role: z.string().describe('The role the candidate is placed in, e.g. "District Collector"'),
  asks: z.array(z.string()).describe('The parts the question asks to answer, in order, as short sentences'),
  stakeholders: z.array(z.object({ who: z.string(), stake: z.string().describe('What they stand to gain or lose, under 80 characters') })).describe('4–6 stakeholders'),
  issues: z.array(z.object({ v: z.string().describe('Value or tension, e.g. "Impartiality vs political pressure"'), why: z.string().describe('One line on why it arises here') })).describe('3–5 ethical issues'),
  options: z.array(z.object({ o: z.string(), pro: z.string(), con: z.string() })).describe('3–4 options, including the tempting wrong ones'),
  best: z.number().int().describe('Index of the option a sound civil servant would take'),
  course: z.array(z.string()).describe('4–6 steps of the course of action, in order, concrete (who, what, when)'),
  cite: z.array(z.object({ name: z.string().describe('A thinker, article, act, report, code or judgment'), line: z.string().describe('How it applies, one line') })).describe('2–3 citations that are real and accurately described'),
  values: z.array(z.enum(VALUES)).describe('3–5 values at stake, from the list only'),
});
export type Breakdown = z.infer<typeof Breakdown>;

export async function ethicsBreakdown(input: z.infer<typeof EthicsInput>): Promise<Breakdown> {
  const out = await structured({
    effort: 'medium',
    schema: Breakdown,
    maxTokens: 6000,
    system:
      'You break down a UPSC GS Paper IV case study the way a top-scoring candidate would plan the answer. Plain, short sentences. ' +
      'Practical and lawful: name real administrative steps (file notes, orders, enquiries, committees, helplines) rather than slogans. ' +
      'Cite only real thinkers, constitutional articles, acts, reports (e.g. 2nd ARC), codes and judgments, described accurately; if unsure, cite something you are sure of.',
    user: [{ type: 'text', text: `Case study:\n${input.text}` }],
  });
  return { ...out, best: Math.min(Math.max(0, out.best), Math.max(0, out.options.length - 1)) };
}
