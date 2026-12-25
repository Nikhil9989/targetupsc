# PYQ bank

Real UPSC Civil Services questions, from the official papers on upsc.gov.in, for the app's Past papers screen,
the quiz (by year) and each topic page ("Asked by UPSC").

- `sources.json`: every paper used (Prelims GS I 2016, 2018–2026; Mains GS I–IV, Essay, PSIR I–II, Statistics I–II 2016–2026), with its official URL. Prelims 2013–2015 and 2017 are no longer on UPSC's site.
- `build_pyq.py`: downloads each PDF, renders the pages, reads them with Claude vision through the server (`/v1/pyq/page`), cross-checks every question against an independent Tesseract OCR (questions that don't match are marked `check` and show ⚑ in the app), tags topic IDs and works out Prelims answers (`/v1/pyq/tag`), then applies official keys.
- `keys.json`: UPSC's official answer keys, the only source allowed to mark an answer `official`. Until a paper has one, its answers say "worked out by Claude, not yet checked against UPSC's key", with a confidence.
- Output: `app/src/content/pyq/<paper>.json`, `index.json` and the generated `papers.ts`.

```bash
BASE=https://targetupsc-server.vercel.app APP_KEY=... python3 scripts/pyq/build_pyq.py            # everything
BASE=... APP_KEY=... python3 scripts/pyq/build_pyq.py P2025 M2025-GS2                               # some papers
python3 scripts/pyq/build_pyq.py --keys                                                             # only apply keys.json to papers already in the app (no server needed)
python3 -m unittest scripts/pyq/test_build_pyq.py
```

Needs `pdftoppm` (poppler) and `tesseract`. Cached under `.pyq-cache/`, so a re-run only redoes what changed.

## How the current bank was made (25 December 2026)

The papers in the app now were read in a Claude session, not through the server: Tesseract read each scan, Claude corrected
the text against the page images, tagged the topics and answered the Prelims questions. `ocrMatch` is the share of a
question's words that Tesseract found on the same page.

- In: Prelims GS I 2016 and 2018–2026 (100 questions each), Mains GS I–IV, Essay and PSIR I–II 2016–2026.
- Answers: Prelims 2016 and 2018–2025 come from UPSC's own final keys (Series A, read off scans; links in `keys.json`).
  Claude's answers differed on 33 of the 892 questions UPSC scored, and those explanations were rewritten. UPSC dropped the
  other 8, so they are shown but never quizzed. 2026 still has Claude's answers: only a provisional key was out.
  UPSC publishes letters, not reasons, so where an explanation says "UPSC accepts" or "UPSC counts", the reason is a reading of the key.
- Not in: Statistics I–II. Tesseract can't read the formulas, so those papers need to be typed from the page images.
- The first topic ID on a question is its main one. It decides the subject on the Past papers screen
  (`app/src/content/pyq-subjects.ts`), so each question counts once.
- Re-running `build_pyq.py` for a paper replaces its file.
