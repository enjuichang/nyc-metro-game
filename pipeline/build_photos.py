"""Street photos near each station, from KartaView (kartaview.org, CC BY-SA 4.0).

Finds daytime street photos within 350 m, scores them for light and sharpness, keeps up to two per station from different
spots, and saves cropped copies to public/photos plus their credits to src/data/nyc/photos.json. KartaView has already
blurred faces and license plates.

Look through the new ones after a run. Add the ids of any that show a highway, the dark or the station's own name to
photos_skipped.txt, and run it again. Downloads stay in the cache folder, so a second run is quick.

  pip install pillow numpy opencv-python-headless && python3 pipeline/build_photos.py [cache folder]
"""
import concurrent.futures as cf
import hashlib
import io
import json
import math
import sys
import urllib.request
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageFilter, ImageOps, ImageStat

ROOT = Path(__file__).resolve().parent.parent
CACHE = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/kartaview")
OUT = ROOT / "public/photos"
SIZE = (1600, 1000)
SKIPPED = {line.split("#")[0].strip() for line in (ROOT / "pipeline/photos_skipped.txt").read_text().splitlines()}


def fetch(url, tries=3):
    for left in reversed(range(tries)):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "next-stop-game/1.0"}), timeout=60).read()
        except Exception:
            if not left:
                raise


def cached(name, url):
    path = CACHE / name
    if not path.exists():
        path.write_bytes(fetch(url))
    return path


def meters(lat1, lon1, lat2, lon2):
    return math.hypot((lat1 - lat2) * 111_320, (lon1 - lon2) * 84_300)


def spot(p):
    return float(p["lat"]), float(p["lng"])


def nearby(c):
    """Flat, landscape, blurred photos near a station, closest first, without near-copies from the same drive."""
    url = f"https://api.kartaview.org/2.0/photo/?lat={c['lat']}&lng={c['lon']}&radius=350&itemsPerPage=150&join=user"
    found = json.loads(cached(f"near-{c['id']}.json", url).read_bytes())["result"]["data"]
    here = (c["lat"], c["lon"])
    kept = []
    for p in sorted(found, key=lambda p: meters(*here, *spot(p))):
        w, h = int(p["width"]), int(p["height"])
        if not h < w < 1.9 * h or p["autoImgProcessingResult"] != "BLURRED" or p["id"] in SKIPPED:
            continue
        if any(q["sequenceId"] == p["sequenceId"] and meters(*spot(q), *spot(p)) < 12 for q in kept):
            continue
        kept.append(p)
    return kept[:20]


def score(c, p):
    try:
        im = Image.open(cached(f"{p['id']}-small.jpg", p["imageLthUrl"])).convert("L")
        im.thumbnail((640, 640))
    except Exception:
        return None  # KartaView has lost many of its older files
    stat, hist = ImageStat.Stat(im), im.histogram()
    edges = ImageStat.Stat(im.filter(ImageFilter.FIND_EDGES)).stddev[0]
    light, total, away = stat.mean[0], sum(hist), meters(c["lat"], c["lon"], *spot(p))
    good = min(edges, 45) / 45 + min(stat.stddev[0], 60) / 120
    bad = max(0, 70 - light) / 50 + max(0, light - 165) / 50 + 1.5 * sum(hist[:25]) / total + 2 * sum(hist[250:]) / total
    bad += max(0, away - 120) / 400 + (0.25 if away < 20 else 0)
    return good - bad


def look_ahead(pano, size=SIZE, fov=95, pitch=7):
    """The view straight ahead out of a 360-degree panorama, tilted up a little to leave out the car's roof."""
    src = np.asarray(pano)
    h, w = src.shape[:2]
    x, y = np.meshgrid(np.arange(size[0]) - size[0] / 2 + 0.5, np.arange(size[1]) - size[1] / 2 + 0.5)
    ahead = size[0] / 2 / math.tan(math.radians(fov / 2))
    up, tilt = -y, math.radians(pitch)
    forward, up = ahead * math.cos(tilt) - up * math.sin(tilt), ahead * math.sin(tilt) + up * math.cos(tilt)
    lon, lat = np.arctan2(x, forward), np.arctan2(up, np.hypot(x, forward))
    at_x, at_y = (lon / (2 * math.pi) + 0.5) * w, (0.5 - lat / math.pi) * h
    return Image.fromarray(cv2.remap(src, at_x.astype(np.float32), at_y.astype(np.float32), cv2.INTER_LINEAR))


def save(p):
    """Our own copy, cut to the shape of the hint card from just above the middle, which leaves out most of the car."""
    try:
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(cached(f"{p['id']}.jpg", p["imageProcUrl"]).read_bytes()))).convert("RGB")
    except Exception:
        return None
    name = hashlib.sha256(f"street photo {p['id']}".encode()).hexdigest()[:20]
    path = OUT / f"{name}.webp"
    if not path.exists():
        if im.width > 1.9 * im.height:
            # Drawn at twice the size, then halved, so fine detail stays smooth.
            im = look_ahead(im, (2 * SIZE[0], 2 * SIZE[1]))
        ImageOps.fit(im, SIZE, Image.LANCZOS, centering=(0.5, 0.35)).save(path, quality=68, method=6)
    return {
        "file": name,
        "by": (p.get("user") or {}).get("username"),
        "source": "KartaView",
        "year": (p["shotDate"] or "")[:4] or None,
        "license": "CC BY-SA 4.0",
        "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
        "page": f"https://kartaview.org/details/{p['sequenceId']}/{p['sequenceIndex']}/track-info",
    }


def station(c):
    scored = [(s, p) for p in nearby(c) if (s := score(c, p)) is not None]
    photos, used = [], []
    for _, p in sorted(scored, key=lambda sp: -sp[0]):
        if any(meters(*spot(q), *spot(p)) < 45 for q in used):
            continue
        if credit := save(p):
            photos.append(credit)
            used.append(p)
        if len(used) == 2:
            break
    return c["id"], photos


if __name__ == "__main__":
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    stations = json.loads((ROOT / "src/data/nyc/complexes.json").read_text())
    with cf.ThreadPoolExecutor(8) as pool:
        photos = {i: found for i, found in pool.map(station, stations) if found}
    (ROOT / "src/data/nyc/photos.json").write_text(json.dumps(photos, indent=1) + "\n")
    wanted = {p["file"] for found in photos.values() for p in found}
    for old in OUT.glob("*.webp"):
        if old.stem not in wanted:
            old.unlink()
    print(f"{len(photos)} of {len(stations)} stations, {len(wanted)} photos, {sum(f.stat().st_size for f in OUT.glob('*.webp')) / 1e6:.0f} MB")
