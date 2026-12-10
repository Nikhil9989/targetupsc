#!/usr/bin/env python3
"""Check that this app still matches the TeachMeBetter content pack contract.

    python3 scripts/check_contract.py                       # what CI runs
    python3 scripts/check_contract.py --engine ../teachmebetter   # also compare with an engine checkout

Fails (exit 1) when:
- the contract's major version is not the one the app's reader understands (READER_MAJOR),
- the contract's sample pack, or a sample pack embedded in a screen
  (<script type="application/json" id="tmb-sample-pack">), breaks the JSON Schema,
- a pack is tagged with a topic ID that is not in syllabus/syllabus-map.json,
- a screen that reads packs declares a different PACK_MAJOR,
- with --engine: the engine's contract files differ from the copy here, or its topic list was
  built from another version of the syllabus map (run `npm run upsc:topics` there).

Standard library only.
"""
import argparse
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONTRACT = ROOT / "contracts" / "teachmebetter"
SCREENS = ROOT / "prototype" / "screens"
READER_MAJOR = 1  # bump together with every screen's PACK_MAJOR when the app learns a new major version

errors: list[str] = []


def fail(msg: str) -> None:
    errors.append(msg)


def resolve(schema: dict, root: dict) -> dict:
    ref = schema.get("$ref")
    if not ref:
        return schema
    node = root
    for part in ref.lstrip("#/").split("/"):
        node = node[part]
    return node


TYPES = {
    "object": lambda v: isinstance(v, dict),
    "array": lambda v: isinstance(v, list),
    "string": lambda v: isinstance(v, str),
    "number": lambda v: isinstance(v, (int, float)) and not isinstance(v, bool),
    "integer": lambda v: isinstance(v, int) and not isinstance(v, bool),
    "boolean": lambda v: isinstance(v, bool),
    "null": lambda v: v is None,
}


def validate(v, schema: dict, root: dict, path: str, out: list[str]) -> None:
    """The subset of JSON Schema 2020-12 that zod's toJSONSchema writes."""
    schema = resolve(schema, root)
    if "anyOf" in schema:
        trials = []
        for alt in schema["anyOf"]:
            e: list[str] = []
            validate(v, alt, root, path, e)
            if not e:
                return
            trials.append(e[0])
        out.append(f"{path}: matches none of the allowed shapes ({trials[0]})")
        return
    t = schema.get("type")
    if isinstance(t, list):  # e.g. ["string", "null"] for a nullable field
        if not any(TYPES[x](v) for x in t):
            out.append(f"{path}: expected one of {t}, got {type(v).__name__}")
            return
        t = next(x for x in t if TYPES[x](v))
    if t and not TYPES[t](v):
        out.append(f"{path}: expected {t}, got {type(v).__name__}")
        return
    if "enum" in schema and v not in schema["enum"]:
        out.append(f"{path}: {v!r} not one of {schema['enum']}")
    if "const" in schema and v != schema["const"]:
        out.append(f"{path}: must be {schema['const']!r}")
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        if "minimum" in schema and v < schema["minimum"]:
            out.append(f"{path}: below {schema['minimum']}")
        if "maximum" in schema and v > schema["maximum"]:
            out.append(f"{path}: above {schema['maximum']}")
    if t == "object":
        props = schema.get("properties", {})
        for k in schema.get("required", []):
            if k not in v:
                out.append(f"{path}: missing {k}")
        for k, val in v.items():
            if k in props:
                validate(val, props[k], root, f"{path}.{k}", out)
            elif schema.get("additionalProperties") is False:
                out.append(f"{path}: unexpected field {k}")
    if t == "array":
        prefix = schema.get("prefixItems")
        if prefix:
            if len(v) != len(prefix):
                out.append(f"{path}: expected {len(prefix)} items")
            for i, (item, s) in enumerate(zip(v, prefix)):
                validate(item, s, root, f"{path}[{i}]", out)
        elif "items" in schema:
            for i, item in enumerate(v):
                validate(item, schema["items"], root, f"{path}[{i}]", out)


def topic_ids(pack: dict) -> set[str]:
    ids = {t["id"] for s in pack.get("sections", []) for t in s.get("topics", [])}
    ids |= {t for c in pack.get("cards", []) + pack.get("quiz", []) for t in c.get("topics", [])}
    return ids


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--engine", help="path to a TeachMeBetter checkout to compare with")
    args = ap.parse_args()

    schema = json.loads((CONTRACT / "upsc-content-pack.schema.json").read_text())
    version = schema["title"].split()[-1]
    major = int(version.split(".")[0])
    if major != READER_MAJOR:
        fail(f"contract {version} is major {major}, the app reads major {READER_MAJOR}: update the readers, then READER_MAJOR")
    if f"## {version}" not in (CONTRACT / "CHANGELOG.md").read_text():
        fail(f"contracts/teachmebetter/CHANGELOG.md has no entry for {version}")

    syllabus = json.loads((ROOT / "syllabus" / "syllabus-map.json").read_text())
    known = {t["id"] for t in syllabus["topics"]}

    packs = [("contracts/teachmebetter/sample-pack.json", json.loads((CONTRACT / "sample-pack.json").read_text()))]
    readers = 0
    for html in sorted(SCREENS.glob("*.html")):
        text = html.read_text()
        for m in re.finditer(r'<script type="application/json" id="tmb-sample-pack[\w-]*">(.*?)</script>', text, re.S):
            try:
                packs.append((f"{html.relative_to(ROOT)} (embedded sample)", json.loads(m.group(1))))
            except json.JSONDecodeError as e:
                fail(f"{html.name}: embedded sample pack is not valid JSON ({e})")
        pm = re.search(r"PACK_MAJOR\s*=\s*(\d+)", text)
        if pm:
            readers += 1
            if int(pm.group(1)) != READER_MAJOR:
                fail(f"{html.name}: PACK_MAJOR={pm.group(1)}, expected {READER_MAJOR}")

    for name, pack in packs:
        out: list[str] = []
        validate(pack, schema, schema, "pack", out)
        for e in out[:10]:
            fail(f"{name}: {e}")
        unknown = topic_ids(pack) - known
        if unknown:
            fail(f"{name}: topic IDs not in the syllabus map: {', '.join(sorted(unknown))}")
        if int(str(pack.get("contract", "0")).split(".")[0]) != READER_MAJOR:
            fail(f"{name}: written with contract {pack.get('contract')}")

    # Lesson packs (since 1.2.0): the sample must match its schema and use known topic and anchor IDs.
    lschema_file = CONTRACT / "upsc-lesson-pack.schema.json"
    if lschema_file.exists():
        lschema = json.loads(lschema_file.read_text())
        lesson = json.loads((CONTRACT / "sample-lesson.json").read_text())
        out = []
        validate(lesson, lschema, lschema, "lesson", out)
        for e in out[:10]:
            fail(f"contracts/teachmebetter/sample-lesson.json: {e}")
        anchors = {a["id"] for a in syllabus["anchors"]}
        if lesson.get("anchorId") not in anchors:
            fail(f"sample-lesson.json: anchor {lesson.get('anchorId')} not in the syllabus map")
        lids = {t for a in lesson.get("angles", []) for t in a["ids"]} | {t for c in lesson.get("cards", []) for t in c["topics"]}
        lids |= {t for c in lesson.get("explain", []) + [lesson.get("teach", {})] for t in c.get("topicIds", [])}
        if lids - known:
            fail(f"sample-lesson.json: topic IDs not in the syllabus map: {', '.join(sorted(lids - known))}")
        packs_note = " + sample lesson"
    else:
        packs_note = ""

    # The teacher's layer (since 1.6.0): the sample must match its schema and use known topic and anchor IDs.
    eschema_file = CONTRACT / "upsc-enrich-pack.schema.json"
    if eschema_file.exists():
        eschema = json.loads(eschema_file.read_text())
        enrich = json.loads((CONTRACT / "sample-enrich.json").read_text())
        out = []
        validate(enrich, eschema, eschema, "enrich", out)
        for e in out[:10]:
            fail(f"contracts/teachmebetter/sample-enrich.json: {e}")
        if enrich.get("anchorId") not in {a["id"] for a in syllabus["anchors"]}:
            fail(f"sample-enrich.json: anchor {enrich.get('anchorId')} not in the syllabus map")
        eids = {t for i in enrich.get("items", []) for t in i["topicIds"] + i["links"]}
        if eids - known:
            fail(f"sample-enrich.json: topic IDs not in the syllabus map: {', '.join(sorted(eids - known))}")
        if any(i["sources"] for i in enrich.get("items", []) if not i["verified"]) or any(i["card"] for i in enrich.get("items", []) if not i["verified"]):
            fail("sample-enrich.json: an unverified point carries sources or a card")
        packs_note += " + sample teacher's layer"

    # Indian Express notes (since 1.3.0): GET upsc/news, read by app/src/content/reading.ts importStudioNote.
    nschema_file = CONTRACT / "upsc-news-note.schema.json"
    if nschema_file.exists():
        nschema = json.loads(nschema_file.read_text())
        sample_news = json.loads((CONTRACT / "sample-news.json").read_text())
        anchors = {a["id"] for a in syllabus["anchors"]}
        for i, note in enumerate(sample_news.get("notes", [])):
            out = []
            validate(note, nschema, nschema, f"notes[{i}]", out)
            for e in out[:10]:
                fail(f"contracts/teachmebetter/sample-news.json: {e}")
            nids = set(note.get("topics", [])) | {m["topicId"] for m in (note.get("map") or {}).get("mapping", []) if m["topicId"]}
            if nids - known:
                fail(f"sample-news.json: topic IDs not in the syllabus map: {', '.join(sorted(nids - known))}")
            if set(note.get("anchors", [])) - anchors:
                fail(f"sample-news.json: anchors not in the syllabus map: {', '.join(sorted(set(note['anchors']) - anchors))}")
        packs_note += " + sample news"

    # Master topic trees (since 1.8.0): GET upsc/trees/<topicId>, read by app/src/content/topic-trees.ts readTopicTree.
    tschema_file = CONTRACT / "upsc-topic-tree.schema.json"
    if tschema_file.exists():
        tschema = json.loads(tschema_file.read_text())
        tree = json.loads((CONTRACT / "sample-tree.json").read_text())
        out = []
        validate(tree, tschema, tschema, "tree", out)
        for e in out[:10]:
            fail(f"contracts/teachmebetter/sample-tree.json: {e}")
        if tree.get("topicId") not in known:
            fail(f"sample-tree.json: topic {tree.get('topicId')} not in the syllabus map")
        srcs = {x["s"] for x in tree.get("sources", [])}
        used = {f for n in tree.get("nodes", []) for f in [x["s"] for x in n["from"]] + [s for pt in n["pts"] for s in pt["from"]]}
        if used - srcs:
            fail(f"sample-tree.json: points name sources the tree does not list: {', '.join(sorted(used - srcs))}")
        packs_note += " + sample tree"

    if args.engine:
        eng = pathlib.Path(args.engine)
        for f in ("upsc-content-pack.schema.json", "sample-pack.json", "upsc-lesson-pack.schema.json", "sample-lesson.json", "upsc-enrich-pack.schema.json", "sample-enrich.json", "upsc-news-note.schema.json", "sample-news.json", "upsc-topic-tree.schema.json", "sample-tree.json", "CHANGELOG.md"):
            theirs = eng / "contracts" / f
            if not theirs.exists() or theirs.read_bytes() != (CONTRACT / f).read_bytes():
                fail(f"contracts/teachmebetter/{f} differs from {theirs}: run scripts/sync-teachmebetter.sh {eng}")
        topics = eng / "src" / "modules" / "upsc" / "topics.json"
        if topics.exists():
            tv = json.loads(topics.read_text()).get("syllabusVersion")
            if tv != syllabus["meta"]["version"]:
                fail(f"the engine tags with syllabus map {tv}, this repo has {syllabus['meta']['version']}: run `npm run upsc:topics -- {ROOT / 'syllabus' / 'syllabus-map.json'}` in {eng}")

    if errors:
        print("Contract check FAILED:")
        for e in errors:
            print(f"  - {e}")
        return 1
    print(f"Contract check passed: contract {version}, {len(packs)} pack(s){packs_note} valid, {readers} screen(s) reading major {READER_MAJOR}, syllabus map {syllabus['meta']['version']}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
