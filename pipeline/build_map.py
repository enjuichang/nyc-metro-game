#!/usr/bin/env python3
"""Builds the game's own base map for a region: shoreline, parks, borough names and subway lines.

  pip install shapely mapbox-vector-tile
  curl -L -o .cache/NTA.geo.json https://raw.githubusercontent.com/nycehs/NYC_geography/master/NTA.geo.json
  python3 pipeline/build_map.py --nta .cache/NTA.geo.json --data src/data/nyc --out public/maps/nyc.json

Water and parks come from OpenStreetMap through OpenFreeMap's vector tiles (cached in .cache/tiles).
"""
import argparse, heapq, json, math, os, urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import mapbox_vector_tile
import shapely
from shapely import affinity
from shapely.geometry import MultiPolygon, box, mapping, shape
from shapely.ops import unary_union

W, S, E, N = -74.86, 40.20, -73.18, 41.24
Z = 11
LABELS = {"MANHATTAN": (-74.001, 40.7925, -60), "BROOKLYN": (-73.922, 40.6185, 0), "QUEENS": (-73.772, 40.735, 0), "THE BRONX": (-73.838, 40.838, 0), "STATEN ISLAND": (-74.148, 40.585, 0)}
WATERS = {"Hudson River": (-73.928, 40.885, -66), "Upper Bay": (-74.045, 40.665, 0), "Jamaica Bay": (-73.845, 40.606, 0), "Long Island Sound": (-73.745, 40.862, 0), "Atlantic Ocean": (-73.90, 40.535, 0)}


def tile_xy(lon, lat):
    n = 2 ** Z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def lonlat(x, y):
    n = 2 ** Z
    return x / n * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))


def load_tiles():
    """Water and park polygons in tile units, joined across tile edges."""
    x0, y0 = map(int, tile_xy(W, N)); x1, y1 = map(int, tile_xy(E, S))
    url = json.load(urllib.request.urlopen(urllib.request.Request("https://tiles.openfreemap.org/planet", headers={"User-Agent": "map-build"})))["tiles"][0]
    os.makedirs(".cache/tiles", exist_ok=True)

    def one(xy):
        x, y = xy; f = f".cache/tiles/{Z}-{x}-{y}.pbf"
        if not os.path.exists(f):
            req = urllib.request.Request(url.format(z=Z, x=x, y=y), headers={"User-Agent": "map-build"})
            data = urllib.request.urlopen(req).read(); open(f, "wb").write(data)
        d = mapbox_vector_tile.decode(open(f, "rb").read(), default_options={"y_coord_down": True})
        got = {"water": [], "park": []}
        for layer, kind, keep in (("water", "water", None), ("landcover", "park", {"grass", "wood", "wetland"}), ("landuse", "park", {"cemetery"})):
            if layer not in d: continue
            k = 1 / d[layer]["extent"]
            for ft in d[layer]["features"]:
                if ft["geometry"]["type"] not in ("Polygon", "MultiPolygon") or (keep and ft["properties"].get("class") not in keep): continue
                g = affinity.affine_transform(shape(ft["geometry"]).buffer(0), [k, 0, 0, k, x, y])
                got[kind].append(g.intersection(box(x - 0.0005, y - 0.0005, x + 1.0005, y + 1.0005)))
        return got

    with ThreadPoolExecutor(8) as ex: tiles = list(ex.map(one, [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]))
    return {k: unary_union([g for t in tiles for g in t[k]]) for k in ("water", "park")}


def to_tile(g):
    return shapely.transform(g, lambda pts: [tile_xy(a, b) for a, b in pts])


def geo(g, digits=5):
    """Tile units back to rounded lon/lat GeoJSON."""
    def walk(c):
        if isinstance(c[0], (int, float)):
            a, b = lonlat(*c[:2]); return [round(a, digits), round(b, digits)]
        return [walk(x) for x in c]
    m = mapping(g); return {"type": m["type"], "coordinates": walk(m["coordinates"])}


def polys(g): return [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon"]


def big(g, area):
    """Drop specks and pinholes, which read as noise once they get an ink outline."""
    from shapely.geometry import Polygon
    return MultiPolygon([Polygon(p.exterior, [r for r in p.interiors if Polygon(r).area > area]) for p in polys(g) if p.area > area])


def curve(pts, steps=7):
    """Catmull-Rom through every stop, so lines bend like track instead of kinking at stations."""
    if len(pts) < 3: return pts
    P = [tuple(2 * a - b for a, b in zip(pts[0], pts[1]))] + pts + [tuple(2 * a - b for a, b in zip(pts[-1], pts[-2]))]
    out = [pts[0]]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1:i + 3]
        t = [0.0]
        for a, b in ((p0, p1), (p1, p2), (p2, p3)): t.append(t[-1] + max(math.dist(a, b), 1e-9) ** 0.5)
        for s in range(1, steps + 1):
            u = t[1] + (t[2] - t[1]) * s / steps
            mix = lambda a, b, ta, tb: tuple(((tb - u) * m + (u - ta) * n) / (tb - ta) for m, n in zip(a, b))
            a1, a2, a3 = mix(p0, p1, t[0], t[1]), mix(p1, p2, t[1], t[2]), mix(p2, p3, t[2], t[3])
            out.append(mix(mix(a1, a2, t[0], t[2]), mix(a2, a3, t[1], t[3]), t[1], t[2]))
    return out


def subway(data):
    """One feature per run of track in one color, with an offset slot so shared corridors run side by side."""
    stops = {c["id"]: tile_xy(c["lon"], c["lat"]) for c in json.load(open(f"{data}/complexes.json"))}
    routes = json.load(open(f"{data}/routes.json"))
    color = {r["id"]: r["color"] for r in routes}
    order = list(dict.fromkeys(r["color"] for r in routes))
    graph = defaultdict(lambda: defaultdict(dict))

    def path(c, a, b, limit):
        q, seen = [(0, a)], set()
        while q:
            d, n = heapq.heappop(q)
            if n == b: return d
            if n in seen or d > limit: continue
            seen.add(n)
            for m, w in graph[c][n].items(): heapq.heappush(q, (d + w, m))
        return None

    seg = defaultdict(set)
    edges = [(math.dist(stops[e["a"]], stops[e["b"]]), e["a"], e["b"], color[l]) for e in json.load(open(f"{data}/edges.json")) for l in e["lines"] if l in color]
    for d, a, b, c in sorted(set(edges)):
        # An express hop that skips local stops would draw a chord across the curve. Drop it.
        if path(c, a, b, d * 1.25) is not None: continue
        graph[c][a][b] = graph[c][b][a] = d
        seg[tuple(sorted((a, b), key=lambda s: stops[s]))].add(c)
    # slot[c][a][b] is the offset when walking a -> b. Walking the other way flips its sign.
    slot = defaultdict(lambda: defaultdict(dict))
    for (a, b), cs in seg.items():
        cs = sorted(cs, key=order.index)
        for i, c in enumerate(cs): v = i - (len(cs) - 1) / 2; slot[c][a][b] = v; slot[c][b][a] = -v
    for c, g in slot.items():
        left = {frozenset((a, b)) for a in g for b in g[a]}

        def straightest(prev, at, v):
            best = None
            for n in g[at]:
                if frozenset((at, n)) not in left or g[at][n] != v: continue
                u, w = [stops[at][k] - stops[prev][k] for k in (0, 1)], [stops[n][k] - stops[at][k] for k in (0, 1)]
                cos = (u[0] * w[0] + u[1] * w[1]) / (math.hypot(*u) * math.hypot(*w) or 1)
                if cos > 0.2 and (best is None or cos > best[0]): best = (cos, n)
            return best and best[1]

        while left:
            a, b = sorted(min(left, key=lambda e: sorted(e))); left.discard(frozenset((a, b)))
            run, v = [a, b], g[a][b]
            while (n := straightest(run[-2], run[-1], v)): left.discard(frozenset((run[-1], n))); run.append(n)
            while (n := straightest(run[1], run[0], -v)): left.discard(frozenset((run[0], n))); run.insert(0, n)
            yield c, v, curve([stops[s] for s in run])


def main():
    ap = argparse.ArgumentParser()
    for a in ("nta", "data", "out"): ap.add_argument("--" + a, required=True)
    o = ap.parse_args()
    nta = json.load(open(o.nta))["features"]
    raw = load_tiles()
    frame = box(*tile_xy(W, N), *tile_xy(E, S))
    land = big(frame.difference(raw["water"].buffer(0.0002)), 0.00004)
    # The neighborhood shapes only say which land is city; the shoreline itself is OpenStreetMap's.
    by = defaultdict(list)
    for f in nta: by[f["properties"]["BoroName"]].append(to_tile(shape(f["geometry"]).buffer(0)).buffer(0.0008))
    boro = {k: unary_union(v) for k, v in by.items()}
    city_shape = unary_union([b.buffer(0.012) for b in boro.values()]).buffer(-0.010)
    # Piers and islands belong to the city when most of them sits inside its shape. Slivers of New Jersey don't.
    parts = polys(land.intersection(city_shape)); tight = unary_union(list(boro.values()))
    city = big(unary_union([p for p in parts if p.intersection(tight).area > 0.35 * p.area]), 0.00025)
    fine = city.buffer(-0.0004).buffer(0.0004).simplify(0.0009)
    city = big(fine, 0.00025)
    nearby = big(land.difference(city_shape.buffer(-0.002)).buffer(-0.002).buffer(0.0035), 0.004).simplify(0.004)
    parks = big(raw["park"].intersection(city).buffer(0.0012).buffer(-0.0012), 0.0016).simplify(0.0018)
    # Ink the shore and large ponds only. Small ponds stay as plain water.
    outline = unary_union([p.exterior for p in polys(city)] + [r for p in polys(city) for r in p.interiors if shapely.Polygon(r).area > 0.0025])
    coast = outline.difference(big(land.difference(city_shape), 0.01).buffer(0.012)).difference(frame.boundary.buffer(0.01))
    borders = unary_union([boro[a].buffer(0.002).boundary.intersection(boro[b].buffer(0.002)) for a in boro for b in boro if a < b]).intersection(city.buffer(-0.004)).simplify(0.002)

    feats = []
    def put(layer, g, **p): feats.append({"type": "Feature", "properties": {"layer": layer, **p}, "geometry": g})
    put("nearby", geo(nearby, 4)); put("city", geo(city)); put("park", geo(parks, 4)); put("coast", geo(coast)); put("border", geo(borders, 4))
    for kind, names in (("borough-name", LABELS), ("water-name", WATERS)):
        for name, (x, y, rot) in names.items(): put(kind, {"type": "Point", "coordinates": [x, y]}, name=name, rotate=rot)
    for c, v, pts in subway(o.data):
        put("line", {"type": "LineString", "coordinates": [[round(k, 5) for k in lonlat(*p)] for p in pts]}, color=c, slot=v)
    json.dump({"type": "FeatureCollection", "features": feats}, open(o.out, "w"), separators=(",", ":"))
    print(len(feats), "features,", os.path.getsize(o.out) // 1024, "KB")


main()
