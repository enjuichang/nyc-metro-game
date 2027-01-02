"""Add recent arrivals near each station to the census block in src/data/nyc/features.json, for the Explore map.

Run after enrich_nyc.py, which rewrites that block. Inputs come from pipeline/fetch_enrich_nyc.sh, under --cache:
  acs/b05005.dat   period of entry: people born abroad who came to the U.S. in 2010 or later
  acs/b07003.dat   where people lived a year ago: another state, or abroad
  acs/b03002.dat, tiger/tl_2020_36_tract.zip   population and tract shapes, as in enrich_nyc.py

Usage: python pipeline/build_newcomers.py --cache .cache --out src/data/nyc
Same method as enrich_nyc.py: each tract counts in proportion to how much of it lies within 400 m of the station.
"""
import argparse, io, json, os, zipfile

import shapefile  # pyshp
from shapely.geometry import Point, shape
from shapely.ops import transform
from shapely.strtree import STRtree

from enrich_nyc import NYC_COUNTIES, RADIUS_FT, TO_FT, read_acs, weighted_sum

CITY = "1600000US3651000"
POP, CAME, YEAR_AGO, STATE, ABROAD = "B03002_E001", "B05005_E004", "B07003_E001", "B07003_E013", "B07003_E016"


def newcomers(v):
    moved = v[STATE] + v[ABROAD]
    return {
        "since_2010": round(v[CAME]), "since_2010_share": round(v[CAME] / v[POP], 3),
        "past_year": round(moved), "past_year_share": round(moved / v[YEAR_AGO], 3),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    path = lambda n: os.path.join(a.out, n)
    features, meta = json.load(open(path("features.json"))), json.load(open(path("enrich_meta.json")))

    base = "tl_2020_36_tract"
    zf = zipfile.ZipFile(os.path.join(a.cache, "tiger", base + ".zip"))
    sf = shapefile.Reader(**{ext: io.BytesIO(zf.read(f"{base}.{ext}")) for ext in ("shp", "dbf", "shx")})
    ids, geoms = [], []
    for sr in sf.iterShapeRecords():
        rec = sr.record.as_dict()
        if rec["COUNTYFP"] in NYC_COUNTIES and float(rec["ALAND"]) > 0:
            ids.append("1400000US" + rec["GEOID"])
            geoms.append(transform(TO_FT, shape(sr.shape.__geo_interface__)).buffer(0))
    tree = STRtree(geoms)

    acs = {t: read_acs(os.path.join(a.cache, "acs", f"{t}.dat")) for t in ("b03002", "b05005", "b07003")}
    cols = {"b03002": [POP], "b05005": [CAME], "b07003": [YEAR_AGO, STATE, ABROAD]}
    done = 0
    for c in json.load(open(path("complexes.json"))):
        census = features[c["id"]].get("census")
        if not census:
            continue
        circle = Point(TO_FT(c["lon"], c["lat"])).buffer(RADIUS_FT, 64)
        pieces = [(ids[i], geoms[i].intersection(circle).area / geoms[i].area) for i in tree.query(circle)]
        v = {}
        for t, want in cols.items():
            got = weighted_sum(pieces, acs[t], want)
            v.update({k: got[k] for k in want})
        # The same tracts and year as the rest of the block, or the figures wouldn't belong together.
        assert abs(v[POP] - census["population"]) <= 1, (c["name"], v[POP], census["population"])
        census["newcomers"] = newcomers(v)
        done += 1
    city = {k: acs[t][CITY][k] for t, want in cols.items() for k in want}
    meta["city"]["newcomers"] = {k: v for k, v in newcomers(city).items() if k.endswith("_share")}
    json.dump(features, open(path("features.json"), "w"), separators=(",", ":"))
    json.dump(meta, open(path("enrich_meta.json"), "w"), indent=1)
    print(f"newcomers for {done} stations; city {meta['city']['newcomers']}")


if __name__ == "__main__":
    main()
