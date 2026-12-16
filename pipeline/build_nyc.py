"""Build NYC station complexes and hint features from MTA GTFS static + NYC boundaries.

Usage: python pipeline/build_nyc.py --gtfs <dir with GTFS txt files> --nta <NTA.geo.json> --out data/nyc
Sources:
  - MTA GTFS static (subway): https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip
  - NTA boundaries (NYC DCP, simplified): https://github.com/nycehs/NYC_geography (NTA.geo.json)
"""
import argparse, csv, json, math, os, hashlib
from collections import defaultdict, Counter
from shapely.geometry import shape, Point

EXCLUDE_ROUTES = {"SI"}  # Staten Island Railway is outside V1 scope (doc 01)
ROUTE_DISPLAY = {"GS": "S", "FS": "S", "H": "S", "6X": "6", "7X": "7", "FX": "F"}
# 42 St Shuttle, Franklin Av Shuttle, Rockaway Park Shuttle get distinct ids so they stay distinguishable
ROUTE_KEY = {"GS": "GS", "FS": "FS", "H": "H", "6X": "6", "7X": "7", "FX": "F"}

def read(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        yield from csv.DictReader(f)

def hav(lat1, lon1, lat2, lon2):
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))

def secs(t):
    h, m, s = map(int, t.split(":"))
    return h * 3600 + m * 60 + s

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gtfs", required=True)
    ap.add_argument("--nta", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    g = lambda n: os.path.join(a.gtfs, n)

    routes = {r["route_id"]: r for r in read(g("routes.txt"))}
    stops = {s["stop_id"]: s for s in read(g("stops.txt"))}
    parents = {k: v for k, v in stops.items() if v["location_type"] == "1"}
    child_parent = {k: v["parent_station"] for k, v in stops.items() if v["parent_station"]}

    trips = {t["trip_id"]: t for t in read(g("trips.txt")) if t["route_id"] not in EXCLUDE_ROUTES}

    # stop_times grouped by trip
    by_trip = defaultdict(list)
    for st in read(g("stop_times.txt")):
        if st["trip_id"] in trips:
            by_trip[st["trip_id"]].append(st)

    served_parents = set()
    for tid, sts in by_trip.items():
        for st in sts:
            served_parents.add(child_parent.get(st["stop_id"], st["stop_id"]))

    # union-find over parent stations using transfers
    uf = {p: p for p in served_parents}
    def find(x):
        while uf[x] != x:
            uf[x] = uf[uf[x]]
            x = uf[x]
        return x
    for t in read(g("transfers.txt")):
        f, to = t["from_stop_id"], t["to_stop_id"]
        if f != to and f in uf and to in uf:
            uf[find(f)] = find(to)
    groups = defaultdict(list)
    for p in served_parents:
        groups[find(p)].append(p)

    # stable complex id: hash of sorted member parent ids
    parent_complex = {}
    complexes = {}
    for root, members in groups.items():
        members.sort()
        cid = "c" + hashlib.sha1(",".join(members).encode()).hexdigest()[:8]
        for m in members:
            parent_complex[m] = cid
        lat = sum(float(parents[m]["stop_lat"]) for m in members) / len(members)
        lon = sum(float(parents[m]["stop_lon"]) for m in members) / len(members)
        names = [parents[m]["stop_name"] for m in members]
        complexes[cid] = {"id": cid, "members": members, "names": names, "lat": round(lat, 6), "lon": round(lon, 6)}

    # per-complex service stats (weekday)
    routes_at = defaultdict(set)
    routes_at_3am = defaultdict(set)
    weekday_stops = Counter()
    hourly_dir = defaultdict(lambda: defaultdict(Counter))  # cid -> hour -> direction -> count
    first_last = defaultdict(lambda: [10**9, -1])
    terminals = defaultdict(set)
    adjacency = defaultdict(set)  # (a,b) -> routes
    route_seq = defaultdict(Counter)  # route -> Counter of (a,b) edges, to find adjacent stations on a line

    for tid, sts in by_trip.items():
        t = trips[tid]
        rk = ROUTE_KEY.get(t["route_id"], t["route_id"])
        sts.sort(key=lambda s: int(s["stop_sequence"]))
        seq = []
        for st in sts:
            cid = parent_complex[child_parent.get(st["stop_id"], st["stop_id"])]
            routes_at[cid].add(rk)
            if not seq or seq[-1] != cid:
                seq.append(cid)
            if t["service_id"] == "Weekday":
                sec = secs(st["arrival_time"])
                weekday_stops[cid] += 1
                h = (sec // 3600) % 24
                d = st["stop_id"][-1]
                hourly_dir[cid][h][d] += 1
                day_sec = sec % 86400
                if 3 * 3600 <= day_sec < 4 * 3600:
                    routes_at_3am[cid].add(rk)
        if t["service_id"] == "Weekday":
            terminals[seq[0]].add(rk)
            terminals[seq[-1]].add(rk)
        for x, y in zip(seq, seq[1:]):
            k = tuple(sorted((x, y)))
            adjacency[k].add(rk)
            route_seq[rk][k] += 1

    # neighborhoods
    ntas = []
    with open(a.nta) as f:
        for feat in json.load(f)["features"]:
            ntas.append((shape(feat["geometry"]), feat["properties"]))

    def locate(lat, lon):
        p = Point(lon, lat)
        best, bestd = None, 1e9
        for geom, props in ntas:
            if geom.contains(p):
                return props
            d = geom.distance(p)
            if d < bestd:
                best, bestd = props, d
        return best

    # name: prefer the most "complete" name (most common, then longest)
    out_public, out_features = [], {}
    ids = sorted(complexes)
    ranked = sorted(ids, key=lambda c: -weekday_stops[c])
    rank_of = {c: i + 1 for i, c in enumerate(ranked)}
    for cid in ids:
        c = complexes[cid]
        cnt = Counter(c["names"])
        uniq = list(dict.fromkeys(c["names"]))
        name = uniq[0] if len(uniq) == 1 else " / ".join(sorted(uniq, key=lambda n: (-cnt[n], n)))
        loc = locate(c["lat"], c["lon"])
        lines = sorted(routes_at[cid], key=lambda r: int(routes[r]["route_sort_order"]) if r in routes else 99)
        def headway(hour):
            counts = [v for v in hourly_dir[cid][hour].values()]
            if not counts:
                return None
            per_dir = sum(counts) / len(counts)
            return round(60 / per_dir, 1) if per_dir else None
        neighbors = []
        for (x, y), rs in adjacency.items():
            if cid in (x, y):
                other = y if x == cid else x
                neighbors.append({"id": other, "lines": sorted(rs)})
        out_public.append({
            "id": cid,
            "name": name,
            "aliases": uniq,
            "lines": lines,
            "lat": c["lat"], "lon": c["lon"],
            "borough": loc["BoroName"] if loc else None,
        })
        out_features[cid] = {
            "neighborhood": loc["NTAName"] if loc else None,
            "borough": loc["BoroName"] if loc else None,
            "platform_count": len(c["members"]),
            "weekday_train_stops": weekday_stops[cid],
            "weekday_train_stops_rank": rank_of[cid],
            "headway_min": {"8": headway(8), "13": headway(13), "23": headway(23)},
            "routes_at_3am": sorted(routes_at_3am[cid]),
            "terminal_for": sorted(terminals[cid]),
            "hourly_trains": [sum(hourly_dir[cid][h].values()) for h in range(24)],
            "neighbors": neighbors,
        }

    route_meta = []
    seen = set()
    for rid, r in sorted(routes.items(), key=lambda kv: int(kv[1]["route_sort_order"])):
        if rid in EXCLUDE_ROUTES:
            continue
        rk = ROUTE_KEY.get(rid, rid)
        if rk in seen:
            continue
        seen.add(rk)
        route_meta.append({"id": rk, "label": ROUTE_DISPLAY.get(rid, r["route_short_name"]),
                           "color": "#" + (r["route_color"] or "808183"), "text": "#" + (r["route_text_color"] or "FFFFFF"),
                           "name": r["route_long_name"]})

    edges = [{"a": x, "b": y, "lines": sorted(rs)} for (x, y), rs in sorted(adjacency.items())]
    os.makedirs(a.out, exist_ok=True)
    json.dump(out_public, open(os.path.join(a.out, "complexes.json"), "w"), separators=(",", ":"))
    json.dump(out_features, open(os.path.join(a.out, "features.json"), "w"), separators=(",", ":"))
    json.dump(route_meta, open(os.path.join(a.out, "routes.json"), "w"), indent=1)
    json.dump(edges, open(os.path.join(a.out, "edges.json"), "w"), separators=(",", ":"))
    print(f"{len(out_public)} complexes, {len(edges)} edges, {len(route_meta)} routes")
    print(Counter(c["borough"] for c in out_public))

if __name__ == "__main__":
    main()
