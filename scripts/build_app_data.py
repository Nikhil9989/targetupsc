#!/usr/bin/env python3
"""Copy the parts of syllabus/syllabus-map.json the app needs into app/src/content/generated/.

Run after syllabus/build_map.py. CI runs it with --check and fails if the app copy is stale.
"""
import json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "syllabus" / "syllabus-map.json"
OUT = ROOT / "app" / "src" / "content" / "generated" / "syllabus.json"


def build():
    d = json.loads(SRC.read_text())
    topics = [
        {k: t[k] for k in ("id", "paper", "section", "title", "optional", "entry_ring", "pyq", "depth", "track", "anchors", "coverage", "rings") if k in t}
        | {"ncert": [f"{n['book']}:{n['chapter']}" for n in t.get("ncert", [])]}
        for t in d["topics"]
    ]
    anchors = [
        {k: a[k] for k in ("id", "cluster", "title", "question", "ca_triggers", "best_months", "topics", "by_paper", "papers_reached", "ncert_daily") if k in a}
        for a in d["anchors"]
    ]
    books = [
        {"id": b["id"], "class": b["class"], "subject": b["subject"], "title": b["title"], "chapters": [c["chapter"] for c in b["chapters"]]}
        for b in d["ncert"]["books"]
    ]
    out = {
        "version": d["meta"]["version"],
        "rings": d["meta"]["rings"],
        "ringGate": d["meta"]["ring_gate"],
        "papers": d["papers"],
        "sections": [{k: s[k] for k in ("paper", "code", "heading")} for s in d["sections"]],
        "topics": topics,
        "anchors": anchors,
        "depthQueue": d["depth_queue"],
        "gapSweep": d["gap_sweep"],
        "drill": d["drill"],
        "ncertBooks": books,
        "ncertRounds": [{k: r[k] for k in ("kind", "name", "start", "end", "what")} for r in d["ncert"]["revision"]["plan"]["rounds"]],
    }
    return json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n"


if __name__ == "__main__":
    text = build()
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text() != text:
            sys.exit("app/src/content/generated/syllabus.json is stale: run python3 scripts/build_app_data.py")
        print("app syllabus data is current")
    else:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(text)
        print(f"wrote {OUT.relative_to(ROOT)} ({len(text)//1024} KB)")
