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
python3 -m unittest scripts/pyq/test_build_pyq.py
```

Needs `pdftoppm` (poppler) and `tesseract`. Cached under `.pyq-cache/`, so a re-run only redoes what changed.
