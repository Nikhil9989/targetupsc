#!/usr/bin/env python3
"""Build the PYQ bank from UPSC's official question papers.

  BASE=https://targetupsc-server.vercel.app APP_KEY=... python3 scripts/pyq/build_pyq.py [paper-id ...]

For each paper in sources.json:
  1. download the official PDF from upsc.gov.in and render each page to a grey JPEG;
  2. read each page with Claude vision through the server (/v1/pyq/page): English text exactly as printed;
  3. cross-check every question against an independent Tesseract OCR of the same page and flag any whose
     words don't match (a transcription slip or a hallucination would show up here);
  4. tag every question to syllabus topic IDs, and for Prelims work out an answer (/v1/pyq/tag);
  5. apply official answer keys from keys.json where we have them (source "official"); otherwise the
     answer stays marked "claude" with a confidence level.

Writes app/src/content/pyq/<id>.json and app/src/content/pyq/index.json. Work is cached under
.pyq-cache/ (not committed), so re-runs only redo what changed. Needs pdftoppm and tesseract.
"""
import base64
import concurrent.futures as cf
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
CACHE = ROOT / ".pyq-cache"
OUT = ROOT / "app/src/content/pyq"
BASE = os.environ.get("BASE", "https://targetupsc-server.vercel.app").rstrip("/")
KEY = os.environ.get("APP_KEY", "")
WORKERS = int(os.environ.get("WORKERS", "4"))


def post(path: str, body: dict, tries: int = 4) -> dict:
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
        except Exception as e:  # network, timeouts
            if i == tries - 1:
                raise
        time.sleep(5 * (i + 1))
    raise RuntimeError("unreachable")


def pages(paper: dict) -> list[Path]:
    d = CACHE / paper["id"]
    d.mkdir(parents=True, exist_ok=True)
    if not list(d.glob("p-*.jpg")):
        pdf = d / "paper.pdf"
        if not pdf.exists():
            urllib.request.urlretrieve(paper["url"], pdf)
        subprocess.run(["pdftoppm", "-r", "170", "-gray", "-jpeg", "-jpegopt", "quality=80", str(pdf), str(d / "p")], check=True)
        pdf.unlink()
    return sorted(d.glob("p-*.jpg"), key=lambda p: int(re.search(r"(\d+)", p.stem).group(1)))


def ocr(img: Path) -> str:
    out = img.with_suffix(".ocr.txt")
    if not out.exists():
        env = dict(os.environ, OMP_THREAD_LIMIT="1")
        txt = subprocess.run(["tesseract", str(img), "-", "-l", "eng", "--psm", "4"], capture_output=True, text=True, env=env).stdout
        out.write_text(txt)
    return out.read_text()


EN_WORDS = re.compile(r"[A-Za-z]{4,}")


def looks_english(txt: str) -> bool:
    common = {"which", "following", "statements", "correct", "consider", "with", "reference", "given", "above", "answer", "words", "discuss", "examine", "explain", "india", "their", "what", "how", "the", "and"}
    return sum(1 for w in re.findall(r"[A-Za-z]+", txt.lower()) if w in common) >= 8


def read_page(paper: dict, img: Path) -> dict:
    out = img.with_suffix(".json")
    if out.exists():
        return json.loads(out.read_text())
    if not looks_english(ocr(img)):
        res = {"english": False, "questions": []}
    else:
        n = int(re.search(r"(\d+)", img.stem).group(1))
        res = post("/v1/pyq/page", {"stage": paper["stage"], "year": paper["year"], "paper": paper["paper"], "page": n, "image": {"mediaType": "image/jpeg", "data": base64.b64encode(img.read_bytes()).decode()}})
    out.write_text(json.dumps(res, ensure_ascii=False))
    return res


def norm_words(s: str) -> list[str]:
    return [w.lower() for w in EN_WORDS.findall(s)]


def merge(paper: dict, per_page: list[tuple[Path, dict]]) -> list[dict]:
    """Join questions split across pages and attach the page number and an OCR cross-check."""
    qs: list[dict] = []
    for img, res in per_page:
        page = int(re.search(r"(\d+)", img.stem).group(1))
        ocr_words = set(norm_words(ocr(img)))
        for q in res.get("questions", []):
            q = {"part": "", "section": "", "q": "", "st": [], "tail": "", "o": [], "marks": 0, "words": 0, "complete": True, **q}
            key = (q["n"], q.get("part", ""))
            if qs and (qs[-1]["n"], qs[-1]["part"]) == key and not qs[-1]["complete"]:
                prev = qs[-1]
                prev["q"] = (prev["q"] + " " + q["q"]).strip()
                prev["st"] += q.get("st", [])
                prev["tail"] = q.get("tail") or prev["tail"]
                prev["o"] = q.get("o") or prev["o"]
                prev["marks"] = q.get("marks") or prev["marks"]
                prev["words"] = q.get("words") or prev["words"]
                prev["complete"] = q.get("complete", True)
                prev["pages"].append(page)
                prev["_ocr"] |= ocr_words
                continue
            qs.append({**q, "part": q.get("part", ""), "section": q.get("section", ""), "pages": [page], "_ocr": set(ocr_words)})
    for q in qs:
        words = norm_words(" ".join([q["q"], *q.get("st", []), q.get("tail", ""), *q.get("o", [])]))
        hit = sum(1 for w in words if w in q["_ocr"])
        q["ocrMatch"] = round(hit / len(words), 2) if words else 1.0
        del q["_ocr"]
    return qs


def syllabus() -> list[dict]:
    m = json.loads((ROOT / "syllabus/syllabus-map.json").read_text())
    return [{"id": t["id"], "title": t["title"]} for t in m["topics"]]


def relevant_topics(paper: dict, topics: list[dict]) -> list[dict]:
    p = paper["paper"]
    prefixes = {
        "GS1": ["PRE.", "GS1."] if paper["stage"] == "prelims" else ["GS1."],
        "GS2": ["GS2."],
        "GS3": ["GS3."],
        "GS4": ["GS4."],
        "ESSAY": ["ESSAY.", "GS1.", "GS2.", "GS3.", "GS4."],
        "PSIR1": ["PSIR1."],
        "PSIR2": ["PSIR2."],
        "STAT1": ["STAT1."],
        "STAT2": ["STAT2."],
    }.get(p, [""])
    if paper["stage"] == "prelims":
        prefixes = ["PRE.", "GS1.", "GS2.", "GS3."]
    sel = [t for t in topics if any(t["id"].startswith(x) for x in prefixes)]
    return sel or topics


def tag(paper: dict, qs: list[dict], topics: list[dict]) -> None:
    cache = CACHE / paper["id"] / "tags.json"
    done = json.loads(cache.read_text()) if cache.exists() else {}
    todo = [q for q in qs if q["id"] not in done and q["q"].strip()]
    for i in range(0, len(todo), 20):
        batch = todo[i : i + 20]
        res = post(
            "/v1/pyq/tag",
            {
                "stage": paper["stage"],
                "year": paper["year"],
                "paper": paper["paper"],
                "syllabus": topics[:400],
                "questions": [{"id": q["id"], "q": q["q"][:4000], "st": q.get("st", [])[:12], "tail": q.get("tail", ""), "o": q.get("o", [])[:4]} for q in batch],
            },
        )
        for it in res["items"]:
            done[it["id"]] = it
        cache.write_text(json.dumps(done, ensure_ascii=False))
    valid = {t["id"] for t in topics}
    for q in qs:
        t = done.get(q["id"])
        if not t:
            continue
        q["t"] = [x for x in t["topicIds"] if x in valid][:3]
        if paper["stage"] == "prelims":
            if 0 <= t["answer"] <= 3:
                q["a"] = t["answer"]
                q["ans"] = {"by": "claude", "confidence": t["confidence"]}
            q["x"] = t["why"]
        else:
            q["directive"] = t["directive"]
            q["gist"] = t["why"]


def apply_keys(paper: dict, qs: list[dict]) -> int:
    keys = json.loads((HERE / "keys.json").read_text()).get(paper["id"]) if (HERE / "keys.json").exists() else None
    if not isinstance(keys, dict) or "answers" not in keys:
        return 0
    n = 0
    for q in qs:
        k = keys["answers"].get(str(q["n"]))
        if k is None:
            continue
        # on a second run, compare the key with Claude's own answer again, not with the last key's
        before = q.get("ans", {}).get("claudeDisagreed")
        if before:
            q["a"] = "abcd".index(before)
        if k == "dropped":
            q["ans"] = {"by": "official", "dropped": True, "source": keys["source"]}
            q.pop("a", None)
        else:
            official = "abcd".index(k)
            if q.get("a") is not None and q["a"] != official:
                q["ans"] = {"by": "official", "source": keys["source"], "claudeDisagreed": "abcd"[q["a"]]}
            else:
                q["ans"] = {"by": "official", "source": keys["source"]}
            q["a"] = official
        n += 1
    return n


def build(paper: dict, topics: list[dict]) -> dict:
    imgs = pages(paper)
    with cf.ThreadPoolExecutor(WORKERS) as ex:
        results = list(ex.map(lambda im: (im, read_page(paper, im)), imgs))
    qs = merge(paper, results)
    for q in qs:
        q["id"] = f"{paper['id']}-{q['n']}{q['part']}".replace(" ", "")
    tag(paper, qs, relevant_topics(paper, topics))
    keyed = apply_keys(paper, qs)
    out = {
        "id": paper["id"],
        "stage": paper["stage"],
        "year": paper["year"],
        "paper": paper["paper"],
        "exam": paper["exam"],
        "source": {"url": paper["url"], "publisher": "UPSC", "note": "Question text transcribed from the official scan; check the PDF if anything looks off."},
        "answers": "official" if keyed and paper["stage"] == "prelims" else ("claude" if paper["stage"] == "prelims" else "none"),
        "questions": [],
    }
    for q in qs:
        item = {k: v for k, v in q.items() if k not in ("complete",) and v not in ("", [], None, 0)}
        if q["ocrMatch"] < 0.8:
            item["check"] = True
        out["questions"].append(item)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{paper['id']}.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    return out


def write_index() -> None:
    rows = []
    for f in sorted(OUT.glob("[PM]20*.json")):
        d = json.loads(f.read_text())
        qs = d["questions"]
        rows.append(
            {
                "id": d["id"],
                "stage": d["stage"],
                "year": d["year"],
                "paper": d["paper"],
                "count": len(qs),
                "answers": d["answers"],
                "official": sum(1 for q in qs if q.get("ans", {}).get("by") == "official"),
                "check": sum(1 for q in qs if q.get("check")),
                "url": d["source"]["url"],
            }
        )
    (OUT / "index.json").write_text(json.dumps({"built": time.strftime("%Y-%m-%d"), "papers": rows}, indent=1) + "\n")
    files = sorted(OUT.glob("[PM]20*.json"), key=lambda f: (f.stem[0] != "P", -int(f.stem[1:5]), f.stem))
    names = [re.sub(r"\W", "_", f.stem) for f in files]
    ts = ["// Generated by scripts/pyq/build_pyq.py. Do not edit by hand.", "import type { PyqPaper } from '../pyq';", ""]
    ts += [f"import {n} from './{f.name}';" for n, f in zip(names, files)]
    ts += ["", f"export const PAPERS: PyqPaper[] = [{', '.join(names)}] as unknown as PyqPaper[];", ""]
    (OUT / "papers.ts").write_text("\n".join(ts))


def rekey() -> None:
    """Apply keys.json to the papers already in the app. Needs no server and no APP_KEY."""
    for f in sorted(OUT.glob("P20*.json")):
        d = json.loads(f.read_text())
        n = apply_keys(d, d["questions"])
        if n:
            d["answers"] = "official"
            f.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n")
        wrong = [f"{q['n']} {q['ans']['claudeDisagreed']}>{'abcd'[q['a']]}" for q in d["questions"] if q.get("ans", {}).get("claudeDisagreed")]
        print(f"{d['id']}: {n} from the key; Claude differed on {', '.join(wrong) or 'none'}")
    write_index()


def main() -> None:
    if "--keys" in sys.argv:
        return rekey()
    if not KEY:
        sys.exit("Set APP_KEY (and BASE) first.")
    papers = json.loads((HERE / "sources.json").read_text())["papers"]
    want = set(sys.argv[1:])
    topics = syllabus()
    for p in papers:
        if want and p["id"] not in want and not any(p["id"].startswith(w) for w in want):
            continue
        t0 = time.time()
        try:
            d = build(p, topics)
            qs = d["questions"]
            print(f"{p['id']}: {len(qs)} questions, {sum(1 for q in qs if q.get('check'))} to check, {time.time() - t0:.0f}s", flush=True)
        except Exception as e:
            print(f"{p['id']}: FAILED {e}", flush=True)
    write_index()


if __name__ == "__main__":
    main()
