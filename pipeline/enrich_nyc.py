"""Add census, election and ridership features to src/data/nyc/features.json.

Run after build_nyc.py. Every input is a public file; fetch them with pipeline/fetch_enrich_nyc.sh.

Usage:
  python pipeline/enrich_nyc.py --gtfs .cache/gtfs --cache .cache --out src/data/nyc

Inputs (under --cache):
  acs/b03002.dat, b19013.dat, b05002.dat, b08301.dat
      ACS 2020-2024 5-year table-based summary files (www2.census.gov), filtered to NYC tracts + NYC place row.
  tiger/tl_2020_36_tract.zip   TIGER/Line 2020 census tracts, New York State.
  ridership/agg.json           MTA Subway Hourly Ridership: Beginning 2025 (data.ny.gov 5wq4-mkjj),
                               summed by station_complex_id x day-of-week x hour over the window in ridership/window.json.
  ridership/stations.json      MTA Subway Stations (data.ny.gov 39hk-dx4f): GTFS stop id -> MTA complex id.
  elections/pres_ed.csv        NYC Board of Elections, 2024 General, President/Vice President, ED-level results.
  elections/ed_*.geojson       NYC DCP Election Districts (ArcGIS FeatureServer, current edition).

Method: each station gets a 400 m circle around its complex centroid (EPSG:2263, NY Long Island ftUS).
Census counts and votes are area-weighted: a tract or ED contributes (overlap area / its area) of its count.
Median household income is the household-weighted mean of the overlapping tracts' medians (an approximation).
"""
import argparse, csv, glob, hashlib, json, os, zipfile, io
from collections import defaultdict
from datetime import date, timedelta

import shapefile  # pyshp
from pyproj import Transformer
from shapely.geometry import Point, shape
from shapely.ops import transform, unary_union
from shapely.strtree import STRtree

NYC_COUNTIES = {"005", "047", "061", "081", "085"}
RADIUS_FT = 400 / 0.3048006096  # 400 m in US survey feet
EXCLUDE_ROUTES = {"SI"}
TO_FT = Transformer.from_crs("EPSG:4326", "EPSG:2263", always_xy=True).transform


def read_csv(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        yield from csv.DictReader(f)


def complex_members(gtfs):
    """Recompute complex membership exactly as build_nyc.py does, so ids line up (parent stop id -> complex id)."""
    g = lambda n: os.path.join(gtfs, n)
    stops = {s["stop_id"]: s for s in read_csv(g("stops.txt"))}
    child_parent = {k: v["parent_station"] for k, v in stops.items() if v["parent_station"]}
    trips = {t["trip_id"] for t in read_csv(g("trips.txt")) if t["route_id"] not in EXCLUDE_ROUTES}
    served = set()
    for st in read_csv(g("stop_times.txt")):
        if st["trip_id"] in trips:
            served.add(child_parent.get(st["stop_id"], st["stop_id"]))
    uf = {p: p for p in served}

    def find(x):
        while uf[x] != x:
            uf[x] = uf[uf[x]]
            x = uf[x]
        return x

    for t in read_csv(g("transfers.txt")):
        f, to = t["from_stop_id"], t["to_stop_id"]
        if f != to and f in uf and to in uf:
            uf[find(f)] = find(to)
    groups = defaultdict(list)
    for p in served:
        groups[find(p)].append(p)
    out = {}
    for members in groups.values():
        members.sort()
        cid = "c" + hashlib.sha1(",".join(members).encode()).hexdigest()[:8]
        for m in members:
            out[m] = cid
    return out


def read_acs(path):
    rows = {}
    with open(path) as f:
        header = f.readline().strip().split("|")
        for line in f:
            vals = line.strip().split("|")
            rows[vals[0]] = {h: float(v) if v not in ("", "null") else None for h, v in zip(header[1:], vals[1:])}
    return rows


def ok(v):
    return v is not None and v >= 0  # ACS uses large negative sentinels for suppressed values


def weighted_sum(pieces, rows, cols):
    tot = defaultdict(float)
    for geoid, w in pieces:
        r = rows.get(geoid)
        if not r:
            continue
        for c in cols:
            if ok(r.get(c)):
                tot[c] += r[c] * w
    return tot


def ridership_features(cache, mta_to_cids):
    agg = json.load(open(os.path.join(cache, "ridership", "agg.json")))
    win = json.load(open(os.path.join(cache, "ridership", "window.json")))
    start, end = date.fromisoformat(win["start"]), date.fromisoformat(win["end"])  # end exclusive
    n_wd = n_we = 0
    d = start
    while d < end:
        if d.weekday() < 5:
            n_wd += 1
        else:
            n_we += 1
        d += timedelta(days=1)
    by = defaultdict(lambda: {"wd": [0.0] * 24, "we": [0.0] * 24, "total": 0.0})
    unmatched = set()
    for r in agg:
        cids = mta_to_cids.get(r["station_complex_id"])
        if not cids:
            unmatched.add(r["station_complex_id"])
            continue
        # an MTA complex that spans several of our complexes is split evenly between them
        v = float(r["riders"]) / len(cids)
        dow, hh = int(r["dow"]), int(r["hh"])  # SoQL dow: 0 = Sunday
        for cid in cids:
            by[cid]["we" if dow in (0, 6) else "wd"][hh] += v
            by[cid]["total"] += v
    out = {}
    ranked = sorted(by, key=lambda c: -by[c]["total"])
    for i, cid in enumerate(ranked):
        b = by[cid]
        out[cid] = {
            "weekday": [round(x / n_wd) for x in b["wd"]],
            "weekend": [round(x / n_we) for x in b["we"]],
            "annual": round(b["total"]),
            "rank": i + 1,
            "ranked_of": len(ranked),
        }
    return out, unmatched, win


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gtfs", required=True)
    ap.add_argument("--cache", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()

    fpath = os.path.join(a.out, "features.json")
    features = json.load(open(fpath))
    complexes = {c["id"]: c for c in json.load(open(os.path.join(a.out, "complexes.json")))}

    # --- complex id mapping (GTFS parent stop -> our complex) and MTA complex -> our complexes
    member = complex_members(a.gtfs)
    missing = set(complexes) - set(member.values())
    assert not missing, f"recomputed complex ids do not match complexes.json: {sorted(missing)[:5]}"
    mta_to_cids = defaultdict(set)
    for s in json.load(open(os.path.join(a.cache, "ridership", "stations.json"))):
        cid = member.get(s["gtfs_stop_id"])
        if cid:
            mta_to_cids[s["complex_id"]].add(cid)
    mta_to_cids = {k: sorted(v) for k, v in mta_to_cids.items()}

    # --- station buffers in feet
    buf = {cid: Point(TO_FT(c["lon"], c["lat"])).buffer(RADIUS_FT, 64) for cid, c in complexes.items()}

    # --- census tracts
    zf = zipfile.ZipFile(os.path.join(a.cache, "tiger", "tl_2020_36_tract.zip"))
    base = "tl_2020_36_tract"
    sf = shapefile.Reader(shp=io.BytesIO(zf.read(base + ".shp")), dbf=io.BytesIO(zf.read(base + ".dbf")), shx=io.BytesIO(zf.read(base + ".shx")))
    fields = [f[0] for f in sf.fields[1:]]
    tracts, tract_ids = [], []
    for sr in sf.iterShapeRecords():
        rec = dict(zip(fields, sr.record))
        if rec["COUNTYFP"] not in NYC_COUNTIES or float(rec["ALAND"]) == 0:
            continue
        geom = transform(TO_FT, shape(sr.shape.__geo_interface__)).buffer(0)
        tracts.append(geom)
        tract_ids.append("1400000US" + rec["GEOID"])
    tree = STRtree(tracts)

    def pieces_for(poly, geoms, ids):
        out = []
        for i in tree_for[id(geoms)].query(poly):
            g = geoms[i]
            inter = g.intersection(poly).area
            if inter > 0:
                out.append((ids[i], inter / g.area))
        return out

    acs = {t: read_acs(os.path.join(a.cache, "acs", f"{t}.dat")) for t in ("b03002", "b19013", "b05002", "b08301")}
    CITY = "1600000US3651000"

    # --- election districts: merge "COMBINED INTO" EDs into the ED that reported their votes
    votes = defaultdict(lambda: {"dem": 0, "rep": 0, "total": 0})
    combined_into = {}
    for r in csv.reader(open(os.path.join(a.cache, "elections", "pres_ed.csv"), newline="")):
        ad, ed, status, unit, tally = r[11], r[12], r[14], r[20], r[21]
        key = f"{int(ad)}{int(ed):03d}"
        if status.startswith("COMBINED INTO"):
            ted, tad = status.split()[-1].split("/")
            combined_into[key] = f"{int(tad)}{int(ted):03d}"
            continue
        if unit in ("Public Counter", "Manually Counted Emergency", "Absentee / Military", "Federal", "Affidavit"):
            continue
        n = int(tally.replace(",", ""))
        votes[key]["total"] += n
        if unit.startswith("Kamala D. Harris"):
            votes[key]["dem"] += n
        elif unit.startswith("Donald J. Trump"):
            votes[key]["rep"] += n
    ed_geoms = defaultdict(list)
    for p in sorted(glob.glob(os.path.join(a.cache, "elections", "ed_*.geojson"))):
        for f in json.load(open(p))["features"]:
            if not f["geometry"]:
                continue
            k = str(f["properties"]["ElectDist"])
            k = combined_into.get(k, k)
            ed_geoms[k].append(transform(TO_FT, shape(f["geometry"])).buffer(0))
    ed_ids = [k for k in ed_geoms if k in votes]
    eds = [unary_union(ed_geoms[k]) for k in ed_ids]
    ed_tree = STRtree(eds)
    tree_for = {id(tracts): tree, id(eds): ed_tree}
    city_votes = {"dem": sum(v["dem"] for v in votes.values()), "rep": sum(v["rep"] for v in votes.values()), "total": sum(v["total"] for v in votes.values())}

    rid, unmatched, win = ridership_features(a.cache, mta_to_cids)

    stats = defaultdict(int)
    for cid, poly in buf.items():
        f = features[cid]
        tp = pieces_for(poly, tracts, tract_ids)
        race = weighted_sum(tp, acs["b03002"], ["B03002_E001", "B03002_E003", "B03002_E004", "B03002_E006", "B03002_E012"])
        fb = weighted_sum(tp, acs["b05002"], ["B05002_E001", "B05002_E013"])
        cm = weighted_sum(tp, acs["b08301"], ["B08301_E001", "B08301_E002", "B08301_E010", "B08301_E016", "B08301_E017", "B08301_E018", "B08301_E019", "B08301_E020", "B08301_E021"])
        # income: weight each tract's median by its households in the circle (households approximated by population share)
        inc_num = inc_den = 0.0
        for geoid, w in tp:
            m = acs["b19013"].get(geoid, {}).get("B19013_E001")
            pop = acs["b03002"].get(geoid, {}).get("B03002_E001")
            if ok(m) and ok(pop) and pop > 0:
                inc_num += m * pop * w
                inc_den += pop * w
        census = None
        pop = race["B03002_E001"]
        if pop >= 200:
            hisp, white, black, asian = (race[k] for k in ("B03002_E012", "B03002_E003", "B03002_E004", "B03002_E006"))
            workers = cm["B08301_E001"]
            census = {
                "population": round(pop),
                "race": {
                    "hispanic": round(hisp / pop, 3),
                    "white": round(white / pop, 3),
                    "black": round(black / pop, 3),
                    "asian": round(asian / pop, 3),
                    "other": round(max(0.0, pop - hisp - white - black - asian) / pop, 3),
                },
                "median_income": round(inc_num / inc_den, -2) if inc_den > 0 else None,
                "foreign_born": round(fb["B05002_E013"] / fb["B05002_E001"], 3) if fb["B05002_E001"] > 0 else None,
                "commute": {
                    "transit": round(cm["B08301_E010"] / workers, 3),
                    "car": round(cm["B08301_E002"] / workers, 3),
                    "walk": round(cm["B08301_E019"] / workers, 3),
                    "bike": round(cm["B08301_E018"] / workers, 3),
                    "home": round(cm["B08301_E021"] / workers, 3),
                    "other": round((cm["B08301_E016"] + cm["B08301_E017"] + cm["B08301_E020"]) / workers, 3),
                } if workers > 0 else None,
            }
            stats["census"] += 1
        f["census"] = census

        ev = {"dem": 0.0, "rep": 0.0, "total": 0.0}
        for i in ed_tree.query(poly):
            g = eds[i]
            w = g.intersection(poly).area / g.area if g.area else 0
            if w > 0:
                for k in ev:
                    ev[k] += votes[ed_ids[i]][k] * w
        f["election_2024"] = (
            {"harris": round(ev["dem"] / ev["total"], 3), "trump": round(ev["rep"] / ev["total"], 3), "votes": round(ev["total"])}
            if ev["total"] >= 100 else None
        )
        if f["election_2024"]:
            stats["election"] += 1

        f["ridership"] = rid.get(cid)
        if f["ridership"]:
            stats["ridership"] += 1

    city_race = acs["b03002"][CITY]
    city_cm = acs["b08301"][CITY]
    meta = {
        "acs": "ACS 2020-2024 5-year",
        "ridership_window": win,
        "city": {
            "median_income": acs["b19013"][CITY]["B19013_E001"],
            "foreign_born": round(acs["b05002"][CITY]["B05002_E013"] / acs["b05002"][CITY]["B05002_E001"], 3),
            "race": {k: round(city_race[c] / city_race["B03002_E001"], 3) for k, c in
                     (("hispanic", "B03002_E012"), ("white", "B03002_E003"), ("black", "B03002_E004"), ("asian", "B03002_E006"))},
            "transit_commute": round(city_cm["B08301_E010"] / city_cm["B08301_E001"], 3),
            "harris_2024": round(city_votes["dem"] / city_votes["total"], 3),
        },
    }
    json.dump(features, open(fpath, "w"), separators=(",", ":"))
    json.dump(meta, open(os.path.join(a.out, "enrich_meta.json"), "w"), indent=1)
    print(f"{len(complexes)} complexes: census {stats['census']}, election {stats['election']}, ridership {stats['ridership']}")
    print(f"MTA ridership complexes not matched to a GTFS complex: {sorted(unmatched)}")
    no_rid = [complexes[c]["name"] for c in complexes if not features[c].get("ridership")]
    print(f"stations without ridership: {no_rid}")
    print(json.dumps(meta["city"]))


if __name__ == "__main__":
    main()
