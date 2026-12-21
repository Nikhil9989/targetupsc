# Slide decks from the book units with Google NotebookLM

Each chapter of the Economy book has a ready folder here: one deck source per unit, a figures sheet and ready prompts. Made by `python3 scripts/build_notebooklm_bundles.py`; run it again whenever a unit changes.

## What is in a chapter folder

| File | What it is |
|---|---|
| `uNN-<unit>.md` | The unit as a teaching source: words you need, big idea, definitions, how it works, mind map, memory hooks, India's system, live data, then and now, board diagrams, confusions, explain it back, links. Flashcards, MCQs and refresh flags are left out so the deck teaches instead of quizzing (they stay in the app). |
| `chNN-figures.md` | Every Live data and Then and now table of the chapter, copied exactly. Upload it as a source, and use it afterwards to check the numbers on the slides. |
| `deck-prompts.md` | A prompt for a chapter big-picture deck, and one prompt per unit. |

## How to make a deck (about 5 minutes, on the PC)

1. Open [notebooklm.google.com](https://notebooklm.google.com) and make **one notebook per chapter**, for example "Eco Ch 11 External Sector".
2. **Add sources**: upload every `.md` file in that chapter's folder (NotebookLM reads Markdown directly). The biggest chapter (24) has 14 files; the free plan allows 50 sources per notebook.
3. In **Studio**, open the customise option on **Slide Deck** (not the one-click button):
   - Format: **Detailed Deck** for learning (full text, works as a handout). **Presenter Slides** for quick revision (few words, more visual).
   - Language: English. Length: Default (Short for a revision deck).
   - Sources: tick only the files `deck-prompts.md` names for that deck (a unit deck = the unit file + the figures sheet).
   - Paste the prompt from `deck-prompts.md` into the description box.
   - Turn on **outline review**, read the outline, add feedback if a section is missing, then **Proceed**.
4. When it is ready: **Download** as PowerPoint (.pptx) or PDF from the three-dot menu, or Start slideshow.

## Put it in the app and on the website

Download the deck as **PDF**, save it as `decks/economy/<unit>.pdf` (for example `eco-11a.pdf`, or `ch11.pdf` for a chapter deck), run `python scripts/build_decks.py` and push. See [decks/README.md](../../decks/README.md). It then appears on the unit page, in the chapter, and under Book › Slide decks, in the app and on the website, each with a **Present** button (full screen, landscape on the phone, arrow keys or a clicker on a laptop).

## Keep the numbers exact

NotebookLM draws each slide as a picture, so a number can come out wrong even when the source is right. The prompts ask it to copy figures exactly, say the year with every number, and put figure tables on plain text slides. After every deck:

1. Open `chNN-figures.md` beside the deck and check each number and date on the data slides.
2. If one is wrong, use **Revise** on that slide, type the correct figure from the figures sheet, then **Generate revised deck**. Revisions do not look at the sources, so always type the figure yourself.
3. Old figures are kept on purpose (book era, in between, latest). A slide should say which year a figure belongs to.

## When figures are refreshed

Units are refreshed from RBI, the Economic Survey and the Budget. After a refresh, rerun the script, replace the changed files in the notebook (delete the old source, upload the new one), and regenerate only the decks of the units that changed. Each unit file says the date its figures were checked.
