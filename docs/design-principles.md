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
