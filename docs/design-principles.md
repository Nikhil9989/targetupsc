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

## Visual system (app, cleaned up 2026-12-10)

The idea is the answer script. UPSC is decided in ink on ruled paper, so the app looks like a well-kept one: white paper, blue-black ink, hairline rules that carry the structure, one chakra-blue cover per screen, and saffron only on the next stroke of the pen. Tokens live in `app/src/theme/tokens.ts`; the shared pieces in `app/src/components/ui.tsx`.

| Token | Value | Use |
| --- | --- | --- |
| Paper | #ffffff | Ground |
| Ink | #171b3d | Text. A blue-black, like answer-script ink, not a tinted grey-black |
| Chakra blue | #1b2a8c | The one cover per screen, primary buttons, links |
| Saffron | #ff8a1f | The single next action, exam days |
| Done green | #1f9d6b | Finished |
| Amber | #b26b00 | Mistakes (never red) |
| Soft | #f4f5fa | Tiles |

Type: Archivo for headings and numerals, Source Sans 3 for text. One scale on a 16 px base, about a minor third apart: label 13, small 15, body 16 (line 24), h3 17, h2 20, h1 28, numbers 24, hero 64. Numerals are heavy and tabular so counts don't jitter.

| Rule | Why |
| --- | --- |
| Spend boldness in one place: the big numbers (days to Prelims, due counts, the countdown) and the day orbit. Everything around them stays quiet | Visual hierarchy, one dominant element per screen |
| Surfaces follow hierarchy: one filled cover (radius 18), soft tiles with no outline (radius 12), and plain ruled rows for lists and navigation. Pill shapes only for actions and chips | Fewer boxes and lines means less to parse (cognitive load) |
| Labels in sentence case, never tracked-out capitals; no label above a heading unless it says something the heading doesn't | Capitals read as shouting and slow reading |
| Meta lines read as a sentence ("GS III, 150 words, 10 marks"), not strings joined with dots. Counts in chips go in brackets: "2020 (3)" | Plain language |
| No arrows or glyphs inside button text; a button says what happens ("Start", "Next paper") | Clear calls to action |
| Numbers only where the content is a real sequence (Learn's six steps, the four rings) | Structure is information |
| No new ambient motion. Motion only answers a tap | Attention is the scarce resource |

## Today and Learn, led by the book (2026-12-22)

Nikhil (2026-12-22): Today still opened on a dated theme (the monsoon, then pollution) after the study plan had moved to the book; make home follow the book, keep current affairs, make the layout more readable and cut only unnecessary words. Logic: `app/src/core/book-plan.ts`. This replaces the theme web, tomorrow, coverage bars and first-week fold described under Screen 2 below; the ring stays.

| Rule | Principle | Reasoning |
| --- | --- | --- |
| The next unit is the one cover on Today, Learn and the book page, with one saffron button naming the step it opens | One focal point, implementation intention | "What do I do now?" has the same answer everywhere. |
| The unit changes when it is finished, never because a date passed. A half-done unit stays on top | Zeigarnik, autonomy | A missed day leaves you where you were, not behind. |
| Four bars for the unit's four steps | Goal-gradient | The end of the unit is always in sight. |
| Order on Today: study, the block that is on, three counts (cards, quiz, news), then commitments. Details open in sheets, see below | Visual hierarchy | Learning first; settings-like rows last. |
| Up to three unread headlines, then the sources | Stopping cues | The news is a short list with an end. |
| The evening quiz uses questions from units you have started, never an unread one | Testing effect | It tests what was read. |
| No "Why it looks like this" on screens; the notes are in [screen-reasons.md](screen-reasons.md). Reference facts on a unit sit behind "About this unit" | Cognitive load | The app holds the study text; background goes to the docs and the website. |
| Small text is 15 px, up from 14 | Legibility | Hints were the hardest thing to read on the phone. |

Themes are not deleted: "One theme across papers" is a row in Learn, Sundays stay the gap sweep, and themes lead the day again once every unit is finished.

## On-demand sheets (2026-12-23)

Nikhil (2026-12-23): don't show everything on the screen; open details on demand so the main screen stays clean and there is no information overload. Built on Today, Learn, Countdown, Progress and the top of a unit. The shared piece is `Sheet` in `app/src/components/ui.tsx`: a panel from the bottom, closed by the ✕, a tap outside, a pull down or Android's back.

| Rule | Principle | Reasoning |
| --- | --- | --- |
| The screen keeps the one next action and the counts that change what you do now. Lists, settings and reference open as sheets | Cognitive load, Hick's law | Today went from 22 things to tap to 9, and fits one phone screen without scrolling. |
| A closed row says its own state ("0 of 11 units", "Not set today"), and anything due is named on the row in amber | Out of sight, out of mind; Zeigarnik | Hiding something must never mean forgetting it. |
| Study text never goes into a sheet | Reading flow, split attention | A lesson is the main screen's job. A panel over it breaks the thread and shortens the page. |
| One sheet at a time; a link inside it closes it first (`useSheetClose`) | Orientation | Back always lands on a clean screen, never on a stack of panels. |
| Sheets, not centred dialogs. A dialog is only for a choice that can't be undone | Reach, interruption cost | The bottom of a phone is where the thumb is, and a dialog reads as a warning. |
| "Make it a light day" stays on Today | Self-compassion | On a bad day one extra step is too many. |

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

Visual system: see "Visual system" above. White ground in light mode, deep navy (#0b1024) in dark mode.

## Screen 3: Learn a theme (core learning module)

Prototype: `prototype/screens/learn-anchor.html`, with sample content for anchor A01, the monsoon. Opened from the hub's theme block (Start) or the Learn tab.

This is where the day's anchor theme is actually studied. It walks one theme through six steps, one step on screen at a time: **Ask, Papers, NCERT, Explain, Depth, Close**. A small syllabus map at the top lights up each topic as it is touched.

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
| **Explain step (signature feature):** after NCERT, explain three concepts (how it works, rain to prices, rain as data) to "a Class 10 student", with no notes | Feynman technique, self-explanation effect, protégé effect | Reading feels like understanding; explaining shows whether it is. The Class 10 frame matches Ring 1's "done when you can explain it to a Class 10 student". Each paper card that has a concept links straight to it. |
| Understanding ring: three arcs for accuracy, completeness and links to other papers, total out of 15; the last try shows as a faint arc behind | Visible feedback, goal-gradient, growth framing | Three short scores say *what kind* of gap it is. The ghost arc from the last try makes improvement visible on the second attempt, so a retry feels like progress, not failure. |
| Your words, marked: key ideas you used highlighted green, misconceptions amber | Feedback specificity, error correction (hypercorrection) | Feedback on your own sentences is clearer than a generic list. Misconceptions get a "Fix this" line with the correct idea. Still no red. |
| "Ravi, Class 10, asks…": a student's follow-up question on the first missing idea | Curiosity, protégé effect | A question from someone you're teaching pulls the gap into view and invites a re-explanation, where a red cross would discourage. |
| Re-explain the gaps; make gap cards; model explanation only after a try | Retrieval practice, generation effect, spacing | Second tries close gaps while they're fresh. Missing ideas become revision cards in the shared deck. The model explanation stays hidden until you've produced your own, so it can't replace the effort. |
| Close: explain the whole theme just before the timed answer | Rehearsal, transfer | Saying the argument once in plain words warms up the answer. The Mains answer section itself is unchanged; it only has a link back to the explanation. |

The check in the prototype is a mock: keyword and misconception patterns per concept. In the app, Claude grades the explanation against the same rubric (key ideas, misconceptions, links) and writes the student's follow-up question.

| Depth slot: one topic, a 90-minute ring timer, three 30-minute checkpoints | Deep work, attention residue, goal-gradient | One dense topic (here the depth-flagged GS1.GEO.04) with no switching. Checkpoints split the 90 minutes into sub-goals. |
| "Park a stray thought" | Zeigarnik offload | An unfinished task keeps pulling at attention. Writing it down releases it without leaving the screen. |
| Close: mind map, pick 5 cards, explain the whole theme, timed 150-word answer | Generation effect, testing effect | Producing beats finishing the reading. The map is drawn on paper first, then each branch is checked by tapping. Cards are picked by the aspirant from eight suggestions, then join the revision deck. |
| Answer with a 7-minute timer, word counter and four self-check ticks | Desirable difficulty, metacognition | Timed writing mirrors Mains. A short rubric (intro, two or more papers, one number or example, way forward) teaches what a good answer contains. |
| Closing: the squares turn green and tomorrow's question appears | Peak-end rule, Zeigarnik | Ending on a visible win makes the session remembered well; an open question for tomorrow pulls you back. |
| Ring pill (Ring 1 · Foundation) opens the four rings | Spiral curriculum (Bruner) | Each theme comes round four times, deeper each time. |

Still no red: missed answers are amber with an explanation. The NCERT list follows the NCERT track (anchors[].ncert_all, with the ncert_daily chapters marked "reread this morning" so the hub and this screen agree).

## Reading screens: Learn, lectures, the Optional (2026-12-10)

Study screens are read for hours on a phone, so they get their own rules on top of the visual system. Components in `app/src/components/lesson-visuals.tsx`. Before and after at 390 px: `docs/screenshots/learn-readable/`.

| Rule | Principle | Reasoning |
| --- | --- | --- |
| Lesson text one step up: `read` 17 px on a 28 px line (1.65); hints `note` 15 on 22 in the muted ink (6:1 contrast on white) | Legibility, cognitive load | 14 px grey hints and 16 px body tire the eye over a 4 to 5 hour block. A taller line stops paragraphs reading as walls. |
| Points as hanging-indent bullets with a coloured dot, gaps between points; no run-on paragraphs | Chunking, Gestalt proximity | Wrapped lines sit under the text, not the dot, so each point reads as one unit. |
| The opening chain drawn as a flow: icon nodes joined by arrows, your guess ringed in amber | Dual coding, schema building | Each link cues the next; five separate boxes did not show cause and effect. |
| Papers as a web: the theme in the centre, one circle per paper, spoke thickness = topics, done papers green, stretch dashed | Advance organiser, picture superiority | The whole shape first, then one paper's notes, joined to its circle by the same colour rail. |
| Data as paired bars (actual filled, normal outlined); the % gap shows only after you pick | Graphical perception, retrieval first | Lengths are compared faster than digits; printing the gap first would give away the CSAT answer. |
| Mind map as a radial picture plus an outline tree. Any node at any depth can hold points (Nikhil, 2026-12-10), opened with + / −, "Open all" for revision; dots on the picture show how much sits under a branch | Dual coding, progressive disclosure | The picture gives the shape at a glance; the tree holds the detail without crowding the first screen. |
| Lecture notes: summary at reading size, key ideas as bullets, terms as a two-column glossary | Chunking, scanning | You scan for the term on the left and read the meaning on the right. |
| Optional reading as a numbered ladder (basics, standard book, recall) | Goal-gradient, implementation intentions | A real sequence, so it is numbered, and the next rung is always obvious. |
| No italics for long text; text inputs at 17 px | Legibility | Italic slows reading; what you type should be as easy to reread as what you read. |

Mind map data (`MapNode` in `app/src/content/lessons.ts`): `{ k, a?, pts?, kids? }`, nested. Old flat `{ k, a }` maps still work. The server's lesson writer asks for branch points and 2 to 4 sub-ideas with their own points; maps built from the syllabus go paper, then topic, with a topic's sub-parts as that node's points.

## Book pages: the website and the unit screen (2026-12-21)

Nikhil, looking at the Economy book on the website: "UI is the problem, let's fix it to make it more readable", then "revise the layout, better spacing, layout and everything." Before and after: `docs/screenshots/book-readable/`.

Layout. Contents sit on the left edge (a drawer behind the menu button below 1100 px), the page is centred in the rest. Reading text is held to about 68 characters a line (720 px); a wide screen (1360 px and up) spends its extra width on a rail beside the text, never on longer lines.

| Rule | Principle | Reasoning |
| --- | --- | --- |
| Unit page opens with one blue cover: where it sits in the book, the title, and a saffron bar of parts done | One focal point, endowed progress | You see what this is and how far you are before anything else. |
| The four groups as a step bar (numbered circles on one line, filled green when done, the current one blue, "2 of 3" under each), sticky under the top bar | Goal-gradient, orientation | The end is always in sight; a tab strip did not say these are steps in order. |
| Each part: "Part 2 of 4", the heading, its hint, the text, then "Got it" with what it means ("when you could explain this part to someone") | Chunking, metacognition | The count tells you how much is left; the button asks for a judgement, not a click. |
| End of a step: a soft block saying what comes next and one saffron button; the last step offers the next unit | Implementation intention, one next action | No dead end at the bottom of a long page. |
| Wide screens: a rail listing the parts in this step (the one you are reading marked, done ones ticked) and the unit's facts | Orientation, cognitive load | Where you are and what is left without scrolling; facts out of the reading line. Narrower screens get the facts in a closed "About this unit" row. |
| Side contents as a quiet map: stages as small headings, chapters as rows, units only under the chapter you are in; only the unit you are on is coloured | Cognitive load, single focal point | Fifty bold blue links competed with the lesson for attention. |
| Book page: title on the left and "Continue" / "Start here" on the right; three numbers; the three passes as three tiles side by side; the stages as one numbered path down the page with chapters under each | Advance organiser, spiral curriculum | The whole plan reads as a shape first, then the detail opens chapter by chapter. |
| Desktop text 18 on a 30 line, phone 17 on 28; hints 15 on 22; 16 px between paragraphs, 10 px between list points | Legibility, Gestalt proximity | A desk screen sits further away than a phone; things that belong together sit close. |
| Sentence-case labels, no tracked capitals; meta as sentences | Visual system | Capitals read as shouting and slow reading. |
| Dark mode text a touch softer (#e4e7f4) and dark colour-scheme, so scrollbars and inputs are dark too | Glare | Near-white on near-black blooms over long reading; the white scrollbar was a bright stripe. |

## Teacher adds: the teacher's layer in Learn (2026-12-10)

Nikhil (2026-12-10): content from notes, lectures and other sources should be refined and extended with recent, accurate
and historical data, like a teacher guiding the student further. His example: carrots give vitamin A, and beta-carotene
is absorbed better when the carrot is cooked and eaten with fat. Studio researches each theme on the web and syncs a
teacher's layer (`contracts/teachmebetter/upsc-enrich-pack.schema.json`, kv `tmb-enrich`, reader `app/src/content/enrich.ts`,
component `app/src/components/teacher-adds.tsx`). It shows under each paper in Learn → Papers, on every topic page,
and its cards join Close → Pick five cards. Screens: `docs/screenshots/teacher-adds/`.

| Rule | Principle | Reasoning |
| --- | --- | --- |
| Your notes are never changed; a point that builds on them quotes the claim first ("Your notes say"), then "And actually" | Prediction error, hypercorrection effect | Seeing the gap between what you had and what is true makes the correction stick, most of all for things you were sure of. |
| One line per point on the page, the detail in a sheet | Progressive disclosure, chunking | The paper's notes stay the main read; the teacher's points sit beneath without crowding them. |
| Kind as a label: Correction, And actually, Latest data, How it evolved, Connects to, Could be asked; corrections first and in amber | Signalling, the design system's amber for mistakes | You see at a glance what kind of help a point is, and what to fix first. |
| Every point names its source and how long ago it was researched; figures carry "as of" | Source credibility, exam safety | A number without a source or a year is not safe to write in Mains. |
| Points Studio could not back are only counted ("could not be checked"), opened apart with a warning, and never become cards | Trust calibration | An unchecked claim should never enter long-term memory as a fact. |
| "Add to revision" on each point, and teacher cards marked in Close | Retrieval practice, autonomy | You choose what is worth remembering; the source label stays on the card. |

## Screen: Revision deck

Prototype: `prototype/screens/revision-deck.html`, with a 34-card sample deck and 30 days of sample history. Opened from the hub's Revise counter or the Practice tab. It reads and writes the same `hub-deck` store as the hub and the Learn screen, so a card made anywhere shows up here.

Cards come from four sources, each with its own colour and shape: **Theme** (cards picked when closing an anchor), **NCERT** (fact cards from the morning reread), **Quiz miss** (wrong answers) and **News** (saved stories).

| Element | Principle | Reasoning |
| --- | --- | --- |
| One big "due today" number inside a ring that fills as cards are done | Goal-gradient, endowed progress | A single finite target is easy to start, and the ring shows the end getting closer. Cards already done today count towards the ring. |
| "About N minutes" and a bar of where today's cards came from | Task framing, certainty | A time estimate makes the work look bounded. The source bar shows at a glance whether today is mostly NCERT facts or quiz slips. |
| "Start all" and "Just 10" (only when more than 12 are due) | Hick's law, foot in the door, Zeigarnik | Two choices, never more. On a heavy day a small start beats skipping, and stopping halfway leaves a pull to finish. |
| Recall first, then "Show answer" | Testing effect | Retrieving an answer strengthens memory far more than reading it again. |
| Three ratings, each showing when the card comes back | Metacognition, informed choice, consistency with the hub | Seeing that "Easy" means "in 3 weeks" keeps ratings honest. Three buttons match the hub; four would add a choice without much gain (Hick's law). |
| FSRS scheduling: each card has a memory strength and a difficulty, and returns when its recall chance falls to 90% | Spacing effect, forgetting curve, desirable difficulty | Each card returns just before it would be forgotten. Remembering a card you were close to forgetting grows the gap most. Hard cards come back often; easy ones get out of the way. The card back shows today's recall chance. |
| A missed card comes back three cards later in the same session | Retrieval practice, hypercorrection | Fixing a miss while the answer is fresh, then testing it again, locks the correction in. |
| Queue mixed so two cards from the same paper rarely sit together | Interleaving | Switching between GS, PSIR and Statistics feels harder but improves discrimination and long-term recall. |
| Filters by paper and source, each chip showing its count; empty chips greyed | Autonomy, recognition over recall | The aspirant can clear only PSIR before the PSIR slot, or only quiz misses. Counts show the size of each slice before tapping. |
| At most 10 new cards a day | Cognitive load, workload smoothing | Every new card creates future reviews. A cap keeps tomorrow's load steady instead of letting it snowball. |
| Deck health: % remembered (aim 85–90%), cards held 3+ weeks, stubborn, overdue | Feedback, calibrated goals | Retention tells whether intervals are right: much lower means too many new cards, near 100% means the deck is too easy. |
| Next 14 days as a bar chart, today in saffron | Planning fallacy, predictability | Seeing the coming load stops surprises and shows the effect of adding cards. |
| How well cards are held: New, Relearning, Under 3 weeks, 3 weeks+ | Visible progress | The green "3 weeks+" share grows over months, a slow but honest sign that knowledge is sticking. |
| Stubborn cards (missed 4+ times) in amber, with Rewrite | Generation effect, error framing | A card that keeps failing is usually badly written. Rewriting it in your own words, one fact per card, fixes it. Amber, never red. |
| Explain and Ask AI inside the card (2026-12-25), under the ratings so those never move; closed until tapped | Cognitive load, split attention, low friction | Leaving the card to look something up ends the session. The question, the answer and the reason stay together. |
| Before the answer shows, only Ask AI, and it may only hint | Testing effect, generation effect | Being told the answer skips the recall that builds the memory. A hint keeps the effort. |
| "From your unit" shows at once, Claude's words join below, each labelled | Trust calibration, no waiting | Checked lines and an AI explanation are different kinds of evidence. The first also works with the PC off. |
| Closed again whenever a card comes back | Testing effect | An open explanation would give the next recall away. |
| Picture cards (2026-12-25): a map, a monument drawing, a unit's tree, a board or your own photo, with one part missing until "Show answer" | Dual coding, retrieval practice | Maps, monuments and diagrams are remembered as pictures, so they are recalled as pictures. |
| The answer appears in the same spot of the same picture, green, with ? before and a tick after | Spatial contiguity, accessibility | The eye never matches a list to a drawing, and colour is not the only cue. |
| On a photo every cover stays on until the answer | Cue control | The other labels would give the asked one away. |
| A pin on the map is optional; the distance shows with the answer | Generation effect, low friction | Placing it yourself is stronger; on a tired day, picturing it still counts. |
| Photos are covered by hand, never automatically | Generation effect | Deciding what to hide is already studying it. |
| The picture is seen whole and labelled before its cards are added, and unseen cards can be taken out again | Autonomy, cognitive load | You test what you have studied, and a wrong tap costs nothing. |
| End screen: tick, cards revised, first-try %, due tomorrow | Peak-end rule | Ending on a clear win makes the habit remembered well, and tomorrow's number sets up the next session. |
| Each source has a shape as well as a colour | Accessibility | Colour is never the only cue. |

Still no red: slips and stubborn cards use amber. Ratings: Again = FSRS 1 (lapse, back today), Good = 3, Easy = 4 (FSRS-6 default weights, whole days, longest gap 540 days). A new card rated Good comes back in 2 days, then about 11 days, 7 weeks, 5 months; Easy starts at 8 days. One scheduler (`prototype/shared/fsrs.js`) is copied into every screen that rates cards (hub, light day, revision deck); `scripts/sync_fsrs.py --check` and `node scripts/test_fsrs.mjs` run in CI. Old SM-2 cards convert on first load: stability = their interval, difficulty from their ease (the conversion Anki uses).

## Screen: Quiz and PYQ practice

Prototype: `prototype/screens/quiz-practice.html`. Opened from the hub's Quiz tile and Practice tab.

Prelims is a marking game as much as a knowledge test: +2 for a right GS answer, a third of that off for a wrong one (CSAT: +2.5 and −0.83, qualifying at 33%). This screen practises both: the facts, and the judgement of when to answer.

| Element | Principle | Reasoning |
| --- | --- | --- |
| One recommended set on top (today's theme), three other ways in below: Topic, Past papers, Mock | Default effect, Hick's law | The app picks the set that matches today's anchor, so starting costs no decision. The other modes stay one tap away, three choices only. |
| Learn mode (theme, topic) shows the answer after each question; exam mode (past papers, mock) only at the end | Immediate feedback for learning, transfer-appropriate processing | Right after an attempt is when correction sticks best. Mocks copy exam conditions so the skill carries over to the hall. |
| Every question tagged with syllabus topic IDs, real PYQs labelled by year, app items labelled "Practice" | Certainty, schema building | The aspirant always knows what a question tests and where it came from. Results feed back to the same IDs as the syllabus map. |
| Strike-out (✕) on every option | Offloading working memory, active elimination | Crossing out what you can disprove frees memory for what is left, exactly as aspirants do on the paper. It also records how options were cut. |
| "How sure?" after each answer: Sure, 50:50, Guess (set to 50:50 automatically after two cuts) | Metacognition, calibration | Knowing what you know is a separate skill from knowing. One tap, prefilled, so it adds almost no effort. |
| "Guess only when it pays" card on the home screen, with the expected-value table one tap away | Decision under risk, framing | A blind guess is worth 0 on average; cutting two makes it worth +0.67. Shown as dots being crossed out, not formulas. |
| Result: net marks first, "Negatives cost" chip beside it | Loss aversion, salience | Seeing the marks thrown away makes the cost of careless answers concrete. |
| Guessing table (net marks by confidence) with a one-line verdict | Feedback specificity | Tells the aspirant which kind of answering helped and which hurt, not just a total. |
| Elimination accuracy: share of cuts that removed a wrong option, with the questions where the right answer was cut | Calibration, error awareness | 50:50 guessing pays only if cuts are reliable. This shows whether they are. |
| Topic bars sorted weakest first | Attention to gaps, Zeigarnik | The weak IDs are the first thing read and the next things studied. |
| Time per question against exam pace (72 s GS, 90 s CSAT) | Pacing, implementation intentions | Shows which questions ate time, with the rule for the hall: mark it and come back. |
| Wrong, blank and right-but-guessed answers sent straight to revision cards (shared hub deck), no tap needed | Hypercorrection, testing effect, removing friction | Corrected errors are remembered well, and a lucky guess is not knowledge. Automatic sending means no miss is lost. |
| Timer turns saffron in the last 15% (or 5 minutes) of a mock, never red | Yerkes–Dodson | Enough urgency to speed up, not enough to panic. Misses stay amber. |
| Leaving a set saves nothing; "Retry these" replays only the misses | Low cost of quitting, spaced retrieval | A half set does not count against you; a short retry of only the misses is an easy next step. |

Sample bank: 14 real UPSC Prelims GS questions (2013, 2014, 2015, 2017, 2020), answers checked against published keys, plus one GS and eight CSAT practice items written for the app. CSAT PYQs and the full 2013–2026 bank are still to be tagged.

## Screen: Progress and Sunday review

Prototype: `prototype/screens/progress-review.html`, opened from the Progress tab. Sample data: Sunday 7 Feb 2027, week 8 of anchor Round 1. Coverage comes from the real syllabus map (anchors A01 to A44 studied, plus depth, drill and earlier sweep topics); scores are made up for the preview.

It does two jobs: show where the aspirant stands, and run a short weekly ritual every Sunday. The screen is one column in four steps, **Look, Sweep, Reflect, Commit**, with a sticky step bar that ticks off as each is done.

| Element | Principle | Reasoning |
| --- | --- | --- |
| Four steps, "about 10 min", a step bar that ticks | Chunking, goal-gradient, ostrich effect | People avoid looking at progress in a bad week. A short, bounded ritual with visible steps is easier to start and finish. |
| Concentric rings, Foundation innermost; one big number (% of 314 topics reached at Ring 1) | Spiral curriculum (Bruner), endowed progress, visual hierarchy | The same picture as the learning model. One dominant figure; the outer rings show what's still ahead and how many papers have passed the 70% gate into Core. |
| Three tiles: days studied (dots for each day), themes this week, cards recalled | Self-monitoring, cognitive load | The week in three numbers before any chart. |
| Pace as a road from Dec 2026 to Prelims 21 May 2028 with "You" and a dashed "plan" mark | Goal-gradient, certainty | The four rounds, Optional mocks (Oct to Dec 2027), the lock-in (25 Jan 2028) and Prelims on one line. |
| "3 themes behind" in amber, with the projected date at the actual pace and a concrete fix | Planning fallacy, Yerkes–Dodson, implementation intentions | The projection uses the real rate, not the plan. Behind is never red; it always comes with a way to catch up. |
| Coverage bars by paper, grouped (Prelims, GS Mains and Essay, Optionals, Qualifying), this week in saffron, "Core open" or "N to Core" | Chunking, visible progress, goal-gradient | Thirteen papers in four named groups. The saffron slice is this week's gain. "N to Core" turns a percentage into a small, countable target. Tap opens the untouched topics. |
| Quiz and answer trends, labelled "vs 4-week average" | Self-referenced feedback, mastery orientation | Only your own past is the yardstick. Ranking against others breeds anxiety and performance goals. |
| Revision retention with an 85–90% band | Illusion of competence, desirable difficulty | Recall measured at the due date, not felt. Below the band means intervals are too long; above 95% means cards are too easy. Stubborn cards (4+ lapses, as in the revision deck) are flagged to be rewritten. |
| Study days per week as bars with a goal line at 6, never a streak | Abstinence-violation effect, fresh-start effect | A broken streak tempts quitting. A weekly count lets one bad week (here Sankranti) stay one bad week. |
| PSIR vs Statistics: coverage, hours, and a toggle for quiz, answers and interest | Decision hygiene, precommitment | The January 2028 choice rests on months of evidence, including how much you enjoyed each, rated every Sunday. Labelled "evidence so far": the call is made on Oct to Dec 2027 mocks. |
| Gap sweep: six topics, tick each, bar fills | Zeigarnik effect, closure | A finite list of gaps from the least-covered papers. Closing each one releases the open loop. |
| Reflect: one win, obstacle chips, interest 1–5 for each Optional | Reflection improves performance, low friction | Starting with a win builds self-efficacy. Chips instead of typing keep it under a minute. Interest ratings feed the Optional chart straight away. |
| Commit: study days, one focus out of three suggestions, an if-then plan prefilled from the obstacle | Implementation intentions (Gollwitzer), Hick's law, commitment devices | Monday has nothing left to decide. Three focus choices, each drawn from the week's data. The if-then plan names the obstacle you chose. |
| Signed card: "Week 8 closed. Week 9 starts Monday, fresh." | Peak-end rule, fresh-start effect | The review ends on a clear, positive moment. The commitment is saved (`review-commit` in localStorage) for the Today hub to show each morning. |

Still no red: behind and misses are amber. Optional colours stay violet (PSIR) and teal (Statistics).

## Revision rounds (end-of-day quiz to yearly round)

App: `app/src/app/round.tsx`, logic in `app/src/core/rounds.ts`. Opened from the Today hub's evening Quiz block and quiz counter, and from Practice.

Four rounds widen like the syllabus rings: **daily** (the end-of-day quiz), **monthly** (due on the month's last day), **quarterly** (last three days of a quarter) and **yearly** (last week of December). A closed window's round stays due for a few grace days if it was missed, but only if something was studied in it. Each round covers what was studied in its window: topics reached (`syl-cov`), themes closed, questions answered, and cards made (cards now carry a `born` day), news cards included.

| Element | Principle | Reasoning |
| --- | --- | --- |
| One round on top: the widest one due, else tonight's | Default effect, Hick's law | On the 31st the monthly round is the pick; on other days the evening quiz. Nothing to decide. |
| The ladder: Daily, Monthly, Quarterly, Yearly, indented like rings | Spiral curriculum, spacing effect, cumulative review | Each fact is tested again as it starts to fade, at a wider and wider interval. A not-yet-due round can still be taken: it covers the window so far. |
| Three parts: Prelims MCQs (negative marking, strike-outs, confidence), card recall, a 3-minute Mains outline | Testing effect, generation effect | Recognition, recall and production are different strengths; each round trains all three. |
| Past misses drawn about four times as often as new questions | Error correction, hypercorrection | The questions you got wrong are the ones that come back. |
| Two repair questions from the weakest topics in each daily round | Interleaving | Weak spots get daily contact without a separate session. |
| Outline checked against key points, auto-ticked from your words, tap to correct | Feedback specificity, metacognition | Seeing exactly which point was missing teaches structure faster than a score. Anchor questions without key points use four generic checks (opening, dimensions, example, way forward). |
| Misses go back into the FSRS deck: wrong or lucky MCQs become cards, a missed recall card is rated Again, a missed outline point becomes an outline card | Spacing effect | Every round feeds the spacing that follows it, so repetition is built in rather than scheduled by hand. |
| Never empty | Friction removal | With little logged yet, earlier questions come round again and the evening quiz tops up with PYQs. With the Claude server set up, a short round is topped up with fresh questions on its own topics (`/v1/round`), kept for later monthly and yearly rounds. |

## Prelims and Mains review (where marks are lost)

App: `app/src/app/review.tsx`, logic in `app/src/core/gaps.ts`, plan changes in `app/src/core/mix.ts`. Opened from Progress (new "Where marks are lost" section), the rounds screen and round results. Every Prelims question answered anywhere (quiz, mock hall, rounds, drills) is now logged per question in `q-attempts` with topic, question type, result, confidence, options struck and seconds taken.

| Element | Principle | Reasoning |
| --- | --- | --- |
| One number: marks left on the table per 10 questions (Mains: average out of 10) | Loss aversion, visual hierarchy | A gap framed as marks you are leaving behind feels worth closing. |
| "Fix first": three gaps at most, biggest loss first, each with one-tap fixes (Drill, Teach me, Read, Write one) | Hick's law, implementation intentions | A review that ends in a list of thirty weaknesses ends in nothing. Each card says what to do next. |
| Gaps by topic, subject, question type (statement-based, "how many", match, direct, CSAT data, comprehension, reasoning, numeracy), skill (elimination, sure-but-wrong, blind guessing) and pace | Metacognition | Prelims is lost to technique as much as to facts. Mains gaps are by rubric row (opening, structure, examples, way forward, word limit and time), by answer type and by topic. |
| Compared with your own average (a black line on each bar); small samples marked "Early signal" and listed last | Self-referenced feedback, certainty | Never compared with other people; never a verdict on three answers. |
| Amber, never red | Yerkes–Dodson, growth framing | Same rule as everywhere else. |
| This week's plan leans in | Dynamic subject composition, fresh-start effect | Set each Monday from data before Monday, then fixed for the week. The weaker Optional gets up to 15 of the 150 daily Optional minutes; the depth slot repairs the weakest topics on Tuesday, Thursday and Saturday ("Repair: …" on Today); two repair questions join each evening round. Small, predictable steps, never a plan that shifts under you mid-week. |
| The top gap becomes a weekly focus option in the Sunday commit | Goal shielding, commitment | The review feeds the one thing you commit to next week. |

## Screen: First-run setup and Settings

Prototype: `prototype/screens/onboarding-settings.html` (`#first-run` or `#app-settings`; `#settings` is avoided because claude.ai reserves it). Answers are stored in `localStorage` as `upsc-profile`; the written reason shares `upsc-why` with the Countdown screen, so it's written once and shown there every day.

First run: Welcome, then seven one-question steps (Target, Pledge and reason, Optional, Paper A, Your day, Starting level, Reminders), then a summary. Every answer is prefilled with decisions already made (CSE 2028, PSIR + Statistics until 25 Jan 2028, Telugu, 8 hours a day), so most steps are one confirming tap.

| Element | Principle | Reasoning |
| --- | --- | --- |
| One question per screen, sticky button that names the answer ("Keep Telugu", "Aim for CSE 2028") | Cognitive load, default effect | One decision at a time. A good default plus a button that states it turns setup into confirming, not deciding. |
| Progress bar whose first segment is already green | Endowed progress, goal-gradient | A head start makes finishing more likely, and effort rises as the end comes into view. |
| Easy question first (target year), harder ones later (pledge, reason) | Foot-in-the-door | A small yes makes the next, larger one easier. |
| Hold-to-sign pledge, about one second | Commitment and consistency, effort justification | A small physical act makes the promise feel real, and people value what took effort. Signed once, it stays. |
| Pledge promises the daily work, not the rank | Process vs outcome goals | Effort is controllable; rank isn't. Process goals bring less performance anxiety, which fits "resolute, not anxious". |
| "Why I'm doing this", written to yourself on the night before Prelims, with starter phrases | Future-self continuity, blank-page friction | Picturing a concrete future self makes a far goal feel near. Starters remove the stall of an empty box. |
| Optionals: two cards, a decide-by date with a day count, the full list of 48 behind a search | Precommitment, Hick's law | A fixed date ends an open choice. Only the chosen two are on screen; the long list is one tap away. |
| Paper A as three figures: 300 marks, 75 to pass, 0 added to rank | Picture superiority, salience | The stakes in numbers: it can't help the rank but failing it voids the GS and Optional papers. |
| Hours and wake time as steppers, a live day ring, total study hours left and a lights-out time | Picture superiority, loss aversion, sleep and memory | The ring shows where the day goes. A total that runs down makes time feel spendable. Bedtime comes from 7½ hours of sleep, which consolidates memory. |
| Amber note above 12 hours or below 6 | Planning fallacy, burnout | People overestimate what they can sustain. Steady beats heroic over 17 months. No red. |
| Starting level: three choices per area (New, Some, Strong), shown as where each area starts | Hick's law, calibration | Three options are quick. Self-ratings are rough (Dunning–Kruger), so the first two weeks of quizzes correct them and a wrong guess costs nothing. |
| Reminders each tied to a moment (wake, 18:00, before lights out, Sunday), with "at most 3 a day" | Cue-based habits, alert fatigue | A reminder linked to a routine moment builds a habit. Few alerts get read. |
| Why-first, then the Android permission prompt; quiet hours from bedtime to wake | Permission priming | Explaining before the system dialog earns trust and more grants. |
| No "you missed a day" message, ever | Abstinence-violation effect | Guilt after a lapse often leads to giving up. Matches the hub's weekly count instead of streaks. |
| Summary screen with a green check and your reason quoted back | Peak-end rule | Setup ends on a clear win and the reason you came. |
| Settings in five groups (Goal, Subjects, Your day, Level, Reminders), each row showing its current value | Chunking, recognition over recall | You see what is set without opening anything. Each row opens the same editor as the first run, so there's one way to change a thing. |
| Big change asks twice ("Move plan to CSE 2029", then "Tap again to confirm"); small changes save at once with Undo | Intentional friction, reversibility | Friction only where a slip would move every date. Everything else is quick, and Undo removes the fear of tapping. |
| "Lock in one Optional" row with the days left | Precommitment, decision deadlines | The decision stays visible, but locking early is allowed. The other Optional's notes and cards stay for GS. |
| Clear setup answers keeps study progress and cards | Loss aversion | Resetting answers should never cost work done. |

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

## Screen 4: Write (answer writing and review)

Prototype: `prototype/screens/answer-writing.html`, the Practice tab. Sample questions cover GS 150 and 250 words, an Ethics case study, an Essay, PSIR, Statistics and Telugu Paper A. Three views on one page: **Home** (today's question, trend, leaks), **Write** (timer, paper or typed) and **Review** (rubric, one fix). The AI review is mocked: a real build sends the typed text or page photos to the AI marker with the same six-row rubric.

| Element | Principle | Reasoning |
| --- | --- | --- |
| Today's question taken from today's theme, with one Start button | Testing effect, transfer, Hick's law | Writing straight after learning tests what was just studied. The question matches the Learn screen's closing answer, so the two screens agree. No choosing before the first answer. |
| The directive word underlined, with "What does it want?" one tap away | Goal clarity, schema | Missing the directive (examine vs discuss vs how far) is the commonest way to lose marks. The meaning sits next to the question, not in a separate guide. |
| "Your fix" from the last review shown on top of the next question | Deliberate practice, implementation intentions | Feedback only changes behaviour if it is in front of you the next time you write. One fix at a time. |
| Paper and photo by default, typing as a quick draft; Statistics is paper only | Transfer-appropriate processing, encoding specificity | Mains is handwritten. Practising by hand trains the same speed, layout and diagrams used in the hall. |
| Clock ring that turns amber at one minute and keeps counting past zero | Loss aversion, pacing, Yerkes–Dodson | Time you can see draining is felt. Past zero it doesn't cut you off; it shows how far over you went, so pace is learned without panic. Still no red. |
| Pace shown as seconds per mark (7 min for 150 words, 11 for 250) | Anchoring, concrete goals | The exam's own pace, so the timer is a rule you can hold to. |
| Optional 1-minute plan with four slots (Intro, Body, Example, Way forward; Ethics and Statistics get their own) | Advance organiser, scaffolding | A skeleton written first keeps the answer structured under time pressure. Optional, so it never blocks starting. |
| Word bar with a green target band (±10%) and amber past it | Goal-gradient, feedback | You see when you're in range, and when you're padding. |
| Guess your mark before the review | Metacognition, calibration | In the exam you judge your own answers. The guess and the real mark are compared, and the gap is tracked on Home. |
| One big mark, then the toppers' band (about 4.5 to 5.5 of 10) | Reference points, anchoring | Mains marks are low. Without a reference, a strong 5/10 feels like failure. The band is labelled as approximate (certainty). |
| What worked first, then one fix, then six rubric rows | Feedback sandwich, cognitive load, deliberate practice | Strengths first keep you open to criticism; one fix is changeable; the six rows (directive, intro, body, examples, way forward, words and time) are there for detail, each with a "Try this" line. Ethics, Essay, PSIR, Statistics and Telugu use their own six rows in the same slots. |
| Missed points become revision cards (shared deck with the hub) | Hypercorrection, generation effect | A corrected miss is remembered better than an easy hit. |
| Trend chart with a 3-answer average line and per-paper filters | Goal-gradient, visible progress | A line climbing into the band shows improvement that single marks hide. Telugu shows the qualifying line (25%) instead, since Paper A only needs a pass. |
| "Where marks leak": six rows by the last eight answers, weakest named | Pattern detection, deliberate practice | A habit (weak conclusions, no data) shows up across answers, not in one. Tapping a row can make it your fix. |
| PSIR and Statistics averages side by side, with days to lock-in | Precommitment, decision deadlines | The Optional should be picked on scores. This screen produces those scores. |
| Seven answers a week, reset each Monday | Fresh-start effect, abstinence-violation effect | One answer per day (the theme's closing answer). A weekly count lets one missed day stay one missed day. |
| Telugu questions set in Noto Sans Telugu, with a Telugu-keyboard hint | Fluency, reduced friction | Paper A is practised in the script it is written in. |

History is kept in `localStorage` (`aw-hist`, `aw-focus`, `aw-mode`); missed-point cards go into the hub's `hub-deck`. Sample history is shown alongside for the prototype.

## Screen: Interview (Personality Test) prep

Prototype: `prototype/screens/interview-prep.html`, with sample data as of 9 Dec 2028 and a board on 14 Jan 2029. For the interview window, roughly Dec 2028 to Feb 2029 (275 of the final 2,025 marks).

Four steps, one on screen: **Form** (DAF builder), **Questions**, **Journal**, **Mock board**. The board itself is the picture: five seats around a curved table, each seat a ring showing how ready you are for that member's questions.

| Element | Principle | Reasoning |
| --- | --- | --- |
| Locked until the Mains result, with the dates and a countdown; preview with sample data | Goal shielding, certainty | A goal months away pulls effort from the one in front of you. Showing exactly when it opens removes worry about it. The form (DAF I) opens after the Prelims result, the rest after the Mains result (estimated dates, from docs/exam-cycle.md). |
| Five seats, each one area (You & your form, Home & Telugu, AI & science, Optional & world, Ethics & governance) with a readiness ring | Picture superiority, chunking | A board of five people is easier to prepare for than a list of 25 questions. The weakest seat stands out at a glance. Tapping a seat filters the bank to that member. |
| Each form line shows how many questions it creates; the bank fills in the blanks as you type | Salience, generation effect | The board reads the DAF before you walk in. Seeing the link turns paperwork into a map of what will be asked. Personal lines (name, hometown, college, hobbies) stay blanks until filled. |
| Three points per question, not a written answer | Retrieval practice, flexibility | Scripts sound rehearsed and break under a follow-up. Points you rebuild out loud stay natural. Each question shows its likely follow-up. |
| Ready, Shaky, Not yet; Shaky questions join the revision deck (`hub-deck`, `src: 'interview'`) | Metacognitive calibration, spacing | Honest self-ratings direct time to the gaps, and the deck brings shaky ones back the next day. |
| Optional switch (PSIR or Statistics) in the form | Relevance | Until the lock-in, both stay possible; the bank swaps the Optional's questions. |
| Opinion journal: the other side's best point first, then where you stand on a five-step scale, one line, one fact, and "what would change my mind" | Consider-the-opposite, intellectual humility | Steelmanning first cuts one-sided thinking, which is what "balance of judgement" tests. A record of how your view moved shows reasoned change, not flip-flopping. "Balanced" and "Not sure yet" are legitimate answers. |
| Mock board by voice (default) or text; weak seats ask first; follow-ups after a full answer | Transfer-appropriate processing, stress inoculation | Practise the way you are tested: spoken, to a panel, with probing. Familiar pressure is calmer pressure. A plain "I don't know, sir" button makes honesty an easy option. |
| Feedback on UPSC's own seven qualities, one strength first, then one fix | Self-efficacy, cognitive load | One change is something you can carry into the next mock. In the prototype the scores come from simple checks (length, both sides, a fact or example, honesty); the app will use AI evaluation. |
| Past mocks as a short list with an average | Visible progress | Improvement across mocks is what builds confidence before the real board. |

Still no red: low scores are saffron and amber. Data is stored in localStorage `pt-daf`, `pt-bank`, `pt-journal` and `pt-mocks`. The preview cannot use the microphone, so voice mode runs a speaking timer and takes a typed transcript.

## Topic page (one syllabus topic)

Prototype: `prototype/screens/topic-page.html`, with sample data for GS2.CON.03, Fundamental Rights, as it might look in April 2027 (Round 2). Opened from the syllabus map, the library, a theme's topic IDs or any card tagged with the topic. The page is one home for everything about one topic ID: where you stand, what to do next, what to read, what to practise and what you have made.

| Element | Principle | Reasoning |
| --- | --- | --- |
| Four concentric rings with the current ring's percentage in the centre, a 70% tick on the ring and a gate bar ("28% to open Ring 3") | Spiral curriculum, goal-gradient, endowed progress | Depth is seen at a glance and finished rings stay green. The gate shows how close the next ring is, and effort rises as the gap shrinks. |
| One saffron "next step" button, chosen by the app (the Ring 2 step that closes the gap fastest) | Decision fatigue, implementation intentions | The aspirant never has to work out what to do on this topic; the step comes with its size ("4 points to pass Core", "3 lines · 6 min"). |
| Three actions: Explain it, Quiz it, Outline | Hick's law, testing effect | Three ways to test the topic, each small and bounded. Explain it is first and outlined in blue because it is the app's core habit. |
| Explain it: a ring-level prompt, own words, AI check on four axes (accuracy, coverage, clarity, links) with what you got, what is missing and what to fix | Generation effect, illusion of competence, error correction | Rereading feels like knowing; explaining shows the gaps. Feedback names the gaps rather than giving only a score, and a wrong belief is flagged so it can be corrected (hypercorrection). Each gap can become a card in one tap. The prototype simulates the AI with a keyword rubric. |
| Explanation scores over time, coloured by ring, with a 70 pass line | Visible progress, growth framing | Scores dip when a new ring asks for more, then climb. Showing that pattern keeps a lower score from reading as failure. |
| "Where it connects": the topic in the centre with its anchor themes (done solid, next dashed) and linked topics coloured by paper | Schema building, elaboration, picture superiority | The topic is seen as part of a web across GS II, PSIR, GS IV and the Essay, not as an isolated chapter. Each dot opens that theme or topic. |
| Three tabs: Sources, Practice, Yours | Chunking, cognitive load | Everything is one tap away without one long page. The tab bar stays at the top while scrolling. |
| Sources grouped by ring: NCERT chapters (Ring 1), standard books (Ring 2), PYQs and PRS (later rings), judgments in the news (Ring 4) | Advance organiser, mastery gating | The aspirant sees what each depth needs; later sources are shown but marked "later" so they don't compete for attention now. |
| PYQ years drawn as a strip of 13 squares (Mains blue, Prelims amber), then the questions with your status | Salience, picture superiority | How often a topic is asked is read in one glance. "Not tried" questions offer a 3-line outline, the smallest useful step. |
| Your cards as solid / learning / due counts and a split bar | Spacing effect, finite tasks | Shows how much of the topic is already held in memory and how little is due today. |
| Yours: explanations, answers, notes and mind maps made on this topic | IKEA effect, endowment effect | Work you made yourself is valued more and is a reason to come back. Keeping it beside the topic makes it easy to revise from your own words. |
| Gaps and misses in amber, never red | Yerkes–Dodson, growth framing | Same rule as every other screen. |

## Light day (bad day mode)

Prototype: `prototype/screens/light-day.html`, with the hub's sample day (anchor A01, the monsoon). Opened from a "Low on energy?" switch on the Today hub.

On a low-energy day, one tap swaps the full plan for a 30-minute minimum. The day still counts as a study day, and the next morning returns to the normal plan. The aim is "never zero": in a two-year, single-attempt prep, the danger is not one weak day but the week of avoidance that follows it. The in-app name is **Light day**, not "bad day", so the label itself carries no judgement.

| Element | Principle | Reasoning |
| --- | --- | --- |
| One button to switch, one link to switch back | Fogg behaviour model, autonomy (self-determination theory) | When motivation is low, the action must get easier, not the pep talk louder. The switch is one tap and fully reversible, so choosing it never feels like a trap. |
| "What's low?" chips: Sleep, Energy, Mood, Health, Time (optional) | Affect labelling | Naming a feeling lowers its intensity. The choice also tailors the closing advice (early night, refuel, be kind to yourself, see a doctor, busy day handled). |
| Four small tasks in a fixed order: due cards (12 min), one NCERT section (10), one news story (5), say it in your own words (3) | Behavioural momentum, foot-in-the-door, two-minute rule | Easiest first: recognising cards needs the least energy, and each finished piece makes the next one likelier. "Two minutes is enough to begin" lowers the start cost. |
| A 30-minute ring in four segments, the next one saffron | Goal-gradient, chunking | A small, closed goal that visibly fills. The header changes from "Start with the first" to "One left". |
| "Say it in your own words" kept even on a light day, with a model answer and three self-check ticks | Generation effect, Feynman technique | The app's core habit survives the bad day. Three lines is small enough to do tired. |
| The NCERT section ends with one recall question | Testing effect | Even a short reread becomes retrieval, not passive reading. |
| "Counts as a study day", and the week dot fills in the same green as a full day | Abstinence-violation effect, identity-based habits | "I broke it" is what turns one bad day into a lost week. A light day is a kept day, so the weekly count and the self-image of "someone who shows up" stay intact. |
| "Paused, not missed": the day's theme moves to Sunday's gap sweep | Avoiding backlog dread | Missed work carried into tomorrow as debt makes tomorrow harder to start. Parking it in the existing sweep slot keeps the coverage promise without a pile-up. |
| "Day counted" with an explicit "Stop here. Rest is part of the plan." | Stopping cues, effort-recovery model, self-compassion (Neff) | A clear end prevents guilt-driven overwork that leads to a worse next day. Self-compassion after a setback raises the motivation to improve (Breines and Chen, 2012). |
| "Second wind? Add one 25-minute block" as a quiet link | Autonomy, no moving goalposts | More is welcome but never asked for. If the minimum grew whenever it was met, it would stop feeling achievable. |
| Tomorrow's first block shown with a time, and an "I'll start at 06:00" commit button | Implementation intentions, fresh-start effect | Deciding when and what before closing makes the return automatic. |
| Welcome-back card the next morning: "Yesterday counted. Today is a fresh start." First block: revision | Fresh-start effect, never miss twice | The first message after a low day is about today, not yesterday. The easiest block comes first. |
| Light days cluster: a note when this would be the third in seven days, and "Yesterday was light too" after one | Resolute compassion, signal detection | Kind but not blind. Repeated light days point to sleep, health or an overfull plan; the note links to lightening the daily plan in Settings rather than pushing harder. |
| "Unwell? Rest today instead" | Health first, honest records | Illness gets a real rest day: logged as rest (dashed dot), not counted as study, not shamed. One link brings back the 30 minutes if he feels better. |

Still no red, no streak, and the words "missed", "failed" and "broken" never appear.

Shared data (localStorage, same conventions as the hub):

- `light-<date>` (date as `Y-M-D` in IST, unpadded, like the hub): `{on, rest, low[], done[], commit, extra, words, chk[], newsCard}`, plus `light-<date>-q`, the ids of the cards chosen for the day (up to 10 due cards).
- `study-days`: `{ "<date>": "full" | "light" | "rest" }`. A new shared log of what kind of day each date was. The light day writes `light` once all four tasks are done, or `rest`. The hub and the progress review can read it for weekly counts; the hub should write `full` when a normal day ends.
- Revision ratings and the optional news card update the shared `hub-deck` with the hub's interval rule.

To wire into the hub: a "Low on energy?" link under the day ring opens this screen; on the morning after a `light` or `rest` day, the hub shows the welcome-back card (view `back` here) above the ring.

## Library and notes

Prototype: `prototype/screens/library-notes.html`. Opened from the Learn tab. Sample state: Round 1, week 8 (Sunday 7 Feb 2027), themes A01 to A47 done. The syllabus data is embedded from `syllabus/syllabus-map.json` by `syllabus/library_data.py` (run it after `build_map.py`).

One shelf for the whole syllabus and everything the aspirant makes from it. Two tabs: **Syllabus** (all 314 topics) and **Yours** (notes, mind maps, own-words explanations). Search sits above both.

| Element | Principle | Reasoning |
| --- | --- | --- |
| Search on top, matching titles, IDs, section names and note text | Recognition over recall, information scent | Finding beats remembering where something lives. IDs like GS2.CON.06 work, so this screen, the syllabus map and the learning module share one language. Matches are highlighted. |
| Four groups (Prelims, GS Mains, Optional, Qualifying), then paper pills, then collapsed sections | Chunking, Hick's law | 314 topics in one list overwhelm. Each level offers a handful of choices; sections stay closed until opened. |
| A square per topic, per section and a split bar per paper: deep, linked, not yet | Visible progress, Zeigarnik effect | The same squares as the syllabus map. Empty squares are gaps you can see, which pulls you to close them. |
| Ring lens: Foundation, Core, Advanced, Mastery | Spiral curriculum (Bruner) | One switch shows what you read for every topic at that depth. The same topic comes back deeper each pass. |
| Topic sheet: sources at each ring, NCERT chapters, themes it appears in, your notes, and three actions | Single source of truth, reduced search cost | Everything about a topic is one tap from the list. "Explain it" is first and in saffron because it is the app's core habit. |
| Every note, map and explanation is filed under a topic | Organisation, encoding specificity | Notes tied to a topic are found again and show up as badges on the syllabus; loose notes are lost. |
| Explain it in your own words, to a Class 8 student, with no notes | Feynman technique, generation effect, illusion of explanatory depth | Teaching simply exposes exactly where understanding breaks. A sentence that cannot be made plain is a sentence not yet understood. |
| Check with three meters: Simple, Complete, Concrete, plus "not in your words yet" and one tip | Specific feedback, metacognition | Named gaps are actionable; a single score is not. Verdicts are Clear, Nearly there or Patchy, in green, blue or amber. No red. The prototype check runs on the phone (sentence length, key ideas, an example); the app will use the AI evaluator. |
| Explain again starts blank; the last try hides behind "Peek" | Retrieval practice, desirable difficulty | Rewriting from memory strengthens it; copying the old text would not. |
| Bars for each try | Goal-gradient, growth framing | Each attempt is a visible step up, and "Up from your last try" marks the gain. |
| One explanation from 3+ weeks ago returns at the top: "Can you still explain it?" | Spacing effect, forgetting curve | It comes back just as it starts to fade, and asks for recall before reading. |
| Yours grouped by This week, Last week, Earlier | Fresh-start effect, temporal landmarks | Each Monday starts a new page instead of a growing pile. |
| At most three pins | Scarcity, prioritisation | A limit forces a choice about what matters most this week. |
| Kind filter: All, Explained, Maps, Notes | Hick's law | Four fixed choices with counts. |
| "+ New" button: explain, map or note, then pick a topic (recent themes first) | Defaults, reduced friction | Two taps to start; the most likely topics are already listed. |

Storage (shared with other screens): reads `learn-cov` (topics ticked in the learning module) for the squares; writes `lib-notes` (array of `{id, k: note|map|explain, t: topicId, title, d, u, pin, body | map {c, b: [[branch, [leaves]]]} | v: [{d, text, sc: [simple, complete, concrete], miss, tips}]}`) and `lib-view` (tab, group, paper, ring, filter, open sections). The learning module can save its own-words explanations into `lib-notes` with `k: 'explain'` so they appear here.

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

## Talk: learning by conversation (2026-12-27)

Nikhil: "Teaching through conversations, not robotic flow but natural, just like how a teacher and student converses." Screen `app/src/components/talk.tsx`, logic `app/src/core/talk.ts`, the teacher's manner `server/src/teach.ts`. Opened from Learn, Today, a unit, a topic and Teach Me Better.

| Rule | Principle | Reasoning |
| --- | --- | --- |
| The teacher speaks first, with something small and concrete | Activation energy | Answering one person is easier to begin than opening a page. |
| Short messages, one thought each, with a pause between them | Cognitive load, conversational norms | A wall of text ends a conversation. |
| At most one question a turn, and many turns with none | Autonomy | A question after every line is an interrogation, which is what made the old tutor feel robotic. |
| Stuck twice means the teacher explains | Productive struggle, worked examples | Thinking first helps memory; guessing on and on does not. |
| No option buttons in the talk; settings and memory sit in a sheet | Immersion | Picking from a menu is not talking. |
| You can cut in; the unfinished reply is dropped and both messages are answered together | Conversational norms | People interrupt. |
| A part counts as done only when you showed it in your own words; a mix-up put right becomes a card | Testing effect | Hearing an explanation is not knowing it. |
| The teacher remembers mix-ups across units, and you can make it forget any of them | Spacing, transparency | Coming back to an old slip is what a real teacher does. |

## Teach Me Better (personal tutor on any topic)

Prototype: `prototype/screens/teach-me-better.html`, sample topic: how the monsoon works. Full model in `docs/teach-me-better.md`. Opens from the Explain step's gaps, the topic page ("Break it down") and "Why?" on a quiz miss or forgotten card.

| Element | Principle | Reasoning |
| --- | --- | --- |
| The topic as a ladder of six pieces; pieces you already know are green and skipped, with the minutes saved shown | Cognitive load theory, expertise reversal effect, goal-gradient | Only the gaps take working memory. Re-explaining what you know slows you down. Seeing "−9 min" makes the shortcut feel earned. |
| Gaps and shaky pieces in amber, each with the reason (missing from your explanation, quiz miss, card forgotten twice) | Feedback specificity, growth framing | You see why the app thinks it is a gap, which makes the suggestion credible. Still no red. |
| Two blocks shown in the order that works for you; the rest behind "More ways" | Hick's law, progressive disclosure | One explanation, not six. Other formats are one tap away and opening one is itself a signal. |
| A diagram always near the top | Dual coding, multimedia principle | Picture plus words beats either alone for nearly everyone, so it is never adapted away. |
| Analogies from your own world (tech and AI for Nikhil), switchable | Schema theory, analogical transfer | New ideas attach to what you already know. The profile checks that the analogy actually helped. |
| Simpler / Deeper across four levels | Zone of proximal development | Start just above what you know; where you settle becomes the next start level. |
| Sticky bar: Still fuzzy · Another way · It clicked | Hick's law, low-friction feedback | Three choices, each a signal. "Still fuzzy" is framed as a request, not a failure. |
| One-question check after "It clicked" | Illusion of competence, testing effect | Feeling you understood is not proof. The check confirms it and gives the profile its strongest instant signal. |
| "How I'm tailoring this" strip with a Why? sheet, each setting switchable, and "What the tutor is told" | Autonomy (self-determination theory), transparency builds trust | A tutor that shows its reasoning and can be overruled is trusted and used. Nothing is hidden. |
| Profile adapts from outcomes, never from a "learning style" quiz | Evidence over the meshing hypothesis | Matching self-declared styles does not improve learning; measured results do. 10–30% of explanations still try other formats. |
| Minutes-to-understand line falling over time | Visible progress, reinforcement | Seeing time to understand drop is the payoff that keeps the habit. |
| Finish: your time vs your usual, then "Explain it again" | Peak-end rule, generation effect | Ends on a win, then sends you back to the own-words check, which proves it and feeds the profile. |

## Connecting the screens (navigation)

Every prototype screen is now reachable from the hub in one or two taps, and the tab bar is the same everywhere: Today · Learn · Practice · Countdown.

| Element | Principle | Reasoning |
| --- | --- | --- |
| Practice tab opens a chooser (`practice.html`): one recommended practice on top, four doors below (Revise cards, Quiz & PYQs, Write an answer, Mock tests), Interview shown locked | Default effect, Hick's law, goal visibility | The app picks first (due cards, since they decay; a mock within two days; otherwise today's quiz), so starting costs no decision. Four doors map to four exam skills. The locked interview keeps the final stage in sight. |
| Hub counters: Revise and Quiz keep their quick in-sheet sessions, with a "full screen" link at the foot; News opens the current affairs feed | Low friction, progressive disclosure | A five-minute session stays one tap away; depth is there when wanted. The news feed shares `hub-ca-<date>`, so the counter stays in step. |
| Progress and Settings as two icons in the hub header | Recognition over recall, low clutter | Used weekly, not hourly, so icons rather than tabs. |
| "Low on energy? Make it a light day" under the counters | What-the-hell effect, self-compassion | The way out is visible before a bad day turns into a skipped day. |
| Welcome-back card the morning after a light or rest day, or after days away | Fresh-start effect | Greets with a clean page, never a tally of what was missed. Dismissed once per day (`hub-wb`). |
| Ticking any block writes `full` to the shared `study-days` log | Consistency across screens | Light day, progress review and the hub read one log of study days. |
| Library topic sheet links to the topic page and Teach Me Better (`?from=library`) | Information scent | From a topic you can go deeper or get it re-explained without hunting. Teach Me Better's back button returns to where it was opened from. |

The ten light-day screenshots that were in `prototype/screens/` moved to `docs/screenshots/light-day/`.

## Focus lock (app, 2026-12-15)

`/focus`, opened from Today (the Focus lock row under the counters) and Settings. Android only: a local Expo module (`app/modules/focus-lock`) runs an Accessibility Service that reads only which app comes to the front. During a lock, any app that is not always open or allowed is covered by a plain lock screen naming the task and when it ends. Logic in `app/src/core/focus.ts`; the schedule is pushed to the phone by `app/src/data/focus-sync.ts` whenever something that decides a lock changes.

| Element | Principle | Reasoning |
| --- | --- | --- |
| Each study block locks the phone until it is ticked done or its time is up | Premack principle, earned reward | The phone becomes the reward for finishing, given the moment the work is done. |
| Breaks between blocks stay free | Reactance | A lock that never lets go gets switched off. Fair rules are kept. |
| Evening round: locked from the quiz block until the round is done | Stopping cue, testing effect | The day ends with retrieval, not a scroll. |
| Bedtime: eight hours before the wake time until the wake time | Memory consolidation | Sleep is when the day's learning settles. Calls and alarms still come through. |
| Loosening (switching off, turning a lock off, allowing a new app) waits until no lock is on; tightening is always allowed | Precommitment, Ulysses contract | Choices made calmly hold when the urge comes. |
| Emergency unlock: a written reason, a 60-second wait, 15 minutes open, logged | Friction, cooling-off, self-monitoring | Most urges pass in a minute; real emergencies still get through. Reasons show in the Sunday review. |
| Light day: study locks off, the 30 light minutes locked, bedtime stays, a 20-second wait. Rest day: bedtime only | What-the-hell effect, self-compassion | Bending beats breaking. |
| Calls, alarms, home screen, keyboard and this app are always open; emergency contacts are one tap on the lock screen; Settings and the installer stay closed during a lock | Safety, removing the easy way out | Nothing that matters is ever blocked, and the one-tap escapes are. |
| When locked, the only saffron action is "Do it now" | Salience | The next step is the task itself. |

Honest limit: no app can stop an uninstall from a computer or a restart into safe mode. Committing ahead of time is what makes the lock hold.

## Commitment features around the lock (2026-12-15)

Asked for as "features that turn an aspirant into a serious one". All live on the Focus lock screen, with cards on Today where they need an answer, and show up in the Sunday review.

| Feature | Where | Principle | How it works |
| --- | --- | --- | --- |
| Today's if-then | Today card, lock screen | Implementation intentions (Gollwitzer) | Pick what could derail today, write the response. Shown on the lock screen all day. Key `ifthen-<day>`. |
| Study debt | Today row, Focus, Sunday review | Loss aversion, Zeigarnik effect, fresh start | Skipped block minutes on past full days this week (light and rest days owe nothing, counted only from the day it arrived). Paid back in a locked session, credited when it ends. Monday starts at zero. Keys `debt-since`, `debt-repays`. |
| Wake-up proof | Focus, `/wake` | Habit stacking, testing effect | An exact alarm at the wake time (native, re-arms itself daily and after a restart) rings until three cards (or practice MCQs on a new deck) are answered. 30-minute safety stop. Key `wake-log`. |
| Urge log | Focus, Sunday review | Self-monitoring, urge surfing | Each locked app opened is recorded on the phone and read into `focus-urges`. Weekly count, last week, top apps, a bar per day in amber (never red). |
| Earned leisure | Focus | Premack principle, temptation bundling | Chosen apps stay closed all day; once every block (or a light day) is done, one window of 30/45/60 minutes. Key `leisure-<day>`. |
| Mock exam hours | Focus toggle, "Rehearse a paper, 2 hours" | Context-dependent memory | On mock days the phone locks during the real paper hours (Prelims 09:30–11:30, 14:30–16:30; Mains 09:00–12:00, 14:00–17:00). They don't open early. |
| Accountability partner | Focus, Today card Sunday evening and Monday | Social accountability, audience effect | One person gets a plain report (days, blocks, debt, unlocks with reasons, urges, wake-ups, next week's focus), sent by WhatsApp or SMS with one tap from the phone. Key `partner-sent`. |

All the switches above follow the lock's precommitment rule: turning one off, removing a leisure app, raising leisure minutes or removing the partner waits until no lock is on.

## Listen mode (2026-12-25)

A book unit read aloud, for a commute or a walk. Script in `app/src/core/listen.ts`, written text to spoken words in `core/speech.ts`, the voice in `data/narrator.ts` and `modules/narrator`, the player at `/listen`. Keys `listen-place` (the one place listening stopped) and `listen-rate`.

| Element | Principle | Reasoning |
| --- | --- | --- |
| "Listen instead" sits under the saffron button on the unit cover, in plain white | Hick's law, implementation intention | One tap away on a commute, without competing with the next step. |
| One sentence large on screen, the one before it muted | Segmenting, cognitive load | A glance finds the place; nothing else asks to be read. |
| Flashcards become quick recall: the question, five seconds of silence, the answer | Testing effect | Answering aloud makes listening active. The answer stays hidden until it is said. |
| Common confusions are asked as "True or false?" | Illusory truth effect | A wrong belief heard as a plain statement tends to be remembered as true. |
| Listening never marks a part done | Illusion of competence | Hearing something feels like knowing it. "Got it" stays his own call. |
| Mind map, board and practice questions are left out, and the parts list says so | Dual coding | They only work on the eye. |
| Play is the only saffron control; parts and speed open as sheets | Salience, on-demand detail | The hand finds it without looking. |

The phone's own voice writes each line to a sound file a few lines ahead and a media service plays them, because Android 17 only lets a foreground media service play with the screen off. It works without internet once the voice is installed.
