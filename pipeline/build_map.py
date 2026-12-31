#!/usr/bin/env python3
"""Builds the game's own base map for a region: land, parks, neighbors and subway lines.

  curl -L -o .cache/NTA.geo.json https://raw.githubusercontent.com/nycehs/NYC_geography/master/NTA.geo.json
  curl -L https://registry.npmjs.org/us-atlas/-/us-atlas-3.0.1.tgz | tar xz -C .cache   # -> .cache/package/counties-10m.json
  python3 pipeline/build_map.py --nta .cache/NTA.geo.json --counties .cache/package/counties-10m.json --data src/data/nyc --out public/maps/nyc.json
"""
import argparse, heapq, json, math
from collections import defaultdict
from shapely.geometry import Polygon, box, mapping, shape
from shapely.ops import unary_union

BBOX = box(-74.75, 40.25, -73.25, 41.2)
# Counties around the city, drawn as quiet land so the coast doesn't end at the city line.
NEARBY = {"34003", "34013", "34017", "34023", "34025", "34027", "34031", "34035", "34039", "36059", "36079", "36087", "36103", "36119", "09001", "09190"}


def topo_polygons(topo, name, keep):
    sx, sy = topo["transform"]["scale"]; tx, ty = topo["transform"]["translate"]
    arcs = []
    for arc in topo["arcs"]:
        x = y = 0; pts = []
        for dx, dy in arc:
            x += dx; y += dy; pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)
    def ring(ids):
        out = []
        for i in ids:
            a = arcs[i] if i >= 0 else arcs[~i][::-1]
            out += a[1:] if out else a
        return out
    for g in topo["objects"][name]["geometries"]:
        if str(g["id"]).zfill(5) not in keep: continue
        for p in g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]:
            yield Polygon(ring(p[0]), [ring(r) for r in p[1:]]).buffer(0)


def rounded(v):
    return [rounded(x) for x in v] if isinstance(v, (list, tuple)) else round(v, 5)


def feature(layer, geom, **props):
    g = geom if isinstance(geom, dict) else mapping(geom)
    return {"type": "Feature", "properties": {"layer": layer, **props}, "geometry": {"type": g["type"], "coordinates": rounded(g["coordinates"])}}


def main():
    ap = argparse.ArgumentParser()
    for a in ("nta", "counties", "data", "out"): ap.add_argument("--" + a, required=True)
    o = ap.parse_args()
    nta = json.load(open(o.nta))["features"]
    grow = lambda g, d: shape(g).buffer(0).buffer(d)
    boroughs, parks = defaultdict(list), []
    for f in nta:
        boroughs[f["properties"]["BoroName"]].append(grow(f["geometry"], 0.00015))
        if f["properties"]["NTAName"].startswith("park-cemetery"): parks.append(grow(f["geometry"], 0))
    boroughs = {k: unary_union(v).buffer(-0.00015).simplify(0.0001) for k, v in boroughs.items()}
    city = unary_union(list(boroughs.values()))
    near = unary_union(list(topo_polygons(json.load(open(o.counties)), "counties", NEARBY))).intersection(BBOX).difference(city)
    # Ink the shoreline only: land borders with Nassau and Westchester are not coast.
    mainland = unary_union(list(topo_polygons(json.load(open(o.counties)), "counties", {"36059", "36119"})))
    coast = city.boundary.difference(mainland.buffer(0.004))
    borders = unary_union([boroughs[a].buffer(0.0003).boundary.intersection(boroughs[b].buffer(0.0003)) for a in boroughs for b in boroughs if a < b])

    feats = [feature("nearby", near.simplify(0.0008))]
    feats += [feature("borough", g, name=k) for k, g in boroughs.items()]
    feats += [feature("coast", coast), feature("border", borders.simplify(0.0003))]
    feats.append(feature("park", unary_union(parks)))

    # Subway lines: one feature per color per segment, with an offset slot so shared corridors run side by side.
    stops = {c["id"]: (c["lon"], c["lat"]) for c in json.load(open(f"{o.data}/complexes.json"))}
    routes = json.load(open(f"{o.data}/routes.json"))
    color = {r["id"]: r["color"] for r in routes}
    order = list(dict.fromkeys(r["color"] for r in routes))
    km = lambda a, b: math.hypot((stops[a][0] - stops[b][0]) * 84.3, (stops[a][1] - stops[b][1]) * 111)
    graph = defaultdict(lambda: defaultdict(dict))

    def path(c, a, b, limit):
        """Length of the shortest path already drawn in this color, if within limit."""
        q, seen = [(0, a)], set()
        while q:
            d, n = heapq.heappop(q)
            if n == b: return d
            if n in seen or d > limit: continue
            seen.add(n)
            for m, w in graph[c][n].items(): heapq.heappush(q, (d + w, m))
        return None

    seg = defaultdict(set)
    edges = [(km(e["a"], e["b"]), e["a"], e["b"], color[l]) for e in json.load(open(f"{o.data}/edges.json")) for l in e["lines"] if l in color]
    for d, a, b, c in sorted(set(edges)):
        # An express hop that skips local stops would draw a chord across the curve. Drop it.
        if path(c, a, b, d * 1.25) is not None: continue
        graph[c][a][b] = graph[c][b][a] = d
        seg[tuple(sorted((a, b), key=lambda s: stops[s]))].add(c)
    for (a, b), cs in seg.items():
        cs = sorted(cs, key=order.index)
        for i, c in enumerate(cs):
            feats.append(feature("line", {"type": "LineString", "coordinates": [stops[a], stops[b]]}, color=c, slot=i - (len(cs) - 1) / 2))
    json.dump({"type": "FeatureCollection", "features": feats}, open(o.out, "w"), separators=(",", ":"))
    print(len(feats), "features")


main()
