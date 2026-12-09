# UPSC content pack contract

The pack is what the UPSC app (Nikhil9989/targetupsc) reads from TeachMeBetter. Versions follow semver:
a **minor** version adds optional fields (old apps keep working), a **major** version changes or removes
something (the app must be updated first). See INTEGRATION.md for the update steps.

## 1.0.0
2026-12-09. First version: lectures with sections tagged by syllabus topic ID, key ideas, bullets, terms,
formulas, visuals, emphasis, screens; cards (flashcards and terms) and quiz items with stable keys;
`removed` keys; screen assets. `kind: "document"` and `at.pages` are reserved for PDF sources.
