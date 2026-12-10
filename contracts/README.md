# Contracts with other repositories

## teachmebetter/ : the content pack from TeachMeBetter Studio

[TeachMeBetter](https://github.com/Nikhil9989/teachmebetter) is the desktop content engine of this app. It records
and processes lectures (live classes, subscriptions, YouTube, video files) and reads PDFs and photographed pages, tags every section with
the topic IDs in `syllabus/syllabus-map.json`, and exports each lecture or document as a **content pack** (`kind` lecture or document; documents cite page numbers). The app only reads
packs; it never records or processes. The engine owns content, the app owns progress.

| File | What it is |
| --- | --- |
| `upsc-content-pack.schema.json` | JSON Schema of a pack (generated in the engine from its Zod schema) |
| `sample-pack.json` | A real pack made by the engine from a sample lecture |
| `upsc-lesson-pack.schema.json` | JSON Schema of a lesson pack (since 1.2.0): one Learn lesson per anchor theme, written by Studio from your material |
| `sample-lesson.json` | A lesson pack for A01 made by the engine from a fixed draft |
| `upsc-enrich-pack.schema.json` | JSON Schema of the teacher's layer (since 1.6.0): web-checked nuances, corrections, latest data, history, links and likely questions for one theme, on top of your material; read by `app/src/content/enrich.ts` |
| `sample-enrich.json` | A teacher's layer for A01 made by the engine from a fixed draft |
| `upsc-news-note.schema.json` | JSON Schema of an Indian Express note (since 1.3.0): an article read in Chrome, mapped by Studio with this app's ArticleMap; read by `importStudioNote` in `app/src/content/reading.ts` |
| `sample-news.json` | What `GET upsc/news` returns for one sample article |
| `CHANGELOG.md` | Contract versions. Minor = optional fields added; major = anything else |

These are **copies**. Never edit them here; change the engine, then sync.

### How the two repositories stay linked

- `python3 scripts/check_contract.py` (runs in CI on every push and pull request) fails when the contract's major
  version is not the one the screens read (`READER_MAJOR`, and `PACK_MAJOR` in each screen), when the sample pack or a
  pack embedded in a screen breaks the schema, or when a pack uses a topic ID missing from the syllabus map.
- `scripts/sync-teachmebetter.sh ../teachmebetter` copies the engine's `contracts/` here and runs the same check with
  `--engine`, which also fails if the engine's topic list was built from another version of the syllabus map.
- The engine has the mirror-image test: its `contracts/` must match its code, and every version needs a changelog entry.

### When the engine changes the pack format

1. Minor version: run the sync script, commit. Screens keep working; use the new fields when useful.
2. Major version: run the sync script (the check fails), update the screens that read packs (`revision-deck.html`,
   `topic-page.html`, and later the React Native reader), bump `READER_MAJOR` and each `PACK_MAJOR`, commit, and only
   then release the engine.

### When this repo changes the syllabus map

Bump `meta.version` in the map, then in the engine run `npm run upsc:topics -- ../targetupsc/syllabus/syllabus-map.json`
and commit. Lectures tagged with the old map offer a re-tag upgrade there; your own corrections are kept.

### Where packs are used in the prototypes

- `revision-deck.html`: an **Inbox** of cards from lectures and books; Keep adds a card to the deck as a new card
  (source "Lecture"), Skip drops it; cards a newer pack removes leave the deck. Editing a kept card queues the edit
  in `tmb-outbox` so Studio keeps it on the next rebuild.
- `topic-page.html`: **From your sources** at the top of Sources: sections tagged with the topic, with key ideas
  (the checklist for Explain it), what the teacher or book stressed, and terms. Documents show `p.N`.

Both read `localStorage["tmb-packs"]` (sourceId → pack) and seed it with embedded sample packs until the first sync.

### Wi-Fi sync (Settings → TeachMeBetter Studio)

Studio's 📱 Phone link (`http://<computer>:<port>/phone#k=<key>`) is pasted once in Settings. Sync now:

1. sends `tmb-outbox` to `POST /phone/api/upsc/overrides` (card edits made on the phone),
2. reads `GET /phone/api/upsc/manifest?since=<last>` and refuses a contract major other than `PACK_MAJOR`,
3. fetches each changed pack from `GET /phone/api/upsc/packs/<id>`, drops deleted sources and the samples,
4. saves `tmb-packs` and `tmb-sync` {link, last, at, packs, err}.

Every call carries the pairing key (`x-tmb-key`). Studio allows cross-origin calls on `/phone/api/upsc/*` only.
A page served over https cannot call a plain-http LAN address, so test from a local file or `http://localhost`;
the React Native app needs a cleartext network rule for the LAN.
