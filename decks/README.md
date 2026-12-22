# Slide decks from NotebookLM

Drop decks exported from NotebookLM here, one folder per subject, named after the unit or chapter:

```
decks/economy/eco-11a.pdf             deck for unit eco-11a
decks/economy/eco-11a-presenter.pdf   a second deck for the same unit, labelled "Presenter"
decks/economy/ch11.pdf                big-picture deck for chapter 11
```

PDF is best (NotebookLM: three-dot menu › Download PDF). PowerPoint (.pptx) works too.

Then, from the repository folder:

```
pip install pymupdf pillow python-pptx    # once
python scripts/build_decks.py
git add website/decks website/data/decks.json app/src/content/generated/decks.json
git commit -m "Slides: eco-11a" && git push
```

The PDFs stay on your PC (this folder is ignored by git); only the slide images are committed. Once pushed to
master, the deck shows in the app (unit page, chapter, and Book › Slide decks) and on the website, with no new APK
and no redeploy. Replacing a deck: export again under the same name and rerun. Removing one:
`python scripts/build_decks.py --remove eco-11a`.

No PC at hand? Send the PDF in the project thread and Claude adds it.

## Decks made straight from the units

Until a NotebookLM deck exists, a unit can get a deck made from its own text, so every figure is exactly the
unit's:

```
python scripts/decks/make_unit_decks.py --chapter 11      # the chapter's unit decks + its big-picture deck (ch11)
python scripts/build_decks.py
```

It needs Node and Playwright (`npm i -g playwright && npx playwright install chromium`). It never writes over a PDF
you saved yourself; it only remakes the ones it made (listed in `decks/<subject>/.made`). After a unit's figures are
refreshed, run both commands again for that chapter.
