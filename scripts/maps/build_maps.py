#!/usr/bin/env python3
"""Build the outline maps for Maps practice from Natural Earth (public domain, naturalearthdata.com).

  pip install shapely
  python3 scripts/maps/build_maps.py <dir with the GeoJSON files>

Inputs, from github.com/nvkelso/natural-earth-vector/tree/master/geojson:
  ne_10m_admin_0_countries_ind.geojson   countries as India sees its borders (the official map of India)
  ne_10m_rivers_lake_centerlines.geojson rivers

Writes app/src/content/maps/india.json and world.json: SVG paths in an equirectangular projection with the
numbers the app needs to turn a tap back into latitude and longitude.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from shapely.geometry import LineString, MultiLineString, box, shape
from shapely.ops import linemerge, unary_union

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "app" / "src" / "content" / "maps"

# Natural Earth name -> name used in the exam
RIVERS = {
    "Indus": "Indus", "Jhelum": "Jhelum", "Chenab": "Chenab", "Ravi": "Ravi", "Beas": "Beas", "Sutlej": "Sutlej",
    "Ganges": "Ganga", "Yamuna": "Yamuna", "Chambal": "Chambal", "Betwa": "Betwa", "Son": "Son", "Ghäghara": "Ghaghara",
    "Gandak": "Gandak", "Sapt": "Kosi", "Brahmaputra": "Brahmaputra", "Dihang": "Brahmaputra", "Yarlung": "Brahmaputra",
    "Tista": "Teesta", "Luhit": "Lohit", "Mahäna Nadï": "Mahanadi", "Brahmani": "Brahmani", "Godävari": "Godavari",
    "Indravati": "Indravati", "Wainganga": "Wainganga", "Krishna": "Krishna", "Bhima": "Bhima", "Tungabhadra": "Tungabhadra",
    "Penner": "Penneru", "Cauvery": "Kaveri", "Palar": "Palar", "Narmada": "Narmada", "Tapi": "Tapi", "Mahi": "Mahi",
    "Banas": "Banas", "Tel": "Tel", "Sankh": "Sankh",
}


class Proj:
    def __init__(self, lon0, lon1, lat0, lat1, px_per_deg, k):
        self.lon0, self.lon1, self.lat0, self.lat1, self.s, self.k = lon0, lon1, lat0, lat1, px_per_deg, k
        self.w = round((lon1 - lon0) * px_per_deg * k)
        self.h = round((lat1 - lat0) * px_per_deg)

    def xy(self, lon, lat):
        return (lon - self.lon0) * self.s * self.k, (self.lat1 - lat) * self.s

    def meta(self):
        return {"lon0": self.lon0, "lon1": self.lon1, "lat0": self.lat0, "lat1": self.lat1, "s": self.s, "k": round(self.k, 5), "w": self.w, "h": self.h}


def ring_d(coords, P: Proj, close=True):
    pts = [P.xy(x, y) for x, y in coords]
    out = []
    last = None
    for x, y in pts:
        q = (round(x, 1), round(y, 1))
        if q != last:
            out.append(q)
            last = q
    if len(out) < 2:
        return ""
    s = "M" + " L".join(f"{x:g},{y:g}" for x, y in out)
    return s + ("Z" if close else "")


def poly_d(g, P: Proj):
    polys = [g] if g.geom_type == "Polygon" else list(getattr(g, "geoms", []))
    parts = []
    for p in polys:
        if p.geom_type != "Polygon" or p.is_empty:
            continue
        parts.append(ring_d(p.exterior.coords, P))
        parts += [ring_d(r.coords, P) for r in p.interiors]
    return "".join(x for x in parts if x)


def line_d(g, P: Proj):
    lines = [g] if g.geom_type == "LineString" else list(getattr(g, "geoms", []))
    return "".join(ring_d(l.coords, P, close=False) for l in lines if l.geom_type == "LineString")


def build(src: Path):
    countries = json.loads((src / "ne_10m_admin_0_countries_ind.geojson").read_text())["features"]
    rivers = json.loads((src / "ne_10m_rivers_lake_centerlines.geojson").read_text())["features"]
    OUT.mkdir(parents=True, exist_ok=True)

    # India and neighbours
    P = Proj(66.0, 98.0, 5.0, 38.0, 28.0, math.cos(math.radians(21.5)))
    clip = box(P.lon0, P.lat0, P.lon1, P.lat1)
    india = None
    others = []
    for f in countries:
        g = shape(f["geometry"]).intersection(clip)
        if g.is_empty:
            continue
        g = g.simplify(0.03, preserve_topology=True)
        if f["properties"]["ADM0_A3"] == "IND":
            india = g
        else:
            others.append({"name": f["properties"]["NAME"], "d": poly_d(g, P)})
    assert india is not None
    named: dict[str, list] = {}
    for f in rivers:
        n = f["properties"].get("name")
        if n in RIVERS and f["geometry"] and f["geometry"]["coordinates"]:
            g = shape(f["geometry"]).intersection(clip)
            if not g.is_empty:
                named.setdefault(RIVERS[n], []).append(g)
    rv = []
    for name, gs in sorted(named.items()):
        g = linemerge(unary_union(gs)) if len(gs) > 1 else gs[0]
        g = g.simplify(0.02)
        lines = [g] if g.geom_type == "LineString" else [x for x in getattr(g, "geoms", []) if x.geom_type == "LineString"]
        # sampled points (lon, lat) for scoring a tap against the river
        pts = []
        for l in lines:
            n_s = max(2, int(l.length / 0.15))
            pts += [[round(c.x, 3), round(c.y, 3)] for c in (l.interpolate(i / n_s, normalized=True) for i in range(n_s + 1))]
        rv.append({"id": name.lower(), "name": name, "d": line_d(MultiLineString(lines) if len(lines) > 1 else lines[0], P), "pts": pts})
    data = {"src": "Natural Earth 1:10m, India point of view (public domain)", "proj": P.meta(), "india": poly_d(india, P), "others": others, "rivers": rv}
    (OUT / "india.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))

    # World, for straits, seas and places abroad
    W = Proj(-180.0, 180.0, -58.0, 82.0, 3.0, 1.0)
    clipw = box(W.lon0, W.lat0, W.lon1, W.lat1)
    land = []
    for f in countries:
        g = shape(f["geometry"]).intersection(clipw)
        if g.is_empty:
            continue
        g = g.simplify(0.4, preserve_topology=True)
        if g.area < 0.3:
            continue
        land.append({"name": f["properties"]["NAME"], "d": poly_d(g, W), "ind": f["properties"]["ADM0_A3"] == "IND"})
    (OUT / "world.json").write_text(json.dumps({"src": data["src"], "proj": W.meta(), "land": land}, ensure_ascii=False, separators=(",", ":")))
    print("india.json", len(json.dumps(data)) // 1000, "KB;", len(rv), "rivers;", "world.json", sum(len(x["d"]) for x in land) // 1000, "KB")


if __name__ == "__main__":
    build(Path(sys.argv[1] if len(sys.argv) > 1 else "."))
