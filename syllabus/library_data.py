"""Embed the syllabus map into the Library screen.

Reads syllabus/syllabus-map.json (written by build_map.py) and rewrites the
compact data block in prototype/screens/library-notes.html, between the
markers /*DATA*/ and /*END*/. Run it after build_map.py whenever the map
changes:  python3 syllabus/library_data.py
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "syllabus" / "syllabus-map.json"
HTML = ROOT / "prototype" / "screens" / "library-notes.html"

SHORT = {"PRE": "Prelims GS", "CSAT": "CSAT", "LANG": "Telugu (A)", "ENG": "English (B)",
         "ESSAY": "Essay", "GS1": "GS I", "GS2": "GS II", "GS3": "GS III", "GS4": "GS IV",
         "PSIR1": "PSIR 1", "PSIR2": "PSIR 2", "STAT1": "Stats 1", "STAT2": "Stats 2"}
GROUP = {"PRE": 0, "CSAT": 0, "GS1": 1, "GS2": 1, "GS3": 1, "GS4": 1, "ESSAY": 1,
         "PSIR1": 2, "PSIR2": 2, "STAT1": 2, "STAT2": 2, "LANG": 3, "ENG": 3}
COV = {"anchor": "a", "depth_slot": "d", "drill": "r", "gap_sweep": "g"}


def build():
    d = json.loads(SRC.read_text())
    rings, ring_ix = [], {}
    topics = []
    for t in d["topics"]:
        key = json.dumps([t["rings"].get(str(i), []) for i in range(1, 5)])
        if key not in ring_ix:
            ring_ix[key] = len(rings)
            rings.append(json.loads(key))
        topics.append([t["id"], t["title"], t["pyq"], 1 if t["depth"] else 0, COV[t["coverage"]],
                       ring_ix[key], t["anchors"], [[n["book"], n["chapter"]] for n in t["ncert"]]])
    papers = [[p["id"], SHORT[p["id"]], p["name"], GROUP[p["id"]]] for p in d["papers"]]
    sections = [[s["paper"], s["code"], s["heading"]] for s in d["sections"]]
    books = {b["id"]: f'{b["class"]} {b["subject"]}: {b["title"]}' for b in d["ncert"]["books"]}
    anchors = {a["id"]: a["title"] for a in d["anchors"]}
    return {"papers": papers, "sections": sections, "rings": rings, "books": books,
            "anchors": anchors, "topics": topics}


def main():
    data = json.dumps(build(), ensure_ascii=False, separators=(",", ":"))
    html = HTML.read_text()
    new, n = re.subn(r"/\*DATA\*/.*?/\*END\*/", lambda _: "/*DATA*/" + data + "/*END*/", html, flags=re.S)
    if n != 1:
        raise SystemExit("data markers not found in " + str(HTML))
    HTML.write_text(new)
    print(f"library-notes.html: {len(build()['topics'])} topics embedded")


if __name__ == "__main__":
    main()
