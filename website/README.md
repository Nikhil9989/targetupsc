# Website (web view)

The reading side of UPSC Prepare on the web: every book mapped to the syllabus, and every unit taught from zero,
in the same hierarchy as the app (Subject › Stage › Chapter › Unit; inside a unit: Learn · See it · Go deeper ·
Test yourself).

Plain static files, no build step and no framework:

| File | What it is |
| --- | --- |
| `index.html` | The page shell |
| `app.js` | Hash router and the screens (`#/`, `#/s/<subject>`, `#/u/<unit>/<group>`) |
| `style.css` | Same colours and fonts as the app (`app/src/theme/tokens.ts`), light and dark |
| `data/books.json` | Generated. Do not edit by hand |
| `fonts/` | Archivo and Source Sans 3 (SIL Open Font License), self-hosted |
| `decks/`, `data/decks.json` | Generated slide images and their list (`scripts/build_decks.py`, see `decks/README.md`). Read from GitHub first, so new decks need no redeploy |
| `vercel.json` | Caching and security headers for Vercel |

## Updating the content

Edit or add a unit in `syllabus/books/<subject>/units/`, then run:

```
python3 scripts/build_book_units.py
```

That rewrites both `app/src/content/generated/books.json` and `website/data/books.json`, so the app and the
website always show the same thing. CI fails if either copy is stale.

## Running it locally

```
cd website && python3 -m http.server 8080
```

Then open http://localhost:8080.

## Hosting

Any static host serves this folder as it is (Vercel, Netlify, Cloudflare Pages, GitHub Pages). On Vercel, the
project's root directory is `website`, with no framework and no build command. Reading progress is kept in the
browser (`localStorage`, the same `book-unit-read` key as the app); it does not sync with the phone yet.
