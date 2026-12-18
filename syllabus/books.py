#!/usr/bin/env python3
"""Map book tables of contents onto the concentric syllabus map.

Content is built from text, starting with each book's table of contents. This
file is the editable source for that: the book catalogue, how each TOC entry
maps to syllabus topic IDs, which reading layer each entry belongs to, and the
order the chapters build on each other. Running it writes, per subject:

  syllabus/books/<subject>.json   the merged map the app and Studio read
  docs/books/<subject>.md         a readable report: coverage, gaps, reading passes

Several books per subject are expected (a standard book, NCERTs, a second
standard book). Each book keeps its own TOC file and mapping; the build merges
them per syllabus topic, so one topic lists every book section that teaches it.

Run:  python3 syllabus/books.py
"""
import json
import pathlib
import re
import sys
from collections import defaultdict

ROOT = pathlib.Path(__file__).resolve().parent.parent
MAP = json.loads((ROOT / "syllabus" / "syllabus-map.json").read_text())
TOPICS = {t["id"]: t for t in MAP["topics"]}
ANCHORS = {a["id"]: a for a in MAP["anchors"]}

# Tags for entries that serve no syllabus line directly.
FOUNDATION = "FOUNDATION"  # theory the syllabus assumes (demand and supply, market types)
LOW = "LOW"                # history or detail with little exam yield

# Reading layers inside a book. A concentric pass reads one layer across all
# chapters before going deeper, so the whole subject is seen early.
LAYERS = {
    1: {"name": "Concepts", "what": "What it is: meaning, types, how it is measured, the theory",
        "pass": "Pass 1: read these across every chapter first (big picture of the whole subject)"},
    2: {"name": "India's system", "what": "How India runs it: frameworks, institutions, history, reforms, issues and way forward",
        "pass": "Pass 2: the Mains layer (arguments, challenges, committees)"},
    3: {"name": "Live data and schemes", "what": "Schemes, initiatives, recent updates, reports and numbers",
        "pass": "Pass 3: read with current affairs; refresh from the latest Economic Survey and Budget"},
}

# ------------------------------------------------------------------ economy
ECONOMY_SUBJECT_TOPICS = [
    # Syllabus lines this subject must cover; the gap report checks each one.
    "GS3.ECO.01", "GS3.ECO.02", "GS3.ECO.03", "GS3.ECO.04", "GS3.ECO.05", "GS3.ECO.06",
    "GS3.ECO.07", "GS3.ECO.08", "GS3.ECO.09", "GS3.ECO.10", "GS3.ECO.11", "GS3.ECO.12",
    "GS3.AGR.01", "GS3.AGR.02", "GS3.AGR.03", "GS3.AGR.04", "GS3.AGR.05", "GS3.AGR.06",
    "GS3.AGR.07", "GS3.AGR.08", "GS3.AGR.09",
    "PRE.CUR.02", "PRE.CUR.05",
]

STUDYIQ_ECO_2E = {
    "id": "SIQ-ECO-2E",
    "subject": "economy",
    "title": "Indian Economy for UPSC CSE and State PCS Exams",
    "publisher": "StudyIQ Publications",
    "edition": "2nd",
    "data_as_of": "Budget 2023-24 and Economic Survey 2022-23 (per the book's preface)",
    "ring": 2,
    "toc_file": "syllabus/books/economy/studyiq-indian-economy-2e.toc",
    "last_page": 540,  # approximate end of chapter 24 (TOC stops at p. 535)
    # Number prefix -> syllabus topic IDs. The longest matching prefix wins,
    # so a section entry overrides its chapter.
    "map": {
        "1": [FOUNDATION],
        "1.2": [FOUNDATION],
        "1.4": ["GS3.ECO.01", "GS1.GEO.13"],
        "2": ["GS3.ECO.05"],
        "2.1.1": [LOW], "2.1.2": [LOW], "2.1.3": [LOW],
        "2.1.5": ["GS3.ECO.05", "GS3.SCI.03"],
        "2.1.6": ["GS3.ECO.05", "GS3.SCI.03"],
        "2.1.7": ["GS3.ECO.05", "GS3.SCI.03", "GS3.SEC.05"],
        "2.7": ["GS3.ECO.05", "GS3.SCI.03"],
        "3": ["GS3.ECO.06"],
        "3.4": ["GS3.ECO.06", "STAT2.QES.02"],
        "4": ["GS3.ECO.05"],
        "4.4.1": ["GS3.ECO.05", "GS3.ECO.07"],
        "4.5": ["GS3.ECO.05", "GS3.AGR.02"],
        "5": ["GS3.ECO.05"],
        "5.3.1": ["GS3.ECO.05", "GS3.AGR.02"],
        "5.4": ["GS3.ECO.05", "GS3.ECO.07"],
        "5.8": ["GS3.ECO.05", LOW],
        "5.10": ["GS3.ECO.05", "GS3.ECO.03"],
        "5.11.2": ["GS3.ECO.05", "GS3.ECO.11"],
        "6": ["GS3.ECO.01"],
        "6.6": ["GS3.ECO.01", "STAT2.QES.05", "PRE.CUR.05"],
        "6.8": ["GS3.ECO.01", "PRE.CUR.02"],
        "6.9": ["GS3.ECO.01", "PRE.CUR.02"],
        "7": ["GS3.ECO.02"],
        "7.8.2": ["GS3.ECO.02", LOW],
        "7.8.3": ["GS3.ECO.02", "GS2.GOV.01"],
        "7.10": ["GS3.ECO.02", "GS2.STR.10"],
        "7.11": ["GS3.ECO.10", "GS1.POST.04"],
        "8": ["GS3.ECO.08"],
        "8.6": ["GS3.ECO.08", "GS3.SEC.05"],
        "8.7": ["GS3.ECO.08", "GS3.SEC.05"],
        "8.8": ["GS3.ECO.08", "GS2.IR.02"],
        "9": ["GS3.ECO.04"],
        "10": ["GS3.ECO.07"],
        "10.3": ["GS3.ECO.07", "GS3.ECO.09"],
        "10.4": ["GS3.ECO.07", "GS3.ECO.09"],
        "11": ["GS3.ECO.09"],
        "11.4": ["GS3.ECO.09", "GS3.ECO.10", "GS1.POST.04"],
        "11.9": ["GS3.ECO.09", "GS2.IR.02"],
        "12": ["GS3.AGR.01"],
        "12.1": ["GS3.AGR.01", "PRE.CUR.05"],
        "12.2": ["GS3.AGR.02", "GS1.POST.03"],
        "12.4": ["GS3.AGR.02"],
        "12.4.3": ["GS3.AGR.01"],
        "12.5": ["GS3.AGR.02"],
        "12.6": ["GS3.AGR.02"],
        "12.7": ["GS3.AGR.03"],
        "12.7.5": ["GS3.AGR.03", "GS3.ECO.09"],
        "12.8": ["GS3.AGR.03"],
        "12.8.5": ["GS3.AGR.09"],
        "12.9": ["GS3.AGR.09"],
        "12.10": ["GS3.AGR.09", "GS3.AGR.04"],
        "12.11": ["GS3.AGR.04", "GS2.GOV.07"],
        "12.12": ["GS3.AGR.04"],
        "12.13": ["GS3.AGR.04", "GS2.GOV.07"],
        "12.14": ["GS3.AGR.08"],
        "12.15": ["GS3.AGR.09", "GS3.ECO.09"],
        "13": ["GS3.AGR.07"],
        "14": ["GS3.AGR.05"],
        "14.7": ["GS3.AGR.05", "GS2.GOV.05"],
        "15": ["GS3.AGR.06", "GS1.POST.03"],
        "16": ["GS3.ECO.10"],
        "16.4": ["GS3.ECO.10", "GS3.ECO.03"],
        "16.5.2": ["GS3.ECO.10", "GS3.ECO.04"],
        "16.6.2": ["GS3.ECO.10", "GS1.GEO.12"],
        "16.6.4": ["GS3.ECO.10", "GS3.SCI.02"],
        "16.6.6": ["GS3.ECO.10", "GS1.GEO.12"],
        "17": ["GS3.ECO.10", "GS3.ECO.03"],
        "18": ["GS3.ECO.11"],
        "18.2": ["GS3.ECO.11", "GS3.ECO.12"],
        "18.2.4": ["GS3.ECO.11", "GS3.ENV.05"],
        "18.3": ["GS3.ECO.11", "GS3.ECO.12"],
        "18.4.5": ["GS3.ECO.11", "GS3.SCI.03"],
        "18.6": ["GS3.ECO.11", "GS1.SOC.05"],
        "18.7": ["GS3.ECO.11", "GS3.SCI.03"],
        "18.8": ["GS3.ECO.11", "GS1.GEO.12"],
        "18.8.4": ["GS3.ECO.11", "GS3.ENV.07"],
        "18.8.5": ["GS3.ECO.11", "GS3.ENV.07"],
        "19": ["GS3.ECO.01", "GS3.ECO.02"],
        "19.2.1": ["GS3.ECO.02", "GS3.SCI.03"],
        "19.2.5": ["GS3.ECO.05", "GS3.SCI.03"],
        "19.2.6": ["GS3.ECO.02", "GS3.SCI.04"],
        "20": ["GS3.ECO.03"],
        "20.2": ["GS3.ECO.03", "STAT2.QES.05"],
        "21": ["GS3.ECO.03", "GS1.SOC.04", "GS2.GOV.07"],
        "21.1.4": ["GS1.SOC.04", "GS2.GOV.07", "STAT2.QES.05"],
        "21.1.5": ["GS1.SOC.04", "GS2.GOV.07", "PRE.CUR.02"],
        "22": ["GS3.ECO.03"],
        "22.6": ["GS3.ECO.03", "PRE.CUR.02"],
        "22.7": ["GS3.ECO.03", "GS3.ECO.02"],
        "22.9": ["GS3.ECO.03", "PRE.CUR.02", "GS3.ENV.04"],
        "22.10": ["GS3.ECO.03", "GS2.GOV.03"],
        "23": ["GS1.SOC.03"],
        "23.2": ["GS1.SOC.03", "STAT2.DEM.04"],
        "23.3": ["GS1.SOC.03", "STAT2.DEM.01"],
        "23.5": ["GS1.SOC.03", "PRE.CUR.02"],
        "24": ["GS2.IR.05", "PRE.CUR.04"],
        "24.1.2": ["GS2.IR.05", "GS3.ECO.09", "PRE.CUR.04"],
    },
    # Layer overrides (number -> layer); everything else goes by keyword rules below.
    "layers": {
        "1": 1, "2": 1, "3": 1, "6": 1, "8.3": 1, "10.9": 1, "3.6": 1, "6.4.5": 1,
        "5.0.1": 1, "5.2.1": 1, "5.2.2": 1, "5.3.1": 2, "5.3.2": 2,
        "5.6.1": 1, "5.6.2": 1, "5.6.3": 1, "5.6.4": 1, "5.5.1": 1, "5.5.2": 1, "5.5.3": 1,
        "9.1": 1, "9.2": 1, "9.3": 1, "9.4": 1, "9.5": 1, "9.7": 1, "9.8.2": 1,
        "10.2.1": 1, "10.2.2": 1, "10.3": 1, "10.4": 1, "10.6": 1,
        "11.2": 1, "11.3": 1, "11.5": 1, "11.7": 1,
        "4.1": 1, "4.2": 1, "4.4": 1, "7.1": 1, "7.2": 1, "7.3": 1, "7.7.1": 1, "7.11.1": 1,
        "7.11.2": 1, "7.11.3": 1, "8.1": 1, "8.5": 1, "8.6": 1, "12.2.1": 1, "12.2.2": 1,
        "12.8.2": 1, "12.8.3": 1, "12.8.4": 1, "14.1": 1, "14.2": 1, "14.3": 1,
        "17.1": 1, "18.1": 1, "20.1": 1, "20.3": 1, "20.4": 1, "20.5": 1,
        "21.1.1": 1, "21.1.2": 1, "21.2.1": 1, "21.2.2": 1, "22.1": 1, "22.2": 1,
        "23.1": 1, "23.2": 1, "16.5.1": 1, "16.5.3": 1, "15.1.1": 1, "15.1.3": 1, "13.3": 2,
        "5.11": 3, "5.10.4": 3, "12.1": 3, "13.1.1": 3, "23.3.2": 3, "23.5": 3,
        "18.3": 3, "12.11.5": 2, "12.11.6": 3, "14.6": 3, "20.10": 2, "20.11": 2,
        "16.4.4": 3, "17.4": 3, "17.5": 3, "22.10": 3, "24": 2,
        "5.8.3": 2, "5.8.4": 2, "2.7.1": 3, "5.10.3": 3, "12.11.3": 2, "22.7.1": 2,
        "18.3.1": 3, "11.1": 1, "14.6.5": 3, "18.7.3": 3, "18.5.3": 3,
    },
    # Entries whose facts date fast: the app should pull a fresher source beside them.
    "stale": {
        "5.10.4": "NSFI 2019-24 has ended; check the RBI's next financial inclusion strategy",
        "5.11": "'Recent updates' are as of 2023; replace with the latest RBI annual report items",
        "6.6": "GDP base year revision (2022-23 base) is due; check MoSPI",
        "12.1": "Sector shares and growth change every year: Economic Survey agriculture chapter",
        "13.1.1": "The 21st Livestock Census has been conducted since; use its results",
        "20.2": "PLFS is now monthly and quarterly; use the latest PLFS release",
        "21.1.3": "Poverty estimates: check NITI's MPI updates and HCES 2023-24 based estimates",
        "23.3.2": "NFHS-6 results supersede NFHS-5",
        "23.5": "2022 reports are dated; use the latest UNFPA and UN WPP editions",
        "9.6": "Budget changes: use the latest Union Budget",
        "18.3": "NIP and NMP progress numbers change yearly",
        "11.9": "Trade agreements: new FTAs (UK, EFTA, Oman, others) since 2023",
        "8.2.2": "GST rate rationalisation and GST 2.0 changes since 2023",
    },
    # Chapter build order: which earlier chapters a chapter leans on.
    "prereq": {
        "2": ["1"], "3": ["2"], "4": ["2", "3"], "5": ["2", "4"], "6": ["1"], "7": ["6"],
        "8": ["1"], "9": ["6", "8"], "10": ["2", "5"], "11": ["2", "6", "10"],
        "12": ["6", "7", "9"], "13": ["12"], "14": ["12", "17"], "15": ["7", "12"],
        "16": ["7", "11"], "17": ["5", "16"], "18": ["9", "10", "16"], "19": ["6", "16"],
        "20": ["6", "7", "16"], "21": ["6", "20"], "22": ["5", "7", "20", "21"],
        "23": ["20"], "24": ["11"],
    },
    # Concentric stages for the whole book: the inner circle first.
    "stages": [
        {"name": "Core: how an economy works", "chapters": ["1", "6", "2", "3"]},
        {"name": "Levers: money, banks, markets, the state", "chapters": ["4", "5", "10", "8", "9"]},
        {"name": "India in the world", "chapters": ["11", "24"]},
        {"name": "Growth path and reforms", "chapters": ["7", "16", "17", "19", "18"]},
        {"name": "Farm economy", "chapters": ["12", "13", "14", "15"]},
        {"name": "People: jobs, poverty, inclusion", "chapters": ["20", "21", "22", "23"]},
    ],
}

# Syllabus demands the TOC does not show a section for. Checked by hand against
# the GS3 lines and the Prelims "economic and social development" line.
ECONOMY_THIN_SPOTS = [
    {"topic": "GS3.ECO.12", "need": "Investment models: PPP types, hybrid annuity, InvIT and REIT",
     "book": "Only NIP, NMP and NaBFID (18.3); PPP models may sit inside 18.2 or 18.3",
     "fill": "Economic Survey infrastructure chapter; any standard book's PPP section"},
    {"topic": "GS3.ECO.08", "need": "GST structure, GST Council, compensation, GST 2.0",
     "book": "No GST heading; probably inside 8.2.2 Indirect Taxes (pp. 156-163)",
     "fill": "Check pp. 156-163; else GST Council site and Budget documents"},
    {"topic": "GS2.STR.09", "need": "Finance Commission and Centre-state fiscal transfers (fiscal federalism)",
     "book": "No heading in Public Finance (ch 9)",
     "fill": "Polity book + 16th Finance Commission report summary"},
    {"topic": "GS3.ECO.07", "need": "Insurance and pension regulators (IRDAI, PFRDA), IFSC, IBC",
     "book": "Only SEBI (10.7); IBC may be inside 5.7 NPA measures",
     "fill": "Economic Survey financial sector chapter"},
    {"topic": "GS3.ECO.03", "need": "Human capital: health and education spending as growth drivers",
     "book": "No chapter; NCERT XI Indian Economic Development has one",
     "fill": "NCERT XI 'Human Capital Formation in India'; Economic Survey social sector chapter"},
    {"topic": "GS2.GOV.02", "need": "Rural development, SHGs, cooperatives (credit side beyond banks)",
     "book": "Cooperative banks (5.2.2) only",
     "fill": "NCERT XI 'Rural Development'; Ministry of Cooperation updates"},
    {"topic": "GS3.AGR.02", "need": "Technology missions in agriculture",
     "book": "Not named; seeds, fertiliser, e-tech are covered",
     "fill": "Economic Survey agriculture chapter (missions list)"},
    {"topic": "GS3.AGR.05", "need": "Food processing supply chain: upstream and downstream requirements",
     "book": "Segments and schemes covered (14.4-14.6); supply chain not named",
     "fill": "Economic Survey; PIB on PMKSY cold chain"},
    {"topic": "GS1.MOD.02", "need": "Colonial economy, drain of wealth (economic history)",
     "book": "Only 7.7.2 Background of planning",
     "fill": "NCERT XI 'Indian Economy on the Eve of Independence'"},
    {"topic": "GS3.ENV.04", "need": "Green economy: carbon markets, climate finance, green bonds",
     "book": "Only SDGs (22.9) and energy efficiency (18.8.5)",
     "fill": "Economic Survey climate chapter; current affairs"},
]

BOOKS = [STUDYIQ_ECO_2E]
SUBJECT_TOPICS = {"economy": ECONOMY_SUBJECT_TOPICS}
THIN_SPOTS = {"economy": ECONOMY_THIN_SPOTS}

# ------------------------------------------------------------------ build
L1_WORDS = re.compile(r"\b(meaning|types?|classification|concepts?|basic|measures? of (?!control)|measurement|"
                      r"theory|theories|functions?|components?|definition|categories|methods? to measure|"
                      r"evolution of money|estimation of national|primary|secondary|demand|supply|market\b)", re.I)
L3_WORDS = re.compile(r"(initiative|scheme|yojana|recent|report\b|census|nfhs|pipeline|portals|programme|"
                      r"strategy for|policy, 2019|units|drone|reports on|schemes|20[12]\d\b)", re.I)


def parse_toc(path):
    rows = []
    for line in (ROOT / path).read_text().splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        num, title, page = line.split("|")
        rows.append({"n": num.strip(), "title": title.strip(), "page": int(page)})
    return rows


def by_prefix(table, num):
    parts = num.split(".")
    for k in range(len(parts), 0, -1):
        key = ".".join(parts[:k])
        if key in table:
            return table[key]
    return None


def layer_of(book, e):
    if e["n"] in book["layers"]:
        return book["layers"][e["n"]]
    if L3_WORDS.search(e["title"]):
        return 3
    if L1_WORDS.search(e["title"]):
        return 1
    inherited = by_prefix(book["layers"], e["n"])
    return inherited if inherited in (1,) and "." in e["n"] and e["n"].count(".") > 1 else 2


def build_book(book):
    rows = parse_toc(book["toc_file"])
    errors = []
    # page spans: an entry runs until the next entry that is not inside it
    for i, e in enumerate(rows):
        end = book["last_page"]
        for f in rows[i + 1:]:
            if not f["n"].startswith(e["n"] + "."):
                end = f["page"]
                break
        e["pages"] = max(end - e["page"], 0) if end > e["page"] else 0
        e["level"] = e["n"].count(".") + 1 if not e["n"].startswith("5.0.") else 2
        e["id"] = f"{book['id']}:{e['n']}"
        e["chapter"] = e["n"].split(".")[0]
        tags = by_prefix(book["map"], e["n"]) or []
        e["topics"] = [t for t in tags if t in TOPICS]
        e["tags"] = [t for t in tags if t not in TOPICS]
        for t in tags:
            if t not in TOPICS and t not in (FOUNDATION, LOW):
                errors.append(f"{e['n']}: unknown topic id {t}")
        e["layer"] = layer_of(book, e)
        if e["n"] in book["stale"]:
            e["stale"] = book["stale"][e["n"]]
        for k in book["stale"]:
            if e["n"].startswith(k + ".") and "stale" not in e:
                e["stale"] = book["stale"][k]
    prev = 0
    for e in rows:
        if e["page"] < prev:
            errors.append(f"{e['n']}: page {e['page']} goes back from {prev}")
        prev = e["page"]
    return rows, errors


def tree(rows):
    chapters = []
    stack = []
    for e in rows:
        node = {k: e[k] for k in ("id", "n", "title", "page", "pages", "layer", "topics", "tags") if k in e}
        if "stale" in e:
            node["stale"] = e["stale"]
        node["children"] = []
        lvl = e["level"]
        while stack and stack[-1][0] >= lvl:
            stack.pop()
        (stack[-1][1]["children"] if stack else chapters).append(node)
        stack.append((lvl, node))
    return chapters


def leaves(rows):
    """Entries with no children: the units a study day is built from."""
    nums = [e["n"] for e in rows]
    return [e for e in rows if not any(m.startswith(e["n"] + ".") for m in nums)]


def build_subject(subject):
    books = [b for b in BOOKS if b["subject"] == subject]
    out = {"subject": subject, "built_from": "book tables of contents (text), no API calls",
           "layers": LAYERS, "books": [], "topics": {}, "anchors": [], "outside_syllabus": [],
           "thin_spots": THIN_SPOTS.get(subject, []), "errors": []}
    per_topic = defaultdict(list)
    primary = {}
    for b in books:
        rows, errs = build_book(b)
        out["errors"] += [f"{b['id']} {x}" for x in errs]
        lv = leaves(rows)
        chap_title = {e["n"]: e["title"] for e in rows if e["level"] == 1}
        chap_pages = {e["n"]: e["pages"] for e in rows if e["level"] == 1}
        layer_pages = defaultdict(int)
        for e in lv:
            layer_pages[e["layer"]] += e["pages"]
            if e["topics"]:
                primary[e["topics"][0]] = True
            for t in e["topics"]:
                per_topic[t].append({"book": b["id"], "n": e["n"], "title": e["title"], "page": e["page"],
                                     "pages": e["pages"], "layer": e["layer"], "chapter": e["chapter"]})
            if not e["topics"] or e["tags"]:
                if FOUNDATION in e["tags"] or LOW in e["tags"] or not e["topics"]:
                    out["outside_syllabus"].append({"book": b["id"], "n": e["n"], "title": e["title"],
                                                    "page": e["page"], "pages": e["pages"],
                                                    "why": "foundation" if FOUNDATION in e["tags"] else "low yield",
                                                    "also_serves": e["topics"]})
        stages = []
        for s in b["stages"]:
            stages.append({"name": s["name"], "chapters": [
                {"n": c, "title": chap_title[c], "pages": chap_pages[c], "needs": b["prereq"].get(c, [])}
                for c in s["chapters"]]})
        seen = [c for s in b["stages"] for c in s["chapters"]]
        if sorted(seen, key=int) != sorted(chap_title, key=int):
            out["errors"].append(f"{b['id']}: stages do not list every chapter once")
        out["books"].append({
            "id": b["id"], "title": b["title"], "publisher": b["publisher"], "edition": b["edition"],
            "data_as_of": b["data_as_of"], "ring": b["ring"], "toc_file": b["toc_file"],
            "entries": len(rows), "chapters": len(chap_title), "study_units": len(lv),
            "pages_by_layer": dict(sorted(layer_pages.items())),
            "stages": stages, "prereq": b["prereq"], "toc": tree(rows),
        })
    for tid, secs in sorted(per_topic.items()):
        t = TOPICS[tid]
        out["topics"][tid] = {
            "title": t["title"], "paper": t["paper"], "pyq": t["pyq"], "anchors": t["anchors"],
            "ring1_ncert": [f"{x['book']}: {x['chapter']}" for x in t.get("ncert", [])],
            "ring2_book": secs,
            "ring2_pages": sum(s["pages"] for s in secs),
            "ring3": t["rings"].get("3", []),
            "ring4": t["rings"].get("4", []),
        }
    out["topic_titles"] = {k: TOPICS[k]["title"] for k in per_topic}
    out["stale_list"] = []
    for b in books:
        rows = {e["n"]: e for e in parse_toc(b["toc_file"])}
        out["stale_list"] += [{"book": b["id"], "n": k, "title": rows[k]["title"], "why": v}
                              for k, v in sorted(b["stale"].items(), key=lambda kv: [int(x) for x in kv[0].split(".")])]
    must = SUBJECT_TOPICS.get(subject, [])
    out["coverage"] = [{"topic": tid, "title": TOPICS[tid]["title"],
                        "sections": len(per_topic.get(tid, [])),
                        "pages": sum(s["pages"] for s in per_topic.get(tid, [])),
                        "status": ("missing" if not per_topic.get(tid) else
                                   "thin" if sum(s["pages"] for s in per_topic[tid]) < 5 else "covered")}
                       for tid in must]
    # anchors: every anchor that reaches a topic this subject's books teach
    for a in MAP["anchors"]:
        hit = [t for t in a["topics"] if t in primary]
        if not hit:
            continue
        secs = [s for t in hit for s in per_topic[t]]
        uniq = {}
        for s in secs:
            uniq[(s["book"], s["n"])] = s
        secs = sorted(uniq.values(), key=lambda s: (s["book"], s["page"]))
        out["anchors"].append({
            "id": a["id"], "title": a["title"], "question": a["question"], "cluster": a["cluster"],
            "topics": hit,
            "ring1_ncert": a.get("ncert_daily", []),
            "ring2_sections": [f"{s['n']} {s['title']} (p. {s['page']})" for s in secs],
            "ring2_pages": sum(s["pages"] for s in secs),
            "ring4_triggers": a.get("ca_triggers", []),
        })
    return out


def write_markdown(d):
    b = d["books"][0]
    L = []
    w = L.append
    w(f"# {d['subject'].title()}: book map\n")
    w("Generated by `syllabus/books.py` from the TOC files. Edit the TOC or the mapping there, then re-run.\n")
    for bk in d["books"]:
        w(f"## {bk['publisher']}, {bk['title']}, {bk['edition']} edition\n")
        w(f"- {bk['chapters']} chapters, {bk['entries']} TOC entries, {bk['study_units']} study units (entries with no sub-entries)")
        w(f"- Concentric ring: {bk['ring']} (standard book). Data as of {bk['data_as_of']}.")
        w(f"- Pages by reading layer: " + ", ".join(f"{LAYERS[int(k)]['name']} {v}" for k, v in bk["pages_by_layer"].items()) + "\n")
        w("### Reading order: inner circle first\n")
        for i, s in enumerate(bk["stages"], 1):
            chs = "; ".join(f"Ch {c['n']} {c['title']} ({c['pages']} pp" + (f", needs {', '.join(c['needs'])})" if c["needs"] else ")") for c in s["chapters"])
            w(f"{i}. **{s['name']}**: {chs}")
        w("")
    w("## Reading layers (passes)\n")
    for k, v in LAYERS.items():
        w(f"- **Layer {k}, {v['name']}**: {v['what']}. {v['pass']}.")
    w("\n## Syllabus coverage\n")
    w("| Topic | Syllabus line | Sections | Pages | Status |\n|---|---|---|---|---|")
    for c in d["coverage"]:
        w(f"| {c['topic']} | {c['title']} | {c['sections']} | {c['pages']} | {c['status']} |")
    w("\n## Thin spots: syllabus asks, the TOC shows no section\n")
    for t in d["thin_spots"]:
        w(f"- **{t['need']}** ({t['topic']}). Book: {t['book']}. Fill from: {t['fill']}.")
    w("\n## Book sections outside the syllabus\n")
    for o in d["outside_syllabus"]:
        also = f" (also serves {', '.join(o['also_serves'])})" if o["also_serves"] else ""
        w(f"- {o['n']} {o['title']}, p. {o['page']}: {o['why']}{also}")
    w("\n## Anchor themes this book feeds\n")
    for a in d["anchors"]:
        w(f"### {a['id']} {a['title']}\n")
        w(f"_{a['question']}_\n")
        w(f"- Ring 1 (NCERT): {', '.join(a['ring1_ncert']) or 'none listed'}")
        w(f"- Ring 2 (book, {a['ring2_pages']} pp): " + "; ".join(a["ring2_sections"][:12]) + (" ..." if len(a["ring2_sections"]) > 12 else ""))
        w(f"- Ring 4 (current affairs): {', '.join(a['ring4_triggers'])}\n")
    w("## Facts that date fast\n")
    for x in d["stale_list"]:
        w(f"- {x['n']} {x['title']}: {x['why']}")
    return "\n".join(L) + "\n"


def main():
    subjects = sorted({b["subject"] for b in BOOKS})
    bad = False
    for s in subjects:
        d = build_subject(s)
        if d["errors"]:
            bad = True
            print("\n".join(d["errors"]), file=sys.stderr)
        (ROOT / "syllabus" / "books" / f"{s}.json").write_text(json.dumps(d, indent=1, ensure_ascii=False) + "\n")
        (ROOT / "docs" / "books").mkdir(parents=True, exist_ok=True)
        (ROOT / "docs" / "books" / f"{s}.md").write_text(write_markdown(d))
        page = ROOT / "prototype" / "screens" / f"book-map.html"
        if s == "economy" and page.exists():
            html = page.read_text()
            i = html.index('<script id="data" type="application/json">') + len('<script id="data" type="application/json">')
            j = html.index("</script>", i)
            blob = json.dumps(d, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
            page.write_text(html[:i] + blob + html[j:])
        miss = [f'{c["topic"]} ({c["status"]})' for c in d["coverage"] if c["status"] != "covered"]
        print(f"{s}: {sum(b['entries'] for b in d['books'])} entries, {len(d['topics'])} topics linked, "
              f"{len(d['anchors'])} anchors, not fully covered: {miss or 'none'}")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
