#!/usr/bin/env python3
"""Adds what is around each station to features.json: eating and shopping counts, landmarks, the tallest building, water.

  pip install shapely mapbox-vector-tile
  python3 pipeline/build_places.py --data src/data/nyc

Run it after build_nyc.py, which rewrites features.json. Everything comes from OpenStreetMap through OpenFreeMap's
vector tiles (cached in .cache/places). To see every kind of place the tiles hold: --list
"""
import argparse, json, math, os, re, urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import mapbox_vector_tile
import shapely
from shapely import affinity
from shapely.geometry import Point, shape

Z = 14
NEAR_M = 400  # a 5-minute walk, the same circle the census hints use
LANDMARK_M = 800
# What each count is made of, in OpenMapTiles' subclass names
COUNTS = {
    "restaurants": {"restaurant", "fast_food"}, "cafes": {"cafe"}, "bars": {"bar", "pub", "biergarten", "nightclub"}, "bakeries": {"bakery"},
    "laundries": {"laundry", "dry_cleaning"}, "groceries": {"supermarket", "convenience", "greengrocer", "deli"},
    "salons": {"hairdresser", "beauty"}, "clothes": {"clothes", "shoes"}, "hotels": {"hotel"}, "galleries": {"gallery"}, "theatres": {"theatre"},
    "worship": {"christian", "jewish", "muslim", "buddhist", "hindu", "sikh"}, "playgrounds": {"playground"}, "basketball": {"basketball"},
}
# Kinds of landmark: what to call them, and how telling they are
KINDS = {
    "stadium": ("Stadium", 9), "zoo": ("Zoo", 9), "aquarium": ("Aquarium", 9), "theme_park": ("Amusement park", 9), "ferry_terminal": ("Ferry landing", 6),
    "museum": ("Museum", 8), "university": ("University", 7), "college": ("College", 7), "cemetery": ("Cemetery", 7), "golf_course": ("Golf course", 7), "castle": ("Castle", 7),
    "ruins": ("Ruins", 6), "attraction": ("Sight", 5), "hospital": ("Hospital", 5), "theatre": ("Theater", 5), "cinema": ("Movie theater", 5), "arts_centre": ("Arts center", 5),
    "marketplace": ("Market", 5), "monument": ("Monument", 4), "park": ("Park", 3), "library": ("Library", 3), "department_store": ("Department store", 2),
}
GENERIC = set("st street av ave avenue blvd boulevard rd road pkwy parkway pl place sq square center centre new york nyc the of and park east west north south museum college university hospital library station branch playground garden gardens hall hts heights city town".split())


def words(name):
    """The telling words of a name, to keep landmarks that give away the station's own name out."""
    return {w for w in re.findall(r"[a-z0-9]+", name.lower().replace("'", "").replace("\u2019", "")) if w not in GENERIC and len(w) > 1}


def tile_xy(lon, lat):
    n = 2 ** Z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def metres(lat):
    """Size of one tile on the ground."""
    return 40075016.686 * math.cos(math.radians(lat)) / 2 ** Z


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True); ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    stations = json.load(open(f"{a.data}/complexes.json"))
    need = set()
    for s in stations:
        x, y = tile_xy(s["lon"], s["lat"]); r = LANDMARK_M / metres(s["lat"])
        need |= {(i, j) for i in range(int(x - r), int(x + r) + 1) for j in range(int(y - r), int(y + r) + 1)}
    req = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "map-build"}), timeout=60).read()
    url = json.loads(req("https://tiles.openfreemap.org/planet"))["tiles"][0]
    os.makedirs(".cache/places", exist_ok=True)

    def load(xy):
        x, y = xy; f = f".cache/places/{Z}-{x}-{y}.pbf"
        if not os.path.exists(f): open(f, "wb").write(req(url.format(z=Z, x=x, y=y)))
        d = mapbox_vector_tile.decode(open(f, "rb").read(), default_options={"y_coord_down": True})
        out, shapes = [], []
        for layer in ("poi", "building", "water", "transportation"):
            k = 1 / d[layer]["extent"] if layer in d else 0
            for ft in d.get(layer, {"features": []})["features"]:
                p = ft["properties"]
                if layer == "transportation" and p.get("subclass") != "subway": continue
                if layer == "building" and not p.get("render_height"): continue
                if layer == "water" and p.get("class") == "swimming_pool": continue
                g = affinity.affine_transform(shape(ft["geometry"]), [k, 0, 0, k, x, y])
                # a place in a tile's margin is also in the next tile
                if layer == "poi" and not (x <= g.centroid.x < x + 1 and y <= g.centroid.y < y + 1): continue
                out.append((layer, p)); shapes.append(g)
        return xy, (out, shapes)

    with ThreadPoolExecutor(8) as ex: tiles = dict(ex.map(load, sorted(need)))
    if a.list:
        c = Counter((p.get("class"), p.get("subclass")) for t, _ in tiles.values() for l, p in t if l == "poi")
        for k, n in c.most_common(): print(n, *k)
        return
    features = json.load(open(f"{a.data}/features.json"))
    for s in stations:
        x, y = tile_xy(s["lon"], s["lat"]); m = metres(s["lat"]); here = Point(x, y); r = LANDMARK_M / m
        near = []
        for xy, (feats, shapes) in tiles.items():
            if x - r - 1 < xy[0] < x + r and y - r - 1 < xy[1] < y + r:
                near += [(layer, p, d * m) for (layer, p), d in zip(feats, shapely.distance(here, shapes))]
        poi = [(p, d) for layer, p, d in near if layer == "poi"]
        counts = {k: sum(1 for p, d in poi if d <= NEAR_M and p.get("subclass") in v) for k, v in COUNTS.items()}
        own, marks = words(" ".join([s["name"], *s["aliases"]])), {}
        for p, d in poi:
            kind, name = KINDS.get(p.get("subclass")), p.get("name:en") or p.get("name")
            if not kind or not name or d > LANDMARK_M or not name.isascii() and not name.replace("\u2019", "'").isascii(): continue
            if words(name) & own or not words(name) or "historical" in name: continue
            if p["subclass"] in ("attraction", "monument", "park") and (len(name.split()) < 2 or re.search(r"triangle|sitting|playground|plaza$", name, re.I)): continue
            score = kind[1] - 3 * d / LANDMARK_M
            if name not in marks or marks[name][0] < score: marks[name] = (score, kind[0], round(d))
        # the best three, of different kinds
        best, seen = [], set()
        for name, (score, kind, d) in sorted(marks.items(), key=lambda kv: (-kv[1][0], kv[0])):
            if kind in seen or len(best) == 3: continue
            seen.add(kind); best.append({"name": name, "kind": kind, "m": d})
        tracks = {{"bridge": "elevated", "tunnel": "underground"}.get(p.get("brunnel"), "open") for layer, p, d in near if layer == "transportation" and d <= 40}
        water = [d for layer, _, d in near if layer == "water"]
        tall = [p["render_height"] for layer, p, d in near if layer == "building" and d <= NEAR_M]
        features[s["id"]]["places"] = {"counts": counts, "landmarks": best, "tallest_m": max(tall, default=None), "water_m": round(min(water)) if water else None, "tracks": sorted(tracks)}
    json.dump(features, open(f"{a.data}/features.json", "w"), separators=(",", ":"), ensure_ascii=False)
    print("tracks", Counter(",".join(f["places"]["tracks"]) for f in features.values()))
    print("landmarks", Counter(len(f["places"]["landmarks"]) for f in features.values()))


main()
