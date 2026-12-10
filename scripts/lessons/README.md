# Anchor lessons

Every one of the 71 anchor themes gets a Learn lesson with the same shape as the hand-written A01 (monsoon):
- an opening question with a guess-then-chain;
- one angle per paper, each with a self-check;
- a CSAT data table, NCERT recall facts, depth checkpoints, a mind map, flashcards, and three explain-it-yourself concepts with their key ideas, misconceptions and model answers;
- the closing 150-word question.

```
BASE=https://targetupsc-server.vercel.app APP_KEY=... python3 scripts/lessons/build_lessons.py          # every anchor without a JSON
BASE=... APP_KEY=... python3 scripts/lessons/build_lessons.py A07 A12                                    # rewrite these
python3 scripts/lessons/build_lessons.py --check                                                          # validate what's on disk (CI)
```

For each anchor, the script sends the syllabus map's data and A01 as the worked example to the server's `/v1/lesson/write`. Claude writes the lesson there.

Before anything is written, the script checks the result:
- topic ids come from that anchor only;
- every paper the anchor reaches has an angle;
- regexes compile, are lowercase and can't match empty text;
- the data table's answer is a real row;
- counts are in range.

A lesson that fails is retried once with the problems listed, then reported. Files are marked `meta.src: "claude"` and `reviewed: false`. A01 is `src: "hand"` and is never touched.

The app can also ask for a lesson itself: on a theme with no lesson, Learn shows "Write this lesson" and Prepare shows "Write tomorrow's lesson" and "Write the week's" once the PC is paired. `app/src/content/lesson-writer.ts` sends the same request, runs the same checks, and keeps the result on the phone (kv `lesson-written`), where it ranks with `lessons/<id>.json`.

In the app, layers stack most-personal first:
1. A TeachMeBetter Studio pack whose sections are tagged with the day's topics adds "From your lecture" notes. Once it has three or more cards for those topics, its cards replace the lesson's.
2. `lessons/<id>.json`.
3. A lesson built from the syllabus map alone.
