#!/usr/bin/env python3
"""Make slide decks straight from the book units, with every figure copied as written.

    python3 scripts/decks/make_unit_decks.py --chapter 11        # unit decks + chapter overview for chapter 11
    python3 scripts/decks/make_unit_decks.py --unit eco-11a
    python3 scripts/decks/make_unit_decks.py --all
    python3 scripts/build_decks.py                               # then turn the PDFs into slide images

Reads website/data/books.json (built from the unit .md files), writes one HTML page per deck, and has a headless
browser (render_decks.mjs, Playwright) lay the slides out and print them to decks/<subject>/<id>.pdf. The layout
happens in the browser: blocks flow onto a slide until it is full, then onto the next one, so nothing is cut off.
A NotebookLM deck saved under the same name replaces the made one.
"""
import argparse
import html
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
DATA = ROOT / "website" / "data" / "books.json"
KEEP = ["s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7", "s7a", "s8", "s9", "s10"]  # no cards, MCQs, links, flags
GROUP = {"learn": "Learn", "see": "See it", "deeper": "Go deeper", "test": "Test yourself"}


def short(t):
    return re.sub(r"\s*\(.*\)\s*$", "", t)


def chapter_of(uid):
    return int(re.match(r"[a-z]+-(\d+)", uid).group(1))


def unit_slides(u):
    """The unit as a list of sections, each {kicker, title, blocks}; the browser paginates them."""
    out = []
    for s in u["sections"]:
        if s["id"] not in KEEP:
            continue
        sec = {"kicker": GROUP.get(s["group"], ""), "title": short(s["title"]), "blocks": list(s["blocks"])}
        if s.get("special") == "tree":
            sec["tree"] = u["tree"]
        if s.get("special") == "explain":
            sec["title"] = "Explain it back"
            sec["blocks"] = [{"t": "p", "s": "Close the slides and say each answer out loud, as if teaching a Class 10 student."}] + [
                {"t": "li", "s": e["prompt"], "d": 0, "n": i + 1} for i, e in enumerate(u["explain"])
            ]
            out.append(sec)
            out.append({"kicker": "Test yourself", "title": "Did you say…", "blocks": [
                b for i, e in enumerate(u["explain"]) for b in
                [{"t": "h", "s": f"Question {i + 1}"}] + [{"t": "li", "s": k, "d": 0} for k in e["keys"]]]})
            continue
        out.append(sec)
    return out


def chapter_slides(units):
    """The big picture of a chapter: per unit its story, its first definitions and its latest figures."""
    out = []
    for u in units:
        sec = {s["id"]: s for s in u["sections"]}
        out.append({"divider": True, "kicker": "Unit", "title": u["title"], "blocks": []})
        if "s1" in sec:
            out.append({"kicker": "The big idea", "title": short(u["title"]), "blocks": sec["s1"]["blocks"]})
        if "s2" in sec:
            out.append({"kicker": "Key definitions", "title": short(u["title"]), "blocks": [b for b in sec["s2"]["blocks"] if b["t"] == "li" and b.get("d", 0) == 0][:5]})
        if "s7" in sec:
            out.append({"kicker": "Latest figures", "title": short(u["title"]), "blocks": sec["s7"]["blocks"]})
    out.append({"kicker": "Test yourself", "title": "Explain the chapter back", "blocks": [
        {"t": "li", "s": u["explain"][0]["prompt"], "d": 0, "n": i + 1} for i, u in enumerate(units) if u["explain"]]})
    return out


def page(meta, sections):
    payload = json.dumps({"meta": meta, "sections": sections}, ensure_ascii=False).replace("</", "<\\/")
    fonts = (ROOT / "website" / "fonts").as_uri()
    css = (HERE / "deck.css").read_text(encoding="utf-8").replace("FONTS", fonts)
    js = (HERE / "deck.js").read_text(encoding="utf-8")
    return (f"<!doctype html><html><head><meta charset='utf-8'><title>{html.escape(meta['title'])}</title>"
            f"<style>{css}</style></head><body><div id='deck'></div>"
            f"<script>window.DECK={payload};</script><script>{js}</script></body></html>")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--chapter", type=int, nargs="+")
    g.add_argument("--unit", nargs="+")
    g.add_argument("--all", action="store_true")
    ap.add_argument("--subject", default="economy")
    ap.add_argument("--no-overview", action="store_true", help="skip the chapter big-picture decks")
    a = ap.parse_args()

    data = json.loads(DATA.read_text(encoding="utf-8"))
    s = next(x for x in data["subjects"] if x["id"] == a.subject)
    b = s["books"][0]
    chap = {int(c["n"]): c["title"] for st in b["stages"] for c in st["chapters"]}
    units = s["units"]
    if a.unit:
        pick = [u for u in units if u["id"] in a.unit]
    elif a.chapter:
        pick = [u for u in units if chapter_of(u["id"]) in a.chapter]
    else:
        pick = units
    jobs = []
    for u in pick:
        n = chapter_of(u["id"])
        meta = {"id": u["id"], "title": u["title"], "kicker": f"Chapter {n} · {chap.get(n, '')}",
                "sub": f"{b['title']}, pages {u['pages']}", "checked": u["checked"], "foot": short(u["title"])}
        jobs.append((u["id"], page(meta, unit_slides(u))))
    if not a.unit and not a.no_overview:
        for n in sorted({chapter_of(u["id"]) for u in pick}):
            us = [u for u in units if chapter_of(u["id"]) == n]
            meta = {"id": f"ch{n:02d}", "title": f"Chapter {n}: {chap.get(n, '')}", "kicker": "The big picture",
                    "sub": f"{b['title']} · {len(us)} units", "checked": max(u["checked"] for u in us), "foot": f"Chapter {n}: {chap.get(n, '')}"}
            jobs.append((f"ch{n:02d}", page(meta, chapter_slides(us))))

    out = ROOT / "decks" / a.subject
    out.mkdir(parents=True, exist_ok=True)
    # Never write over a deck you saved yourself (from NotebookLM): only files this script made are remade.
    made_list = out / ".made"
    made = set(made_list.read_text().split()) if made_list.is_file() else set()
    skipped = [d for d, _ in jobs if (out / f"{d}.pdf").exists() and d not in made]
    jobs = [(d, doc) for d, doc in jobs if d not in skipped]
    for d in skipped:
        print(f"{d}: kept your own deck (delete decks/{a.subject}/{d}.pdf to make one instead)")
    with tempfile.TemporaryDirectory() as tmp:
        pairs = []
        for did, doc in jobs:
            f = Path(tmp) / f"{did}.html"
            f.write_text(doc, encoding="utf-8")
            pairs.append(f"{f}={out / (did + '.pdf')}")
        if pairs:
            subprocess.run(["node", str(HERE / "render_decks.mjs"), *pairs], check=True)
    made_list.write_text("\n".join(sorted(made | {d for d, _ in jobs})) + "\n")
    print(f"{len(jobs)} decks in {out.relative_to(ROOT)}/. Next: python3 scripts/build_decks.py")
    return 0


if __name__ == "__main__":
    sys.exit(main())
