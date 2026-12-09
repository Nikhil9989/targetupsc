# Design principles

Every screen is grounded in psychology. Each choice should name the principle behind it.

| Principle | How it's used |
| --- | --- |
| Colour psychology | Deep blue (#1b2a8c) for calm, steady focus. Saffron (#ff8a1f) only for exam days and the next action. Green for done. No red: heavy stress hurts recall (Yerkes–Dodson). |
| Visual hierarchy, cognitive load | One dominant number or action per screen. Everything else is secondary. |
| Hick's law | Three choices or fewer at any decision point. |
| Chunking | Long lists are grouped into a few named phases. |
| Fresh-start effect | Time is shown in weeks. Each new week is a clean restart. |
| Endowed progress, goal-gradient | Progress starts above zero (target locked, preparation started), and the next milestone is highlighted. |
| Loss aversion | Remaining time is shown as a resource that runs out (study hours left). |
| Commitment and consistency | The aspirant's own written reason is shown every day. |
| Certainty | Official dates and estimates are always labelled. |

## Screen 2: Today hub

Layout (chosen 2026-12-09 from three concepts, `prototype/screens/hub-concepts.html`): Orbit + Constellation. The day is a clock ring of study blocks with only the current block in its centre; today's theme is a web linking every paper. Words are cut to labels, with one short hint under each section heading and details one tap away in sheets (cognitive load, picture superiority).

The central screen of the app. It answers one question when the app opens: what do I do right now?

| Element | Principle | Reasoning |
| --- | --- | --- |
| One "Now" card with a start time | Implementation intentions, decision fatigue | A plan that says when and what is followed far more often than a vague goal. The app decides the next step so the aspirant doesn't spend willpower choosing. |
| Three quick tiles: Revise, Quiz, Current affairs | Hick's law, finite tasks | Three choices, each with a count, so the work looks bounded and quick to start. |
| Revision cards rated Again, Good or Easy | Testing effect, spacing effect, forgetting curve | Recalling beats rereading. Each card comes back on a growing interval, just before it would be forgotten. Each button shows when the card returns. |
| Six blocks split into morning, afternoon, evening | Chunking, goal-gradient | A day in three parts is easy to hold in mind. The progress bar fills as blocks are ticked. |
| GS, PSIR and Statistics in the same day | Interleaving, salience | Mixing subjects within a day improves discrimination and long-term retention. Each Optional has its own colour (PSIR violet, Statistics teal) and a fixed 75-minute daily slot. A split bar shows GS still gets about three quarters of the day. |
| "Lock in your Optional" milestone with a countdown | Precommitment, decision deadlines | Two Optionals are prepared until a set date (25 Jan 2028, a week before the CSE 2028 form closes around 1 Feb). Oct to Dec 2027 is a test phase with mock papers in both, so the choice rests on scores, not mood. Open-ended choices drag on; a fixed date ends them. |
| Overlap table: where each Optional helps GS | Sunk-cost reframing, motivation | Shows that time on the Optional not chosen still pays off in GS, CSAT and the Essay, which makes preparing both sustainable. |
| One anchor theme a day (e.g. the monsoon) fanning out to GS I–IV, PSIR, Statistics and the Essay | Elaboration, schema building, transfer | Linked knowledge is recalled better than isolated facts, and UPSC questions cut across papers. The anchor is drawn as a centre circle with one overlapping circle per paper. |
| Protected 90-minute depth slot | Deep work, attention residue | Some topics need sustained depth. One topic, no switching. |
| 20-minute NCERT reread before the theme (chapters from anchors[].ncert_daily); NCERT fact cards in the deck, and NCERT-answerable quiz misses become cards | Priming, spacing, retrieval | Round 1 reads in full and makes 5 to 10 fact cards per chapter; later rounds skim headings, boxes, maps and margin notes. |
| Each anchor ends with a mind map, five cards and one 150-word answer | Generation effect, testing effect | Producing something from the day's learning fixes it far better than finishing the reading. |
| Syllabus coverage map: every Mains topic a square | Visible progress, completeness | Anchors mark squares as linked; the depth slot marks them as studied in depth. Empty squares are the gaps. |
| Sunday gap sweep | Zeigarnik effect, closure | Gaps form between overlapping anchor circles. Each Sunday takes six untouched topics, picked from the papers with the least coverage, so nothing is left unturned. Once every topic is reached, sweeps target topics only linked, never studied in depth. |
| Depth layers inside each subject: Foundation, Core, Advanced, Mastery | Spiral curriculum (Bruner), mastery gating | Each subject is revisited at a deeper level: NCERT, then standard books, then PYQs and answer writing, then linking to current affairs. A ring opens only when the one inside is 70% done, so the next step is always unambiguous. |
| Current affairs capped at five stories, with an end state | Stopping cues, protecting attention | No infinite scroll. A feed that ends signals "done" and stops news eating study time. |
| "Make a card" on a story; missed quiz questions become cards | Generation effect, error correction | Making the card yourself helps memory. A corrected mistake is remembered better than an easy right answer (hypercorrection). |
| Days studied this week, reset every Monday, not a streak | Fresh-start effect, abstinence-violation effect | A broken long streak often leads to giving up. A weekly count lets one bad day stay one bad day. |
| Wrong answers in amber with an explanation | Yerkes–Dodson, growth framing | Mistakes are framed as learning. Still no red. |

Optionals are set in one array (`OPTS`) at the top of the screen's script: PSIR (Political Science & International Relations) and Statistics. Both are prepared until the lock-in date; after that, only the chosen one keeps its daily slot.

Tone: serious and resolute, one attempt and no fallback, but never anxious.

Visual system: Archivo (figures, headings) and Source Sans 3 (text). White ground in light mode, deep navy (#0b1024) in dark mode.

## Screen 3: Learn a theme (core learning module)

Prototype: `prototype/screens/learn-anchor.html`, with sample content for anchor A01, the monsoon. Opened from the hub's theme block (Start) or the Learn tab.

This is where the day's anchor theme is actually studied. It walks one theme through five steps, one step on screen at a time: **Ask, Papers, NCERT, Depth, Close**. A small syllabus map at the top lights up each topic as it is touched.

| Element | Principle | Reasoning |
| --- | --- | --- |
| Five steps, one on screen, a sticky "Next" with the time it takes | Cognitive load, chunking, implementation intentions | A 4–5 hour block feels heavy as a whole. Five named steps, each with its own minutes, make it a series of small, startable tasks. Steps can still be opened in any order (autonomy). |
| A bar under each step that fills | Goal-gradient, endowed progress | Effort rises as the end comes into view. Each step shows how much of it is done. |
| Opening question with a guess (Food, Prices or Politics) | Pretesting effect, curiosity gap | Guessing before learning, even wrongly, improves later recall. The answer is then drawn as one causal chain (rain, harvest, prices, RBI and Budget, votes) with the guess highlighted. |
| "Where today ends": the 150-word question shown at the start | Goal clarity, advance organiser | Knowing the final question tells you what to notice while studying. |
| The theme as a web of papers (GS I, GS III, Prelims, CSAT, Stats II, Essay) | Elaboration, schema building, picture superiority | One idea seen from every paper. Line thickness shows how many topics a paper gets. Topic IDs link back to the syllabus map. |
| One self-question per paper, answered before "Show" | Retrieval practice | A quick recall check beats rereading. CSAT gets a real data-interpretation item instead. |
| Optional with no link today shown as a dashed "stretch" circle | Honest progress, transfer | The map does not link the monsoon to PSIR, so the PSIR circle is a stretch link that does not count toward coverage. |
| NCERT chapters listed with class and minutes, then five NCERT fact cards | Foundation ring, testing effect | Reread the base, then test straight away. Missed cards go into tomorrow's revision deck (shared with the hub). |
| Depth slot: one topic, a 90-minute ring timer, three 30-minute checkpoints | Deep work, attention residue, goal-gradient | One dense topic (here the depth-flagged GS1.GEO.04) with no switching. Checkpoints split the 90 minutes into sub-goals. |
| "Park a stray thought" | Zeigarnik offload | An unfinished task keeps pulling at attention. Writing it down releases it without leaving the screen. |
| Close: mind map, pick 5 cards, timed 150-word answer | Generation effect, testing effect | Producing beats finishing the reading. The map is drawn on paper first, then each branch is checked by tapping. Cards are picked by the aspirant from eight suggestions, then join the revision deck. |
| Answer with a 7-minute timer, word counter and four self-check ticks | Desirable difficulty, metacognition | Timed writing mirrors Mains. A short rubric (intro, two or more papers, one number or example, way forward) teaches what a good answer contains. |
| Closing: the squares turn green and tomorrow's question appears | Peak-end rule, Zeigarnik | Ending on a visible win makes the session remembered well; an open question for tomorrow pulls you back. |
| Ring pill (Ring 1 · Foundation) opens the four rings | Spiral curriculum (Bruner) | Each theme comes round four times, deeper each time. |

Still no red: missed answers are amber with an explanation. The NCERT list follows the NCERT track (anchors[].ncert_all, with the ncert_daily chapters marked "reread this morning" so the hub and this screen agree).

## Screen: Mock test series

Prototype: `prototype/screens/mock-series.html`. Opened from the hub or the Practice screen. Three parts: a dated series up to Mains 2028, an exam hall, and the analysis after each paper.

| Element | Principle | Reasoning |
| --- | --- | --- |
| Every mock dated on one track, Dec 2026 to Aug 2028 (monthly, then fortnightly from Jan 2028, weekly from March, twice a week in May) | Implementation intentions, spacing effect, goal-gradient | A mock with a date gets sat; a vague "do more mocks" does not. Frequency rises as the exam nears, when practice under exam conditions matters most. |
| A diagnostic on Sun 13 Dec 2026, the day before Round 1, labelled "a low score is expected" | Fresh-start effect, pretesting, expectation setting | A baseline before learning shows growth later. Saying the score will be low takes the sting out of it. |
| Live dry runs: the real CSE 2027 Prelims on 23 May 2027 and GS I on its Mains day; a dress rehearsal one week before Prelims 2028 | Encoding specificity, stress inoculation | Practising at the real hours, on the real day, with the real paper makes the exam day feel like a repeat rather than a first. |
| Optional test phase (Oct to Dec 2027, three papers each) ending in the lock-in on 25 Jan 2028 | Precommitment, evidence over mood | The Optional choice rests on scores gathered on fixed dates. |
| Hall check: four taps (phone away, pen and rough sheet, water, real start time) before the hall opens; last mock's chosen fixes shown on top | Pre-performance routine, commitment and consistency | The same short ritual every time lowers arousal and makes starting automatic. Seeing your own promise just before the paper makes it likely to be kept. |
| 15-second sealed booklet, then a clock that cannot pause; bells at 30 and 10 minutes left; leaving the screen is counted | Desirable difficulty, context-dependent memory | Exam stress is rehearsed, not avoided. The bells match the hall, so they cue action (shade your sheet), not panic. |
| Separate booklet and OMR sheet; bubbles cannot be erased and two bubbles count as wrong | Transfer-appropriate processing, error salience | The real exam is marked on the sheet, not the booklet. Practising the transfer step makes its slips visible in mocks, where they cost nothing. |
| Score scaled to 200 and placed among seven years of real cutoffs (2019 to 2025), with "clears 4 of 7" | Reference points, anchoring | A raw score means little; distance from the real line is what matters. Seven cutoffs show the line moves, so the target is the highest one plus a margin. |
| Rank as a band (e.g. 8,500 to 28,000), with "how this is estimated" one tap away | Honest uncertainty, avoiding false precision | A single rank from one mock would be false precision and swings mood. A band read 8 marks either side is truthful and narrows as scores steady. The model is labelled an estimate, calibrated only to known qualifier counts. |
| "The same answers, played three ways": as shaded, if transferred perfectly, without blind guesses | Counterfactual feedback, loss framing | Shows exactly how many marks the habit cost, which motivates fixing it more than a generic tip. |
| Guessing table reused from the quiz screen (Sure, 50:50, Guess) | Metacognition, calibration | Learning when your 50:50 guesses pay is the core Prelims skill. |
| Pace chart: questions ticked over time against exam pace, with shading moments | Visible feedback, two-round strategy | A slow first half and last-minute shading are both visible at a glance. |
| Misses go to revision cards; pick at most three fixes for the next mock | Hypercorrection, implementation intentions, choice limit | Mistakes become tomorrow's cards. Three fixes at most, because a long list gets none done. |
| Mains: question paper with a time budget per question (7 min per 10-marker, 11 per 15-marker), writing on paper, photos sent for AI marking | Chunking, goal-gradient, generation effect | Three hours split into twenty budgets. Writing by hand matches the real booklet. |
| Mains result: seven papers against the cutoff pace line, Telugu and English papers as qualifying ticks, the weakest paper answer by answer on five checks | Goal clarity, specific feedback | Shows which paper and which habit (often examples and data) to lift first. |

Still no red: wrong answers and slips are amber. Cutoffs and rank curves live in two constants (`CUT`, `RANK_PRE`, `RANK_MAINS`); update `CUT` each year when UPSC publishes the new marks.
