#!/usr/bin/env python3
"""Write a Learn lesson for every anchor theme, in the shape of the hand-written A01 (monsoon) lesson.

  BASE=https://targetupsc-server.vercel.app APP_KEY=... python3 scripts/lessons/build_lessons.py [A02 A03 ...]

For each anchor without app/src/content/lessons/<id>.json (or the ones named, which are rewritten), the script
sends the syllabus map's data for that anchor plus A01 as the example to the server's /v1/lesson/write route,
checks the result (topic ids from the anchor only, regexes compile and are lowercase, counts in range, the
data table's answer is a real row) and writes the JSON with meta.src "claude". Then it regenerates
app/src/content/lessons/index.ts. A01 is never touched. A lesson that fails its checks is retried once with
the problems listed, then skipped and reported.

  --check   only validate the lessons already on disk (CI-safe, no network)
"""
from __future__ import annotations

import datetime as dt
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MAP = ROOT / "syllabus" / "syllabus-map.json"
OUT = ROOT / "app" / "src" / "content" / "lessons"
BASE = os.environ.get("BASE", "https://targetupsc-server.vercel.app").rstrip("/")
KEY = os.environ.get("APP_KEY", "")
RUBRIC = ["Intro states the link in one line", "Angles from two or more papers", "One number or example", "A way forward to end"]
EXTRA_PAPERS = {"PRE", "CSAT", "ESSAY"}


def post(path: str, body: dict, tries: int = 3) -> dict:
    data = json.dumps(body).encode()
    for i in range(tries):
        try:
            req = urllib.request.Request(BASE + path, data=data, headers={"content-type": "application/json", "x-app-key": KEY})
            with urllib.request.urlopen(req, timeout=300) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors="ignore")[:300]
            if e.code in (400, 401, 413, 422) or i == tries - 1:
                raise RuntimeError(f"{path} {e.code}: {msg}")
        except Exception:
            if i == tries - 1:
                raise
        time.sleep(5 * (i + 1))
    raise RuntimeError("unreachable")


def load_map() -> dict:
    d = json.loads(MAP.read_text())
    d["_topic"] = {t["id"]: t for t in d["topics"]}
    d["_book"] = {b["id"]: b for b in d["ncert"]["books"]}
    return d


def ncert_rows(d: dict, a: dict) -> list[dict]:
    rows = []
    for i, ref in enumerate(a["ncert_daily"]):
        bid, _, ch = ref.partition(":")
        b = d["_book"].get(bid, {})
        row = {"cl": b.get("class", ""), "b": b.get("title", bid), "t": ch, "m": 25}
        if i < 3:
            row["d"] = 1
        rows.append(row)
    return rows


def depth_of(d: dict, a: dict) -> tuple[str, str]:
    dq = d["depth_queue"]
    tid = next((t for t in a["topics"] if t in dq), None) or next((t for t in a["topics"] if d["_topic"].get(t, {}).get("depth")), None) or a["topics"][0]
    rings = d["_topic"].get(tid, {}).get("rings", {})
    return tid, "; ".join(rings.get("2") or rings.get("1") or [])


def request_for(d: dict, a: dict, exemplar: str) -> dict:
    tp = d["_topic"]
    topics = [{"id": t, "paper": tp[t]["paper"], "title": tp[t]["title"], "pyq": tp[t].get("pyq") or ""} for t in a["topics"] if t in tp]
    depth_id, depth_src = depth_of(d, a)
    return {
        "anchor": {"id": a["id"], "cluster": a["cluster"], "title": a["title"], "question": a["question"], "triggers": a.get("ca_triggers", [])[:12]},
        "topics": topics,
        "stretch": [],
        "ncert": [{k: r[k] for k in ("cl", "b", "t")} for r in ncert_rows(d, a)][:14],
        "depthId": depth_id,
        "depthSrc": depth_src[:400],
        "exemplar": exemplar,
    }


def rx(src: str) -> dict:
    return {"re": src, "flags": ""}


def to_storage(d: dict, a: dict, out: dict, idx: int) -> dict:
    """The server's answer -> the app's lesson JSON (same keys as A01.json)."""
    anchors = d["anchors"]
    nx = anchors[idx + 1] if idx + 1 < len(anchors) else None
    tp = d["_topic"]
    depth_id, depth_src = depth_of(d, a)

    def concept(c: dict) -> dict:
        return {
            "id": c["id"], "t": c["t"], "home": c["home"], "prompt": c["prompt"],
            "topicIds": [t for t in c["topicIds"] if t in a["topics"]],
            "keys": [{"k": k["k"], "re": rx(k["re"]), "card": k["card"]} for k in c["keys"]],
            "mis": [{"re": rx(m["re"]), "fix": m["fix"]} for m in c["mis"]],
            "model": c["model"],
        }

    ang = []
    for x in out["angles"]:
        y = {"p": x["p"], "ids": [t for t in x["ids"] if t in a["topics"]], "pts": x["pts"], "sq": x["sq"], "sa": x["sa"]}
        if x.get("str"):
            y["str"] = x["str"]
        if x.get("di"):
            y["di"] = 1
        ang.append(y)
    di = out["di"]
    return {
        "meta": {"src": "claude", "built": dt.date.today().isoformat(), "reviewed": False},
        "ANCHOR": {
            "id": a["id"], "n": idx + 1, "of": len(anchors), "cluster": a["cluster"], "title": a["title"], "question": a["question"],
            "answerQ": out["answerQ"],
            **({"next": {"id": nx["id"], "title": nx["title"], "q": nx["question"]}} if nx else {}),
            "topics": {t: {"p": tp[t]["paper"], "t": tp[t]["title"], "pyq": tp[t].get("pyq") or "", **({"depth": True} if t == depth_id else {})} for t in a["topics"] if t in tp},
        },
        "GUESS": out["guess"],
        "CHAIN": [{k: v for k, v in c.items() if v != "" or k != "k"} for c in out["chain"]],
        "ANG": ang,
        "DI": {"title": di["title"], "cols": di["cols"], "rows": [[r["label"], r["a"], r["b"]] for r in di["rows"]], "q": di["q"], "a": di["a"], "why": di["why"]},
        "NCERT": ncert_rows(d, a),
        "FACTS": [{"id": f"n{i + 1}", **f} for i, f in enumerate(out["facts"])],
        "DEPTH": {"id": depth_id, "mins": 90, "src": depth_src, "cps": out["depthCps"]},
        "MAP": out["map"],
        "CARDS": [{"id": f"m{i + 1}", **c} for i, c in enumerate(out["cards"])],
        "LINKS": [{"p": l["p"], "re": rx(l["re"])} for l in out["links"]],
        "EXPL": [concept(c) for c in out["explain"]],
        "TEACH": concept({**out["teach"], "id": "whole", "home": "Essay"}),
        "RUB": RUBRIC,
    }


def regexes(L: dict):
    for c in L["EXPL"] + [L["TEACH"]]:
        for k in c["keys"]:
            yield f"{c['id']} key", k["re"]["re"]
        for m in c["mis"]:
            yield f"{c['id']} misconception", m["re"]["re"]
    for l in L["LINKS"]:
        yield "link " + l["p"], l["re"]["re"]


def problems(d: dict, L: dict) -> list[str]:
    a = next((x for x in d["anchors"] if x["id"] == L["ANCHOR"]["id"]), None)
    if not a:
        return ["unknown anchor"]
    p: list[str] = []
    allowed = set(a["topics"])
    papers = set(a["by_paper"]) | EXTRA_PAPERS
    for where, src in regexes(L):
        if src != src.lower():
            p.append(f"{where}: regex has uppercase")
        if "(?<" in src:
            p.append(f"{where}: lookbehind")
        try:
            r = re.compile(src)
        except re.error as e:
            p.append(f"{where}: bad regex {src!r} ({e})")
            continue
        if r.search(""):
            p.append(f"{where}: regex matches empty text")
    for x in L["ANG"]:
        if x["p"] not in papers and not x.get("str"):
            p.append(f"angle paper {x['p']} is not one this anchor reaches")
        if any(t not in allowed for t in x["ids"]):
            p.append(f"angle {x['p']} uses topic ids outside the anchor")
        if not x["pts"]:
            p.append(f"angle {x['p']} has no points")
    covered = {x["p"] for x in L["ANG"]}
    missing = [q for q in a["by_paper"] if q not in covered]
    if missing:
        p.append("no angle for " + ", ".join(missing))
    for c in L["EXPL"] + [L["TEACH"]]:
        if not 3 <= len(c["keys"]) <= 7:
            p.append(f"concept {c['id']} has {len(c['keys'])} key ideas")
        if len(c.get("model", "").split()) < 40:
            p.append(f"concept {c['id']} model answer too short")
    if len(L["EXPL"]) < 2:
        p.append("fewer than 2 concepts")
    di = L["DI"]
    if not (2 <= len(di["rows"]) <= 6 and 0 <= di["a"] < len(di["rows"])):
        p.append("data table answer is not a row")
    for name, lo, hi in (("FACTS", 3, 8), ("CARDS", 5, 12), ("MAP", 4, 8), ("CHAIN", 3, 7), ("GUESS", 2, 4)):
        if not lo <= len(L[name]) <= hi:
            p.append(f"{name}: {len(L[name])} items")
    if len(L["DEPTH"]["cps"]) != 3:
        p.append("depth needs 3 checkpoints")
    if not L["ANCHOR"]["answerQ"].rstrip().endswith("words)"):
        p.append("answer question lacks a word limit")
    return p


def write_index() -> None:
    ids = sorted(f.stem for f in OUT.glob("A[0-9][0-9].json"))
    lines = ["// Generated by scripts/lessons/build_lessons.py. Do not edit.", ""]
    lines += [f"import {i} from './{i}.json';" for i in ids]
    lines += ["", "// eslint-disable-next-line @typescript-eslint/no-explicit-any", "export const LESSON_JSON: Record<string, any> = { " + ", ".join(ids) + " };", ""]
    (OUT / "index.ts").write_text("\n".join(lines))


def main() -> None:
    args = sys.argv[1:]
    d = load_map()
    if "--check" in args:
        bad = 0
        for f in sorted(OUT.glob("A[0-9][0-9].json")):
            if f.stem == "A01":
                continue
            ps = problems(d, json.loads(f.read_text()))
            if ps:
                bad += 1
                print(f.stem, "; ".join(ps))
        sys.exit(1 if bad else 0)
    if not KEY:
        sys.exit("Set APP_KEY (and BASE) first.")
    exemplar = json.dumps(json.loads((OUT / "A01.json").read_text()), ensure_ascii=False, separators=(",", ":"))
    want = [x for x in args if re.fullmatch(r"A\d\d", x)]
    done, failed = [], []
    for idx, a in enumerate(d["anchors"]):
        f = OUT / f"{a['id']}.json"
        if a["id"] == "A01" or (want and a["id"] not in want) or (not want and f.exists()):
            continue
        body = request_for(d, a, exemplar)
        L, ps = None, []
        for attempt in range(2):
            body["fix"] = [x[:300] for x in ps[:20]]
            try:
                L = to_storage(d, a, post("/v1/lesson/write", body), idx)
            except Exception as e:  # noqa: BLE001
                ps = [str(e)[:200]]
                continue
            ps = problems(d, L)
            if not ps:
                break
        if ps:
            failed.append((a["id"], ps))
            print(a["id"], "FAILED:", "; ".join(ps[:5]), flush=True)
            continue
        f.write_text(json.dumps(L, ensure_ascii=False, indent=1) + "\n")
        done.append(a["id"])
        print(a["id"], a["title"], "ok", flush=True)
    write_index()
    print(f"{len(done)} written, {len(failed)} failed")
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
