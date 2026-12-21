#!/usr/bin/env python3
"""Turn slide decks exported from NotebookLM (PDF or PowerPoint) into slide images for the app and website.

    pip install pymupdf pillow python-pptx      # once
    python3 scripts/build_decks.py              # convert every deck dropped into decks/<subject>/
    python3 scripts/build_decks.py --remove eco-11a
    python3 scripts/build_decks.py --check      # CI: manifest, images and app copy agree

Name each file after its unit or chapter, then an optional label:
    decks/economy/eco-11a.pdf               the deck for unit eco-11a
    decks/economy/eco-11a-presenter.pdf     a second deck for it, labelled "Presenter"
    decks/economy/ch11.pptx                 the big-picture deck for chapter 11

The originals stay on your PC (decks/ is ignored by git); only the slide images are committed:
website/decks/<subject>/<id>/NN.webp, listed in website/data/decks.json and app/src/content/generated/decks.json.
The app and website read both from GitHub, so a pushed deck shows up without a new APK or redeploy.
"""
import argparse
import hashlib
import io
import json
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INBOX = ROOT / "decks"
OUT = ROOT / "website" / "decks"
WEB_MANIFEST = ROOT / "website" / "data" / "decks.json"
APP_MANIFEST = ROOT / "app" / "src" / "content" / "generated" / "decks.json"
TOCS = {"economy": "studyiq-indian-economy-2e.toc"}
WIDTH = 1600  # px; sharp on a laptop or TV, about 100-200 KB a slide
QUALITY = 80


def unit_titles(subject):
    out = {}
    for f in sorted((ROOT / "syllabus/books" / subject / "units").glob("*.md")):
        text = f.read_text(encoding="utf-8")
        uid = re.search(r"(?m)^unit:\s*(\S+)", text)
        h1 = re.search(r"(?m)^# (.+)$", text)
        if uid:
            out[uid.group(1)] = h1.group(1).strip() if h1 else uid.group(1)
    return out


def chapter_titles(subject):
    toc = ROOT / "syllabus/books" / subject / TOCS.get(subject, "")
    names = {}
    if toc.is_file():
        for line in toc.read_text(encoding="utf-8").splitlines():
            n, _, rest = line.partition("|")
            if n.isdigit():
                names[int(n)] = rest.split("|")[0]
    return names


def identify(subject, stem, units, chapters):
    """File stem -> (unit, chapter, label, title)."""
    s = stem.lower()
    for uid in sorted(units, key=len, reverse=True):
        if s == uid or s.startswith(uid + "-"):
            label = s[len(uid):].strip("-").replace("-", " ").capitalize()
            ch = int(re.match(r"[a-z]+-(\d+)", uid).group(1))
            return uid, ch, label, units[uid]
    m = re.match(r"(?:[a-z]+-)?ch(?:apter)?-?(\d+)(.*)$", s)
    if m:
        ch = int(m.group(1))
        label = m.group(2).strip("-").replace("-", " ").capitalize()
        return None, ch, label, f"Chapter {ch}: {chapters.get(ch, '')}".rstrip(": ")
    raise SystemExit(f"{stem}: name it after a unit (eco-11a.pdf) or a chapter (ch11.pdf)")


def pdf_pages(path):
    import pymupdf
    from PIL import Image

    doc = pymupdf.open(path)
    for page in doc:
        zoom = WIDTH / page.rect.width
        pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
        yield Image.frombytes("RGB", (pix.width, pix.height), pix.samples)


def pptx_pages(path):
    """NotebookLM puts each slide in as one full-slide picture; take it as it is. Otherwise go through PDF."""
    from PIL import Image
    from pptx import Presentation
    from pptx.enum.shapes import MSO_SHAPE_TYPE

    prs = Presentation(path)
    area = prs.slide_width * prs.slide_height
    pics = []
    for slide in prs.slides:
        big = [sh for sh in slide.shapes if sh.shape_type == MSO_SHAPE_TYPE.PICTURE and sh.width * sh.height >= 0.9 * area]
        text = any(sh.has_text_frame and sh.text_frame.text.strip() for sh in slide.shapes)
        if len(big) != 1 or text:
            pics = None
            break
        pics.append(big[0].image.blob)
    if pics is not None:
        for blob in pics:
            yield Image.open(io.BytesIO(blob)).convert("RGB")
        return
    office = shutil.which("soffice") or shutil.which("libreoffice")
    if not office:
        raise SystemExit(f"{path.name}: this PowerPoint has editable slides; export the deck as PDF from NotebookLM instead")
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([office, "--headless", "--convert-to", "pdf", "--outdir", tmp, str(path)], check=True, capture_output=True)
        yield from pdf_pages(Path(tmp) / (path.stem + ".pdf"))


def convert(subject, path, units, chapters):
    unit, ch, label, title = identify(subject, path.stem, units, chapters)
    did = path.stem.lower()
    folder = OUT / subject / did
    if folder.exists():
        shutil.rmtree(folder)
    folder.mkdir(parents=True)
    pages = pdf_pages(path) if path.suffix.lower() == ".pdf" else pptx_pages(path)
    digest, n, size = hashlib.sha256(), 0, None
    for img in pages:
        if img.width != WIDTH:
            img = img.resize((WIDTH, round(img.height * WIDTH / img.width)))
        n += 1
        buf = io.BytesIO()
        img.save(buf, "WEBP", quality=QUALITY, method=4)
        (folder / f"{n:02d}.webp").write_bytes(buf.getvalue())
        digest.update(buf.getvalue())
        size = size or (img.width, img.height)
    if not n:
        raise SystemExit(f"{path.name}: no slides found")
    return {
        "id": did,
        "subject": subject,
        "unit": unit,
        "chapter": ch,
        "label": label,
        "title": title,
        "slides": n,
        "w": size[0],
        "h": size[1],
        "v": digest.hexdigest()[:10],
        "made": date.today().isoformat(),
        "from": path.suffix.lower().lstrip("."),
    }


def read_manifest():
    if WEB_MANIFEST.is_file():
        return json.loads(WEB_MANIFEST.read_text(encoding="utf-8"))
    return {"note": "Generated by scripts/build_decks.py. Do not edit by hand.", "decks": []}


def write_manifest(m):
    m["decks"].sort(key=lambda d: (d["subject"], d["chapter"], d["unit"] or "", d["id"]))
    text = json.dumps(m, indent=1, ensure_ascii=False) + "\n"
    for p in (WEB_MANIFEST, APP_MANIFEST):
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding="utf-8")


def check():
    m = read_manifest()
    bad = []
    if not APP_MANIFEST.is_file() or APP_MANIFEST.read_text(encoding="utf-8") != WEB_MANIFEST.read_text(encoding="utf-8"):
        bad.append("app/src/content/generated/decks.json differs from website/data/decks.json; run scripts/build_decks.py")
    listed = set()
    for d in m["decks"]:
        folder = OUT / d["subject"] / d["id"]
        listed.add(folder)
        have = sorted(folder.glob("*.webp")) if folder.is_dir() else []
        if len(have) != d["slides"]:
            bad.append(f"{d['id']}: manifest says {d['slides']} slides, {len(have)} images found")
    for folder in OUT.glob("*/*"):
        if folder.is_dir() and folder not in listed:
            bad.append(f"{folder.relative_to(ROOT)}: images not in the manifest")
    for b in bad:
        print(b)
    print(f"{len(m['decks'])} decks" + (", all consistent" if not bad else ""))
    return 1 if bad else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--remove", nargs="+", metavar="ID")
    a = ap.parse_args()
    if a.check:
        return check()
    m = read_manifest()
    if a.remove:
        for did in a.remove:
            for d in [d for d in m["decks"] if d["id"] == did]:
                shutil.rmtree(OUT / d["subject"] / d["id"], ignore_errors=True)
                print(f"removed {did}")
            m["decks"] = [d for d in m["decks"] if d["id"] != did]
        write_manifest(m)
        return 0
    found = 0
    for sub in sorted(p for p in INBOX.iterdir() if p.is_dir()) if INBOX.is_dir() else []:
        units, chapters = unit_titles(sub.name), chapter_titles(sub.name)
        for f in sorted(sub.iterdir()):
            if f.suffix.lower() not in (".pdf", ".pptx"):
                continue
            d = convert(sub.name, f, units, chapters)
            m["decks"] = [x for x in m["decks"] if x["id"] != d["id"]] + [d]
            found += 1
            print(f"{f.name}: {d['slides']} slides -> website/decks/{sub.name}/{d['id']}/")
    write_manifest(m)
    print(f"{found} decks converted, {len(m['decks'])} in the manifest" if found else
          "No decks in decks/<subject>/. Export a deck from NotebookLM as PDF and save it as decks/economy/eco-11a.pdf")
    return 0


if __name__ == "__main__":
    sys.exit(main())
