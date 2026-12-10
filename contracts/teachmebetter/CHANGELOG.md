# UPSC content pack contract

The pack is what the UPSC app (Nikhil9989/targetupsc) reads from TeachMeBetter. Versions follow semver:
a **minor** version adds optional fields (old apps keep working), a **major** version changes or removes
something (the app must be updated first). See INTEGRATION.md for the update steps.

## 1.9.0
2026-12-10. Board diagrams (`src/modules/upsc/diagrams.ts`). A lesson pack can carry the new optional `diagrams`: the
pictures a teacher draws on the board while explaining, as structured specs the app draws itself (never images). Each
has `id`, `type`, `title`, `look` (what to notice), `place` (`"theme"`, `"angle:<paper id>"` or `"concept:<explain id>"`:
where it sits, next to the text it explains), `topicIds`, `refs`, and the body for its type: `flow` and `cycle`
(`steps`), `cause` (`causes`, `effect`, `effects`), `timeline` (`events` with `when`), `compare` (`cols`, `rows` of
`{k, v}`), `structure` (`root`, `parts` with `id` and `parent`, `""` under the root), `bars` (`unit`, `asOf`, `bars`).
Accuracy: every number in a diagram is checked against the text of the material it cites; elements whose numbers are not
there are dropped, and `bars` always need material. The lesson redraws the lecture's own board diagrams (pack section
`visuals`) first. Apps on 1.8.x ignore `diagrams`.

## 1.8.0
2026-12-10. Master topic trees (module `mastertree`). New `contracts/upsc-topic-tree.schema.json` and
`contracts/sample-tree.json`: for one syllabus topic, everything the learner's sources teach on it (lecture and video
concept trees cut to the main concepts tagged with the topic, lecture and document sections, NCERT books, news notes,
the theme's lesson) folded into ONE tree, `{contract, kind: "topic-tree", topicId, title, rev, updatedAt, sources,
nodes, conflicts, unplaced}`. `sources` lists each source once (`s`, `kind` lecture|video|document|ncert|article|lesson,
and `noteId`, `sourceId` or `anchorId` to open it); every node's `from` says where each source teaches it (`t` seconds
or `page`), every point's `from` names its sources, and a node's `cards` are the deck ids of the cards the sources made
on it (`<noteId>-k<key>`, `tmb-<key>`). `conflicts` keep both versions where sources disagree. The manifest gains an
optional `trees` list (`{topicId, rev, updatedAt, sources, nodes}`); `GET upsc/trees/<topicId>` returns one. Apps on
1.7.x ignore them. The gap radar's rules (none / thin / covered) are in src/modules/mastertree/radar.ts and copied by
the app (app/src/core/radar.ts).

## 1.7.0
2026-12-10. Concept trees (module `concepttree`). A lecture or video news note can carry the new optional `tree`: the
whole lecture as a concept tree, `{v: 1, root, builtAt, nodes, coverage}`. `nodes` is a flat list in reading order
(depth first); each node has `id`, `parent` (`""` for a main concept under the root), `label`, `gloss`, `pts` (facts and
examples taught there; any node can have them), `t` (seconds into the video), `topics` (syllabus topic IDs, set on
main concepts, inherited below) and, on leaves with an exam-worthy fact, `card` `{key, q, a}` (`key` is a hash of the
question, stable across rebuilds). `brief: true` marks something the teacher only mentioned in passing (a scheme, case,
report, place): it still has its own node, and is marked for a deep dive beyond the lecture. `coverage` is the minute-by-minute check against the transcript: `windows` (minutes
with speech), `covered`, `skipped` ranges with a reason (greeting, logistics, promo, filler, repeat, silence), `gaps`
still not in the tree after the re-extract `rounds`, and `added` (nodes those rounds added). A rebuilt tree raises the
note's `rev`. Apps on 1.5.x and 1.6.x ignore `tree`.

## 1.6.0
2026-12-10 (shipped in the same release as 1.7.0). The teacher's layer. New `contracts/upsc-enrich-pack.schema.json` (`kind: "enrich"`, one per anchor theme)
and `contracts/sample-enrich.json`: points a teacher adds on top of the learner's material (`kind` nuance, correction,
latest, history, link, question), each with `topicIds`, a one-line `head`, `body` lines, the `claim` from the material it
builds on (with its ref) or null, `asOf`, `timeline`, `links` (other topic IDs), `why`, web `sources` the research really
returned, `verified` and an optional `card`. `researchedOn` dates the latest data. The manifest gains an optional
`enrichments` list (`{anchorId, rev, updatedAt, researchedOn}`); `GET upsc/enrich/<anchorId>` returns one. Everything
else is unchanged apart from the version, so apps on 1.5.x keep working without it.

## 1.5.0
2026-12-10. Lectures in Today's material. Every lecture Studio finishes (lessons captured lesson by lesson from a
course site's Chrome tab, such as StudyIQ or SarkLabs, live classes, videos) also gives a news note with
`kind: "lecture"`, `sourceId: "lectures"`, the new optional `lectureId` (its content pack's `sourceId`), `src` = the site
and `section` = the course, and `moments` = where its sections start. A lesson whose player had captions gives the same
note without a recording (no `lectureId`). The note's `url` is the lesson's page with `?tmb=<lecture id>` added, and
`tmb` is now kept by the canonical link (like `PRID`), so lessons that share one player address stay separate notes.
Apps on 1.4.x import lecture notes as articles; update the app to show them as lectures.

## 1.4.0
2026-12-09. Daily sources (module `sources`). News notes can now also come from websites and YouTube channels the
learner follows, which Studio checks every few hours. `upsc-news-note` gains optional `kind` (`"article"` or
`"video"`), `sourceId`, `minutes` (a video's length) and `moments` (`[{t, label}]`, seconds into a video). `src` names
the source (e.g. `YouTube · <channel>`, `Press Information Bureau`). A video's `url` is `https://youtu.be/<id>`, and
its id is still `ie-<hash>` of the link, so apps on 1.3.x import these notes unchanged. Packs and lessons are
unchanged apart from the version.

## 1.3.0
2026-12-09. Indian Express capture (module `news`). New `contracts/upsc-news-note.schema.json` and
`contracts/sample-news.json`. `GET upsc/news?since=<time>` returns `{notes, deleted, at}`: articles read in Chrome and
mapped to the syllabus (status `done`), each with the app's own article mapping (`map`, the ArticleMap of targetupsc
`server/src/feed.ts`) and the id the app gives the same link (`ie-<hash>`), plus ids deleted in Studio. Never the
article text. Content and lesson packs are unchanged apart from the version.

## 1.2.0
2026-12-09. Lesson packs and the daily plan. New `contracts/upsc-lesson-pack.schema.json` (`kind: "lesson"`, one
per anchor theme, written by Claude from the learner's tagged material; key ideas carry `words` the app turns into
matchers) and `contracts/sample-lesson.json`. The manifest gains an optional `lessons` list
(`{anchorId, title, rev, updatedAt}`); `GET upsc/lessons/<anchorId>` returns one. `GET upsc/plan` lists the coming
days of the app's plan with the material per topic. Content packs are unchanged apart from the version.

## 1.1.0
2026-12-09. Documents: `kind: "document"` packs from PDFs and page photos. Sections use `at.pages`; every
other `at` is a page number. New optional top-level `pages` (page count). Cards the app edited or hid are
applied before export (edited text, same key; hidden keys move to `removed`).

## 1.0.0
2026-12-09. First version: lectures with sections tagged by syllabus topic ID, key ideas, bullets, terms,
formulas, visuals, emphasis, screens; cards (flashcards and terms) and quiz items with stable keys;
`removed` keys; screen assets. `kind: "document"` and `at.pages` are reserved for PDF sources.
