#!/usr/bin/env python3
"""Draws the little landmarks, bridges and events on the city map. 1 pixel = 1 art pixel, as in build_art.py.

Usage: python3 pipeline/build_landmarks.py public/art/places     (needs Pillow)
Where each one stands, and its name, is in src/lib/landmarks.ts. Its w and h there come from the sizes this prints.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
INK, WHITE, CREAM, TAXI, TAXI_D = "#1b2147", "#ffffff", "#fff3d0", "#ffcb2e", "#e0920f"
RED, RED_D, GREEN, GREEN_D, BLUE, BLUE_D = "#e5432d", "#a82340", "#1f9d57", "#0f6a52", "#2f6fdc", "#22429c"
STONE, STONE_D, STONE_L, GLASS, GLASS_D = "#d8c7a0", "#b09a78", "#f0e4c2", "#8fd0f2", "#4a8fc8"
SIZES = {}


def sprite(name, w, h):
    """Runs the function at once on a blank w x h canvas, then saves it with a one-pixel ink outline."""
    def run(fn):
        im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.fontmode = "1"
        fn(d)
        a = im.getchannel("A"); out = Image.new("RGBA", (w + 2, h + 2), (0, 0, 0, 0)); ink = Image.new("RGBA", im.size, INK)
        for at in ((0, 1), (2, 1), (1, 0), (1, 2)): out.paste(ink, at, a)
        out.paste(im, (1, 1), a); out.save(OUT / f"{name}.png", optimize=True); SIZES[name] = out.size
    return run


def light(c): return "#" + "".join("%02x" % ((int(c[i:i + 2], 16) + 255) // 2) for i in (1, 3, 5))
def box(d, x, y, w, h, c): d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)
def px(d, c, *pts): [d.point(p, fill=c) for p in pts]
def grid(d, xs, ys, c, w=1, h=1): [box(d, x, y, w, h, c) for x in xs for y in ys]


# ---------------------------------------------------------------- buildings
@sprite("empire-state", 16, 44)
def _(d):
    box(d, 7, 0, 2, 8, "#c5cfe2"); box(d, 6, 6, 4, 5, STONE_L); box(d, 5, 10, 6, 6, STONE); box(d, 3, 15, 10, 20, STONE); box(d, 1, 30, 14, 14, STONE)
    box(d, 11, 15, 2, 15, STONE_D); box(d, 13, 30, 2, 14, STONE_D); box(d, 9, 10, 2, 5, STONE_D)
    grid(d, (4, 6, 8, 10), range(17, 42, 3), "#6f7fab", 1, 2); grid(d, (2, 12), range(32, 42, 3), "#6f7fab", 1, 2); box(d, 6, 40, 4, 4, INK)

@sprite("chrysler", 14, 42)
def _(d):
    box(d, 6, 0, 2, 9, "#e8eef6"); d.polygon([(7, 5), (3, 17), (10, 17)], fill="#c5d4ea"); box(d, 3, 15, 8, 4, "#c5d4ea")
    for y, r in ((10, 1), (13, 2), (16, 3)): d.arc([6 - r, y - 1, 7 + r, y + 4], 180, 360, fill="#6f86b5"); px(d, TAXI, (6, y + 1), (7, y + 1))
    box(d, 2, 19, 10, 16, "#e6e0d6"); box(d, 0, 33, 14, 9, "#e6e0d6"); box(d, 10, 19, 2, 14, "#b9b3c0"); box(d, 12, 33, 2, 9, "#b9b3c0"); box(d, 1, 19, 1, 2, WHITE); box(d, 12, 19, 1, 2, WHITE)
    grid(d, (3, 5, 7, 9), range(21, 40, 3), "#5b6b9b", 1, 2); box(d, 5, 39, 4, 3, INK)

@sprite("one-wtc", 14, 44)
def _(d):
    box(d, 6, 0, 2, 9, "#e8eef6"); d.polygon([(3, 9), (10, 9), (13, 40), (0, 40)], fill=GLASS); d.polygon([(7, 9), (10, 9), (13, 40), (7, 40)], fill=GLASS_D); d.polygon([(6, 9), (7, 9), (10, 40), (3, 40)], fill="#c5ecff")
    box(d, 0, 39, 14, 5, "#dfe9f5"); box(d, 10, 39, 4, 5, "#a9b6d2"); d.line([2, 20, 2, 26], fill=WHITE)

@sprite("flatiron", 18, 27)
def _(d):
    d.polygon([(0, 3), (5, 0), (17, 3), (17, 26), (5, 26), (0, 24)], fill=STONE); d.polygon([(0, 3), (5, 0), (5, 26), (0, 24)], fill=STONE_L); box(d, 0, 3, 18, 2, STONE_D); box(d, 0, 21, 18, 1, STONE_D)
    grid(d, (7, 10, 13, 16), range(7, 20, 3), "#6f5f6b", 1, 2); grid(d, (1, 3), range(7, 20, 3), "#8f7f7b", 1, 2); box(d, 6, 23, 11, 3, "#4a7f6a")

@sprite("guggenheim", 30, 17)
def _(d):
    for y, a in ((0, 0), (4, 1), (8, 2)): box(d, 10 + a, y, 20 - 2 * a, 4, WHITE); box(d, 10 + a, y + 3, 20 - 2 * a, 1, "#8c94b4"); box(d, 26 - a, y, 4 - a, 3, "#d5dbea")
    box(d, 0, 6, 11, 8, WHITE); box(d, 0, 9, 11, 1, "#8c94b4"); box(d, 0, 12, 30, 2, "#d5dbea"); box(d, 0, 14, 30, 3, "#eef1f8"); box(d, 13, 14, 6, 3, INK)

@sprite("grand-central", 32, 20)
def _(d):
    box(d, 1, 6, 30, 14, STONE); box(d, 0, 5, 32, 2, STONE_L); box(d, 1, 18, 30, 2, STONE_D)
    for x in (4, 13, 22): d.chord([x, 8, x + 6, 16], 180, 360, fill=GLASS_D); box(d, x, 12, 7, 6, GLASS_D); box(d, x + 3, 8, 1, 10, STONE_L)
    d.ellipse([12, 0, 19, 6], fill="#4aa58a"); d.ellipse([14, 1, 17, 4], fill=TAXI); box(d, 10, 4, 12, 1, "#4aa58a")

@sprite("met-museum", 34, 17)
def _(d):
    box(d, 0, 4, 34, 11, STONE_L); box(d, 0, 3, 34, 2, STONE); box(d, 10, 1, 14, 3, STONE)
    for x in (4, 13, 22): d.chord([x, 5, x + 7, 15], 180, 360, fill="#6b5f86"); box(d, x, 10, 8, 4, "#6b5f86")
    for x in (2, 12, 21, 31): box(d, x, 5, 1, 9, WHITE)
    box(d, 8, 13, 18, 2, WHITE); box(d, 6, 15, 22, 2, STONE); box(d, 14, 7, 2, 6, RED); box(d, 25, 7, 2, 6, BLUE)

@sprite("gracie-mansion", 32, 22)
def _(d):
    box(d, 9, 0, 3, 5, "#b5533c"); box(d, 21, 0, 3, 5, "#b5533c"); d.polygon([(4, 8), (9, 3), (23, 3), (28, 8)], fill="#6b7196"); box(d, 3, 8, 26, 12, "#fff0a8"); box(d, 3, 8, 26, 1, WHITE)
    for x in (6, 11, 19, 24): box(d, x, 10, 3, 3, GLASS_D); px(d, GREEN_D, (x - 1, 10), (x - 1, 11), (x - 1, 12))
    box(d, 1, 14, 30, 1, WHITE); box(d, 3, 15, 26, 5, "#f5d978"); box(d, 14, 15, 4, 5, GREEN_D); px(d, TAXI, (17, 18))
    for x in (2, 7, 11, 20, 24, 29): box(d, x, 15, 1, 5, WHITE)
    box(d, 0, 20, 32, 2, "#4fae52"); px(d, RED, (4, 20), (9, 20), (22, 20), (27, 20))

@sprite("united-nations", 24, 30)
def _(d):
    box(d, 12, 0, 10, 26, GLASS); box(d, 19, 0, 3, 26, GLASS_D); box(d, 12, 0, 10, 1, WHITE)
    for y in range(3, 25, 3): box(d, 12, y, 10, 1, "#5fa8d8")
    d.polygon([(0, 21), (6, 18), (13, 21), (13, 26), (0, 26)], fill=WHITE); d.chord([4, 16, 9, 21], 180, 360, fill="#c5cfe2"); box(d, 0, 25, 24, 3, "#dfe3ee")
    for i, c in enumerate((RED, TAXI, GREEN, BLUE, RED, TAXI)): box(d, 1 + i * 4, 26, 2, 2, c)
    box(d, 0, 28, 24, 2, "#79cf62")

@sprite("apollo", 20, 26)
def _(d):
    box(d, 0, 4, 20, 22, "#c9824f"); box(d, 0, 4, 20, 2, CREAM); box(d, 7, 0, 7, 20, RED); box(d, 7, 0, 7, 1, TAXI); box(d, 7, 19, 7, 1, TAXI)
    d.rectangle([9, 3, 11, 7], outline=WHITE); d.rectangle([9, 10, 11, 14], outline=WHITE); px(d, RED, (9, 3), (11, 3)); box(d, 10, 16, 1, 2, WHITE); box(d, 1, 20, 18, 2, TAXI); grid(d, range(2, 19, 3), (20,), WHITE); box(d, 3, 22, 14, 4, INK); box(d, 9, 22, 2, 4, TAXI)
    grid(d, (2, 16), (8, 13), GLASS, 2, 3)

@sprite("cloisters", 28, 24)
def _(d):
    box(d, 4, 2, 9, 20, STONE); box(d, 11, 2, 2, 20, STONE_D); d.polygon([(3, 3), (8, 0), (13, 3)], fill="#b5533c"); grid(d, (6, 9), (6,), INK, 1, 4)
    box(d, 12, 12, 16, 10, STONE_L); d.polygon([(12, 12), (15, 8), (26, 8), (28, 12)], fill="#c9694a")
    for x in (14, 18, 22): d.chord([x, 14, x + 3, 19], 180, 360, fill="#6b5f86"); box(d, x, 17, 4, 4, "#6b5f86")
    d.ellipse([0, 15, 7, 23], fill="#4fae52"); box(d, 0, 21, 28, 3, "#4fae52"); px(d, "#a8e86b", (2, 17), (3, 16))

@sprite("brooklyn-museum", 34, 19)
def _(d):
    d.chord([11, 0, 22, 9], 180, 360, fill=STONE); box(d, 0, 6, 34, 10, STONE_L); box(d, 0, 5, 34, 1, STONE_D); d.polygon([(9, 6), (16, 2), (17, 2), (24, 6)], fill=STONE)
    for x in (10, 13, 16, 19, 22): box(d, x, 7, 1, 8, WHITE); box(d, x + 1, 7, 1, 8, STONE_D)
    grid(d, (2, 5, 27, 30), (8,), GLASS_D, 2, 5); box(d, 5, 16, 24, 3, GLASS); box(d, 5, 16, 24, 1, WHITE); grid(d, range(8, 29, 4), (17,), GLASS_D, 1, 2)


# ---------------------------------------------------------------- stadiums, rides, parks
@sprite("yankee-stadium", 36, 20)
def _(d):
    d.ellipse([0, 4, 35, 19], fill=STONE_L); d.ellipse([3, 4, 32, 15], fill=BLUE_D); d.ellipse([7, 6, 28, 14], fill="#4fae52"); d.polygon([(17, 14), (12, 11), (17, 8), (22, 11)], fill="#d99a5b"); d.polygon([(17, 12), (15, 11), (17, 10), (19, 11)], fill="#79cf62")
    for x in range(4, 32, 4): d.line([x, 15, x, 17], fill=STONE_D)
    for x in range(6, 30, 3): px(d, WHITE, (x, 5))
    for x in (2, 33): box(d, x, 0, 1, 7, WHITE); box(d, x - 1, 0, 3, 2, TAXI)

@sprite("citi-field", 34, 20)
def _(d):
    box(d, 0, 6, 34, 13, "#b5533c"); box(d, 0, 6, 34, 1, "#e0906a"); box(d, 11, 3, 12, 16, "#c9694a"); box(d, 11, 2, 12, 2, CREAM)
    for x in (1, 6, 24, 29): d.chord([x, 9, x + 3, 15], 180, 360, fill=INK); box(d, x, 12, 4, 7, INK)
    d.chord([13, 8, 20, 18], 180, 360, fill=INK); box(d, 13, 13, 8, 6, INK); box(d, 13, 4, 8, 3, BLUE); d.ellipse([25, 0, 30, 5], fill=RED); px(d, GREEN, (28, 0)); px(d, WHITE, (26, 2))

@sprite("unisphere", 26, 28)
def _(d):
    d.ellipse([2, 0, 23, 21], fill="#bfe6fa"); d.ellipse([2, 0, 23, 21], outline="#7c8fbd"); d.ellipse([8, 0, 17, 21], outline="#7c8fbd"); d.line([2, 10, 23, 10], fill="#7c8fbd"); d.line([4, 5, 21, 5], fill="#7c8fbd"); d.line([4, 16, 21, 16], fill="#7c8fbd")
    d.polygon([(6, 4), (11, 3), (12, 7), (9, 10), (6, 8)], fill="#5f739f"); d.polygon([(11, 11), (15, 12), (13, 18), (11, 15)], fill="#5f739f"); d.polygon([(16, 4), (20, 6), (19, 12), (16, 9)], fill="#5f739f"); d.arc([0, 4, 25, 16], 20, 160, fill=TAXI)
    d.polygon([(10, 22), (15, 22), (17, 25), (8, 25)], fill="#9aa6c8"); d.ellipse([1, 23, 24, 27], fill=GLASS); d.line([4, 24, 8, 24], fill=WHITE); d.line([17, 25, 21, 25], fill=WHITE)

@sprite("wonder-wheel", 30, 34)
def _(d):
    d.line([14, 15, 6, 33], fill=WHITE, width=2); d.line([15, 15, 23, 33], fill=WHITE, width=2); d.ellipse([2, 2, 27, 27], outline=TAXI, width=2)
    for a, b in (((14, 3), (14, 26)), ((3, 14), (26, 14)), ((6, 6), (23, 23)), ((23, 6), (6, 23))): d.line([a, b], fill=GREEN)
    for (x, y), c in zip(((13, 0), (22, 3), (26, 13), (22, 22), (13, 25), (3, 22), (0, 13), (3, 3)), (RED, BLUE, RED, TAXI, BLUE, RED, BLUE, "#e0559a")): box(d, x, y, 4, 4, c); box(d, x, y, 4, 1, WHITE)
    box(d, 13, 13, 4, 4, RED); box(d, 3, 32, 24, 2, "#8a5d3b")

@sprite("dinosaur", 32, 26)
def _(d):
    B, S = CREAM, "#cdb98a"
    d.polygon([(21, 1), (29, 1), (31, 4), (31, 7), (23, 8), (20, 6)], fill=B); px(d, INK, (24, 3), (25, 3)); d.line([25, 6, 31, 6], fill=INK); px(d, WHITE, (27, 6), (29, 6)); d.line([21, 7, 17, 11], fill=B, width=3)
    d.ellipse([9, 9, 20, 18], fill=B); d.line([10, 13, 4, 10], fill=B, width=3); d.line([4, 10, 0, 5], fill=B, width=2)
    for x in (12, 14, 16, 18): d.line([x, 11, x - 1, 17], fill=S)
    d.line([20, 12, 23, 13], fill=B); d.line([11, 17, 10, 21, 12, 24], fill=B, width=2); d.line([16, 17, 18, 21, 16, 24], fill=B, width=2); box(d, 10, 24, 4, 1, B); box(d, 16, 24, 4, 1, B); box(d, 6, 25, 20, 1, "#8a5d3b")

@sprite("bronx-zoo", 20, 32)
def _(d):
    Y, B = "#f7c04a", "#b5692e"
    d.line([8, 6, 8, 20], fill=Y, width=4); d.polygon([(7, 3), (14, 4), (15, 8), (7, 8)], fill=Y); box(d, 7, 0, 1, 3, B); box(d, 10, 0, 1, 3, B); px(d, INK, (11, 5)); box(d, 13, 6, 3, 2, "#ffe0a0"); d.polygon([(4, 3), (7, 4), (7, 6)], fill=Y)
    box(d, 6, 17, 12, 7, Y); [box(d, x, 23, 2, 8, Y) for x in (6, 10, 14, 16)]; [box(d, x, 30, 2, 1, B) for x in (6, 10, 14, 16)]; d.line([18, 17, 19, 22], fill=B)
    for p in ((7, 9), (9, 12), (7, 15), (9, 19), (13, 18), (16, 20), (12, 21), (7, 22)): box(d, *p, 2, 2, B)

@sprite("botanical-garden", 34, 20)
def _(d):
    G, L = "#cdeff5", "#7fb8c8"
    d.chord([9, 0, 24, 18], 180, 360, fill=G); box(d, 9, 9, 16, 9, G); d.chord([0, 8, 8, 20], 180, 360, fill=G); d.chord([25, 8, 33, 20], 180, 360, fill=G); box(d, 0, 14, 34, 4, G); box(d, 15, 0, 4, 2, WHITE)
    for x in (4, 9, 13, 16, 20, 24, 29): d.line([x, 6 if 9 < x < 24 else 11, x, 17], fill=L)
    box(d, 0, 13, 34, 1, L); box(d, 10, 7, 14, 1, L); box(d, 15, 13, 4, 5, GREEN_D); box(d, 0, 18, 34, 2, "#4fae52"); px(d, "#e0559a", (3, 18), (8, 18), (12, 18), (22, 18), (27, 18), (31, 18)); px(d, GREEN, (12, 11), (11, 12), (22, 10), (21, 12))

@sprite("charging-bull", 28, 18)
def _(d):
    B, D, L = "#c98a3c", "#8a5526", "#f0bb66"
    d.ellipse([7, 3, 26, 13], fill=B); d.ellipse([0, 5, 11, 14], fill=B); d.ellipse([10, 3, 22, 7], fill=L); d.line([2, 6, 0, 3, 1, 1], fill=CREAM, width=2); d.line([8, 5, 10, 2, 9, 0], fill=CREAM, width=2); px(d, INK, (4, 9)); box(d, 0, 11, 2, 2, D)
    d.line([26, 5, 27, 0], fill=D); [d.line([a, 12, b, 17], fill=D, width=2) for a, b in ((10, 7), (13, 13), (21, 19), (24, 25))]

@sprite("intrepid", 38, 15)
def _(d):
    d.polygon([(0, 7), (37, 7), (34, 14), (4, 14)], fill="#8c97b8"); box(d, 0, 6, 38, 2, "#c5cfe2"); box(d, 5, 12, 29, 2, "#6b7196"); box(d, 20, 1, 7, 5, "#a9b6d2"); box(d, 22, 0, 1, 2, INK); grid(d, (21, 23, 25), (3,), INK)
    d.polygon([(5, 5), (9, 3), (14, 5)], fill=BLUE); px(d, WHITE, (8, 4)); d.polygon([(30, 5), (33, 3), (36, 5)], fill=RED)

@sprite("lighthouse", 12, 24)
def _(d):
    d.polygon([(3, 7), (8, 7), (10, 21), (1, 21)], fill=RED); d.polygon([(7, 7), (8, 7), (10, 21), (7, 21)], fill=RED_D); box(d, 3, 3, 6, 4, "#fff2a8"); box(d, 5, 3, 1, 4, INK); d.polygon([(2, 3), (5, 0), (6, 0), (9, 3)], fill=RED); box(d, 2, 7, 8, 1, WHITE); box(d, 5, 11, 2, 2, WHITE); box(d, 4, 18, 3, 3, INK); box(d, 0, 21, 12, 3, "#8c8796")

@sprite("tram", 24, 20)
def _(d):
    d.line([0, 3, 23, 0], fill="#6b7196"); d.line([11, 2, 11, 7], fill="#6b7196", width=2); box(d, 2, 7, 20, 12, RED); box(d, 2, 7, 20, 2, "#ff8a6b"); box(d, 2, 16, 20, 1, WHITE); grid(d, (4, 9, 14), (10,), GLASS, 4, 5); box(d, 19, 10, 2, 5, GLASS); box(d, 2, 18, 20, 1, RED_D)

@sprite("airplane", 30, 18)
def _(d):
    d.polygon([(2, 8), (0, 1), (4, 1), (8, 7)], fill=BLUE); d.ellipse([2, 6, 29, 12], fill=WHITE); box(d, 4, 10, 22, 2, "#c5cfe2"); d.polygon([(11, 10), (19, 10), (11, 17), (8, 17)], fill="#9aa6c8"); d.polygon([(13, 7), (18, 7), (13, 2), (11, 2)], fill="#c5cfe2"); grid(d, range(9, 24, 2), (8,), GLASS_D); box(d, 25, 7, 2, 2, INK)

@sprite("boombox", 24, 18)
def _(d):
    d.arc([4, 0, 19, 10], 180, 360, fill="#6b7196", width=2); box(d, 0, 5, 24, 13, "#4a4f78"); box(d, 0, 5, 24, 1, "#9aa6c8"); [(d.ellipse([x, 8, x + 7, 15], fill="#c5cfe2"), d.ellipse([x + 2, 10, x + 5, 13], fill=INK)) for x in (1, 15)]; box(d, 9, 8, 6, 4, TAXI); box(d, 10, 9, 4, 2, INK); [box(d, 9 + i * 2, 14, 1, 2, c) for i, c in enumerate((RED, GREEN, BLUE))]

@sprite("trumpet", 28, 15)
def _(d):
    box(d, 4, 5, 18, 2, TAXI); d.polygon([(20, 5), (27, 0), (27, 12), (20, 7)], fill=TAXI); box(d, 26, 1, 1, 11, "#fff0a0"); d.arc([5, 5, 19, 13], 0, 180, fill=TAXI_D, width=2); box(d, 0, 4, 3, 4, "#fff0a0"); box(d, 3, 5, 2, 2, TAXI_D); [(box(d, x, 2, 2, 9, TAXI_D), box(d, x, 1, 2, 1, WHITE)) for x in (9, 12, 15)]; box(d, 4, 5, 16, 1, "#fff0a0")

@sprite("heron", 18, 28)
def _(d):
    B = "#8fa3d0"; d.ellipse([3, 11, 15, 20], fill=B); d.polygon([(3, 15), (0, 21), (7, 19)], fill="#5f739f"); d.line([13, 13, 11, 8, 13, 4], fill=WHITE, width=2); d.ellipse([10, 1, 15, 5], fill=WHITE); d.line([10, 1, 7, 3], fill=INK); d.line([15, 3, 17, 4], fill=TAXI_D); px(d, INK, (13, 2)); d.line([8, 20, 8, 26], fill=TAXI_D); d.line([11, 20, 11, 26], fill=TAXI_D); d.ellipse([3, 25, 16, 27], fill=GLASS)

@sprite("hot-dog", 28, 16)
def _(d):
    d.ellipse([1, 5, 26, 15], fill="#f0b060"); d.ellipse([0, 2, 27, 11], fill="#c9482e"); d.ellipse([2, 3, 25, 6], fill="#ee7a58"); d.ellipse([2, 8, 25, 15], fill="#ffd08a"); d.line([3, 6, 6, 4, 9, 7, 12, 4, 15, 7, 18, 4, 21, 7, 24, 5], fill=TAXI, width=2)


# ---------------------------------------------------------------- bridges
def suspension(name, steel, shade, road, w=46, h=22, stone=False):
    @sprite(name, w, h)
    def _(d):
        a, b, deck = w // 4, w - w // 4 - 1, h - 7
        d.arc([a, -deck + 6, b, deck - 1], 0, 180, fill=shade)
        d.line([0, deck, a, 3], fill=shade); d.line([w - 1, deck, b, 3], fill=shade)
        for x in range(a + 7, b - 5, 5):
            t = (x - a) / (b - a) * 2 - 1; d.line([x, int(3 + (deck - 4) * (1 - t * t)), x, deck], fill=shade)
        for x in range(a - 8, 1, -5): d.line([x, int(deck - (deck - 3) * x / a), x, deck], fill=shade); d.line([w - 1 - x, int(deck - (deck - 3) * x / a), w - 1 - x, deck], fill=shade)
        for x in (a, b):
            if stone: box(d, x - 4, 1, 9, h - 1, steel); box(d, x + 3, 1, 2, h - 1, shade); box(d, x - 5, 0, 11, 2, STONE_L); [(box(d, k, 6, 2, deck - 6, INK), px(d, INK, (k, 5))) for k in (x - 2, x + 1)]
            else: box(d, x - 3, 0, 2, h, steel); box(d, x + 2, 0, 2, h, shade); [box(d, x - 3, y, 7, 1, steel) for y in (0, 1, 7)]
        box(d, 0, deck, w, 2, road); box(d, 0, deck + 2, w, 1, shade)

suspension("brooklyn-bridge", "#c9a27a", "#94705a", "#8a5d3b", stone=True)
suspension("manhattan-bridge", "#5f9be0", "#3568b0", "#8fb8ea")
suspension("williamsburg-bridge", "#d08a9a", "#96586f", "#e6b0ba")
suspension("george-washington-bridge", "#b9c4dc", "#7583a8", "#dfe6f2", w=54, h=25)
suspension("verrazzano-bridge", "#7fb8a8", "#4a8478", "#b5dccf", w=58, h=25)
suspension("whitestone-bridge", "#a9d0ea", "#6796b8", "#d5ebf7")

@sprite("queensboro-bridge", 50, 19)
def _(d):
    C, S = "#d9a05a", "#99683a"
    for x in (12, 36): d.polygon([(x - 11, 12), (x, 1), (x + 11, 12)], outline=C); [d.line([x + k, 2 + abs(k), x + k, 12], fill=C) for k in range(-9, 10, 3)]; box(d, x - 1, 0, 3, 18, S); px(d, CREAM, (x, 0))
    box(d, 0, 11, 50, 2, C); box(d, 0, 13, 50, 1, S); d.line([20, 10, 28, 10], fill=C)

@sprite("hell-gate-bridge", 44, 20)
def _(d):
    R, S = "#d0604a", "#8f3848"
    box(d, 0, 8, 4, 12, STONE); box(d, 40, 8, 4, 12, STONE); d.arc([3, 0, 40, 30], 180, 360, fill=R, width=2); d.arc([3, 4, 40, 34], 190, 350, fill=S); [d.line([x, 4 + abs(x - 21) // 4, x, 14], fill=S) for x in range(7, 39, 4)]; box(d, 0, 14, 44, 2, R)


# ---------------------------------------------------------------- events
@sprite("new-years-ball", 20, 32)
def _(d):
    box(d, 9, 0, 2, 32, "#c5cfe2"); d.ellipse([1, 5, 18, 22], fill="#d9ecff"); cs = ("#ff8ad0", TAXI, "#7fe0ff", WHITE, "#b08aff")
    for j, y in enumerate(range(7, 21, 3)):
        for i, x in enumerate(range(4 if j in (0, 4) else 3, 16, 3)): d.polygon([(x + 1, y - 1), (x + 2, y), (x + 1, y + 1), (x, y)], fill=cs[(i + j * 2) % 5])
    box(d, 3, 26, 14, 6, INK); [box(d, x, 28, 2, 2, TAXI) for x in (4, 8, 12)]; px(d, WHITE, (5, 8), (6, 7))

@sprite("parade-balloon", 26, 32)
def _(d):
    P = "#ff9a3c"  # a big friendly turkey, on strings
    for x, c in ((3, RED), (7, TAXI), (12, RED), (17, TAXI), (21, RED)): d.ellipse([x - 3, 1 + abs(12 - x) // 2, x + 4, 13 + abs(12 - x) // 3], fill=c)
    d.ellipse([5, 7, 20, 22], fill="#b5692e"); d.ellipse([8, 12, 17, 22], fill="#e0a060"); d.ellipse([8, 3, 17, 11], fill="#b5692e"); box(d, 10, 6, 2, 2, WHITE); box(d, 14, 6, 2, 2, WHITE); px(d, INK, (11, 7), (14, 7)); d.polygon([(11, 8), (14, 8), (12, 10)], fill=P); box(d, 13, 9, 1, 3, RED)
    for a, b in ((8, 3), (12, 12), (17, 22)): d.line([a, 21, b, 31], fill=WHITE)

@sprite("rockefeller-tree", 22, 34)
def _(d):
    for y, r in ((3, 4), (9, 7), (16, 10)): d.polygon([(10, y), (10 - r, y + 11), (11 + r, y + 11), (11, y)], fill=GREEN); d.polygon([(11, y), (11, y + 11), (11 + r, y + 11)], fill=GREEN_D)
    for i, p in enumerate(((9, 7), (12, 10), (7, 13), (11, 15), (15, 17), (5, 19), (10, 20), (14, 23), (3, 25), (8, 25), (18, 26))): box(d, *p, 2, 2, (RED, TAXI, "#7fe0ff", "#ff8ad0")[i % 4])
    d.polygon([(10, 0), (12, 2), (11, 5), (9, 5), (8, 2)], fill=TAXI); box(d, 9, 27, 4, 4, "#8a5d3b"); box(d, 3, 31, 16, 3, WHITE)

@sprite("us-open", 24, 28)
def _(d):
    d.ellipse([1, 0, 15, 17], fill=BLUE); d.ellipse([3, 2, 13, 15], fill=CREAM); [d.line([x, 2, x, 15], fill="#c5cfe2") for x in (5, 8, 11)]; [d.line([3, y, 13, y], fill="#c5cfe2") for y in (5, 8, 11)]; d.line([10, 17, 14, 27], fill=BLUE_D, width=3); d.line([12, 22, 14, 27], fill=RED, width=3); d.ellipse([15, 12, 23, 20], fill="#d5f03c"); d.arc([11, 11, 18, 20], 300, 70, fill=WHITE)

@sprite("mermaid-parade", 24, 30)
def _(d):
    T, TD, S = "#2fc0a8", "#168a86", "#d8935f"
    d.ellipse([5, 0, 17, 15], fill="#e0559a"); d.ellipse([7, 2, 15, 11], fill=S); px(d, INK, (9, 6), (13, 6)); px(d, "#8a2f3f", (10, 9), (11, 9), (12, 9)); px(d, TAXI, (8, 0), (11, 0), (14, 0), (8, 1), (11, 1), (14, 1)); box(d, 8, 11, 7, 7, S); box(d, 8, 13, 3, 2, "#b08aff"); box(d, 12, 13, 3, 2, "#b08aff"); d.line([7, 13, 4, 17], fill=S, width=2); d.line([15, 13, 20, 9], fill=S, width=2)
    d.polygon([(7, 17), (15, 17), (16, 22), (20, 25), (16, 28), (9, 25)], fill=T); d.polygon([(18, 24), (23, 20), (23, 29)], fill=TD); px(d, "#8ff0dc", (9, 19), (12, 19), (10, 22), (13, 22), (14, 25))

@sprite("lunar-new-year", 34, 20)
def _(d):
    d.line([12, 12, 18, 6, 24, 12, 30, 7], fill=RED, width=5, joint="curve"); d.line([12, 14, 18, 8, 24, 14, 30, 9], fill=TAXI); d.polygon([(29, 7), (33, 2), (33, 10)], fill=TAXI); d.ellipse([0, 4, 14, 17], fill=RED); d.ellipse([2, 5, 6, 9], fill=WHITE); d.ellipse([8, 5, 12, 9], fill=WHITE); px(d, INK, (4, 7), (10, 7)); box(d, 2, 11, 10, 3, CREAM); [px(d, RED, (x, 12)) for x in (4, 7, 10)]; d.line([3, 4, 1, 0], fill=TAXI, width=2); d.line([11, 4, 13, 0], fill=TAXI, width=2); box(d, 2, 15, 10, 2, TAXI); [d.line([x, 13, x, 19], fill=GREEN, width=2) for x in (19, 26)]

@sprite("west-indian-parade", 30, 24)
def _(d):  # a carnival headpiece
    for (x, y), c in zip(((2, 15), (3, 8), (8, 3), (15, 1), (22, 3), (27, 8), (28, 15)), ("#e0559a", TAXI, GREEN, RED, "#2fc0e0", TAXI, "#e0559a")): d.line([15, 20, x, y + 1], fill=c, width=5); d.line([15, 20, x, y + 1], fill=light(c)); px(d, WHITE, (x, y + 1))
    d.chord([5, 11, 24, 28], 180, 360, fill=TAXI); box(d, 5, 19, 20, 3, TAXI_D); d.polygon([(15, 12), (18, 15), (15, 19), (12, 15)], fill="#2fc0e0"); px(d, WHITE, (14, 15), (15, 14)); [box(d, x, 20, 2, 2, c) for x, c in zip((6, 10, 14, 18, 22), (RED, WHITE, GREEN, WHITE, RED))]

@sprite("halloween-parade", 24, 22)
def _(d):
    d.ellipse([0, 5, 12, 20], fill="#e0701f"); d.ellipse([11, 5, 23, 20], fill="#e0701f"); d.ellipse([5, 4, 18, 21], fill="#ff9a3c"); box(d, 10, 0, 3, 5, GREEN_D); d.polygon([(4, 11), (7, 7), (9, 11)], fill=INK); d.polygon([(14, 11), (16, 7), (19, 11)], fill=INK); d.polygon([(4, 14), (19, 14), (16, 18), (7, 18)], fill=INK); box(d, 8, 14, 2, 2, TAXI); box(d, 13, 16, 2, 2, TAXI)

@sprite("san-gennaro", 26, 22)
def _(d):
    [d.polygon([(x, 6), (x + 5, 6), (x + 5, 9), (x + 2, 11), (x, 9)], fill=c) for x, c in zip(range(0, 26, 5), (GREEN, WHITE, RED, GREEN, WHITE))]; box(d, 0, 2, 26, 4, RED); box(d, 0, 2, 26, 1, "#ff8a6b"); box(d, 1, 10, 1, 12, "#8a5d3b"); box(d, 24, 10, 1, 12, "#8a5d3b"); box(d, 1, 15, 24, 7, "#c9824f"); [d.ellipse([x, 11, x + 5, 16], fill="#f2c078") for x in (4, 10, 16)]; px(d, WHITE, (6, 12), (12, 12), (18, 12), (7, 13), (13, 13))

@sprite("marathon", 24, 26)
def _(d):
    S = "#8a5238"; d.ellipse([11, 0, 17, 6], fill=S); d.chord([11, 0, 17, 5], 180, 360, fill=INK); d.polygon([(9, 7), (16, 7), (14, 16), (8, 15)], fill="#ff8a3c"); box(d, 10, 9, 4, 3, WHITE); d.line([9, 8, 4, 11, 6, 14], fill=S, width=2); d.line([15, 8, 19, 12, 22, 9], fill=S, width=2); box(d, 8, 14, 7, 3, BLUE); d.line([13, 17, 18, 19, 16, 24], fill=S, width=2); d.line([9, 17, 6, 21, 1, 20], fill=S, width=2); box(d, 15, 24, 5, 2, TAXI); box(d, 0, 18, 2, 4, TAXI)

@sprite("pride", 24, 26)
def _(d):
    box(d, 1, 0, 2, 26, "#8a5d3b"); px(d, TAXI, (1, 0), (2, 0))
    for i, c in enumerate((RED, "#ff8a3c", TAXI, GREEN, BLUE, "#8a4ad0")):
        for x in range(3, 24): box(d, x, 1 + i * 2 + (1 if 8 <= x < 15 else 0), 1, 2, c)

print(json.dumps(SIZES))
