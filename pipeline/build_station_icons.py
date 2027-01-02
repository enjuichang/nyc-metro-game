#!/usr/bin/env python3
"""Draws the small moving icons for what each station is known for.

Usage: python3 pipeline/build_station_icons.py public/art/known     (needs Pillow)
Each icon is four frames side by side, 34 art pixels square. Which station has which is in src/data/nyc/known.json.
"""
import sys
from pathlib import Path

from pen import *

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
S = 32           # one frame, before the outline adds a pixel on each side
WOOD, CREAM, PINK, PURPLE, ORANGE, GREY, TAXI = "#a8683c", "#fff3d0", "#f07aa8", "#8a5bd0", "#ff8c3a", "#7d86a8", "#ffcb2e"


def icon(name):
    """The function draws one frame. f counts the frames, s swings 0, 1, 0, -1 and t goes 0, 1, 2, 1."""
    def run(fn):
        strip = Image.new("RGBA", (4 * (S + 2) * K, (S + 2) * K), (0, 0, 0, 0))
        for f in range(4):
            p = Pen(); fn(p, f, (0, 1, 0, -1)[f], (0, 1, 2, 1)[f])
            strip.paste(p.im.crop((0, 0, S * K, S * K)), (((S + 2) * f + 1) * K, K))
        shrink(strip, 1, (0, 0, *strip.size)).crop((1, 1, 4 * (S + 2) + 1, S + 3)).save(OUT / f"{name}.png", optimize=True)
    return run


def spark(p, x, y, r=2, c=WHITE): p.poly([(x, y - r), (x + r * .3, y - r * .3), (x + r, y), (x + r * .3, y + r * .3), (x, y + r), (x - r * .3, y + r * .3), (x - r, y), (x - r * .3, y - r * .3)], c)
def star(p, x, y, r, c, a=0.0): p.poly([(x + (r if i % 2 == 0 else r * .45) * math.sin(a + i * math.pi / 5), y - (r if i % 2 == 0 else r * .45) * math.cos(a + i * math.pi / 5)) for i in range(10)], c)
def steam(p, x, y, f, c="#e8eefc"):
    for i, dx in enumerate((-4, 0, 4)): k = (f + i) % 4; p.line([(x + dx, y - k), (x + dx + (1 if k % 2 else -1), y - 2.5 - k)], c, 1.3)
def wheel(p, x, y, r, c=INK): p.oval(x, y, r, r, c); p.oval(x, y, r * .45, r * .45, "#dfe6f5")
def spin(x, y, r, a): return (x + r * math.cos(a), y + r * math.sin(a))


# ---------------------------------------------------------------- nature and water
@icon("tree")
def _(p, f, s, t):
    p.lawn(16, 28, 13, 3); p.rect(14.4, 18, 3.4, 10, WOOD); p.rect(16.6, 18, 1.2, 10, dark(WOOD))
    for x, y, r in ((9.5, 15, 6.5), (22.5, 15, 6.5), (16, 9.5, 8)): p.ball(x + s * .8, y, r, r, LEAF)
    if f: p.line([(24 + s * 2, 17 + f * 3), (25.5 + s * 2, 17.6 + f * 3)], GOLD, 1.6)

@icon("flower")
def _(p, f, s, t):
    p.lawn(16, 29, 11, 2.4); p.curve((16, 29), (16 + s * 1.5, 12), 0, GREEN, 1.8)
    p.oval(11.5, 23, 4, 1.8, LEAF); p.oval(20.5, 21, 4, 1.8, LEAF)
    for i in range(6): x, y = spin(16 + s * 1.5, 11.5, 5.6, i * math.pi / 3 + s * .12); p.ball(x, y, 3.7, 3.7, PINK)
    p.ball(16 + s * 1.5, 11.5, 3.6, 3.6, GOLD)

@icon("heron")
def _(p, f, s, t):
    p.sea(16, 27.5, 14, 3.6); p.line([(15, 28), (15, 19)], ORANGE, 1); p.line([(18, 28), (18, 19)], ORANGE, 1)
    p.ball(16, 17, 8, 4.6, "#8fb0d8"); p.poly([(9, 15), (3, 21), (12, 20)], "#5f7fb4")
    d = t * .9; p.line([(22, 15), (24, 11 + d), (21, 7 + d)], "#a9c4e6", 2.3); p.ball(21.4, 6 + d, 2.8, 2.4, "#c4d8f2"); p.poly([(23.6, 5 + d), (31, 7 + d), (23.6, 7.4 + d)], GOLD); p.line([(20, 4.4 + d), (15.5, 5.4 + d)], INK, .9); p.oval(22.2, 5.6 + d, .6, .6, INK)

@icon("duck")
def _(p, f, s, t):
    y = s * .8; p.ball(14, 20 + y, 9.5, 6, CREAM); p.poly([(5, 18 + y), (2, 13 + y), (10, 16 + y)], CREAM); p.oval(13, 19.6 + y, 5, 2.8, "#e0c79a")
    p.ball(21.5, 12 + y, 4.8, 4.6, "#2f9e62"); p.rect(19, 15.6 + y, 5.4, 1.3, WHITE); p.poly([(25.4, 11 + y), (31, 13 + y), (25, 14.6 + y)], ORANGE); p.oval(22.8, 11 + y, .8, .8, INK)
    p.sea(16, 26.5, 15, 3.8)

@icon("parrot")
def _(p, f, s, t):
    p.line([(3, 26), (29, 24)], WOOD, 2.2); p.poly([(12, 22), (8, 31), (14, 28)], "#2c7fd0"); p.ball(15, 16, 6.4, 9, "#63c64a")
    p.poly([(13, 13), (4 - t, 19 - t * 3), (12, 23)], "#3a9c46"); p.ball(18, 8, 5, 5, "#7bd95c"); p.oval(19.5, 9.6, 3, 3, "#d9e6c0"); p.poly([(22, 6.6), (26.4, 9.6), (21.6, 11.4)], ORANGE); p.oval(19.4, 7, .9, .9, INK)

@icon("pigeon")
def _(p, f, s, t):
    d = (0, 2, 5, 2)[f]; p.line([(13, 29), (13, 24)], "#e5606a", 1.2); p.line([(17, 29), (17, 24)], "#e5606a", 1.2)
    p.ball(14, 19, 9, 6.4, "#9aa6c8"); p.poly([(7, 17), (1, 22), (9, 23)], "#6a76a0"); p.line([(9, 18), (15, 21)], INK, 1.2); p.line([(21, 16), (23, 11 + d)], "#5fb59a", 4.4)
    p.ball(23.4, 8.6 + d, 3.8, 3.5, "#7e8bb6"); p.poly([(26.6, 8 + d), (30.4, 9.6 + d), (26.4, 10.6 + d)], GOLD); p.oval(24.2, 7.8 + d, .9, .9, ORANGE)

@icon("wave")
def _(p, f, s, t):
    p.ball(24, 8, 4.5, 4.5, GOLD); x = f * 1.3
    p.poly([(1, 30), (1, 20), (6 + x, 11), (13 + x, 8), (20 + x, 11), (21 + x, 16), (17 + x, 13.5), (14 + x, 16), (15 + x, 21), (31, 23), (31, 30)], "#3c9be0")
    p.line([(4, 19), (7 + x, 12.4), (13 + x, 9.4), (19 + x, 12)], WHITE, 1.9); p.line([(4, 25), (11, 24), (18, 26.4), (27, 25.4)], "#a9e0ff", 1.3); p.rect(1, 28.6, 30, 1.8, "#f0d79c")

@icon("fish")
def _(p, f, s, t):
    p.ball(15, 16, 9.6, 7, ORANGE); p.poly([(22, 16), (30, 9 + s * 2), (28, 16), (30, 23 + s * 2)], "#e8662a"); p.poly([(11, 10), (17, 4), (20, 10.6)], "#e8662a")
    p.rect(12.8, 9.8, 2.2, 12.6, WHITE); p.oval(8.6, 14, 1.8, 1.8, WHITE); p.oval(8.2, 14, 1, 1, INK)
    p.oval(4, 10 - f * 2, 1.6, 1.6, "#bfeaff")

@icon("sailboat")
def _(p, f, s, t):
    d = s * .8; p.rect(15, 4 + d, 1.4, 20, WOOD); p.poly([(17, 5 + d), (27, 20 + d), (17, 20 + d)], WHITE); p.poly([(14.4, 8 + d), (6, 20 + d), (14.4, 20 + d)], RED)
    p.poly([(4, 22 + d), (28, 22 + d), (24, 28 + d), (8, 28 + d)], BLUE); p.rect(4, 22 + d, 24, 1.3, WHITE); p.sea(16, 28.6, 15, 2.8)

@icon("ferry")
def _(p, f, s, t):
    d = s * .6; p.rect(8, 11 + d, 16, 5, "#ffb06a"); p.rect(4, 15.6 + d, 24, 6, ORANGE); p.rect(18, 5 + d, 3.4, 6, INK)
    for x in range(6, 27, 4): p.rect(x, 17.4 + d, 2.3, 2.2, "#2f3b78")
    for x in (10, 14, 18): p.rect(x, 12.6 + d, 2.2, 1.8, "#2f3b78")
    p.poly([(2, 21 + d), (30, 21 + d), (26, 27 + d), (6, 27 + d)], "#e5682a"); p.oval(17 - f, 4 - f * .6, 1.6 + f * .4, 1.4, "#e8eefc"); p.sea(16, 28, 15, 3)

@icon("fountain")
def _(p, f, s, t):
    p.oval(16, 27, 14, 4, LIME_D); p.oval(16, 26, 14, 4, LIME); p.oval(16, 26, 11.6, 2.9, "#5bb8ec"); p.tube(16, 26, 2, 8, LIME)
    h = (3, 1.5, 3, 4.5)[f]
    for dx in (-10, -5, 5, 10): p.curve((16, 16), (16 + dx, 25), -h - 3 + abs(dx) * .1, "#a5e2ff", 1.5)
    p.line([(16, 17), (16, 5 + h)], "#d8f5ff", 2)

# ---------------------------------------------------------------- animals and stories
@icon("raven")
def _(p, f, s, t):
    p.line([(4, 28), (28, 28)], WOOD, 2); p.poly([(8, 20), (2, 28), (11, 26)], "#1f2250"); p.ball(14, 19, 7.6, 7, "#3a3f78"); p.poly([(10, 15), (4 - t, 22 - t * 4), (15, 24)], "#272b5c")
    p.ball(20, 10, 5, 4.8, "#474d8c"); p.poly([(24, 8), (30.5, 10), (24, 10.6)], "#8f97c4"); p.poly([(24, 11), (29, 11.4 + t * .9), (23.6, 12.6)], "#6a72a4"); p.oval(21.4, 9, 1, 1, GOLD)

@icon("tiger")
def _(p, f, s, t):
    for x in (7, 25): p.ball(x, 8, 4, 4, ORANGE); p.oval(x, 8.4, 2, 2, PINK)
    p.ball(16, 17, 12, 11.4, ORANGE)
    for a in ((16, 6, 16, 10), (12, 7, 12.6, 10), (20, 7, 19.4, 10), (4.6, 16, 8, 16.6), (5, 20, 8, 20), (27.4, 16, 24, 16.6), (27, 20, 24, 20)): p.line([a[:2], a[2:]], INK, 1.5)
    p.ball(12.6, 22, 4, 3.4, CREAM); p.ball(19.4, 22, 4, 3.4, CREAM); p.poly([(14, 18.6), (18, 18.6), (16, 21)], "#c24a5c")
    for x in (11, 21): (p.line([(x - 1.6, 15), (x + 1.6, 15)], INK, 1) if f == 3 else p.oval(x, 15, 1.5, 1.8, INK))

@icon("bull")
def _(p, f, s, t):
    d = t * .7; B = "#c98a3a"; p.ball(20, 16, 10, 7, B); p.line([(29, 13), (31, 8 + s * 2)], dark(B), 1.4)
    for x in (14, 17.5, 23.5, 27): p.rect(x, 20, 2.4, 9, dark(B, .25 if x in (14, 23.5) else .05))
    p.ball(9, 18 + d, 5.6, 5.4, pale(B, .15)); p.line([(6, 13.4 + d), (2, 11 + d), (2.6, 7.4 + d)], CREAM, 1.7); p.line([(12, 13.4 + d), (15, 10 + d), (13.6, 7 + d)], CREAM, 1.7)
    p.oval(6.8, 17 + d, .9, .9, INK); p.ball(6, 21.4 + d, 3, 2.2, "#e8b878")

@icon("horse")
def _(p, f, s, t):
    d = (0, -1.6, 0, 1)[f]; B = "#b06a3c"; k = s * 2.4
    for x, q in ((9, k), (12, -k), (20, -k), (23, k)): p.line([(x, 20 + d), (x + q, 25 + d), (x + q * 1.5 - 1, 29)], dark(B, .2), 1.9)
    p.ball(16, 17 + d, 9, 5, B); p.poly([(21, 17 + d), (24, 6 + d), (28, 8 + d), (26, 17 + d)], B); p.ball(27, 8 + d, 4, 2.7, pale(B, .15)); p.line([(22, 15 + d), (23.6, 5.4 + d)], INK, 1.9); p.line([(7.4, 15 + d), (3, 20 + d + s)], INK, 2); p.oval(26.8, 7.3 + d, .7, .7, INK); p.rect(13, 12 + d, 5.4, 3.4, RED)

@icon("dino")
def _(p, f, s, t):
    B = CREAM; d = t * .6
    p.line([(3, 24), (9, 20), (17, 18)], B, 1.8); p.line([(17, 18), (22, 11 + d)], B, 2.2)
    for i in range(4): p.curve((11 + i * 2.2, 19.6 - i * .5), (12 + i * 2.2, 24.6), .6, B, 1)
    for x in (12, 18): p.line([(x, 21), (x + 2, 25), (x, 29.4), (x + 3, 29.4)], B, 1.6)
    p.line([(20, 16), (24, 18.4 - s)], B, 1.2)
    p.rrect(19.6, 5 + d, 11, 4.6, 1.4, B); p.poly([(21, 10.4 + d), (30, 10.8 + d + t), (29, 12.8 + d + t), (21, 12.4 + d)], B); p.oval(23, 7 + d, 1, 1, INK)
    for x in (25, 27, 29): p.rect(x, 9.4 + d, .9, 1.2, INK)

# ---------------------------------------------------------------- culture
@icon("book")
def _(p, f, s, t):
    p.poly([(2, 9), (16, 12), (30, 9), (30, 27), (16, 30), (2, 27)], BLUE); p.poly([(3.6, 7.6), (16, 11), (16, 28), (3.6, 25)], CREAM); p.poly([(28.4, 7.6), (16, 11), (16, 28), (28.4, 25)], dark(CREAM, .1))
    for y in (12, 15.4, 18.8): p.line([(6, y), (13.4, y + 2)], GREY, .9); p.line([(18.6, y + 2), (26, y)], GREY, .9)
    if f: x = (0, 24, 16, 8)[f]; p.poly([(16, 11), (x, 4 if f == 2 else 6), (x, 21 if f == 2 else 23), (16, 28)], WHITE)

@icon("cap")
def _(p, f, s, t):
    d = -t * 1.6; p.poly([(8, 16 + d), (24, 16 + d), (24, 23 + d), (16, 26 + d), (8, 23 + d)], "#2c376e"); p.poly([(16, 6 + d), (31, 13 + d), (16, 20 + d), (1, 13 + d)], "#3f4d94"); p.poly([(16, 6 + d), (31, 13 + d), (16, 13 + d)], "#5766b4")
    p.line([(16, 13 + d), (26, 16 + d), (26 + s, 23 + d)], GOLD, 1.2); p.ball(26 + s, 24.6 + d, 1.6, 2.4, GOLD)

@icon("museum")
def _(p, f, s, t):
    p.poly([(2, 13), (16, 4), (30, 13)], LIME); p.poly([(7, 12), (16, 6.4), (25, 12)], LIME_D); p.rect(3, 13, 26, 2.4, pale(LIME)); p.rect(5, 15.4, 22, 11, "#7b6a8c")
    for x in (5, 11, 17.6, 23.6): p.rect(x, 15.4, 3.4, 11, LIME); p.rect(x + 2.2, 15.4, 1.2, 11, LIME_D)
    p.rect(3, 26.4, 26, 1.8, LIME); p.rect(1, 28.2, 30, 2, pale(LIME)); spark(p, (8, 16, 24, 16)[f], (8, 4, 9, 20)[f], 2.6, GOLD)

@icon("paint")
def _(p, f, s, t):
    p.oval(15, 18, 13, 10.6, dark("#d9a468")); p.oval(15, 17, 13, 10.6, "#e5b67c"); p.oval(19, 22, 2.6, 2, INK)
    for i, (x, y, c) in enumerate(((7, 16, RED), (11, 11, GOLD), (17.6, 10, GREEN), (23, 14, BLUE))): r = 2.9 if i == f else 2.2; p.ball(x, y, r, r, c)
    p.line([(14 + s * 2, 23), (28, 4)], WOOD, 1.8); p.line([(14 + s * 2, 23), (16 + s * 1.7, 20)], PURPLE, 2.8)

@icon("mask")
def _(p, f, s, t):
    def face(x, y, c, up):
        p.poly([(x - 7, y - 6), (x + 7, y - 6), (x + 6.4, y + 3), (x, y + 9), (x - 6.4, y + 3)], c); p.oval(x - 3, y - 1.6, 1.6, 1.2, INK); p.oval(x + 3, y - 1.6, 1.6, 1.2, INK); p.curve((x - 3, y + 3.6), (x + 3, y + 3.6), 2 * up, INK, 1.2)
    face(21, 18 + s, "#7fb0ec", -1); face(11, 12 - s, GOLD, 1)

@icon("film")
def _(p, f, s, t):
    p.rrect(4, 14, 17, 13, 1.5, "#3b4274"); p.poly([(21, 18), (29, 14), (29, 27), (21, 23)], "#5a64a0")
    for x, r in ((9, 5.4), (18.6, 4.4)):
        p.ball(x, 8.6, r, r, GREY)
        for i in range(3): a, b = spin(x, 8.6, r * .55, f * math.pi / 6 + i * 2.094); p.oval(a, b, 1.1, 1.1, INK)
    p.rect(6.6, 17, 6, 4, "#8d97d0"); p.oval(17.4, 19, 1.3, 1.3, RED if f % 2 else "#7a2836")

@icon("star")
def _(p, f, s, t): star(p, 16, 17, 14, "#e0920f", s * .1); star(p, 16, 16.4, 11.4, GOLD, s * .1); spark(p, (8, 24, 26, 9)[f], (6, 7, 24, 25)[f], 3.4)

@icon("note")
def _(p, f, s, t):
    y = s * 1.4; p.rect(11, 6 - y, 2.2, 18, PURPLE); p.rect(24, 4 - y, 2.2, 18, PURPLE); p.poly([(11, 6 - y), (26.2, 3 - y), (26.2, 8 - y), (11, 11 - y)], PURPLE); p.ball(9, 24 - y, 4.4, 3.4, "#a07be0"); p.ball(22, 22 - y, 4.4, 3.4, "#a07be0")
    spark(p, (4, 29, 5, 29)[f], (9, 12, 15, 27)[f], 2.2, GOLD)

@icon("trumpet")
def _(p, f, s, t):
    p.rect(3, 13, 20, 3, GOLD); p.poly([(20, 13), (27, 8), (27, 21), (20, 16)], GOLD); p.oval(27.4, 14.5, 1.8, 6.6, "#d98f14"); p.rect(1, 12.4, 2.4, 4.2, "#d98f14"); p.rrect(8, 16, 12, 6, 2.6, GOLD); p.rrect(10, 17.6, 8, 2.8, 1.2, "#6b4a8a")
    for i, x in enumerate((10, 13.4, 16.8)): p.rect(x, 9 + (2 if f == i + 1 else 0), 2, 4.6, CREAM)
    if f: p.line([(29.8, 7 - f), (31, 6 - f)], PURPLE, 1.4); p.oval(5 + f * 5, 27 - f % 2 * 2, 1.7, 1.3, PURPLE); p.rect(6 + f * 5, 22.4 - f % 2 * 2, .9, 4.6, PURPLE)

@icon("boombox")
def _(p, f, s, t):
    p.line([(8, 11), (8, 5), (24, 5), (24, 11)], GREY, 1.8); p.rrect(1.5, 10, 29, 18, 2, "#3b4274"); p.rect(3, 11.4, 26, 2, "#5a64a0")
    for x in (8.4, 23.6): r = 5.2 if f % 2 else 4.5; p.oval(x, 20.4, 5.6, 5.6, INK); p.oval(x, 20.4, r, r, GREY); p.oval(x, 20.4, 1.9, 1.9, INK)
    p.rect(13.6, 15.4, 4.8, 3.6, CREAM)
    for i in range(3): h = (i * 2 + f * 3) % 4 + 1.4; p.rect(13.4 + i * 1.8, 26 - h, 1.3, h, (RED, GOLD, GREEN)[i])

@icon("drum")
def _(p, f, s, t):
    p.tube(16, 26, 10, 11, RED, 3.4, CREAM)
    for i in range(5): x = 7 + i * 4.5; p.line([(x, 17 + (1 - abs(i - 2) / 2) * 2), (x + (2 if i < 4 else 0), 26.6)], GOLD, 1)
    p.line([(3, 3 + t * 1.6), (13, 13)], WOOD, 1.7); p.line([(29, 6.4 - t * 1.6), (19, 13.4)], WOOD, 1.7); p.oval(13, 13, 1.6, 1.6, WHITE); p.oval(19, 13.4, 1.6, 1.6, WHITE)

@icon("mic")
def _(p, f, s, t):
    p.line([(16, 15), (16, 27)], GREY, 1.8); p.oval(16, 28.4, 7, 2, "#3b4274"); p.ball(16, 10, 5.4, 6.8, "#aab4d4")
    for y in (7, 10, 13): p.line([(11.6, y), (20.4, y)], "#5a64a0", .8)
    p.rect(10.6, 14.4, 10.8, 1.8, INK)
    for k in range(t + 1): p.curve((23.4 + k * 2.6, 5 - k), (23.4 + k * 2.6, 15 + k), 0, GOLD, 1.3); p.curve((8.6 - k * 2.6, 5 - k), (8.6 - k * 2.6, 15 + k), 0, GOLD, 1.3)

@icon("piano")
def _(p, f, s, t):
    p.poly([(4, 15), (6, 5), (20, 3), (28, 12), (28, 15)], "#33386a"); p.poly([(7, 13), (8.4, 7), (19, 5.4), (25, 12)], "#d98f14"); p.rect(2, 15, 28, 8, "#272b56")
    for i in range(8): p.rect(3.4 + i * 3.2, 17 + (1.2 if i == f * 2 else 0), 2.7, 5, WHITE)
    for i in (0, 1, 3, 4, 5): p.rect(5.4 + i * 3.2, 16.6, 1.5, 2.8, INK)
    for x in (4, 26): p.rect(x, 23, 2, 7, "#272b56")

@icon("cube")
def _(p, f, s, t):
    a = f * math.pi / 8; q = [(16 + 12 * math.cos(a + i * math.pi / 2), 10 + 4.4 * math.sin(a + i * math.pi / 2)) for i in range(4)]
    for i in range(4):
        u, v = q[i], q[(i + 1) % 4]
        if (u[1] + v[1]) / 2 > 10: p.poly([u, v, (v[0], v[1] + 12), (u[0], u[1] + 12)], "#4b4f6c" if u[0] + v[0] > 32 else "#73789c")
    p.poly(q, "#9ba1c6"); p.poly([(13, 27), (19, 27), (22, 30), (10, 30)], LIME_D)

@icon("arch")
def _(p, f, s, t):
    p.rect(4, 7, 24, 22, LIME); p.rect(25, 7, 3, 22, LIME_D); p.rect(3, 5, 26, 3, pale(LIME)); p.oval(16, 18, 6, 6, "#6fb4e8"); p.rect(10, 18, 12, 11, "#6fb4e8"); p.rect(2, 28.6, 28, 1.8, LIME_D); p.line([(7, 12), (7, 26)], LIME_D, 1)
    k = f * 3; p.ball(8 + k, 24, 0.1, .1, WHITE); p.rect(15.5, 1, .9, 4, WOOD); p.poly([(16.4, .6), (22, 1.4 + s * .6), (16.4, 3.4)], RED); p.oval(12 + f * 2.4, 27 - f % 2, 1, 1.5, INK)

# ---------------------------------------------------------------- buildings and travel
@icon("building")
def _(p, f, s, t):
    for x, y, w, c in ((2, 14, 8, "#5f79c4"), (22, 11, 8, "#8a6cc4"), (10, 4, 12, "#4a63ac")):
        p.rect(x, y, w, 30 - y, c); p.rect(x + w - 2, y, 2, 30 - y, dark(c))
        for i, wy in enumerate(range(y + 2, 27, 4)):
            for j, wx in enumerate(range(x + 1, x + w - 2, 3)): p.rect(wx, wy, 1.8, 2.2, GOLD if (i * 3 + j * 2 + f + x) % 4 else "#2c376e")

@icon("tower")
def _(p, f, s, t):
    p.rect(15.4, 1, 1.3, 6, GREY); p.rect(13, 6, 6, 5, LIME); p.rect(10, 10, 12, 8, LIME); p.rect(7.4, 17, 17, 13, LIME); p.rect(17.6, 6, 1.5, 5, LIME_D); p.rect(19.6, 10, 2.4, 8, LIME_D); p.rect(21.6, 17, 2.8, 13, LIME_D)
    for x in (9.6, 12.8, 16, 19): p.rect(x, 19.4, 1.4, 9, "#6b78ad")
    for x in (12, 15.4, 18): p.rect(x, 11.6, 1.2, 6, "#6b78ad")
    p.oval(16, 1.9, 1.7, 1.7, (RED, "#ff9a8a", GOLD, "#ff9a8a")[f]); [p.line([spin(16, 2, 3.2, a), spin(16, 2, 4.6, a)], GOLD, .9) for a in (0, .7, 2.4, 3.14) if f == 2]

@icon("house")
def _(p, f, s, t):
    p.lawn(16, 29, 14, 2.4); p.rect(22, 5, 3.4, 8, BRICK); p.rect(6, 14, 20, 15, CREAM); p.rect(22.6, 14, 3.4, 15, dark(CREAM, .18)); p.poly([(3, 15), (16, 4), (29, 15)], RED); p.line([(3, 15), (16, 4)], pale(RED), 1)
    p.rect(13.6, 20, 5, 9, WOOD); p.rect(8, 17, 4, 4.4, GOLD if f != 3 else "#5a64a0"); p.rect(20, 17, 4, 4.4, GOLD if f != 1 else "#5a64a0"); p.oval(24 + f * .8, 3.4 - f * .6, 1.2 + f * .4, 1.2, "#e8eefc")

@icon("castle")
def _(p, f, s, t):
    p.lawn(16, 29, 15, 2.6); C1 = "#cdb592"; p.rect(4, 15, 24, 14, C1)
    for x in range(4, 28, 5): p.rect(x, 12.6, 3, 3, C1)
    p.rect(12, 6, 9, 23, pale(C1)); p.rect(19, 6, 2, 23, dark(C1, .2)); p.poly([(10.6, 7), (16.5, .6), (22.4, 7)], "#c45a44"); p.oval(16.4, 22.6, 2.6, 3, INK); p.rect(13.8, 22.6, 5.2, 6.4, INK); p.rect(15.4, 10, 2, 4, GOLD)
    p.rect(5.4, 5, .9, 8, WOOD); p.poly([(6.2, 5), (11, 6.2 + s * .8), (6.2, 8.4)], BLUE)

@icon("bridge")
def _(p, f, s, t):
    p.sea(16, 28, 15, 2.8); G1 = "#c9a77c"
    for x in (7, 21): p.rect(x, 7, 4, 21, G1); p.rect(x + 2.8, 7, 1.2, 21, dark(G1)); p.oval(x + 2, 14, .9, 2.4, INK); p.rect(x - .6, 6, 5.2, 1.6, pale(G1))
    p.curve((9, 7.6), (23, 7.6), 10, GREY, 1); p.line([(0, 18), (9, 7.6)], GREY, 1); p.line([(32, 18), (23, 7.6)], GREY, 1); p.rect(0, 20, 32, 2.4, "#6a4a3a")
    x = (f * 9 + 1) % 32; p.rect(x, 17, 5, 3, TAXI); p.rect(x + 1.4, 15.8, 2.2, 1.4, TAXI)

@icon("train")
def _(p, f, s, t):
    d = (0, -.7, 0, -.7)[f]; p.rrect(5, 3 + d, 22, 23, 3, "#c3cce2"); p.rect(5, 18 + d, 22, 3, BLUE); p.rrect(8, 7 + d, 6.6, 8, 1, "#2f3b78"); p.rrect(17.4, 7 + d, 6.6, 8, 1, "#2f3b78"); p.poly([(8.6, 14 + d), (12.4, 7.6 + d), (14 + 0, 7.6 + d), (10.4, 14 + d)], "#6f83cc")
    for x in (8.4, 23.6): p.oval(x, 23 + d, 1.7, 1.7, GOLD if f % 2 else CREAM)
    p.rect(12, 3.8 + d, 8, 2, RED); p.rect(7, 26 + d, 18, 2, INK); p.line([(8, 28), (4, 31)], GREY, 1.4); p.line([(24, 28), (28, 31)], GREY, 1.4); p.rect(6 - f % 2, 29.4, 20 + f % 2 * 2, 1, WOOD)

@icon("plane")
def _(p, f, s, t):
    d = s * 1.4; p.poly([(3, 9 + d), (7, 9 + d), (11, 16 + d), (5, 16 + d)], RED); p.rrect(4, 13 + d, 25, 6.4, 3.2, WHITE); p.rect(6, 17 + d, 21, 1.3, BLUE); p.poly([(13, 17 + d), (20, 17 + d), (13, 27 + d), (9.6, 27 + d)], "#aab8dc"); p.poly([(14, 13 + d), (18.6, 13 + d), (14, 6.6 + d), (11.6, 6.6 + d)], "#8d9cc8")
    for x in (11, 14, 17, 20): p.rect(x, 14.6 + d, 1.4, 1.4, "#2f3b78")
    p.poly([(25, 14 + d), (28, 15.4 + d), (25, 15.8 + d)], "#2f3b78"); k = f * 3; p.line([(28 - k, 29), (31 - k, 29)], "#e8eefc", 1.6); p.line([(14 - k, 4), (18 - k, 4)], "#e8eefc", 1.6)

@icon("tram")
def _(p, f, s, t):
    x = s * 1.2; p.line([(0, 7), (32, 3)], GREY, 1.2); p.line([(16, 5), (16 + x, 12)], INK, 1.5); p.rrect(5 + x, 11, 22, 15, 3, RED); p.rect(7 + x, 14, 18, 5.6, "#bfeaff"); p.rect(11.4 + x, 14, 1, 11, dark(RED)); p.rect(19.6 + x, 14, 1, 11, dark(RED)); p.rect(5 + x, 21, 22, 1.6, WHITE); p.oval(16, 5, 1.7, 1.7, INK)

@icon("bike")
def _(p, f, s, t):
    a = f * math.pi / 8
    for x in (8, 24):
        p.oval(x, 21, 7, 7, INK); p.oval(x, 21, 5.4, 5.4, "#e8eefc")
        for i in range(4): p.line([spin(x, 21, 5, a + i * math.pi / 4), spin(x, 21, -5, a + i * math.pi / 4)], GREY, .5)
    p.line([(8, 21), (12, 12), (21, 12), (15.4, 21), (8, 21)], RED, 1.7); p.line([(15.4, 21), (11.4, 10)], RED, 1.7); p.line([(24, 21), (20.4, 8.6), (24, 7.6)], RED, 1.7); p.line([(9, 9.6), (14, 9.6)], INK, 2)

@icon("rocket")
def _(p, f, s, t):
    d = -t * .8; p.poly([(12, 22 + d), (20, 22 + d), (16 + s, 29 + t)], ORANGE); p.poly([(13.8, 22 + d), (18.2, 22 + d), (16, 26 + t * .6)], GOLD); p.poly([(10, 14 + d), (5, 23 + d), (11, 21 + d)], RED); p.poly([(22, 14 + d), (27, 23 + d), (21, 21 + d)], RED)
    p.ball(16, 13 + d, 6, 11, "#dfe6f5"); p.poly([(11.6, 6 + d), (16, 1 + d), (20.4, 6 + d)], RED); p.rect(11.6, 21 + d, 8.8, 1.8, GREY); p.oval(16, 11.6 + d, 2.7, 2.7, INK); p.oval(16, 11.6 + d, 1.9, 1.9, "#7cc8f0")

@icon("liberty")
def _(p, f, s, t):
    V = "#6cc9ae"; p.poly([(13, 31), (14, 19), (20, 19), (21, 31)], V); p.rect(18.6, 19, 1.8, 12, dark(V)); p.poly([(10, 14), (22, 14), (20, 20), (12, 20)], GOLD); p.rect(9.4, 13, 13.2, 1.8, "#d98f14")
    h = (8, 10, 9, 11)[f]; p.ball(16 + s * .6, 13 - h / 2, 4.6, h / 2 + .6, ORANGE); p.ball(16 + s * .9, 13 - h * .36, 2.5, h * .33, GOLD, .9)

@icon("clock")
def _(p, f, s, t):
    p.ball(16, 16, 14, 14, "#d99a2b"); p.oval(16, 16, 11, 11, CREAM)
    for i in range(12): x, y = spin(16, 16, 9.3, i * math.pi / 6); p.oval(x, y, .8, .8, INK)
    p.line([(16, 16), spin(16, 16, 5, -2.5)], INK, 1.9); p.line([(16, 16), spin(16, 16, 8, -1.57 + f * math.pi / 2)], RED, 1.4); p.oval(16, 16, 1.5, 1.5, INK)

# ---------------------------------------------------------------- sport and play
@icon("baseball")
def _(p, f, s, t):
    p.line([(4, 29), (12 + t, 20 - t)], WOOD, 2); p.line([(12 + t, 20 - t), (22 + t * 2, 9 - t)], "#d9a468", 3.8)
    x, y = ((26, 22), (25, 21), (24, 24), (26, 24))[f]; p.ball(x, y, 5.4, 5.4, WHITE); p.curve((x - 3, y - 4), (x - 3, y + 4), 0, RED, .8); p.curve((x + 3, y - 4), (x + 3, y + 4), 0, RED, .8)

@icon("basketball")
def _(p, f, s, t):
    y = (11, 15, 20, 15)[f]; r = 9.4; q = 1.5 if f == 2 else 0; p.oval(16, 30, 7 + t * 1.4, 1.2, "#4a4668"); p.ball(16, y, r + q * .4, r - q * .4, ORANGE); p.line([(16 - r, y), (16 + r, y)], INK, .9); p.line([(16, y - r), (16, y + r)], INK, .9)
    for k in (-1, 1): p.line([(16 + k * 7, y - 6), (16 + k * 4, y), (16 + k * 7, y + 6)], INK, .9)

@icon("tennis")
def _(p, f, s, t):
    p.line([(18, 18), (27 - s, 29)], WOOD, 2.6); p.oval(12.6 + s * .5, 11.6, 9.6, 9.6, RED); p.oval(12.6 + s * .5, 11.6, 7.6, 7.6, CREAM)
    for i in range(-2, 3): w = (57 - (i * 3) ** 2) ** .5; x = 12.6 + s * .5; p.line([(x + i * 3, 11.6 - w), (x + i * 3, 11.6 + w)], GREY, .5); p.line([(x - w, 11.6 + i * 3), (x + w, 11.6 + i * 3)], GREY, .5)
    x, y = ((26, 7), (23, 9), (20, 11), (24, 7))[f]; p.ball(x, y, 3.4, 3.4, "#d4ee4a")

@icon("football")
def _(p, f, s, t):
    p.ball(16, 16 + s, 13.4, 8, "#9c5430"); p.line([(10, 15 + s), (22, 15 + s)], WHITE, 1.2)
    for x in (12, 15, 18, 21): p.line([(x - .5, 12.6 + s), (x - .5, 17.4 + s)], WHITE, 1)
    p.curve((7, 10 + s), (7, 22 + s), 0, WHITE, 1.3); p.curve((25, 10 + s), (25, 22 + s), 0, WHITE, 1.3)

@icon("golf")
def _(p, f, s, t):
    p.lawn(16, 26, 15, 4.6); p.oval(18, 25, 3, 1.1, INK); p.rect(17.5, 4, 1.2, 21, WHITE); p.poly([(18.6, 4), (29, 7 + s), (18.6, 11)], RED); x = (4, 8, 12, 15.4)[f]; p.ball(x, 24.6, 1.9, 1.9, WHITE)

@icon("skate")
def _(p, f, s, t):
    d = -t * 2.4; a = s * 2; p.line([(3, 17 + d - a), (7, 20 + d - a * .6), (25, 20 + d + a * .6), (29, 17 + d + a)], PURPLE, 2.6)
    for x, k in ((9, -.5), (23, .5)): wheel(p, x, 24 + d + a * k, 2.7, INK)
    p.oval(16, 30, 11 - t, 1, "#4a4668")

@icon("ferris")
def _(p, f, s, t):
    p.line([(16, 15), (8, 30)], GREY, 1.7); p.line([(16, 15), (24, 30)], GREY, 1.7); a = f * math.pi / 16
    for i in range(48): p.line([spin(16, 14, 10.6, i * math.pi / 24), spin(16, 14, 10.6, (i + 1) * math.pi / 24)], BLUE, 1.2)
    for i in range(8): x, y = spin(16, 14, 10.6, a + i * math.pi / 4); p.line([(16, 14), (x, y)], "#9fb4e8", .7); p.ball(x, y + .8, 2.3, 2.1, (RED, GOLD, GREEN, WHITE)[i % 4])
    p.ball(16, 14, 2, 2, RED)

@icon("ball")
def _(p, f, s, t):
    p.rect(15.4, 1, 1.3, 29, GREY); y = 9 + f * 2.6; p.ball(16, y, 8, 8, "#9fd0ff", .9)
    for i in (-4, 0, 4): w = (64 - i * i) ** .5; p.line([(16 + i, y - w), (16 + i, y + w)], "#5a86d8", .5); p.line([(16 - w, y + i), (16 + w, y + i)], "#5a86d8", .5)
    spark(p, 12 + f % 2 * 7, y - 3 + f % 2 * 4, 3); p.rect(10, 29, 12, 1.8, INK)

@icon("globe")
def _(p, f, s, t):
    p.poly([(12, 26), (20, 26), (23, 31), (9, 31)], GREY); p.ball(16, 14, 12, 12, "#4aa6de"); x = f * 2 - 3
    for dx, dy, rx, ry in ((-5, -4, 4, 3.4), (-2, 4, 2.6, 4), (6, -2, 3, 5)): p.oval(min(25, max(7, 16 + dx + x)), 14 + dy, rx, ry, LEAF)

# ---------------------------------------------------------------- food and shops
@icon("bag")
def _(p, f, s, t):
    a = s * 1; p.curve((11, 12), (21, 12), -9, INK, 1.5); p.poly([(5 + a, 11), (27 + a, 11), (29, 30), (3, 30)], RED); p.poly([(23 + a, 11), (27 + a, 11), (29, 30), (24.4, 30)], dark(RED)); star(p, 14.6 + a * .5, 21, 5.4, WHITE)

@icon("fruit")
def _(p, f, s, t):
    for i, (x, y, c) in enumerate(((8, 15, RED), (16, 13, GOLD), (24, 15, "#7ac943"), (12, 9, ORANGE), (20, 9, RED))): p.ball(x, y - (1.8 if i == f else 0), 4.6, 4.5, c); p.line([(x, y - 4 - (1.8 if i == f else 0)), (x + 1.2, y - 6 - (1.8 if i == f else 0))], GREEN, 1)
    p.poly([(2, 18), (30, 18), (27.6, 30), (4.4, 30)], "#d9a468")
    for y in (21.6, 25.6): p.line([(3.6, y), (28.4, y)], WOOD, 1)

@icon("bread")
def _(p, f, s, t):
    steam(p, 16, 9, f); p.ball(16, 21, 14, 7.6, "#d98f4a")
    for x in (8, 14, 20): p.line([(x, 20.6), (x + 3.4, 15.8)], CREAM, 1.7)

@icon("pizza")
def _(p, f, s, t):
    a = s * .8; p.poly([(3, 7 + a), (29, 7 - a), (17, 30)], "#ffd05a"); p.poly([(25, 7 - a), (29, 7 - a), (17, 30)], "#e8a83a"); p.line([(3.6, 7 + a), (28.4, 7 - a)], "#c9803c", 4.4)
    for x, y in ((11, 13), (20, 13), (15.6, 19.6)): p.ball(x, y, 2.6, 2.4, RED)
    h = (0, 2, 3.4, 1.4)[f]; p.rect(10.6, 21, 1.6, h + 1, "#ffd05a"); p.rect(20.8, 21, 1.6, 4 - h * .6, "#e8a83a")

@icon("bowl")
def _(p, f, s, t):
    steam(p, 16, 10, f); p.oval(16, 16, 13.4, 3.8, CREAM); p.oval(16, 16.2, 11.6, 2.8, "#e8a03a")
    for x in (9, 14, 20): p.curve((x, 16), (x + 4, 16), -2.4, CREAM, 1)
    p.oval(21, 15.4, 2, 1.1, GREEN); p.poly([(2.6, 17), (29.4, 17), (23, 28), (9, 28)], RED); p.poly([(24, 17), (29.4, 17), (23, 28), (20, 28)], dark(RED)); p.rect(10, 28, 12, 1.8, dark(RED)); p.line([(20, 14), (30, 4)], WOOD, 1.2); p.line([(22.4, 14.6), (31.4, 6.6)], WOOD, 1.2)

@icon("dumpling")
def _(p, f, s, t):
    steam(p, 16, 8, f); p.oval(16, 25, 14.4, 4.4, "#b07a3c"); p.rect(1.6, 20, 28.8, 5, "#d9a468"); p.oval(16, 20, 14.4, 4.4, "#e8c08a")
    for x, y in ((9, 18), (23, 18), (16, 19.6)): p.ball(x, y, 5, 4.2, CREAM); p.line([(x - 1.6, y - 3), (x, y - 1.6), (x + 1.6, y - 3)], LIME_D, .8)

@icon("taco")
def _(p, f, s, t):
    d = -t * .5
    for x, c in ((6, GREEN), (10, RED), (14, LEAF), (18, GOLD), (22, GREEN), (26, RED)): p.ball(x, 15 + abs(x - 16) * .5 + d - 3, 3.4, 3.2, c)
    q = Pen(); q.ball(16, 27, 14.4, 14, "#f0b64a"); q.d.rectangle([0, 27 * K, 84 * K, 76 * K], fill=(0, 0, 0, 0)); p.im.alpha_composite(q.im)
    for x, y in ((9, 22), (15, 18.6), (21, 23), (24, 20)): p.oval(x, y, 1, .8, "#c9803c")

@icon("hotdog")
def _(p, f, s, t):
    d = s * .7; p.rrect(3, 15 + d, 26, 12, 6, "#c9803c"); p.rrect(1, 11 + d, 30, 9, 4.5, "#c8442e"); p.rrect(3, 12 + d, 24, 2, 1, "#f07a5a"); p.rrect(3, 18 + d, 26, 8, 4, "#e8b070")
    p.line([(5 + i * 3, 14.6 + d + (1.6 if (i + f) % 2 else -1)) for i in range(8)], GOLD, 1.6)

@icon("coffee")
def _(p, f, s, t):
    steam(p, 14, 9, f); p.oval(25, 19, 5, 4.6, WHITE); p.oval(25, 19, 2.8, 2.5, "#b7c2dc"); p.poly([(4, 12), (24, 12), (22, 27), (6, 27)], WHITE); p.poly([(20, 12), (24, 12), (22, 27), (18.6, 27)], "#c3cce2"); p.oval(14, 12, 10, 2.8, WHITE); p.oval(14, 12.2, 8.4, 2, "#6a4028"); p.oval(14, 28.4, 12, 2, "#8d9cc8")

@icon("bagel")
def _(p, f, s, t):
    p.ball(16, 17, 14, 11.6, "#cf8a44"); p.oval(16, 17, 4.4, 3.4, "#7a4a2a")
    for i in range(12): x, y = spin(0, 0, 1, i * .52 + .2); p.line([(16 + x * (8 + i % 3), 16.6 + y * (6.4 + i % 3)), (17 + x * (8 + i % 3), 16.2 + y * (6.4 + i % 3))], CREAM, 1.1)
    spark(p, (7, 23, 25, 9)[f], (9, 8, 22, 23)[f], 2.6)

@icon("cake")
def _(p, f, s, t):
    p.oval(16, 27, 14.6, 3, "#8d9cc8"); p.poly([(3, 17), (29, 13), (29, 23), (3, 26)], "#ffe9ae"); p.poly([(3, 17), (20, 9), (29, 13)], "#fff6dc"); p.poly([(3, 24), (29, 21), (29, 24), (3, 27)], "#c9803c")
    p.ball(20, 8 - t * .5, 3.8, 3.6, RED); p.line([(20, 5 - t * .5), (22, 2.4 - t * .5)], GREEN, 1.2); p.ball(20, 11.6, 4, 1.7, WHITE)

@icon("soda")
def _(p, f, s, t):
    p.rect(13, 3, 6, 5, GREY); p.line([(18, 4.4), (24, 5.4), (24, 8)], GREY, 1.7); p.rrect(9, 8, 14, 22, 3.4, "#57b6e6"); p.rect(10.6, 10, 2, 17, "#bfeaff"); p.rect(9, 17, 14, 6, CREAM); star(p, 16, 20, 2.6, RED)
    for i in range(3): p.oval(13 + i * 3, 29 - (f * 4 + i * 5) % 18, .9, .9, WHITE)
    if f % 2: p.line([(25, 9), (28, 13)], "#bfeaff", 1.5)

# ---------------------------------------------------------------- everything else
@icon("heart")
def _(p, f, s, t):
    r = (6, 7, 6.4, 6)[f]
    p.poly([(16 - r * 1.86, 13), (16 + r * 1.86, 13), (16, 15 + r * 2.1)], "#d93a4c"); p.ball(16 - r * .92, 11.4, r, r, "#e8485a"); p.ball(16 + r * .92, 11.4, r, r, "#e8485a"); p.rect(14.4, 9, 3.2, 11, WHITE); p.rect(10.5, 12.9, 11, 3.2, WHITE)

@icon("candle")
def _(p, f, s, t):
    p.oval(16, 28, 10, 2.6, "#d98f14"); p.tube(16, 27, 4.4, 12, CREAM, 1.5); p.line([(16, 15), (16, 12.4)], INK, 1); h = (4.4, 5, 4, 5.4)[f]; p.ball(16 + s * .6, 12.6 - h, 2.9, h, ORANGE); p.ball(16 + s * .8, 13 - h * .7, 1.5, h * .55, GOLD, .9)

@icon("lantern")
def _(p, f, s, t):
    a = s * 1.3; p.line([(16, 1), (16 + a * .3, 6)], INK, 1); p.ball(16 + a, 15, 11, 8.6, RED)
    for k in (-6, -2, 2, 6): p.curve((16 + a + k * .6, 7.4), (16 + a + k * .6, 22.6), 0, "#a8232c", .8)
    p.rect(11 + a, 5.6, 10, 2.2, GOLD); p.rect(11 + a, 22.4, 10, 2.2, GOLD)
    for k in (-2, 0, 2): p.line([(16 + a + k, 24.6), (16 + a * 1.6 + k, 30)], GOLD, 1)

@icon("rainbow")
def _(p, f, s, t):
    p.rect(3, 2, 1.8, 29, WOOD); p.oval(3.9, 2, 1.7, 1.7, GOLD)
    for i, c in enumerate((RED, ORANGE, GOLD, GREEN, BLUE, PURPLE)):
        q = [(5 + j * 1.3, 4 + i * 3 + math.sin(j * .5 - f * math.pi / 2) * 1.5 * min(1, j / 5)) for j in range(20)]; p.poly(q + [(x, y + 3.1) for x, y in reversed(q)], c)

@icon("xmas")
def _(p, f, s, t):
    p.rect(14.4, 26, 3.4, 4.6, WOOD)
    for y, w in ((27, 12), (20.6, 9.4), (14.4, 6.6)): p.poly([(16 - w, y), (16 + w, y), (16, y - 11)], GREEN); p.poly([(16 + w * .3, y), (16 + w, y), (16, y - 11)], dark(GREEN, .2))
    for i, (x, y) in enumerate(((9, 25), (15, 23), (22, 25), (12, 18.4), (19, 18), (16, 12))): p.oval(x, y, 1.3, 1.3, (RED, GOLD, "#7cc8f0", WHITE)[(i + f) % 4])
    star(p, 16, 4, 3.6, GOLD, s * .2)

@icon("coins")
def _(p, f, s, t):
    for x, n in ((9, 4), (22, 6)):
        for i in range(n): p.oval(x, 28 - i * 3, 7, 2.6, "#d98f14"); p.oval(x, 27 - i * 3, 7, 2.6, GOLD)
    y = (10, 6, 4, 6)[f]; w = (5, 3, 1, 3)[f]; p.oval(9, y, w, 5, "#d98f14"); p.oval(9, y, max(.5, w - 1.3), 3.7, GOLD)

@icon("fire")
def _(p, f, s, t):
    p.rrect(1, 13, 20, 12, 1.4, RED); p.poly([(21, 11), (28, 11), (31, 18), (31, 25), (21, 25)], RED); p.rect(23, 13, 4.6, 5, "#bfeaff"); p.rect(1, 19.6, 30, 1.6, WHITE); p.line([(2, 10), (19, 10)], CREAM, 1); p.line([(2, 7.4), (19, 7.4)], CREAM, 1)
    for x in range(3, 20, 4): p.line([(x, 7.4), (x, 10)], CREAM, 1)
    p.rect(23, 8.4, 3.6, 2.6, "#7cc8f0" if f % 2 else "#ff9a8a"); wheel(p, 8, 25.6, 3.5); wheel(p, 24, 25.6, 3.5)

ICONS = sorted(q.stem for q in OUT.glob("*.png")); print(len(ICONS), "icons")
if len(sys.argv) > 2:     # a sheet to look at
    sheet = Image.new("RGBA", (12 * 74, math.ceil(len(ICONS) / 6) * 76), "#fff6df")
    for i, n in enumerate(ICONS):
        im = Image.open(OUT / f"{n}.png")
        for j, f in enumerate((0, 1)): fr = im.crop((f * 34, 0, f * 34 + 34, 34)).resize((68, 68), Image.NEAREST); sheet.paste(fr, ((i % 6 * 2 + j) * 74 + 3, i // 6 * 76 + 4), fr)
    sheet.save(sys.argv[2])
