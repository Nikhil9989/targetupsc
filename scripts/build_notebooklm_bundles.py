#!/usr/bin/env python3
"""Package the book units as NotebookLM source bundles, one folder per chapter.

    python3 scripts/build_notebooklm_bundles.py [--subject economy] [--zip DIR]

For each chapter it writes, under exports/notebooklm/<subject>/chNN-<slug>/:
  - one deck source per unit (uNN-<unit>.md): the unit without flashcards,
    MCQs and refresh flags, so the deck teaches instead of quizzing;
  - chNN-figures.md: every Live data and Then and now table of the chapter,
    copied verbatim. It is uploaded as a source and doubles as the checklist
    for checking numbers on the finished slides;
  - deck-prompts.md: ready prompts for one deck per unit and one chapter deck.
Run it again whenever a unit changes. --zip also writes one zip per chapter
and one for the whole subject into DIR.
"""
import argparse
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOOKS = {"economy": ("studyiq-indian-economy-2e.toc", "StudyIQ Indian Economy, 2nd edition")}
DROP = {"11", "12", "14"}  # flashcards, practice, refresh flags
FIGURES = {"7", "7a"}

UNIT_PROMPT = """Make a {fmt} for a complete beginner preparing for UPSC CSE, from the sources "{src}" and "{fig}" only. Teach it in the order of the source: the words you need, the one-story big idea, exact definitions, how it works, India's system, live data, then and now, common confusions, and a last slide to explain it back in your own words.
Numbers: copy every figure, date, percentage and name exactly as written in these sources. Always say the year or date with a number. Never round, convert, estimate or add a figure that is not in these sources. If a figure does not fit, leave it out.
Put tables of figures on plain slides as text, not inside pictures. Redraw the "On the board" diagrams as clean, simple diagrams with the same labels and numbers.
Style: clean white background, large dark text, one idea per slide, at most 5 short lines per slide. Indian context."""

CHAPTER_PROMPT = """Make a {fmt} that gives the big picture of chapter {n}, "{title}", for a complete beginner preparing for UPSC CSE, from these sources only. One section per unit, in this order: {units}. For each unit: the big idea, 3 to 5 key definitions, India's system in brief, and its most important figures. End with one slide linking the units together and one slide to explain the chapter back in your own words.
Numbers: copy every figure, date, percentage and name exactly as written in the sources, using "{fig}" for all data. Always say the year or date with a number. Never round, convert, estimate or add a figure that is not in the sources.
Put figures on plain slides as text, not inside pictures. Style: clean white background, large dark text, one idea per slide. Indian context."""


def front_matter(text):
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not m:
        return {}, text
    meta = {}
    for line in m.group(1).splitlines():
        k, _, v = line.partition(":")
        if _:
            meta[k.strip()] = v.split("  #")[0].strip().strip('"')
    return meta, text[m.end():]


def sections(body):
    """Split a unit body into (title_block, [(number, heading_line, text)])."""
    parts = re.split(r"(?m)^(## .*)$", body)
    head, out = parts[0], []
    for i in range(1, len(parts), 2):
        h = parts[i]
        num = re.match(r"## (\d+a?)\.", h)
        out.append((num.group(1) if num else "", h, parts[i + 1]))
    return head, out


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def chapters(subject):
    toc = ROOT / "syllabus/books" / subject / BOOKS[subject][0]
    names = {}
    for line in toc.read_text(encoding="utf-8").splitlines():
        num, _, rest = line.partition("|")
        if num.isdigit():
            names[int(num)] = rest.split("|")[0]
    return names


def build(subject):
    units_dir = ROOT / "syllabus/books" / subject / "units"
    out_root = ROOT / "exports/notebooklm" / subject
    names = chapters(subject)
    by_ch = {}
    for f in sorted(units_dir.glob("*.md")):
        m = re.match(r"[a-z]+-(\d+)[a-z]", f.name)
        if m:
            by_ch.setdefault(int(m.group(1)), []).append(f)
    written = []
    for ch, files in sorted(by_ch.items()):
        title = names.get(ch, f"Chapter {ch}")
        folder = out_root / f"ch{ch:02d}-{slug(title)}"
        folder.mkdir(parents=True, exist_ok=True)
        for old in folder.glob("*.md"):
            old.unlink()
        fig_name = f"ch{ch:02d}-figures.md"
        figs = [f"# Chapter {ch}, {title}: figures sheet\n\n"
                "Every figure in this chapter's units, copied exactly. These are the only numbers a slide may show. "
                "Older figures are kept on purpose: the book, a question paper or an interviewer may quote them, "
                "so always say the year or date with a number.\n"]
        unit_rows = []
        for i, f in enumerate(files, 1):
            meta, body = front_matter(f.read_text(encoding="utf-8"))
            head, secs = sections(body)
            uid = meta.get("unit", f.stem)
            heading = head.strip().splitlines()[0].lstrip("# ").strip() if head.strip() else meta.get("title", uid)
            secs_txt = meta.get("book_sections", "").strip("[]").replace('"', "")
            about = (f"Unit {uid} of {BOOKS[subject][1]}, chapter {ch} ({title}). "
                     f"Book sections {secs_txt}, "
                     f"pages {meta.get('book_pages', '')}. Figures checked on {meta.get('data_checked', 'n/a')}.")
            keep = [f"# {heading}\n\n_{about}_\n"]
            fig_parts = []
            for num, h, txt in secs:
                if num in DROP:
                    continue
                keep.append(f"{h}{txt.rstrip()}\n")
                if num in FIGURES:
                    fig_parts.append(f"#{h}{txt.rstrip()}\n")
            name = f"u{i:02d}-{f.stem}.md"
            (folder / name).write_text("\n".join(keep).rstrip() + "\n", encoding="utf-8")
            if fig_parts:
                figs.append(f"\n## {uid}: {heading}\n_Figures checked on {meta.get('data_checked', 'n/a')}._\n\n" + "\n".join(fig_parts))
            unit_rows.append((uid, heading, name))
        (folder / fig_name).write_text("".join(figs).rstrip() + "\n", encoding="utf-8")
        p = [f"# Chapter {ch}, {title}: deck prompts for NotebookLM\n\n"
             f"One notebook for this chapter: upload every .md file in this folder as a source.\n"
             f"In Studio, open Slide Deck, pick the format and length shown, tick only the sources named, "
             f"paste the prompt into the description box, and turn on outline review.\n"
             f"After the deck is made, check every number on the slides against {fig_name}.\n"]
        p.append(f"\n## Chapter big-picture deck\nFormat: Detailed Deck. Length: Default. Sources: all.\n\n```\n"
                 + CHAPTER_PROMPT.format(fmt="detailed slide deck", n=ch, title=title,
                                         units="; ".join(re.sub(r"\s*\(.*?\)", "", h) for _, h, _ in unit_rows), fig=fig_name)
                 + "\n```\n")
        for uid, h, name in unit_rows:
            p.append(f"\n## {uid}: {h}\nFormat: Detailed Deck. Length: Default. Sources: {name} and {fig_name}.\n\n```\n"
                     + UNIT_PROMPT.format(fmt="detailed slide deck", src=name, fig=fig_name) + "\n```\n")
        (folder / "deck-prompts.md").write_text("".join(p), encoding="utf-8")
        written.append((folder, len(files)))
    return out_root, written


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--subject", default="economy", choices=sorted(BOOKS))
    ap.add_argument("--zip", help="also write zips into this folder")
    a = ap.parse_args()
    out_root, written = build(a.subject)
    for folder, n in written:
        print(f"{folder.relative_to(ROOT)}: {n} units")
    if a.zip:
        dest = Path(a.zip)
        dest.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(dest / f"{a.subject}-all-chapters.zip", "w", zipfile.ZIP_DEFLATED) as allz:
            for folder, _ in written:
                with zipfile.ZipFile(dest / f"{folder.name}.zip", "w", zipfile.ZIP_DEFLATED) as z:
                    for f in sorted(folder.iterdir()):
                        z.write(f, f.name)
                        allz.write(f, f"{folder.name}/{f.name}")
        print(f"zips in {dest}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
