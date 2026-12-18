#!/usr/bin/env python3
"""Turn the book maps and the written study units into the app's data.

Reads  syllabus/books/<subject>.json            (from syllabus/books.py)
       syllabus/books/<subject>/units/*.md       (study units, one per day-sized chunk)
Writes app/src/content/generated/books.json

Hierarchy in the output: subject > ring (stage) > chapter > TOC section > unit. Each unit keeps its
15 parts as sections of typed blocks, plus the parts the app makes interactive: the concept tree
(mind map), flashcards, MCQs and explain-back prompts.

Run after editing a unit or the book map. CI runs it with --check.
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
BOOKS = ROOT / "syllabus" / "books"
OUT = ROOT / "app" / "src" / "content" / "generated" / "books.json"
# The website reads the same data (website/README.md).
WEB_OUT = ROOT / "website" / "data" / "books.json"

# Which group each part of a unit belongs to in the reader (matched on the section title).
GROUPS = [
    ("learn", "Learn", ["before you start", "big idea", "definitions", "how it is built"]),
    ("see", "See it", ["concept tree", "memory hooks", "on the board"]),
    ("deeper", "Go deeper", ["india's system", "live data", "then and now", "common confusions", "links to other", "refresh"]),
    ("test", "Test yourself", ["explain it back", "flashcards", "practice"]),
]


def group_of(title):
    t = title.lower()
    for gid, _, keys in GROUPS:
        if any(k in t for k in keys):
            return gid
    raise SystemExit(f"unit section '{title}' fits no group; add it to GROUPS")


def front_matter(text):
    m = re.match(r"---\n(.*?)\n---\n", text, re.S)
    if not m:
        raise SystemExit("unit has no front matter")
    meta = {}
    for line in m.group(1).splitlines():
        line = re.sub(r"\s+#.*$", "", line)
        if ":" not in line:
            continue
        k, v = line.split(":", 1)
        v = v.strip()
        if v.startswith("["):
            v = json.loads(v) if '"' in v else [x.strip() for x in v.strip("[]").split(",") if x.strip()]
        else:
            v = v.strip('"')
        meta[k.strip()] = v
    return meta, text[m.end():]


def blocks(lines):
    """Markdown lines to typed blocks: h, p, li (d = depth, n = number), table, pre, quote."""
    out, i = [], 0
    while i < len(lines):
        ln = lines[i]
        if not ln.strip():
            i += 1
            continue
        if ln.startswith("```"):
            j = i + 1
            while j < len(lines) and not lines[j].startswith("```"):
                j += 1
            out.append({"t": "pre", "s": "\n".join(lines[i + 1:j])})
            i = j + 1
            continue
        if ln.startswith("### "):
            out.append({"t": "h", "s": ln[4:].strip()})
        elif ln.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{3,}:?", c) for c in cells):
                    rows.append(cells)
                i += 1
            out.append({"t": "table", "rows": rows})
            continue
        elif ln.startswith(">"):
            out.append({"t": "quote", "s": ln.lstrip("> ").strip()})
        else:
            m = re.match(r"^(\s*)(?:([-*])|(\d+)\.)\s+(.*)$", ln)
            if m:
                b = {"t": "li", "s": m.group(4).strip(), "d": len(m.group(1)) // 2}
                if m.group(3):
                    b["n"] = int(m.group(3))
                out.append(b)
            elif out and out[-1]["t"] == "li" and ln.startswith("   "):
                out[-1]["s"] += "\n" + ln.strip()
            else:
                out.append({"t": "p", "s": ln.strip()})
        i += 1
    return out


def tree_from(pre):
    """The concept tree drawn with ├── └── │ into MapNode {k, a, kids}."""
    lines = [l for l in pre.splitlines() if l.strip()]
    root = {"k": lines[0].strip(), "kids": []}
    stack = [(-1, root)]
    for l in lines[1:]:
        m = re.match(r"^([│ ]*)[├└]── (.*)$", l)
        if not m:
            raise SystemExit(f"concept tree line not understood: {l!r}")
        depth = len(m.group(1)) // 4
        label = m.group(2).strip()
        k, _, a = label.partition(": ")
        if " (" in k and k.endswith(")") and not a:
            k, a = k.split(" (", 1)
            a = a[:-1]
        node = {"k": k.strip()}
        if a:
            node["a"] = a.strip()
        while stack[-1][0] >= depth:
            stack.pop()
        stack[-1][1].setdefault("kids", []).append(node)
        stack.append((depth, node))
    return root


def plain(s):
    return re.sub(r"\*\*|(?<!\w)\*(?!\s)|(?<!\s)\*(?!\w)", "", s).strip()


def cards_from(bl):
    cards = []
    for b in bl:
        if b["t"] == "li" and b["s"].startswith("Q:"):
            m = re.match(r"Q:\s*(.*?)\s+A:\s*(.*)$", b["s"], re.S)
            if not m:
                raise SystemExit(f"flashcard not understood: {b['s']!r}")
            a = m.group(2).strip()
            refresh = "refresh" in a.lower()
            a = re.sub(r"\s*\*Refresh[^*]*\*", "", a).strip()
            c = {"q": plain(m.group(1)), "a": plain(a)}
            if refresh:
                c["refresh"] = True
            cards.append(c)
    return cards


def mcqs_from(bl):
    qs, cur = [], None
    for b in bl:
        if b["t"] == "li" and b.get("n") and b["d"] == 0:
            text = b["s"]
            parts = text.split("\n")
            q = {"q": parts[0], "options": [], "answer": None, "why": ""}
            for extra in parts[1:]:
                if re.match(r"^\(a\)", extra):
                    q["options"] = [plain(o).strip().rstrip(".") for o in re.split(r"\s*\([a-d]\)\s*", extra) if o.strip()]
                else:
                    m = re.match(r"^\*\*Answer: \(?([a-d])\)?\.\*\*\s*(.*)$", extra)
                    if m:
                        q["answer"] = "abcd".index(m.group(1))
                        q["why"] = plain(m.group(2))
                    else:
                        q["q"] += " " + extra
            q["q"] = plain(q["q"])
            if len(q["options"]) == 4 and q["answer"] is not None:
                qs.append(q)
                cur = q
            else:
                raise SystemExit(f"MCQ not understood: {text!r}")
        elif b["t"] in ("p", "h") and "Mains" in b["s"]:
            break
    return qs


def explains_from(bl):
    out = []
    for b in bl:
        if b["t"] == "p" and b["s"].startswith("**Prompt"):
            m = re.match(r"\*\*Prompt \d+ \(([^)]*)\):\*\*\s*(.*)$", b["s"])
            out.append({"kind": m.group(1) if m else "", "prompt": plain(m.group(2) if m else b["s"]).strip('"'), "keys": []})
        elif b["t"] == "li" and out and b["d"] == 0 and not b.get("n"):
            out[-1]["keys"].append(plain(b["s"]))
    return out


def parse_unit(path):
    meta, body = front_matter(path.read_text())
    m = re.search(r"^# (.+)$", body, re.M)
    title = m.group(1).strip()
    parts = re.split(r"^## ", body[m.end():], flags=re.M)[1:]
    sections, extra = [], {}
    for part in parts:
        head, _, rest = part.partition("\n")
        num, _, name = head.partition(". ")
        name = name or head
        bl = blocks(rest.splitlines())
        sec = {"id": "s" + num.strip(), "title": name.strip(), "group": group_of(name), "blocks": bl}
        low = name.lower()
        if "concept tree" in low:
            pre = next(b for b in bl if b["t"] == "pre")
            extra["tree"] = tree_from(pre["s"])
            sec["blocks"] = [b for b in bl if b["t"] != "pre"]
            sec["special"] = "tree"
        elif "flashcards" in low:
            extra["cards"] = cards_from(bl)
            sec["special"] = "cards"
            sec["blocks"] = []
        elif "practice" in low:
            extra["mcqs"] = mcqs_from(bl)
            sec["special"] = "mcqs"
            cut = next((i for i, b in enumerate(bl) if "Mains" in b["s"] if "s" in b), len(bl))
            sec["blocks"] = bl[cut:]
        elif "then and now" in low:
            # Nikhil: old figures are kept beside the new ones, to show the trend and to answer
            # a question or interviewer quoting an older number.
            tb = next((b for b in bl if b["t"] == "table"), None)
            if not tb or len(tb["rows"]) < 4:
                raise SystemExit(f"{path.name}: 'Then and now' needs a table with at least 3 rows")
            extra["trend"] = tb["rows"]
            sec["special"] = "trend"
        elif "explain it back" in low:
            extra["explain"] = explains_from(bl)
            sec["special"] = "explain"
            sec["blocks"] = []
        sections.append(sec)
    u = {
        "id": meta["unit"], "title": title, "book": meta.get("book"),
        "bookSections": meta.get("book_sections", []), "pages": meta.get("book_pages", ""),
        "syllabus": meta.get("syllabus", []), "anchors": meta.get("anchors", []),
        "ring1": meta.get("ring1_ncert", []), "buildsOn": meta.get("builds_on", []),
        "time": meta.get("time", ""), "checked": meta.get("data_checked", ""), "fills": meta.get("fills", []),
        "sections": sections, "cards": extra.get("cards", []), "mcqs": extra.get("mcqs", []),
        "explain": extra.get("explain", []), "tree": extra.get("tree"), "trend": extra.get("trend"),
    }
    problems = []
    if not u["tree"]:
        problems.append("no concept tree")
    if len(u["cards"]) < 5:
        problems.append("fewer than 5 flashcards")
    if not u["mcqs"]:
        problems.append("no MCQs")
    if not u["explain"]:
        problems.append("no explain-back prompt")
    if problems:
        raise SystemExit(f"{path.name}: " + ", ".join(problems))
    return u


def compact_toc(nodes):
    return [[n["n"], n["title"], n["page"], n["layer"], n["topics"], compact_toc(n["children"])] + ([n["stale"]] if n.get("stale") and not n["children"] else [])
            for n in nodes]


def toc_numbers(nodes):
    for n in nodes:
        yield n["n"]
        yield from toc_numbers(n["children"])


def unit_coverage(d, units):
    """What the units still leave out: book entries, syllabus lines and thin spots (Nikhil: no topic uncovered)."""
    taught = {n for u in units for n in u["bookSections"]}
    entries = [n for b in d["books"] for n in toc_numbers(b["toc"])]
    on_syllabus = {t for u in units for t in u["syllabus"]}
    filled = {f for u in units for f in u["fills"]}
    return {
        "entries": len(entries),
        "taught": sum(1 for n in entries if n in taught),
        "missing": [n for n in entries if n not in taught],
        "topicsMissing": [c["topic"] for c in d["coverage"] if c["topic"] not in on_syllabus],
        "thinOpen": [t["topic"] + ": " + t["need"] for t in d["thin_spots"] if t["topic"] not in filled],
    }


def build():
    subjects = []
    for f in sorted(BOOKS.glob("*.json")):
        d = json.loads(f.read_text())
        s = d["subject"]
        units = [parse_unit(p) for p in sorted((BOOKS / s / "units").glob("*.md")) if p.name != "README.md"] if (BOOKS / s / "units").exists() else []
        books = []
        for b in d["books"]:
            mine = [u for u in units if u["book"] == b["id"]]
            unit_of = {}
            for u in mine:
                for n in u["bookSections"]:
                    unit_of.setdefault(n, []).append(u["id"])
            books.append({
                "id": b["id"], "title": b["title"], "publisher": b["publisher"], "edition": b["edition"],
                "dataAsOf": b["data_as_of"], "ring": b["ring"], "chapters": b["chapters"], "entries": b["entries"],
                "pagesByLayer": b["pages_by_layer"],
                "stages": [{"name": st["name"], "chapters": st["chapters"]} for st in b["stages"]],
                "toc": compact_toc(b["toc"]),
                "unitOf": unit_of,
            })
        subjects.append({
            "id": s, "title": s.title(), "layers": d["layers"], "books": books,
            "unitCoverage": unit_coverage(d, units),
            "coverage": d["coverage"], "thin": d["thin_spots"], "topicTitles": d["topic_titles"],
            "units": units,
        })
    return {"v": 1, "subjects": subjects}


def main():
    text = json.dumps(build(), ensure_ascii=False, separators=(",", ":")) + "\n"
    if "--check" in sys.argv:
        for o in (OUT, WEB_OUT):
            if not o.exists() or o.read_text() != text:
                sys.exit(f"{o.relative_to(ROOT)} is stale: run python3 scripts/build_book_units.py")
        print("books.json is up to date (app and website)")
        if "--strict" in sys.argv:
            for sub in json.loads(text)["subjects"]:
                c = sub["unitCoverage"]
                no_trend = [u["id"] for u in sub["units"] if not u.get("trend")]
                if no_trend:
                    sys.exit(f"{sub['id']}: units without a 'Then and now' table: {' '.join(no_trend)}")
                if c["missing"] or c["topicsMissing"] or c["thinOpen"]:
                    sys.exit(f"{sub['id']}: units leave gaps ({len(c['missing'])} entries, {c['topicsMissing']}, {len(c['thinOpen'])} thin spots); run with --gaps")
        return
    for o in (OUT, WEB_OUT):
        o.parent.mkdir(parents=True, exist_ok=True)
        o.write_text(text)
    d = json.loads(text)
    for s in d["subjects"]:
        c = s["unitCoverage"]
        print(f"{s['id']}: {len(s['units'])} units, {sum(len(u['cards']) for u in s['units'])} cards, {sum(len(u['mcqs']) for u in s['units'])} MCQs")
        print(f"  book entries taught: {c['taught']} of {c['entries']}; syllabus lines without a unit: {len(c['topicsMissing'])}; thin spots open: {len(c['thinOpen'])}")
        no_trend = [u["id"] for u in s["units"] if not u.get("trend")]
        print(f"  units with a 'Then and now' table: {len(s['units']) - len(no_trend)} of {len(s['units'])}")
        if "--gaps" in sys.argv:
            print("  no 'Then and now' yet:", " ".join(no_trend))
            print("  missing entries:", " ".join(c["missing"]))
            print("  topics:", c["topicsMissing"])
            print("  thin:", c["thinOpen"])


if __name__ == "__main__":
    main()
