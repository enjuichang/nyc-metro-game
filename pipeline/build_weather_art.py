#!/usr/bin/env python3
"""Draws the home page's weather: the street at night, snow on the street, and everything that falls or blows.

Works from street.png, so run it again after build_art.py changes the street.
Usage: build_weather_art.py public/art
"""
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(sys.argv[1])
rnd = random.Random(11)
INK, WHITE, TAXI = "#1b2147", "#ffffff", "#ffcb2e"
GROUND = 204


def rgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def canvas(w, h):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im); d.fontmode = "1"
    return im, d
def save(im, name): im.save(OUT / f"{name}.png", optimize=True)
def sheet(frames, name):
    w, h = frames[0].size
    im = Image.new("RGBA", (w * len(frames), h), (0, 0, 0, 0))
    for i, f in enumerate(frames): im.paste(f, (i * w, 0))
    save(im, name)


street = Image.open(OUT / "street.png").convert("RGBA")
W, H = street.size
src = street.load()
FAR, NEAR, FAR_LIT, CHROME = map(rgb, ("#a9def6", "#86c6ee", "#c8ecfb", "#e6f8ff"))
GLASS = set(map(rgb, ("#3f78b8", "#5fa3dc", "#c5ecff")))


def backdrop(x, y): return src[x, y][3] == 0 or src[x, y][:3] in (FAR, NEAR, FAR_LIT, CHROME)


# ---------------------------------------------------------------- the street at night
# Cool and a little darker, but still colorful: the light comes from the windows, signs and lamps.
def dusk(c):
    r, g, b = c
    return (int(r * .62 + 8), int(g * .60 + 12), int(b * .74 + 34))


night = Image.new("RGBA", (W, H), (0, 0, 0, 0))
out = night.load()
# These stay as bright as they are by day, because they are lit: shop windows, signs, globes, lamp.
LIT_ROWS = [(0, 154, W, 168), (0, 178, W, 200)]
lit = set(map(rgb, ("#ffe39a", "#f7bd5b", "#fff2a8", "#3fd06c", "#c9ffd0", TAXI)))
for y in range(H):
    for x in range(W):
        r, g, b, a = src[x, y]
        if not a: continue
        c = (r, g, b)
        if c == FAR: n = rgb("#3d52a6")
        elif c == NEAR: n = rgb("#32438f")
        elif c == CHROME: n = rgb("#9fb6f5")
        elif c == FAR_LIT: n = rgb("#ffd978") if rnd.random() < .45 else rgb("#4a61b8")
        elif c == rgb(INK): n = c
        elif c in lit and y < GROUND: n = c
        else: n = dusk(c)
        out[x, y] = n + (255,)

# Apartment windows: someone is home behind about two in three. Find each pane group and light it as one.
seen = set()
for y in range(GROUND):
    for x in range(W):
        if (x, y) in seen or src[x, y][:3] not in GLASS or not src[x, y][3]: continue
        todo, group = [(x, y)], []
        seen.add((x, y))
        while todo:
            cx, cy = todo.pop(); group.append((cx, cy))
            for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1), (cx, cy + 2), (cx, cy - 2)):
                if 0 <= nx < W and 0 <= ny < GROUND and (nx, ny) not in seen and src[nx, ny][3] and src[nx, ny][:3] in GLASS:
                    seen.add((nx, ny)); todo.append((nx, ny))
        if len(group) < 12 or rnd.random() > .66: continue
        top = min(p[1] for p in group)
        for gx, gy in group:
            out[gx, gy] = rgb("#ffe79a" if gy - top < 7 else "#ffc95c") + (255,)

# Sign lettering and the white halves of the subway globes glow too.
for y in range(140, GROUND):
    for x in range(W):
        if src[x, y] == (255, 255, 255, 255) and (308 <= x <= 392 or y < 168): out[x, y] = (255, 250, 225, 255)
# A pool of lamplight on the sidewalk, in two hard steps.
d = ImageDraw.Draw(night)
for cx, hw in ((379, 24), (316, 15), (382, 15), (116, 30), (544, 32), (40, 30), (618, 24)):
    for k, f in ((0, 1.30), (6, 1.22)):
        for y in range(GROUND + 1, GROUND + 14):
            half = int((hw - k) * (1 - abs(y - GROUND - 6) / 9) ** .5) if abs(y - GROUND - 6) < 9 else 0
            for x in range(max(0, cx - half), min(W, cx + half)):
                if src[x, y][:3] in map(rgb, ("#d9d3dc", "#b3a9c0", "#c4bbcd", "#f6f1ee")):
                    r, g, b, _ = out[x, y]; out[x, y] = (min(255, int(r * f)), min(255, int(g * f * .97)), int(b * .93), 255)
save(night, "street-night")


# Low sun: the far skyline turns lavender, the street warms up.
im = street.copy()
p = im.load()
for y in range(H):
    for x in range(W):
        r, g, b, a = src[x, y]
        if not a: continue
        c = (r, g, b)
        if c == FAR: n = rgb("#c9a3dc")
        elif c == NEAR: n = rgb("#a98bd2")
        elif c == CHROME: n = rgb("#ffe9d6")
        elif c == FAR_LIT: n = rgb("#ffe0a0")
        elif c == rgb(INK): n = c
        else: n = (min(255, int(r * 1.03 + 6)), int(g * .94), int(b * .88 + 8))
        p[x, y] = n + (255,)
save(im, "street-golden")


# ---------------------------------------------------------------- snow lying on everything that faces up
def snow(white, shade, name):
    im, d = canvas(W, H)
    p = im.load()
    for x in range(W):
        for y in range(1, GROUND):
            if backdrop(x, y) or not backdrop(x, y - 1): continue
            if y > 190 or any(backdrop(x, y + k) for k in range(1, 5)): continue      # too thin to hold snow
            n = 1 if 308 <= x <= 392 else 3 if (x * 7 + x // 5) % 11 < 7 else 2      # a slightly lumpy edge
            for k in range(-1, n): 
                if y + k >= 0: p[x, y + k] = white
            p[x, y + n] = shade
    # Treetops sit in front of buildings, so they need their own caps.
    greens = set(map(rgb, ("#1c7d4c", "#35a853", "#6fce5b", "#a8e86b")))
    for cx in (160, 262, 488):
        for x in range(cx - 19, cx + 20):
            ys = [y for y in range(130, 185) if 0 <= x < W and src[x, y][:3] in greens]
            if ys:
                depth = 4 + (x * 5) % 3
                for y in range(ys[0], min(ys[0] + depth, 184)): p[x, y] = white
                p[x, ys[0] + depth] = shade
    # Sidewalk drifts and slush along the road.
    for x in range(W):
        for y in range(GROUND + 1, GROUND + 14):
            if src[x, y][:3] in set(map(rgb, ("#d9d3dc", "#f6f1ee", "#b3a9c0", "#c4bbcd"))): p[x, y] = shade if (x + y * 5) % 23 == 0 else white
        d.line([x, GROUND + 15, x, GROUND + 16 + (x // 7) % 3 // 2], fill=white)
        d.line([x, H - 3 - (0, 1, 2, 2, 1, 0, 0, 1)[(x // 6) % 8], x, H], fill=white)
    save(im, name)


snow(rgb("#ffffff") + (255,), rgb("#cfe0f7") + (255,), "snow")
snow(rgb("#c3cff5") + (255,), rgb("#94a4dc") + (255,), "snow-night")

# Puddles that hold a bit of sky.
for name, a, b in (("puddles", "#8fc4ea", "#d5efff"), ("puddles-night", "#4f67bd", "#ffd978")):
    im, d = canvas(W, H)
    for x, y, w in ((30, 226, 34), (128, 243, 46), (232, 229, 28), (330, 244, 52), (428, 227, 40), (520, 242, 36), (596, 229, 30), (196, 212, 20), (470, 213, 24)):
        d.rectangle([x + 3, y - 1, x + w - 4, y + 2], fill=a); d.rectangle([x, y, x + w, y + 1], fill=a)
        d.rectangle([x + 5, y, x + w // 2, y], fill=b); d.point((x + w - 6, y + 1), fill=b)
    save(im, name)


# ---------------------------------------------------------------- what falls: seamless tiles
def rain(name, n, length, lean, c):
    im, d = canvas(96, 96)
    for i in range(n):
        x, y = rnd.randrange(96), i * 96 // n
        for k in range(length): im.putpixel(((x - k * lean // 4) % 96, (y + k) % 96), rgb(c[k * len(c) // length]) + (255,))
    save(im, name)


rain("rain-light", 16, 5, 0, ("#dff3ff", "#ffffff"))
rain("rain", 38, 8, 1, ("#bfe3fb", "#ffffff"))
# Quieter at night, so the words on the sky stay easy to read.
rain("rain-light-night", 16, 5, 0, ("#5d74c6", "#8ea4ea"))
rain("rain-night", 38, 8, 1, ("#5d74c6", "#8ea4ea"))
def flakes(name, n, big):
    im, d = canvas(96, 96)
    for i in range(n):
        x, y = rnd.randrange(96), (i * 96 // n + rnd.randrange(4)) % 96
        for dx, dy in (((0, 0), (1, 0), (0, 1), (1, 1)) if i % 3 < big else ((0, 0),)): im.putpixel(((x + dx) % 96, (y + dy) % 96), (255, 255, 255, 255))
    save(im, name)


flakes("flakes-near", 15, 2)
flakes("flakes-far", 22, 0)

im, d = canvas(128, 24)     # a bank of fog with a stepped, scalloped top
for x in range(128):
    t = 5 + [0, 1, 2, 3, 3, 4, 4, 3, 3, 2, 1, 0, 1, 2, 2, 1][(x // 4) % 16]
    for y in range(24):
        if y >= 9 - t // 1 + 2 and y <= 15 + t and (y < 18 or (x // 2 + y) % 2): im.putpixel((x, y), rgb("#eef7ff") + (255,))
save(im, "fog")

# ---------------------------------------------------------------- what's in the sky
im, d = canvas(26, 26)
for x, y, c in [(12, 0, 0), (12, 23, 0), (0, 12, 0), (23, 12, 0), (3, 3, 0), (20, 3, 0), (3, 20, 0), (20, 20, 0)]: d.rectangle([x, y, x + 1, y + 1], fill=TAXI)
d.ellipse([5, 5, 20, 20], fill="#ffb52e"); d.ellipse([5, 5, 19, 19], fill="#ffe06a"); d.rectangle([9, 8, 11, 9], fill="#fff6c8"); save(im, "sun")
im, d = canvas(22, 22)
d.ellipse([1, 1, 20, 20], fill="#ffe9a8"); d.ellipse([1, 1, 18, 18], fill="#fff8dc")
for x, y, r in ((6, 6, 2), (13, 11, 2), (7, 14, 1)): d.ellipse([x, y, x + r, y + r], fill="#f0d68c")
save(im, "moon")
im, d = canvas(160, 110)
for i in range(46):
    x, y = rnd.randrange(3, 157), rnd.randrange(3, 107)
    d.point((x, y), fill="#fff6c8" if i % 3 else "#a9c4ff")
    if i % 9 == 0: [d.point(p, fill="#fff6c8") for p in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))]
save(im, "stars")
im, d = canvas(20, 46)
d.polygon([(11, 0), (18, 0), (12, 16), (18, 16), (5, 45), (9, 24), (3, 24)], fill=TAXI, outline=INK); d.line([13, 2, 7, 21], fill="#fff6c8"); save(im, "bolt")

# Clouds: the same shapes as the sunny ones, for gray days and for night.
for name in ("cloud-1", "cloud-2"):
    for kind, top, under in (("gray", "#e3ebf6", "#9fb4d6"), ("night", "#6478c4", "#4555a3")):
        im = Image.open(OUT / f"{name}.png").convert("RGBA")
        im.putdata([(0, 0, 0, 0) if not p[3] else rgb(top if p[:3] == (255, 255, 255) else under) + (255,) for p in im.get_flattened_data()])
        save(im, f"{name}-{kind}")

# ---------------------------------------------------------------- props
def outline(im):
    w, h = im.size; o = Image.new("RGBA", (w + 2, h + 2), (0, 0, 0, 0)); a = im.getchannel("A")
    solid = Image.new("RGBA", im.size, rgb(INK) + (255,))
    for p in ((0, 1), (2, 1), (1, 0), (1, 2)): o.paste(solid, p, a)
    o.paste(im, (1, 1), a); return o


for n, c, hi, lo in (("red", "#e5432d", "#ff8a6b", "#a82340"), ("blue", "#2f6fdc", "#7fb0ff", "#22429c"), ("yellow", TAXI, "#fff0a0", "#e0920f")):
    im, d = canvas(24, 22)
    d.pieslice([0, 1, 23, 23], 180, 360, fill=c); d.pieslice([7, 1, 16, 23], 180, 360, fill=hi); d.rectangle([17, 7, 22, 11], fill=lo); d.rectangle([11, 0, 12, 1], fill=INK)
    d.rectangle([0, 12, 23, 22], fill=(0, 0, 0, 0))
    for x in (3, 11, 19): d.rectangle([x, 12, x + 1, 12], fill=(0, 0, 0, 0)); d.point((x, 11), fill=(0, 0, 0, 0))
    d.rectangle([11, 12, 12, 20], fill="#8a4a35"); save(outline(im), f"umbrella-{n}")

im, d = canvas(20, 28)      # a snowman with a Yankee-blue scarf
d.ellipse([2, 13, 17, 27], fill=WHITE); d.chord([2, 13, 17, 27], 20, 120, fill="#cfe0f7"); d.ellipse([4, 4, 15, 15], fill=WHITE); d.rectangle([5, 13, 14, 14], fill="#2f6fdc"); d.rectangle([12, 14, 13, 18], fill="#2f6fdc")
d.rectangle([6, 0, 13, 4], fill="#3a3f6e"); d.rectangle([4, 4, 15, 5], fill="#3a3f6e"); d.rectangle([6, 3, 13, 3], fill="#e5432d")
d.point((8, 8), fill=INK); d.point((12, 8), fill=INK); d.rectangle([10, 9, 13, 10], fill="#ff8a3c"); d.point((9, 18), fill=INK); d.point((9, 22), fill=INK); save(outline(im), "snowman")

frames = []                 # a leaf tumbling in the wind
for pts in ([(1, 3), (4, 1), (7, 3), (4, 5)], [(3, 0), (5, 3), (4, 7), (2, 4)]):
    im, d = canvas(9, 8); d.polygon(pts, fill="#6fce5b", outline="#1c7d4c"); frames.append(im)
sheet(frames, "leaf")
im, d = canvas(44, 10)      # a cartoon gust
d.line([0, 7, 34, 7], fill=WHITE); d.line([8, 4, 26, 4], fill=WHITE); d.arc([30, 1, 37, 7], 250, 90, fill=WHITE); d.point((31, 2), fill=WHITE); save(im, "gust")
im, d = canvas(34, 12)      # the cab's headlights, in two hard steps
d.polygon([(0, 4), (33, 0), (33, 11), (0, 7)], fill="#8f86a0"); d.polygon([(0, 4), (20, 2), (20, 9), (0, 7)], fill="#ffe79a"); save(im, "beam")
print("ok")
