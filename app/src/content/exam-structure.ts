/**
 * The exam, paper by paper: what each paper is, what it really tests, and how to prepare for it.
 * Scheme of examination checked against UPSC Notice 05/2026-CSE (Appendix I), 4 Feb 2026:
 * Prelims 2 x 200 (2 h each, Paper II qualifying at 33%, one-third negative marking, Prelims marks
 * not counted for rank); Mains Papers A and B 300 each (qualifying at 25%, matriculation standard),
 * Essay, GS I-IV and Optional 1-2 at 250 each (3 h each) = 1,750; Personality Test 275, no minimum;
 * grand total 2,025. Question counts and per-question marks are from recent papers, not the notice:
 * re-check against the CSE 2028 notice (expected Jan 2028).
 */
import type { Href } from 'expo-router';

export type Stage = 'Prelims' | 'Mains' | 'Interview';
/** gate = pass it and it is forgotten; screen = decides who goes on, not the rank; rank = adds to the final score. */
export type Role = 'gate' | 'screen' | 'rank';

export interface PaperGuide {
  /** Matches the syllabus map paper id (PRE, CSAT, LANG, ...). INT for the interview, OPT for the Optional pair. */
  id: string;
  stage: Stage;
  short: string;
  name: string;
  marks: number;
  time: string;
  role: Role;
  /** Pass mark for a gate paper, in marks. */
  pass?: number;
  /** The shape of the paper, as it has looked in recent years. */
  format: string;
  /** One line: what the paper really is. */
  is: string;
  /** What it is testing in you (chips). */
  tests: string[];
  /** What it covers, in plain words. */
  about: string[];
  /** How to prepare, in order. */
  prepare: string[];
  /** The mistake that costs most people marks here. */
  trap: string;
  /** Syllabus map papers whose topics feed this paper. The first is the paper's own. */
  feeds: string[];
  /** Where in the app to practise it. */
  practise?: { label: string; href: Href }[];
}

export const NOTICE = 'UPSC Notice 05/2026-CSE, Appendix I';
export const NOTICE_URL = 'https://www.upsc.gov.in/uploads/2026/05/Civil-Services-Preliminary-Examination-2026-Notice-E.pdf';

export const TOTALS = { written: 1750, interview: 275, final: 2025, prelims: 400, gates: 600 };

export const GUIDES: PaperGuide[] = [
  {
    id: 'PRE',
    stage: 'Prelims',
    short: 'GS Paper I',
    name: 'Prelims General Studies Paper I',
    marks: 200,
    time: '2 hours',
    role: 'screen',
    format: '100 MCQs, 2 marks each. A wrong answer loses one-third (0.66). A blank loses nothing.',
    is: 'The door to Mains. Its score alone decides if you get in, then it is thrown away.',
    tests: ['Breadth of facts', 'Elimination', 'Current affairs', 'Calm under negative marking'],
    about: [
      'History, art and culture, geography, polity, economy, environment, science and current events.',
      'Most questions sit on NCERT basics plus a current event that made the topic news.',
      'The General cut-off has moved between about 75 and 98 out of 200 in recent years.',
    ],
    prepare: [
      'NCERT first, then one standard book per subject. Do not collect books.',
      'Solve every Prelims PYQ since 2013 by topic: it shows how UPSC thinks.',
      'Daily news tied to syllabus topics, revised by month.',
      'From Jan 2028: a full mock every week, then two a week, with an error log.',
    ],
    trap: 'Treating it as easy because the marks do not count. Most people who never become officers stop here.',
    feeds: ['PRE', 'GS1', 'GS2', 'GS3'],
    practise: [
      { label: 'Quiz and PYQs', href: '/quiz' },
      { label: 'Mock tests', href: '/mocks' },
      { label: 'Map practice', href: '/maps' },
    ],
  },
  {
    id: 'CSAT',
    stage: 'Prelims',
    short: 'GS Paper II (CSAT)',
    name: 'Prelims General Studies Paper II, CSAT',
    marks: 200,
    time: '2 hours',
    role: 'gate',
    pass: 66,
    format: '80 MCQs, 2.5 marks each. A wrong answer loses one-third (0.83). You need 66 (33%).',
    is: 'A pass-or-fail gate. Clear 66 and it no longer matters. Miss it and Paper I is not even counted.',
    tests: ['Reading comprehension', 'Logical reasoning', 'Class X maths', 'Data interpretation'],
    about: [
      'Passages to read and infer from, reasoning puzzles, basic numeracy and data in tables and charts.',
      'Recent papers have been harder than before: strong candidates have failed it.',
    ],
    prepare: [
      'Take one past CSAT paper cold now, to see where you stand.',
      'If you score under 100, give it 30 minutes a day; above 120, one paper a week keeps it safe.',
      'Practise comprehension every day: it is the biggest block.',
    ],
    trap: 'Ignoring it until a month before Prelims.',
    feeds: ['CSAT'],
    practise: [{ label: 'CSAT mocks', href: '/mocks' }],
  },
  {
    id: 'LANG',
    stage: 'Mains',
    short: 'Paper A: Indian language',
    name: 'Mains Paper A, Indian language',
    marks: 300,
    time: '3 hours',
    role: 'gate',
    pass: 75,
    format: 'Matriculation standard. Essay, comprehension, précis, usage and vocabulary, translation both ways. You need 75 (25%).',
    is: 'A gate. Your Essay, GS and Optional papers are only counted if you clear 25% here.',
    tests: ['Writing in the script', 'Grammar and usage', 'Translation'],
    about: ['Class X level, but in your chosen language and script, written by hand for three hours.'],
    prepare: [
      'Write in the script by hand once a week from now, so speed and spelling come back.',
      'Solve two or three past papers in the last two months before Mains.',
    ],
    trap: 'Not writing in the script for years, then running out of time on the day.',
    feeds: ['LANG'],
  },
  {
    id: 'ENG',
    stage: 'Mains',
    short: 'Paper B: English',
    name: 'Mains Paper B, English',
    marks: 300,
    time: '3 hours',
    role: 'gate',
    pass: 75,
    format: 'Matriculation standard. Essay, comprehension, précis, usage and vocabulary. You need 75 (25%).',
    is: 'A gate, like Paper A. Easy for you, but a blank or rushed paper still fails.',
    tests: ['Clear English', 'Précis', 'Grammar'],
    about: ['Class X level English. It does not add to your rank.'],
    prepare: ['Two past papers before Mains, timed. Nothing more.'],
    trap: 'Skipping parts of it to rest before GS papers.',
    feeds: ['ENG'],
  },
  {
    id: 'ESSAY',
    stage: 'Mains',
    short: 'Essay',
    name: 'Mains Paper I, Essay',
    marks: 250,
    time: '3 hours',
    role: 'rank',
    format: 'Two essays, about 1,000 to 1,200 words each, one from each section of four topics. 125 marks each.',
    is: 'The paper that shows how you think. A good Essay score can swing your rank by hundreds of places.',
    tests: ['Structure', 'Many-sided thinking', 'Examples from every subject', 'Clarity'],
    about: [
      'One section is often philosophical ("A ship in harbour is safe..."), the other on society, economy, polity or technology.',
      'Nothing new to study: it draws on everything you learn for GS and from current affairs.',
    ],
    prepare: [
      'Keep a bank of quotes, data points and examples tagged by theme as you study.',
      'Write one essay every two weeks from mid-2027, one a week from Mains minus 3 months.',
      'Plan for 30 minutes before writing: brainstorm angles, then a clear flow.',
    ],
    trap: 'Writing a long GS answer instead of an essay with one argument running through it.',
    feeds: ['ESSAY', 'GS1', 'GS2', 'GS3', 'GS4'],
    practise: [{ label: 'Write an answer', href: '/answer' }],
  },
  {
    id: 'GS1',
    stage: 'Mains',
    short: 'GS I',
    name: 'Mains General Studies I',
    marks: 250,
    time: '3 hours',
    role: 'rank',
    format: '20 questions: 10 of 10 marks (150 words), 10 of 15 marks (250 words).',
    is: 'India and the world, where we came from and who we are: culture, history, society, geography.',
    tests: ['Recall with reasons', 'Maps', 'Social understanding'],
    about: [
      'Art and culture, modern history and the freedom struggle, post-independence India, world history.',
      'Indian society: diversity, women, population, urbanisation, globalisation, communalism.',
      'World and Indian geography, resources, and why industries and phenomena are where they are.',
    ],
    prepare: [
      'NCERTs build the base, then one book per area.',
      'Draw a map or diagram in every geography answer.',
      'Society answers need data and examples from current affairs.',
    ],
    trap: 'Writing Prelims-style facts. Mains wants why and so what.',
    feeds: ['GS1'],
    practise: [
      { label: 'Write an answer', href: '/answer' },
      { label: 'Map practice', href: '/maps' },
    ],
  },
  {
    id: 'GS2',
    stage: 'Mains',
    short: 'GS II',
    name: 'Mains General Studies II',
    marks: 250,
    time: '3 hours',
    role: 'rank',
    format: '20 questions: 10 of 10 marks (150 words), 10 of 15 marks (250 words).',
    is: 'How India is run: the Constitution, institutions, governance, welfare and foreign relations.',
    tests: ['Constitutional articles and cases', 'Policy analysis', 'Balanced views'],
    about: [
      'Constitution, Parliament, executive, judiciary, federalism, local bodies, elections, statutory bodies.',
      'Governance, welfare schemes, health, education, poverty, civil society and the civil services.',
      'International relations: neighbours, groupings, diaspora, global institutions.',
    ],
    prepare: [
      'Laxmikanth for structure, then link each topic to the news.',
      'Quote an article, a court case or a committee in every answer.',
      'Keep one page per country and grouping, updated monthly.',
    ],
    trap: 'Answers that only praise or only criticise. UPSC wants the balance and the way forward.',
    feeds: ['GS2'],
    practise: [{ label: 'Write an answer', href: '/answer' }],
  },
  {
    id: 'GS3',
    stage: 'Mains',
    short: 'GS III',
    name: 'Mains General Studies III',
    marks: 250,
    time: '3 hours',
    role: 'rank',
    format: '20 questions: 10 of 10 marks (150 words), 10 of 15 marks (250 words).',
    is: 'How India grows and stays safe: economy, farming, technology, environment, disasters, security.',
    tests: ['Economic reasoning', 'Data', 'Applying tech to problems'],
    about: [
      'Economy: growth, budgeting, inclusive growth, infrastructure, investment, reforms.',
      'Agriculture: crops, irrigation, MSP, food processing, land reforms.',
      'Science and tech, environment and pollution, disaster management, internal security.',
    ],
    prepare: [
      'Learn the concept once (a standard economy book), then follow the Economic Survey and Budget.',
      'Keep a data sheet: GDP, inflation, schemes, targets. Numbers lift these answers.',
      'Diagrams and flowcharts save words.',
    ],
    trap: 'Old data. A 2028 answer with 2022 numbers reads as stale.',
    feeds: ['GS3'],
    practise: [{ label: 'Write an answer', href: '/answer' }],
  },
  {
    id: 'GS4',
    stage: 'Mains',
    short: 'GS IV: Ethics',
    name: 'Mains General Studies IV, Ethics, Integrity and Aptitude',
    marks: 250,
    time: '3 hours',
    role: 'rank',
    format: 'Section A: theory questions. Section B: about six case studies.',
    is: 'The kind of officer you would be. The most scoring GS paper with the least syllabus.',
    tests: ['Values in action', 'Decision-making', 'Examples from real lives', 'Clear structure'],
    about: [
      'Ethics and human interface, attitude, aptitude, emotional intelligence, thinkers, public service values.',
      'Probity in governance, codes of conduct, and case studies where duties clash.',
    ],
    prepare: [
      'Learn each term with a one-line definition and a real example (an officer, a leader, your life).',
      'Write one case study a week: stakeholders, options, choice, and why.',
      'Finish the paper: unattempted case studies are the biggest loss here.',
    ],
    trap: 'Running out of time before the case studies, which carry half the marks.',
    feeds: ['GS4'],
    practise: [
      { label: 'Ethics case drill', href: '/ethics' },
      { label: 'Write an answer', href: '/answer' },
    ],
  },
  {
    id: 'OPT',
    stage: 'Mains',
    short: 'Optional, Papers 1 and 2',
    name: 'Mains Optional subject, two papers',
    marks: 500,
    time: '3 hours each',
    role: 'rank',
    format: 'Each paper: 8 questions in two sections, answer 5 (Q1 and Q5 compulsory), 50 marks each.',
    is: 'Your subject, your choice: 500 marks, more than any single GS block. It often decides the rank.',
    tests: ['Depth', 'Precise terms', 'Your own framework'],
    about: [
      'A graduate-level subject you choose from the UPSC list. You are weighing PSIR and Statistics.',
      'Choose by 25 Jan 2028, before the CSE 2028 form closes.',
    ],
    prepare: [
      'Cover the whole syllabus once, then PYQs of the last 10 years for both papers.',
      'Test both subjects with full mock papers in Oct to Dec 2027, then lock one.',
      'After the lock, the Optional gets 2 to 3 hours a day until Mains.',
    ],
    trap: 'Leaving the Optional for after Prelims. Four months is not enough for 500 marks.',
    feeds: ['PSIR1', 'PSIR2', 'STAT1', 'STAT2'],
    practise: [{ label: 'Write an answer', href: '/answer' }],
  },
  {
    id: 'INT',
    stage: 'Interview',
    short: 'Personality Test',
    name: 'Personality Test (Interview)',
    marks: 275,
    time: 'about 30 minutes',
    role: 'rank',
    format: 'A board of five asks you questions. Based on your application form (DAF) and the news. No minimum marks.',
    is: 'Can you be trusted with power? Clarity, balance, honesty and calm, not facts.',
    tests: ['Clarity', 'Balance of views', 'Honesty', 'Composure'],
    about: [
      'Questions from your form: home state, education, work, hobbies, your Optional.',
      'Current affairs and opinion questions where there is no single right answer.',
    ],
    prepare: [
      'Fill the DAF carefully: every line is a question waiting.',
      'Keep a journal of your views on big issues from now.',
      'Mock interviews from the Mains result (about Nov 2028).',
    ],
    trap: 'Bluffing. "I do not know, sir" is safer than a wrong confident answer.',
    feeds: [],
    practise: [{ label: 'Interview prep', href: '/interview' }],
  },
];

export const guide = (id: string) => GUIDES.find((g) => g.id === id);

/** The funnel, from recent cycles. Approximate, for scale only. */
export const FUNNEL: { stage: string; n: string }[] = [
  { stage: 'Sit Prelims', n: '~5.8 lakh' },
  { stage: 'Write Mains', n: '~14,000' },
  { stage: 'Interview', n: '~2,800' },
  { stage: 'Selected', n: '~1,000' },
];

/** Quick self-check: recall beats rereading (testing effect). */
export const CHECKS: { q: string; options: string[]; answer: number; why: string }[] = [
  { q: 'Do Prelims marks count in your final rank?', options: ['Yes', 'No'], answer: 1, why: 'Prelims only decides who writes Mains.' },
  { q: 'What do you need in CSAT?', options: ['66 of 200', '100 of 200', 'Top 50%'], answer: 0, why: '33% qualifying; above that it does not matter.' },
  { q: 'Fail Paper A (Telugu) and...', options: ['You lose 300 marks', 'Your other Mains papers are not counted'], answer: 1, why: 'Essay, GS and Optional are counted only if A and B clear 25%.' },
  { q: 'Which block carries the most marks?', options: ['Optional (500)', 'GS I-IV (1,000)', 'Interview (275)'], answer: 1, why: 'Four GS papers of 250 each.' },
  { q: 'Your final rank is out of...', options: ['1,750', '2,025', '2,425'], answer: 1, why: 'Mains written 1,750 + interview 275.' },
];
