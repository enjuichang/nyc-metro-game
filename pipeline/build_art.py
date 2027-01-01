#!/usr/bin/env python3
"""Draws the game's pixel art: the New York street, its people, and the small sprites.

Everything is drawn here at 1 pixel = 1 art pixel and scaled up in CSS with image-rendering: pixelated.
Usage: build_art.py OUT_DIR PIXEL_FONT   (any TrueType pixel font with an 8 px grid, used for shop signs)
"""
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
FONT = ImageFont.truetype(sys.argv[2], 8)
rnd = random.Random(7)

INK = "#1b2147"
WHITE, CREAM, TAXI, TAXI_D = "#ffffff", "#fff3d0", "#ffcb2e", "#e0920f"
RED, RED_D, GREEN, GREEN_D, BLUE, BLUE_D = "#e5432d", "#a82340", "#1f9d57", "#0f6a52", "#2f6fdc", "#22429c"


def rgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def mix(a, b, t): return "#%02x%02x%02x" % tuple(round(x + (y - x) * t) for x, y in zip(rgb(a), rgb(b)))
def dark(c, t=.28): return mix(c, "#3a2468", t)      # shadows lean purple, never grey
def light(c, t=.35): return mix(c, "#fff6c8", t)     # highlights lean to the sun


def canvas(w, h):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im); d.fontmode = "1"
    return im, d


def box(d, x, y, w, h, c):
    if w > 0 and h > 0: d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)
def px(d, c, *pts): [d.point(p, fill=c) for p in pts]


def outline(im, c=INK):
    """One dark pixel around every sprite, so it reads on any background."""
    w, h = im.size
    out = Image.new("RGBA", (w + 2, h + 2), (0, 0, 0, 0))
    a = im.getchannel("A").point(lambda v: 255 if v > 127 else 0)
    solid = Image.new("RGBA", im.size, rgb(c) + (255,))
    for dx, dy in ((0, 1), (2, 1), (1, 0), (1, 2)):
        out.paste(solid, (dx, dy), a)
    out.paste(im, (1, 1), a)
    return out


def sheet(frames, name):
    w, h = frames[0].size
    im = Image.new("RGBA", (w * len(frames), h), (0, 0, 0, 0))
    for i, f in enumerate(frames): im.paste(f, (i * w, 0))
    im.save(OUT / f"{name}.png", optimize=True)


# ---------------------------------------------------------------- street scene
W, H, GROUND = 640, 250, 204
im, d = canvas(W, H)


def text(x, y, s, c, shadow=None):
    if shadow: d.text((x + 1, y + 1), s, font=FONT, fill=shadow)
    d.text((x, y), s, font=FONT, fill=c)
def text_w(s): return int(d.textlength(s, font=FONT))


def skyline(y0, c, lo, hi, step, lit):
    x = -4
    while x < W:
        w, h = rnd.randint(*step), rnd.randint(lo, hi)
        box(d, x, y0 - h, w, h, c)
        if rnd.random() < .4: box(d, x + w // 4, y0 - h - 5, w // 2, 5, c)
        if rnd.random() < .25: box(d, x + w // 2, y0 - h - 14, 1, 14, c)
        for wy in range(y0 - h + 4, y0, 5):
            for wx in range(x + 2, x + w - 2, 3):
                if rnd.random() < .5: d.point((wx, wy), fill=lit)
        x += w + rnd.choice((-2, 0, 1, 3))


FAR, NEAR = "#a9def6", "#86c6ee"
skyline(GROUND, FAR, 70, 150, (14, 30), "#c8ecfb")
# The Empire State Building and the Chrysler Building, far off.
for w, h in ((34, 130), (26, 150), (18, 172), (10, 182), (4, 190), (1, 203)): box(d, 318 - w // 2, GROUND - h, w, h, FAR)
for i in range(34): px(d, "#c8ecfb", *[(x, GROUND - 168 + i * 5) for x in (311, 314, 317, 320, 323)])
for w, h in ((24, 120), (18, 146), (14, 156), (10, 164), (6, 171), (2, 180), (1, 194)): box(d, 500 - w // 2, GROUND - h, w, h, FAR)
for r in (6, 4, 2): d.arc([500 - r, GROUND - 158 - r, 500 + r, GROUND - 158 + r], 180, 360, fill="#e6f8ff")
skyline(GROUND, NEAR, 40, 96, (18, 36), "#a9def6")


def brick(x, y, w, h, c):
    """Running-bond brick with sun on the left edge and shade on the right."""
    box(d, x, y, w, h, c)
    mortar, hi, lo = mix(c, dark(c), .45), light(c, .22), dark(c, .16)
    for r, yy in enumerate(range(y, y + h, 4)):
        d.line([x, yy + 3, x + w - 1, yy + 3], fill=mortar)
        for xx in range(x + (4 if r % 2 else 0), x + w, 8):
            d.line([xx, yy, xx, min(yy + 3, y + h - 1)], fill=mortar)
            if rnd.random() < .14: d.line([xx + 1, yy + 1, min(xx + 6, x + w - 1), yy + 1], fill=rnd.choice((hi, lo)))
    box(d, x, y, 2, h, light(c, .3)); box(d, x + w - 4, y, 4, h, dark(c, .2)); box(d, x + w - 1, y, 1, h, INK); box(d, x, y, 1, h, INK)


def window(x, y, w, h, trim, extra=""):
    box(d, x - 2, y - 3, w + 4, 3, trim); box(d, x - 2, y - 1, w + 4, 1, dark(trim))
    box(d, x - 1, y, w + 2, h + 1, INK)
    box(d, x, y, w, h, "#3f78b8"); box(d, x, y, w, h // 2, "#5fa3dc")
    for i in range(min(w, h) - 2): px(d, "#c5ecff", (x + w - 2 - i, y + 1 + i)) if i < w - 1 else None
    px(d, "#ffffff", (x + 1, y + 1), (x + 2, y + 1), (x + 1, y + 2))
    if "c" in extra: box(d, x, y, 2, h, CREAM); box(d, x + w - 2, y, 2, h, CREAM); box(d, x, y, w, 2, WHITE)
    box(d, x, y + h // 2, w, 1, WHITE)
    box(d, x - 2, y + h + 1, w + 4, 2, trim); box(d, x - 2, y + h + 3, w + 4, 1, dark(trim, .4))
    if "a" in extra:
        box(d, x + 1, y + h - 6, w - 2, 8, INK); box(d, x + 2, y + h - 5, w - 4, 6, "#e8eef6")
        for k in range(2): box(d, x + 3, y + h - 4 + k * 2, w - 6, 1, "#9fb0cc")
    if "f" in extra:
        box(d, x - 1, y + h - 1, w + 2, 4, "#9a5a34"); box(d, x - 1, y + h + 2, w + 2, 1, INK)
        for i in range(x - 1, x + w + 1): px(d, GREEN if i % 2 else GREEN_D, (i, y + h - 2), (i, y + h - 3))
        for i in range(x, x + w, 3): px(d, rnd.choice(("#ff5d8f", TAXI, WHITE)), (i, y + h - 4))


def cornice(x, y, w, c):
    box(d, x - 3, y - 9, w + 6, 10, INK); box(d, x - 2, y - 8, w + 4, 3, light(c)); box(d, x - 2, y - 5, w + 4, 3, c); box(d, x - 1, y - 2, w + 2, 2, dark(c))
    for i in range(x + 1, x + w - 2, 5): box(d, i, y - 2, 2, 3, light(c)); px(d, INK, (i + 2, y))


def water_tower(x, y):
    for lx in (x + 1, x + 13): box(d, lx, y - 10, 2, 10, INK)
    d.line([x + 2, y - 1, x + 13, y - 9], fill=INK); d.line([x + 2, y - 9, x + 13, y - 1], fill=INK)
    box(d, x - 1, y - 29, 18, 20, INK); box(d, x, y - 28, 16, 18, "#b8703f")
    for i in range(0, 16, 3): box(d, x + i, y - 28, 1, 18, "#8a4a35")
    box(d, x + 1, y - 28, 2, 18, "#e09a5c"); box(d, x + 12, y - 28, 4, 18, "#8a4a35")
    for yy in (y - 24, y - 15): box(d, x, yy, 16, 1, "#5f3340")
    d.polygon([(x - 3, y - 29), (x + 7, y - 39), (x + 8, y - 39), (x + 18, y - 29)], fill="#7c5a86", outline=INK)
    d.line([x, y - 31, x + 7, y - 38], fill="#b99ac0")


def fire_escape(x, tops, w):
    c, hi = "#33406b", "#6277a8"
    for k, y in enumerate(tops):
        box(d, x, y, w, 2, c); box(d, x, y, w, 1, hi)
        box(d, x, y - 8, w, 1, c)
        for i in range(x, x + w, 3): box(d, i, y - 8, 1, 8, c)
        if k < len(tops) - 1:
            n = tops[k + 1] - y
            for s in (0, 4): d.line([x + 5 + s, y + 1, x + w - 9 + s, y + n], fill=c)
            for i in range(3, n - 1, 3):
                xx = x + 5 + (w - 14) * i // n; box(d, xx, y + i, 5, 1, hi)


def awning(x, y, w, a, b=WHITE, h=11):
    n = 6
    for i in range(0, w, n):
        c = a if (i // n) % 2 == 0 else b; ww = min(n, w - i)
        box(d, x + i, y, ww, h, c); box(d, x + i, y, ww, 2, light(c, .5)); box(d, x + i, y + h - 4, ww, 4, dark(c, .22))
        box(d, x + i + 1, y + h, ww - 2, 1, dark(c, .22)); px(d, INK, (x + i, y + h), (x + i + ww - 1, y + h)); box(d, x + i + 1, y + h + 1, ww - 2, 1, INK)
    box(d, x - 1, y, 1, h, INK); box(d, x + w, y, 1, h, INK); box(d, x - 1, y - 1, w + 2, 1, INK)


def shop(x, w, a, sign, sbg, sfg, wares):
    """Ground floor shop, 46 px tall: sign, awning, lit window and a door."""
    y = GROUND - 50
    box(d, x, y, w, 50, INK); box(d, x + 1, y + 1, w - 2, 49, dark(sbg, .35))
    box(d, x + 1, y + 1, w - 2, 12, sbg); box(d, x + 1, y + 1, w - 2, 1, light(sbg, .6)); box(d, x + 1, y + 12, w - 2, 1, dark(sbg, .5))
    text(x + (w - text_w(sign)) // 2, y + 3, sign, sfg, INK if sfg != INK else None)
    wx, ww, wy = x + 4, w - 27, y + 24
    box(d, wx - 1, wy, ww + 2, 21, INK); box(d, wx, wy, ww, 20, "#ffe39a"); box(d, wx, wy, ww, 5, "#f7bd5b"); box(d, wx, wy + 13, ww, 1, "#a8633c")
    wares(wx, wy, ww)
    px(d, WHITE, *[(wx + ww - 4 - i, wy + 4 + i) for i in range(8)], *[(wx + ww - 7 - i, wy + 4 + i) for i in range(5)])
    dx = x + w - 19
    box(d, dx, y + 22, 15, 28, INK); box(d, dx + 1, y + 23, 13, 27, light(sbg, .1)); box(d, dx + 3, y + 26, 9, 14, "#7cc4ee"); box(d, dx + 3, y + 26, 9, 3, "#d9f4ff"); px(d, TAXI, (dx + 11, y + 43), (dx + 11, y + 44))
    awning(x + 1, y + 13, w - 2, a)


def pizza(wx, wy, ww):
    for i in range(3, ww - 10, 15):
        d.ellipse([wx + i, wy + 8, wx + i + 11, wy + 13], fill="#d98a3a", outline="#8a4a35"); d.ellipse([wx + i + 1, wy + 8, wx + i + 10, wy + 11], fill=TAXI); px(d, RED, (wx + i + 3, wy + 9), (wx + i + 6, wy + 10), (wx + i + 8, wy + 9))
    box(d, wx, wy + 14, ww, 6, "#c9774a")
def deli(wx, wy, ww):
    for i, c in zip(range(2, ww - 4, 6), (RED, GREEN, TAXI, "#ff8a3c", BLUE, "#ff5d8f", GREEN, RED, TAXI) * 2): box(d, wx + i, wy + 8, 4, 5, c); px(d, WHITE, (wx + i, wy + 8)); box(d, wx + i, wy + 16, 4, 4, dark(c, .1))
def books(wx, wy, ww):
    for i in range(1, ww - 2, 3): h = rnd.randint(5, 8); box(d, wx + i, wy + 13 - h, 2, h, rnd.choice((RED, BLUE, GREEN, "#8a5cd6", "#ff8a3c"))); box(d, wx + i, wy + 15, 2, 5, rnd.choice((RED_D, BLUE_D, GREEN_D, TAXI_D)))


def tenement(x, w, h, c, trim, cols, extra=(), base=50, pitch=29):
    y = GROUND - h; brick(x, y, w, h, c); cornice(x, y, w, trim)
    tops = list(range(y + 9, GROUND - base - 20, pitch)); gap = (w - cols * 13) / (cols + 1)
    for r, wy in enumerate(tops):
        for k in range(cols): window(round(x + gap + k * (13 + gap)), wy, 13, 17, CREAM, rnd.choice(("", "c", "c", "a", "f", "f")))
    return tops


def brownstone(x, w, h, c, door):
    y = GROUND - h; brick(x, y, w, h, c); cornice(x, y, w, dark(c, .12))
    for wy in range(y + 9, GROUND - 64, 31):
        for k in range(2): window(x + 8 + k * (w - 29), wy, 13, 18, light(c, .45), rnd.choice(("", "c", "f")))
    window(x + 8, GROUND - 48, 14, 20, light(c, .45), "c")
    dx = x + w - 25
    box(d, dx - 2, GROUND - 53, 20, 38, INK); box(d, dx - 1, GROUND - 52, 18, 37, light(c, .45)); box(d, dx + 2, GROUND - 47, 12, 32, INK); box(d, dx + 3, GROUND - 46, 10, 31, door)
    box(d, dx + 3, GROUND - 46, 10, 5, "#9bdcff"); box(d, dx + 4, GROUND - 39, 3, 9, dark(door)); box(d, dx + 9, GROUND - 39, 3, 9, dark(door)); px(d, TAXI, (dx + 11, GROUND - 28))
    for i in range(5):
        box(d, dx - 2 - i * 2, GROUND - 15 + i * 3, 20 + i * 2, 4, INK); box(d, dx - 1 - i * 2, GROUND - 15 + i * 3, 18 + i * 2, 1, light(c, .55)); box(d, dx - 1 - i * 2, GROUND - 14 + i * 3, 18 + i * 2, 2, light(c, .15))
    d.line([dx - 2, GROUND - 25, dx - 11, GROUND - 9], fill=INK, width=1); box(d, dx - 11, GROUND - 10, 1, 10, INK)


t = tenement(-6, 82, 132, "#e0664a", "#4fae8d", 4); fire_escape(14, [y + 21 for y in t], 34); shop(-6, 82, "#8a5cd6", "BOOKS", "#5a3fa0", WHITE, books); water_tower(40, GROUND - 141)
t = tenement(77, 76, 112, "#f2a24c", CREAM, 3); shop(77, 76, RED, "PIZZA", TAXI, RED_D, pizza)
brownstone(154, 50, 120, "#b5643f", GREEN); brownstone(204, 50, 126, "#cf8352", BLUE); brownstone(254, 50, 120, "#9c5148", RED)
brownstone(402, 50, 124, "#c9744a", "#8a5cd6"); brownstone(452, 50, 118, "#a95545", TAXI)
t = tenement(503, 80, 128, "#f4bd4f", "#e5432d", 4); fire_escape(524, [y + 21 for y in t], 34); shop(503, 80, GREEN, "DELI", BLUE, WHITE, deli); water_tower(548, GROUND - 137)
t = tenement(584, 70, 106, "#d9574c", "#5fb7c9", 3); shop(584, 70, BLUE, "BAGELS", "#ff8a3c", WHITE, pizza)


# Sidewalk, curb and street.
box(d, 0, GROUND, W, 18, "#d9d3dc"); box(d, 0, GROUND, W, 1, INK); box(d, 0, GROUND + 1, W, 2, "#f6f1ee")
for x in range(-20, W, 24): d.line([x + 8, GROUND + 3, x, GROUND + 14], fill="#b3a9c0")
d.line([0, GROUND + 8, W, GROUND + 8], fill="#c4bbcd")
box(d, 0, GROUND + 14, W, 4, "#a79cb8"); box(d, 0, GROUND + 14, W, 1, "#f6f1ee"); box(d, 0, GROUND + 18, W, 1, INK)
box(d, 0, GROUND + 19, W, H - GROUND - 19, "#5b6088")
for _ in range(420): px(d, rnd.choice(("#676d98", "#50547a")), (rnd.randrange(W), rnd.randrange(GROUND + 20, H)))
for x in range(6, W, 34): box(d, x, GROUND + 33, 18, 2, TAXI); box(d, x, GROUND + 35, 18, 1, TAXI_D)


def tree(x, r=17):
    y = GROUND + 2
    box(d, x - 7, y, 15, 3, INK); box(d, x - 6, y, 13, 2, "#7a4b3a")
    box(d, x - 3, y - 34, 6, 35, INK); box(d, x - 2, y - 34, 4, 35, "#9a5a34"); box(d, x - 2, y - 34, 1, 35, "#d08a50")
    cy = y - 46; blobs = ((0, -8, r - 3), (-9, 2, r - 7), (10, 1, r - 7), (0, 4, r - 6))
    for g, c in ((1, INK), (0, "#1c7d4c")):
        for bx, by, br in blobs: d.ellipse([x + bx - br - g, cy + by - br - g, x + bx + br + g, cy + by + br + g], fill=c)
    for dx_, dy, k, c in ((-2, -2, 3, "#35a853"), (-4, -5, 7, "#6fce5b")):
        for bx, by, br in blobs[:3]: d.ellipse([x + bx - br + k + dx_ + 1, cy + by - br + k + dy + 1, x + bx + br - k + dx_, cy + by + br - k + dy], fill=c)
    for _ in range(70):
        a, b = rnd.randint(-r, r), rnd.randint(-r - 6, 12)
        if 0 <= x + a < W and im.getpixel((x + a, cy + b))[:3] in map(rgb, ("#35a853", "#6fce5b", "#1c7d4c")): px(d, rnd.choice(("#a8e86b", "#35a853", "#1c7d4c")), (x + a, cy + b), (x + a + 1, cy + b))


def entrance(x):
    """Subway stairs with green globes."""
    y = GROUND + 4
    box(d, x, y - 27, 66, 28, INK)
    for i in range(8): box(d, x + 2 + i * 3, y - 25 + i * 3, 62 - i * 3, 3, mix("#8f96b8", "#23264c", i / 8)); box(d, x + 2 + i * 3, y - 25 + i * 3, 62 - i * 3, 1, mix("#d5d9ea", "#3a3f6e", i / 8))
    for i in range(0, 67, 6): box(d, x + i, y - 27, 1, 28, GREEN_D); 
    for yy, hh in ((y - 29, 3), (y - 2, 3)): box(d, x - 1, yy - 1, 68, hh + 2, INK); box(d, x, yy, 66, hh, GREEN); box(d, x, yy, 66, 1, "#7fe08a")
    for gx in (x - 2, x + 64):
        box(d, gx, y - 46, 5, 48, INK); box(d, gx + 1, y - 46, 3, 47, GREEN); box(d, gx + 1, y - 46, 1, 47, "#7fe08a")
        d.ellipse([gx - 4, y - 59, gx + 8, y - 47], fill="#3fd06c", outline=INK); d.ellipse([gx - 3, y - 54, gx + 7, y - 48], fill=WHITE); box(d, gx - 3, y - 54, 11, 1, INK); box(d, gx - 1, y - 57, 3, 2, "#c9ffd0")
    box(d, x + 7, y - 46, 52, 15, INK); box(d, x + 8, y - 45, 50, 13, "#23264c"); box(d, x + 8, y - 44, 50, 1, WHITE); s = "SUBWAY"; text(x + 33 - text_w(s) // 2, y - 41, s, WHITE)
    box(d, x + 12, y - 31, 2, 3, INK); box(d, x + 52, y - 31, 2, 3, INK)


def lamp(x):
    y = GROUND + 6
    box(d, x - 1, y - 78, 4, 78, INK); box(d, x, y - 78, 2, 77, "#4a8a7c"); box(d, x - 3, y - 7, 8, 7, INK); box(d, x - 2, y - 6, 6, 5, "#4a8a7c")
    d.arc([x - 16, y - 86, x + 2, y - 68], 180, 360, fill=INK, width=2); box(d, x - 20, y - 79, 9, 4, INK); box(d, x - 19, y - 76, 7, 2, "#fff2a8")
    for yy, s in ((y - 66, "BROADWAY"), (y - 54, "W 42 ST")): w = text_w(s) + 6; box(d, x + 2, yy, w + 2, 12, INK); box(d, x + 3, yy + 1, w, 10, GREEN); box(d, x + 3, yy + 1, w, 1, "#7fe08a"); text(x + 6, yy + 2, s, WHITE)


def cart(x):
    y = GROUND + 8
    d.polygon([(x - 2, y - 33), (x + 17, y - 46), (x + 36, y - 33)], fill=TAXI, outline=INK); d.polygon([(x + 8, y - 34), (x + 17, y - 45), (x + 26, y - 34)], fill=BLUE); d.line([x - 2, y - 33, x + 36, y - 33], fill=INK)
    box(d, x + 16, y - 33, 2, 14, INK)
    box(d, x, y - 20, 36, 16, INK); box(d, x + 1, y - 19, 34, 14, "#e8eef6"); box(d, x + 1, y - 19, 34, 2, WHITE); box(d, x + 1, y - 8, 34, 3, "#a9b6d2"); text(x + 4, y - 16, "HOT", RED); text(x + 22, y - 16, "D", RED) if False else None
    d.ellipse([x + 22, y - 14, x + 32, y - 10], fill="#f2a24c", outline=INK); box(d, x + 21, y - 12, 13, 1, RED)
    for wx in (x + 4, x + 24): d.ellipse([wx, y - 8, wx + 8, y], fill="#3a3f6e", outline=INK); px(d, WHITE, (wx + 4, y - 4))


def hydrant(x):
    y = GROUND + 12
    box(d, x, y - 14, 8, 14, INK); box(d, x + 1, y - 13, 6, 12, RED); box(d, x + 1, y - 13, 2, 12, "#ff8a6b"); box(d, x - 2, y - 9, 12, 4, INK); box(d, x - 1, y - 8, 10, 2, TAXI); box(d, x + 1, y - 17, 6, 4, INK); box(d, x + 2, y - 16, 4, 3, TAXI); box(d, x - 1, y - 2, 10, 2, INK)


for x in (160, 262, 488): tree(x)
entrance(316); lamp(394); cart(40); hydrant(232); hydrant(576)

im.save(OUT / "street.png", optimize=True)

# ---------------------------------------------------------------- clouds
for n, (w, blobs) in enumerate((((74), ((16, 16, 9), (30, 11, 11), (46, 13, 10), (60, 18, 7))), ((46), ((12, 14, 7), (22, 10, 8), (34, 14, 7))))):
    c, cd = canvas(w, 27)
    for bx, by, br in blobs: cd.ellipse([bx - br, by - br, bx + br, by + br], fill="#bfe3f8")
    for bx, by, br in blobs: cd.ellipse([bx - br, by - br, bx + br - 2, by + br - 4], fill=WHITE)
    cd.rectangle([0, 22, w, 27], fill=(0, 0, 0, 0)); c.save(OUT / f"cloud-{n + 1}.png", optimize=True)

# ---------------------------------------------------------------- cab
frames = []
for f in range(2):
    c, cd = canvas(54, 27); b = f
    cd.polygon([(12, 11 + b), (18, 3 + b), (36, 3 + b), (43, 11 + b)], fill=TAXI); box(cd, 1, 11 + b, 51, 9, TAXI); box(cd, 1, 11 + b, 51, 1, "#fff0a0"); box(cd, 1, 17 + b, 51, 3, TAXI_D); box(cd, 18, 3 + b, 18, 1, "#fff0a0")
    cd.polygon([(15, 10 + b), (19, 5 + b), (26, 5 + b), (26, 10 + b)], fill="#3f78b8"); cd.polygon([(28, 10 + b), (28, 5 + b), (35, 5 + b), (39, 10 + b)], fill="#3f78b8"); cd.line([20, 9 + b, 23, 6 + b], fill="#c5ecff"); cd.line([30, 9 + b, 33, 6 + b], fill="#c5ecff")
    for i in range(3, 50, 2): px(cd, INK, (i, 13 + b), (i + 1, 14 + b))
    box(cd, 22, 0 + b, 10, 3, WHITE); box(cd, 24, 1 + b, 6, 1, INK); box(cd, 50, 12 + b, 2, 3, WHITE); box(cd, 1, 12 + b, 2, 3, RED); px(cd, INK, (27, 16 + b), (28, 16 + b))
    for wx in (8, 36): cd.ellipse([wx, 15, wx + 9, 24], fill=INK); cd.ellipse([wx + 3, 18, wx + 6, 21], fill="#c5cfe2")
    frames.append(outline(c))
sheet(frames, "cab")


# ---------------------------------------------------------------- animals (24 x 24, two frames)
def pigeon(f, fly=False):
    c, cd = canvas(24, 24); b = f if not fly else 0
    box(cd, 10, 19, 1, 4, "#ff7a4a"); box(cd, 14, 19, 1, 4, "#ff7a4a"); box(cd, 10, 22, 3, 1, "#ff7a4a"); box(cd, 14, 22, 3, 1, "#ff7a4a")
    cd.polygon([(1, 14 + b), (8, 11 + b), (8, 18 + b)], fill="#6f7fab"); cd.ellipse([4, 9 + b, 18, 19 + b], fill="#9db0d3"); cd.ellipse([6, 15 + b, 17, 19 + b], fill="#7c8fbd")
    cd.ellipse([11, 2 + b, 20, 10 + b], fill="#7f93c4"); box(cd, 12, 8 + b, 7, 5, "#35b88a"); box(cd, 13, 11 + b, 6, 2, "#a35ad0"); px(cd, "#8ff0c0", (14, 9 + b), (16, 8 + b))
    box(cd, 14, 3 + b, 3, 1, "#c3d2ee"); box(cd, 16, 5 + b, 2, 2, "#ff7a2e"); px(cd, INK, (17, 6 + b)); cd.polygon([(20, 6 + b), (23, 7 + b), (20, 8 + b)], fill=TAXI); px(cd, WHITE, (19, 5 + b))
    if fly and f == 0: cd.polygon([(5, 12), (2, 1), (8, 3), (13, 12)], fill="#c3d2ee"); cd.line([2, 1, 5, 12], fill="#6f7fab")
    elif fly: cd.polygon([(5, 13), (1, 22), (7, 21), (13, 13)], fill="#c3d2ee"); cd.line([1, 22, 7, 21], fill="#6f7fab")
    else: cd.ellipse([4, 11 + b, 13, 16 + b], fill="#b7c7e6"); box(cd, 5, 14 + b, 7, 1, "#566391"); box(cd, 6, 16 + b, 5, 1, "#566391")
    return outline(c)


def rat(f):
    c, cd = canvas(24, 24); b = f
    cd.line([19, 19, 22, 17], fill="#f59a9a"); cd.line([22, 17, 23, 10], fill="#f59a9a"); px(cd, "#f59a9a", (22, 9), (22, 18))
    cd.ellipse([7, 9 + b, 20, 22], fill="#a87a63"); cd.ellipse([8, 13 + b, 15, 22], fill="#e3c0a0"); box(cd, 8, 21, 4, 2, "#f59a9a"); box(cd, 15, 21, 4, 2, "#f59a9a")
    cd.ellipse([4, 4 + b, 15, 13 + b], fill="#b98a70"); cd.polygon([(0, 10 + b), (6, 6 + b), (7, 12 + b)], fill="#b98a70"); px(cd, "#ff5d6c", (0, 9 + b), (0, 10 + b), (1, 9 + b))
    cd.ellipse([10, 0 + b, 17, 7 + b], fill="#a87a63"); cd.ellipse([12, 2 + b, 16, 6 + b], fill="#f59a9a"); box(cd, 5, 7 + b, 2, 2, INK); px(cd, WHITE, (5, 7 + b)); box(cd, 7, 5 + b, 4, 1, "#dcae90")
    px(cd, WHITE, (3, 12 + b), (4, 12 + b), (3, 13 + b)); box(cd, 4, 15 + b, 5, 2, "#b98a70"); cd.polygon([(0, 13 + b), (5, 15 + b), (1, 18 + b)], fill=TAXI); px(cd, RED, (2, 15 + b), (3, 16 + b))
    return outline(c)


sheet([pigeon(0), pigeon(1)], "pigeon"); sheet([pigeon(0, True), pigeon(1, True)], "pigeon-fly"); sheet([rat(0), rat(1)], "rat")


# ---------------------------------------------------------------- New Yorkers
def portrait(name, bg, skin, hair, shirt, style, extra):
    """A 40 x 40 bust for the dialogue box."""
    c, cd = canvas(40, 40); sk, hd, sd = dark(skin, .22), dark(hair, .35), dark(shirt, .3)
    box(cd, 0, 0, 40, 40, bg)
    for y in range(40):
        for x in range(40):
            if (x + y) % 2 == 0 and y > 24 + (x % 4 == 0): cd.point((x, y), fill=dark(bg, .14))
    p, pd = canvas(40, 40)
    if style == "long": pd.ellipse([8, 5, 31, 33], fill=hair); box(pd, 8, 18, 24, 15, hair); box(pd, 27, 18, 5, 15, hd)
    if style == "curly":
        for bx, by in ((11, 12), (15, 7), (21, 6), (27, 9), (29, 15), (30, 21), (9, 18), (9, 23)): pd.ellipse([bx - 5, by - 5, bx + 5, by + 5], fill=hair); pd.point((bx - 2, by - 3), fill=light(hair, .4)); pd.point((bx - 1, by - 3), fill=light(hair, .4))
    pd.ellipse([5, 31, 34, 55], fill=shirt); pd.ellipse([22, 33, 34, 55], fill=sd); pd.line([10, 33, 14, 32], fill=light(shirt, .5))
    box(pd, 16, 26, 8, 8, sk); pd.ellipse([10, 8, 29, 30], fill=skin); pd.chord([10, 8, 29, 30], -60, 75, fill=sk); pd.ellipse([10, 8, 26, 29], fill=skin)
    box(pd, 8, 18, 3, 5, skin); box(pd, 28, 18, 3, 5, sk)
    for ex in (14, 22): box(pd, ex, 17, 4, 4, WHITE); box(pd, ex + 1, 17, 2, 4, INK); pd.point((ex + 1, 17), fill=WHITE); box(pd, ex, 14, 4, 1, hd)
    box(pd, 19, 21, 2, 2, sk); box(pd, 17, 25, 6, 1, "#8a2f3f"); box(pd, 18, 26, 4, 1, WHITE); pd.point((16, 24), fill="#8a2f3f"); pd.point((23, 24), fill="#8a2f3f"); px(pd, mix(skin, "#ff5d6c", .45), (12, 23), (13, 23), (26, 23), (27, 23))
    if style == "short": pd.chord([9, 5, 30, 25], 180, 360, fill=hair); box(pd, 9, 14, 2, 5, hair); box(pd, 28, 14, 2, 5, hd); pd.line([14, 8, 20, 7], fill=light(hair, .4)); 
    if style == "long": pd.chord([9, 5, 30, 24], 175, 340, fill=hair); pd.line([14, 9, 20, 7], fill=light(hair, .45))
    if style == "curly": pd.chord([10, 4, 29, 20], 180, 360, fill=hair)
    extra(pd, sk, hair, shirt)
    o = outline(p).crop((1, 1, 41, 41)); c.paste(o, (0, 0), o); c.save(OUT / f"npc-{name}.png", optimize=True)


def glasses(pd, *_):
    for ex in (12, 21): pd.rectangle([ex, 15, ex + 7, 22], outline=INK)
    pd.line([19, 18, 21, 18], fill=INK); 
def badge(pd, *_): box(pd, 21, 34, 9, 6, WHITE); box(pd, 21, 34, 9, 2, BLUE); box(pd, 23, 37, 5, 1, INK); pd.line([15, 32, 20, 38], fill=RED); pd.line([24, 32, 22, 34], fill=RED)
def vendor(pd, *_): pd.polygon([(8, 11), (11, 4), (29, 4), (32, 11)], fill=WHITE); box(pd, 8, 9, 25, 3, RED); pd.line([12, 5, 18, 5], fill=CREAM); box(pd, 14, 34, 13, 6, WHITE); box(pd, 15, 22, 10, 2, "#6b3a2c")
def conductor(pd, *_): pd.polygon([(7, 10), (10, 3), (30, 3), (33, 10)], fill="#2b3f86"); box(pd, 8, 9, 24, 3, "#1f2a5c"); box(pd, 7, 12, 26, 2, INK); box(pd, 18, 5, 4, 4, TAXI); px(pd, WHITE, (18, 5)); box(pd, 19, 33, 2, 7, TAXI)
def hardhat(pd, *_): pd.chord([8, 0, 31, 23], 180, 360, fill=TAXI); box(pd, 6, 11, 28, 3, TAXI_D); box(pd, 18, 0, 4, 11, "#ffe98a"); box(pd, 11, 33, 4, 7, TAXI); box(pd, 26, 33, 4, 7, TAXI)
def tourist(pd, *_): pd.chord([11, 3, 28, 20], 180, 360, fill="#5fd0c0"); box(pd, 6, 11, 28, 3, "#35a596"); box(pd, 13, 32, 14, 8, "#3a3f6e"); pd.ellipse([17, 33, 23, 39], fill="#9bdcff", outline=WHITE)
def cabbie(pd, *_): pd.chord([9, 3, 30, 19], 180, 360, fill="#6b7196"); box(pd, 8, 10, 24, 2, "#4a4f78"); box(pd, 8, 12, 15, 2, INK); box(pd, 14, 23, 12, 2, "#8c8796"); pd.line([14, 6, 20, 5], fill="#a5aac8")


portrait("neighbor", "#ffb3cf", "#b9754f", "#3a2438", "#e0559a", "curly", glasses)
portrait("pollworker", "#a9cdf9", "#f0b98e", "#d8dbe8", "#2f6fdc", "short", badge)
portrait("vendor", "#a6e3b5", "#d8935f", "#2e2036", "#1f9d57", "short", vendor)
portrait("conductor", "#cdb9f5", "#8a5238", "#2a1c30", "#2b3f86", "long", conductor)
portrait("builder", "#ffd59a", "#f2bf96", "#a14a2c", "#ff8a3c", "long", hardhat)
portrait("tourist", "#a5e6ee", "#f4caa0", "#2c2540", "#ff6b5c", "short", tourist)
portrait("cabbie", "#ffe48a", "#c58255", "#6e6a80", "#7a4b3a", "short", cabbie)

c, cd = canvas(40, 40); box(cd, 0, 0, 40, 40, "#ffb9a6")
for y in range(25, 40):
    for x in range(40):
        if (x + y) % 2 == 0: cd.point((x, y), fill="#f09a90")
p, pd = canvas(40, 40); O, OD = "#f58f35", "#c9602a"  # the bodega cat
pd.ellipse([8, 26, 32, 50], fill=O); pd.ellipse([14, 30, 26, 50], fill=CREAM)
for s in (1, -1): X = lambda v: 20 + s * v; pd.polygon([(X(5), 11), (X(13), 2), (X(14), 16)], fill=O); pd.polygon([(X(9), 10), (X(12), 5), (X(12), 13)], fill="#ffb3b3")
pd.ellipse([6, 8, 34, 31], fill=O); pd.ellipse([13, 20, 27, 31], fill=CREAM)
for x in (17, 20, 23): box(pd, x, 8, 1, 5, OD)
for y in (17, 20): box(pd, 7, y, 4, 1, OD); box(pd, 30, y, 4, 1, OD)
for ex in (12, 23): pd.ellipse([ex, 15, ex + 5, 21], fill="#a8f06b"); box(pd, ex + 2, 16, 2, 5, INK); px(pd, WHITE, (ex + 2, 16))
box(pd, 19, 22, 3, 2, "#ff6b7d"); px(pd, INK, (20, 24), (20, 25), (19, 26), (18, 26), (17, 25), (21, 26), (22, 26), (23, 25)); box(pd, 13, 31, 15, 2, RED); box(pd, 19, 32, 3, 3, TAXI)
o = outline(p).crop((1, 1, 41, 41)); c.paste(o, (0, 0), o); c.save(OUT / "npc-cat.png", optimize=True)


def walker(skin, hair, shirt, pants, hat=None):
    """A 16 x 24 street sprite, two idle frames."""
    out = []
    for b in (0, 1):
        c, cd = canvas(16, 24)
        box(cd, 4, 18, 3, 5, pants); box(cd, 9, 18, 3, 5, dark(pants)); box(cd, 3, 22, 4, 2, INK); box(cd, 9, 22, 4, 2, INK)
        box(cd, 3, 11 + b, 10, 8 - b, shirt); box(cd, 11, 11 + b, 2, 8 - b, dark(shirt)); box(cd, 1, 12 + b, 2, 5, shirt); box(cd, 13, 12 + b, 2, 5, dark(shirt)); box(cd, 1, 17 + b, 2, 2, skin); box(cd, 13, 17 + b, 2, 2, skin)
        box(cd, 3, 2 + b, 10, 9, skin); box(cd, 2, 1 + b, 12, 4, hair); box(cd, 3, 0 + b, 10, 2, hair); box(cd, 2, 4 + b, 1, 4, hair); box(cd, 13, 4 + b, 1, 4, dark(hair)); box(cd, 5, 6 + b, 1, 2, INK); box(cd, 10, 6 + b, 1, 2, INK); box(cd, 7, 9 + b, 2, 1, "#8a2f3f")
        if hat: box(cd, 2, 0 + b, 12, 4, hat); box(cd, 1, 3 + b, 14, 1, dark(hat))
        out.append(outline(c))
    return out


for n, a in dict(vendor=("#d8935f", "#2e2036", GREEN, "#3a3f6e", WHITE), conductor=("#8a5238", "#2a1c30", "#2b3f86", "#1f2a5c", "#2b3f86"), builder=("#f2bf96", "#a14a2c", "#ff8a3c", BLUE, TAXI), neighbor=("#b9754f", "#3a2438", "#e0559a", "#5a3fa0"), tourist=("#f4caa0", "#2c2540", "#ff6b5c", "#c9a05f", "#5fd0c0")).items():
    sheet(walker(*a), f"walk-{n}")

# ---------------------------------------------------------------- small items
c, cd = canvas(16, 16); cd.ellipse([0, 0, 13, 13], fill="#f2b632"); cd.arc([0, 0, 13, 13], 20, 200, fill="#b97a0b"); cd.arc([0, 0, 13, 13], 200, 20, fill="#ffe98a"); cd.polygon([(6, 3), (7, 3), (10, 6), (10, 7), (7, 10), (6, 10), (3, 7), (3, 6)], fill=INK); px(cd, WHITE, (3, 3), (4, 2)); outline(c).crop((0, 0, 16, 16)).save(OUT / "token.png")
c, cd = canvas(28, 15)
box(cd, 0, 1, 27, 11, "#dfe7f2"); box(cd, 0, 1, 27, 1, WHITE); box(cd, 0, 8, 27, 2, BLUE); box(cd, 25, 3, 2, 4, TAXI); box(cd, 0, 11, 27, 1, "#9fb0cc")
for x in (2, 8, 14, 20): box(cd, x, 3, 4, 4, INK); px(cd, "#9bdcff", (x, 3), (x + 1, 3))
for x in (4, 19): box(cd, x, 12, 4, 2, "#3a3f6e")
outline(c).save(OUT / "train.png")
for n, col in (("green", "#3fd06c"), ("red", "#ff5340")):
    c, cd = canvas(20, 34); box(cd, 8, 17, 4, 17, GREEN); box(cd, 8, 17, 1, 17, "#7fe08a"); box(cd, 5, 15, 10, 3, GREEN_D); cd.ellipse([2, 0, 17, 15], fill=col); cd.chord([2, 0, 17, 15], 0, 180, fill=WHITE); box(cd, 2, 8, 16, 1, INK); box(cd, 6, 2, 3, 2, light(col, .7)); cd.chord([2, 0, 17, 15], 30, 90, fill="#cfd8ea"); outline(c).save(OUT / f"globe-{n}.png")


def bitmap(rows, colors):
    c, cd = canvas(len(rows[0]), len(rows))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in colors: cd.point((x, y), fill=colors[ch])
    return c


bitmap(["....##...", "....##...", ".........", "..####...", ".#.##.#..", ".#.##..#.", "...##....", "..####...", "..#..#...", ".##...#..", ".#....##."], {"#": WHITE}).save(OUT / "walk.png")
bitmap(["...#.#...", ".#.#.#.#.", ".#.#.#.#.", ".#.#.#.#.", ".#.#.#.#.", ".#######.", "########.", "########.", ".#######.", "..#####..", "..####..."], {"#": "#ff8a1f"}).save(OUT / "hand.png")
bitmap(["#....", "##...", "###..", "####.", "#####", "####.", "###..", "##...", "#...."], {"#": INK}).save(OUT / "cursor.png")

# Compass dial pointing 16 ways. Rotated large, then thresholded, so every frame stays crisp.
frames = []
for k in range(16):
    big = Image.new("L", (190, 190), 0); ImageDraw.Draw(big).polygon([(95, 22), (142, 92), (112, 92), (112, 160), (78, 160), (78, 92), (48, 92)], fill=255)
    m = big.rotate(-k * 22.5).resize((19, 19), Image.BOX).point(lambda v: 255 if v > 110 else 0)
    c, cd = canvas(19, 19); cd.ellipse([0, 0, 18, 18], fill=INK); cd.ellipse([1, 1, 17, 17], fill=TAXI_D); cd.ellipse([1, 1, 17, 15], fill=TAXI); cd.arc([1, 1, 17, 17], 200, 300, fill="#fff0a0")
    c.paste(Image.new("RGBA", (19, 19), rgb(INK) + (255,)), (0, 0), m); frames.append(c)
sheet(frames, "compass")

# ---------------------------------------------------------------- map pieces
for n, col, hi in (("wrong", RED, "#ff8a6b"), ("right", GREEN, "#7fe08a")):
    c, cd = canvas(15, 21); cd.ellipse([0, 0, 14, 14], fill=col); cd.polygon([(2, 11), (12, 11), (7, 20)], fill=col); cd.arc([1, 1, 13, 13], 180, 280, fill=hi)
    marks = [(4 + i, 4 + i) for i in range(7)] + [(10 - i, 4 + i) for i in range(7)] if n == "wrong" else [(3, 7), (4, 8), (5, 9), (6, 10), (7, 9), (8, 8), (9, 7), (10, 6), (11, 5)]
    for x, y in marks: box(cd, x, y - 1 if n == "right" else y, 1, 2 if n == "right" else 1, WHITE)
    if n == "wrong":
        for x, y in marks[:-1]: cd.point((min(x + 1, 10), y), fill=WHITE)
    outline(c).save(OUT / f"pin-{n}.png")

c, cd = canvas(20, 40); V, VD, VL = "#5fc4a8", "#36907f", "#a6ecd0"  # Statue of Liberty
box(cd, 3, 33, 14, 7, "#c9b79a"); box(cd, 5, 28, 10, 6, "#e6d8b8"); box(cd, 13, 28, 2, 12, "#a8937c")
cd.polygon([(6, 28), (7, 13), (13, 13), (14, 28)], fill=V); box(cd, 12, 15, 2, 13, VD); cd.line([8, 15, 7, 27], fill=VL); cd.line([10, 16, 10, 27], fill=VD)
box(cd, 8, 8, 5, 5, V); box(cd, 12, 9, 1, 4, VD); px(cd, V, (6, 6), (8, 5), (10, 4), (12, 5), (14, 6)); box(cd, 7, 7, 7, 1, VL)
box(cd, 4, 4, 2, 11, V); box(cd, 5, 13, 3, 2, V); box(cd, 3, 3, 4, 1, VD); box(cd, 4, 0, 2, 3, TAXI); box(cd, 13, 15, 3, 6, VL)
outline(c).save(OUT / "map-liberty.png")
c, cd = canvas(30, 15); O_, OD_ = "#ff8a3c", "#d15a22"  # Staten Island Ferry
cd.polygon([(0, 8), (29, 8), (26, 14), (3, 14)], fill=O_); box(cd, 2, 12, 26, 2, OD_); box(cd, 4, 4, 22, 4, O_); box(cd, 4, 4, 22, 1, "#ffc08a"); box(cd, 9, 1, 12, 3, WHITE); box(cd, 13, 0, 3, 1, INK)
for x in range(6, 25, 3): box(cd, x, 6, 2, 1, INK)
outline(c).save(OUT / "map-ferry.png")

# Seamless 16 px ground tiles for the map.
c, cd = canvas(16, 16); box(cd, 0, 0, 16, 16, "#6cc5f0"); box(cd, 2, 4, 4, 1, "#a6e0fa"); box(cd, 6, 5, 2, 1, "#a6e0fa"); box(cd, 10, 12, 4, 1, "#a6e0fa"); px(cd, "#a6e0fa", (9, 13)); box(cd, 11, 3, 2, 1, "#56b2e4"); box(cd, 2, 11, 3, 1, "#56b2e4"); c.save(OUT / "tile-water.png")
c, cd = canvas(16, 16); box(cd, 0, 0, 16, 16, "#79cf62"); px(cd, "#4fae52", (3, 4), (5, 4), (4, 5), (11, 11), (13, 11), (12, 12), (9, 2), (1, 13)); px(cd, "#a8e86b", (12, 4), (13, 4), (4, 11), (7, 8), (14, 14)); c.save(OUT / "tile-grass.png")
print("ok", sum(f.stat().st_size for f in OUT.iterdir()) // 1024, "KB")
