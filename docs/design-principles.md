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

## Screen 4: Current affairs feed

Prototype: `prototype/screens/current-affairs.html`, with five real stories from 4–8 Dec 2026 and a month compilation (November 2026, December so far). Opened from the hub's News tile or its 14:00 News block. It shares `hub-ca-<date>` (read and carded story ids a1–a5) and `hub-deck` with the hub, so the hub's News counter and revision deck stay in step.

News is treated as a lens on the syllabus, not a stream. Each story is closed in four short parts: facts, the static idea, a card, a Mains angle.

| Element | Principle | Reasoning |
| --- | --- | --- |
| Five stories a day, a 5/5 end card and "Back to the plan" | Stopping cues, unit bias, protecting attention | A bounded unit feels complete when finished. No infinite scroll, no "load more". The end state sends you back to study. |
| Constellation: stories on top, papers below, lines between | Picture superiority, elaboration | You see at a glance that today's news touches Prelims four times and GS II three times. Tapping a paper dims the rest (selective attention). |
| "Today's theme" badge when a story links to the day's anchor | Encoding specificity, transfer | The story becomes the current example in today's 150-word answer, so news and the anchor are learned together. |
| Facts as big figures with one line each | Cognitive load, chunking | Three to five numbers carry the story. Figures are what Prelims tests and what lifts a Mains answer. |
| "The static idea behind it", topic IDs and anchor chips | Schema building, spiral curriculum | UPSC asks the fixed concept through the news hook. Each topic ID opens the syllabus map; each anchor stores the story as a Ring 4 (Mastery) example. |
| Make a card: front given, back written by you, then Check | Generation effect, spacing | Writing the answer yourself beats saving one. It enters tomorrow's revision. |
| Mains angle: pick the dimensions first, then reveal | Pretesting effect, metacognition | Choosing angles before seeing them shows what you would have missed. Matches turn green, missed angles show dashed amber. Still no red. |
| Month view grouped by paper with bars and a self-test | Chunking, testing effect | A month of news in three groups is easy to revise. Missed test questions go straight into the deck (hypercorrection). |
| "Themes this month fed", top six only | Visible progress, cognitive load | Shows which anchors gained fresh examples without a long list. |

Sample content is real news with sources named on each story. In the app, stories would come from a daily curated source (PIB, The Hindu, Indian Express) and be tagged to topic IDs and anchors from `syllabus/syllabus-map.json`.
