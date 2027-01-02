"""Census figures for every spot in the city, not only at stations: public/maps/nyc-stats.json, for the Explore map.

Each grid square gets the figures for the 400 m around its center, worked out exactly as enrich_nyc.py and
build_newcomers.py do for a station, so one color scale and one set of filters fit both. The script stops if its own
figures at the stations differ from features.json. Inputs are the census files from pipeline/fetch_enrich_nyc.sh.

Usage: python pipeline/build_stat_grid.py --cache .cache --data src/data/nyc --maps public/maps --region nyc
"""
import argparse, io, json, math, os, zipfile

import numpy as np
import shapefile  # pyshp
import shapely
from pyproj import Transformer
from shapely.geometry import shape

from enrich_nyc import RADIUS_FT, read_acs

BOROUGHS = {"005": "Bronx", "047": "Brooklyn", "061": "Manhattan", "081": "Queens", "085": "Staten Island"}
CELL = 264  # Web Mercator units, about 200 m on the ground here
MIN_PEOPLE = 200  # as for stations
MERC = Transformer.from_crs("EPSG:4326", "EPSG:3857", always_xy=True)
TO_FT = Transformer.from_crs("EPSG:4326", "EPSG:2263", always_xy=True)
COLS = {
    "b03002": ["B03002_E001", "B03002_E003", "B03002_E004", "B03002_E006", "B03002_E012"],
    "b19013": ["B19013_E001"], "b05002": ["B05002_E001", "B05002_E013"], "b05005": ["B05005_E004"],
    "b07003": ["B07003_E001", "B07003_E013", "B07003_E016"], "b08301": ["B08301_E001", "B08301_E010"],
}


def project(geom, tr):
    return shapely.transform(geom, lambda xy: np.column_stack(tr.transform(xy[:, 0], xy[:, 1])))


def figures(lon, lat, tree, geoms, table):
    """Each measure at each point, unrounded. NaN where too few people live to say."""
    circles = shapely.buffer(shapely.points(*TO_FT.transform(lon, lat)), RADIUS_FT, quad_segs=64)
    at, tract = tree.query(circles, predicate="intersects")
    w = shapely.area(shapely.intersection(circles[at], geoms[tract])) / shapely.area(geoms)[tract]
    add = lambda v: np.bincount(at, np.where(np.isfinite(v), v, 0)[tract] * w, len(lon))
    t = {k: add(v) for k, v in table.items()}
    pop = t["B03002_E001"]
    people, median = table["B03002_E001"], table["B19013_E001"]
    known = np.isfinite(median) & (people > 0)
    share = lambda a, b: np.divide(a, b, out=np.full(len(lon), np.nan), where=b > 0)
    white, black, asian, hispanic = (t[f"B03002_E{n}"] for n in ("003", "004", "006", "012"))
    moved = t["B07003_E013"] + t["B07003_E016"]
    out = {
        "income": share(add(np.where(known, median * people, 0)), add(np.where(known, people, 0))),
        "hispanic": share(hispanic, pop), "white": share(white, pop), "black": share(black, pop), "asian": share(asian, pop),
        "other": share(np.maximum(0, pop - hispanic - white - black - asian), pop),
        "foreign_share": share(t["B05002_E013"], t["B05002_E001"]), "foreign_count": t["B05002_E013"],
        "since_2010_share": share(t["B05005_E004"], pop), "since_2010": t["B05005_E004"],
        "past_year_share": share(moved, t["B07003_E001"]), "past_year": moved,
        "transit": share(t["B08301_E010"], t["B08301_E001"]),
    }
    return {k: np.where(pop >= MIN_PEOPLE, v, np.nan) for k, v in out.items()}


def check(data, run):
    """The stations are points like any other, so their figures have to come out the same."""
    features = json.load(open(os.path.join(data, "features.json")))
    stations = json.load(open(os.path.join(data, "complexes.json")))
    mine = run(np.array([c["lon"] for c in stations]), np.array([c["lat"] for c in stations]))
    for i, s in enumerate(stations):
        c = features[s["id"]]["census"]
        want = {"income": c["median_income"], **c["race"], "foreign_share": c["foreign_born"], "transit": c["commute"]["transit"], **c["newcomers"]} if c else {"income": None}
        for k, v in want.items():
            got, slack = mine[k][i], 51 if k == "income" else 0.51 if k in ("since_2010", "past_year") else 0.00051
            assert (math.isnan(got) if v is None else abs(got - v) <= slack), (s["name"], k, got, v)
    print(f"matches features.json at all {len(stations)} stations")


def main():
    ap = argparse.ArgumentParser()
    for n in ("cache", "data", "maps", "region"):
        ap.add_argument(f"--{n}", required=True)
    a = ap.parse_args()

    base = "tl_2020_36_tract"
    zf = zipfile.ZipFile(os.path.join(a.cache, "tiger", base + ".zip"))
    sf = shapefile.Reader(**{ext: io.BytesIO(zf.read(f"{base}.{ext}")) for ext in ("shp", "dbf", "shx")})
    recs = [(sr.record.as_dict(), sr.shape) for sr in sf.iterShapeRecords()]
    recs = [(r, s) for r, s in recs if r["COUNTYFP"] in BOROUGHS and float(r["ALAND"]) > 0]
    geoms = np.array([shapely.buffer(project(shape(s.__geo_interface__), TO_FT), 0) for _, s in recs])
    names = list(BOROUGHS.values())
    county = np.array([names.index(BOROUGHS[r["COUNTYFP"]]) for r, _ in recs])
    table = {}
    for t, cols in COLS.items():
        rows = read_acs(os.path.join(a.cache, "acs", f"{t}.dat"))
        for c in cols:
            v = [rows.get("1400000US" + r["GEOID"], {}).get(c) for r, _ in recs]
            table[c] = np.array([x if x is not None and x >= 0 else np.nan for x in v])
    tree = shapely.STRtree(geoms)
    run = lambda lon, lat: figures(lon, lat, tree, geoms, table)
    check(a.data, run)

    # Squares whose center is on the land that the base map draws.
    layers = json.load(open(os.path.join(a.maps, f"{a.region}.json")))["features"]
    land = shapely.union_all([shapely.buffer(project(shape(f["geometry"]), MERC), 0) for f in layers if f["properties"]["layer"] == "city"])
    west, south, east, north = land.bounds
    cols, rows = math.ceil((east - west) / CELL), math.ceil((north - south) / CELL)
    x, y = np.meshgrid(west + (np.arange(cols) + 0.5) * CELL, north - (np.arange(rows) + 0.5) * CELL)
    shapely.prepare(land)
    cells = np.flatnonzero(shapely.contains_xy(land, x.ravel(), y.ravel()))
    lon, lat = MERC.transform(x.ravel()[cells], y.ravel()[cells], direction="INVERSE")
    values = run(lon, lat)
    keep = np.isfinite(values["foreign_share"])
    cells, lon, lat = cells[keep], lon[keep], lat[keep]
    borough = county[tree.nearest(shapely.points(*TO_FT.transform(lon, lat)))]

    # Rounded like the stations in src/lib/explore.server.ts.
    step = {"income": 1000, "foreign_count": 100, "since_2010": 50, "past_year": 10}
    def rounded(k, v):
        s = step.get(k, 0.01)
        return [None if math.isnan(n) else round(n / s) * step.get(k, 1) for n in v[keep].tolist()]
    w, n = MERC.transform(west, north, direction="INVERSE")
    e, s = MERC.transform(west + cols * CELL, north - rows * CELL, direction="INVERSE")
    out = {"bounds": [round(v, 6) for v in (w, s, e, n)], "cols": cols, "rows": rows, "cells": cells.tolist(), "boroughs": names, "borough": borough.tolist(), "values": {k: rounded(k, v) for k, v in values.items()}}
    path = os.path.join(a.maps, f"{a.region}-stats.json")
    json.dump(out, open(path, "w"), separators=(",", ":"))
    print(f"{len(cells)} squares in a {cols} x {rows} grid, {os.path.getsize(path) // 1024} KB")


if __name__ == "__main__":
    main()
