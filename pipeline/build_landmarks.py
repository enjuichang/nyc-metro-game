#!/usr/bin/env python3
"""Draws the little landmarks, bridges and events on the city map.

Usage: python3 pipeline/build_landmarks.py public/art/places     (needs Pillow)
Each one is drawn large, with light from the left, then shrunk to crisp pixels twice: <name>.png for close up and
<name>-s.png for the whole city. One art pixel is one CSS pixel. Where each one stands, and its name, is in
src/lib/landmarks.ts. Its w and h there come from the sizes this prints (also in <name>-s: s).
"""
import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
K = 8            # drawing scale
W, H = 84, 76    # drawing area in art pixels; the ground is at y = G and the middle at x = C
C, G = 42, 70
SMALL = 0.7
INK, WHITE = "#2b2450", "#ffffff"
LIME, LIME_D, BRICK, GOLD = "#eadfc8", "#b9a88c", "#c4694e", "#ffc93c"
RED, BLUE, GREEN, LEAF, GLASS, STEEL = "#e8503a", "#3f7fe0", "#2f9e62", "#5bb455", "#9ad8f5", "#aebbd6"
SIZES = {}


def rgb(c): return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) if isinstance(c, str) else c
def mix(a, b, t): return tuple(round(p + (q - p) * t) for p, q in zip(rgb(a), rgb(b)))
def dark(c, t=0.3): return tuple(max(0, min(255, round(v * (1 - t * k)))) for v, k in zip(rgb(c), (0.95, 1.3, 0.8)))   # shadows keep their color and lean violet, lights lean warm
def pale(c, t=0.35): return mix(c, "#fffbe6", t)


class Pen:
    def __init__(self):
        self.im = Image.new("RGBA", (W * K, H * K), (0, 0, 0, 0)); self.d = ImageDraw.Draw(self.im)

    def poly(self, pts, c): self.d.polygon([(x * K, y * K) for x, y in pts], fill=rgb(c))
    def rect(self, x, y, w, h, c): self.d.rectangle([x * K, y * K, (x + w) * K - 1, (y + h) * K - 1], fill=rgb(c))
    def rrect(self, x, y, w, h, r, c): self.d.rounded_rectangle([x * K, y * K, (x + w) * K - 1, (y + h) * K - 1], r * K, fill=rgb(c))
    def oval(self, x, y, rx, ry, c): self.d.ellipse([(x - rx) * K, (y - ry) * K, (x + rx) * K, (y + ry) * K], fill=rgb(c))

    def line(self, pts, c, w=1.0):
        q = [(x * K, y * K) for x, y in pts]; self.d.line(q, fill=rgb(c), width=max(1, round(w * K)), joint="curve")
        r = w * K / 2
        for x, y in (q[0], q[-1]): self.d.ellipse([x - r, y - r, x + r, y + r], fill=rgb(c))

    def curve(self, a, b, sag, c, w=1.0, n=24):
        """A parabola from a to b that hangs by sag (negative arches up)."""
        self.line([(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 4 * sag * t * (1 - t)) for t in (i / n for i in range(n + 1))], c, w)

    def ball(self, x, y, rx, ry, c, lit=0.5):
        for i in range(12):
            t = i / 11
            self.oval(x - rx * 0.3 * t, y - ry * 0.34 * t, rx * (1 - 0.72 * t), ry * (1 - 0.72 * t), mix(dark(c, 0.36), c, t / 0.45) if t < 0.45 else mix(c, pale(c, lit), (t - 0.45) / 0.55))

    def half(self, x, y, rx, ry, c, lit=0.5):
        """A dome standing on y."""
        t = Pen(); t.ball(x, y, rx, ry, c, lit); t.d.rectangle([0, y * K, W * K, H * K], fill=(0, 0, 0, 0)); self.im.alpha_composite(t.im)

    def tube(self, x, y, rx, h, c, ry=None, top=None):
        """An upright cylinder whose foot is centered on (x, y)."""
        ry = rx * 0.36 if ry is None else ry
        t = Pen(); t.oval(x, y, rx, ry, c); t.oval(x, y - h, rx, ry, c); t.rect(x - rx, y - h, 2 * rx, h, c)
        shade = Image.new("RGBA", t.im.size); sd = ImageDraw.Draw(shade)
        for i in range(round(2 * rx * K) + 2):
            u = i / (2 * rx * K); v = abs(u - 0.3) / 0.7
            sd.line([((x - rx) * K + i, 0), ((x - rx) * K + i, H * K)], fill=mix(pale(c, 0.4), dark(c, 0.4), min(1, v ** 1.2)) + (255,))
        self.im.paste(shade, (0, 0), t.im.getchannel("A")); self.oval(x, y - h, rx, ry, top or pale(c, 0.5))

    def block(self, x, y, a, b, h, c, win=None, du=2.6, dv=3.2, ww=1.3, wh=1.8, top=None, pad=1.2, foot=1.5):
        """A building seen from a corner. (x, y) is its near corner; a and b are how far its two sides run left and right."""
        L, R = (x - a, y - a / 2), (x + b, y - b / 2)
        self.poly([L, (x, y), (x, y - h), (L[0], L[1] - h)], pale(c, 0.25)); self.poly([(x, y), R, (R[0], R[1] - h), (x, y - h)], dark(c, 0.27))
        self.poly([(x, y - h), R[:1] + (R[1] - h,), (x + b - a, y - h - (a + b) / 2), (L[0], L[1] - h)], top or pale(c, 0.6))
        if win:
            for s, n, wc in ((-1, a, win), (1, b, dark(win, 0.3))):
                k = int((n - 2 * pad + du - ww) // du); off = (n - ((k - 1) * du + ww)) / 2
                for i in range(k):
                    u0 = off + i * du; v = h - 1.6 - wh
                    while v > foot:
                        p = lambda u, q: (x + s * u, y - u / 2 - q)
                        self.poly([p(u0, v), p(u0 + ww, v), p(u0 + ww, v + wh), p(u0, v + wh)], wc); v -= dv

    def gable(self, x, y, a, b, h, rise, c):
        """A pitched roof over a block, with its ridge along the right-hand side."""
        L, N, R, B = (x - a, y - a / 2 - h), (x, y - h), (x + b, y - b / 2 - h), (x + b - a, y - h - (a + b) / 2)
        r0 = ((L[0] + N[0]) / 2, (L[1] + N[1]) / 2 - rise); r1 = ((B[0] + R[0]) / 2, (B[1] + R[1]) / 2 - rise)
        self.poly([L, r0, r1, B], dark(c, 0.15)); self.poly([N, R, r1, r0], c); self.poly([L, N, r0], pale(c, 0.5)); self.line([r0, r1], pale(c, 0.4), 0.7)

    def tree(self, x, y, r=3.2, c=LEAF): self.line([(x, y), (x, y - r)], "#8a5d3b", 1.1); self.ball(x, y - r * 1.5, r, r, c)
    def lawn(self, x, y, rx, ry=None, c="#86cf68"): ry = ry or rx * 0.42; self.oval(x, y + 1, rx, ry, dark(c, 0.3)); self.oval(x, y, rx, ry, c)
    def sea(self, x, y, rx, ry=None):
        ry = ry or rx * 0.36; self.oval(x, y, rx, ry, "#4aa6de"); self.oval(x, y - 0.4, rx - 1, ry - 0.9, "#7cc8f0")
        for dx, dy, w in ((-0.6, 0.1, 4), (0.35, 0.45, 5), (0.3, -0.3, 3)): self.line([(x + dx * rx, y + dy * ry), (x + dx * rx + w, y + dy * ry)], "#d8f3ff", 0.7)


def shrink(im, scale):
    """Down to real pixels: hard edges, a few dozen colors, and a thin outline in a darker shade of what it borders."""
    box = im.getbbox(); m = K / scale
    x0, y0 = math.floor(box[0] / m), math.floor(box[1] / m); w, h = math.ceil(box[2] / m) - x0, math.ceil(box[3] / m) - y0
    pre = im.convert("RGBa").transform((w * 8, h * 8), Image.Transform.EXTENT, (x0 * m, y0 * m, (x0 + w) * m, (y0 + h) * m), Image.Resampling.BILINEAR)
    small = pre.resize((w, h), Image.Resampling.BOX).convert("RGBA")
    a = small.getchannel("A").point(lambda v: 255 if v >= 110 else 0)
    flat = ImageEnhance.Color(small.convert("RGB")).enhance(1.18).filter(ImageFilter.UnsharpMask(0.8, 70, 0)).quantize(40, dither=Image.Dither.NONE).convert("RGB")
    out = Image.new("RGBA", (w + 2, h + 2), (0, 0, 0, 0)); out.paste(flat, (1, 1), a)
    src = out.load(); edge = out.copy(); e = edge.load()
    for y in range(h + 2):
        for x in range(w + 2):
            if src[x, y][3]: continue
            near = [src[i, j][:3] for i, j in ((x, y - 1), (x - 1, y), (x + 1, y), (x, y + 1)) if 0 <= i < w + 2 and 0 <= j < h + 2 and src[i, j][3]]
            if near: e[x, y] = mix(tuple(sum(v) // len(near) for v in zip(*near)), INK, 0.66) + (255,)
    return edge.crop(edge.getbbox())


def sprite(name):
    def run(fn):
        p = Pen(); fn(p); big, small = shrink(p.im, 1), shrink(p.im, SMALL)
        big.save(OUT / f"{name}.png", optimize=True); small.save(OUT / f"{name}-s.png", optimize=True); SIZES[name] = [*big.size, *small.size]
    return run


WIN = "#6b78ad"
# ---------------------------------------------------------------- buildings
@sprite("liberty")
def _(p):
    V, D, L = "#6cc9ae", "#3f8f86", "#b4f0d8"
    p.lawn(C, G - 5, 15, 5); p.block(C, G - 2, 10, 10, 4, "#d9c6a4"); p.block(C, G - 5, 6.5, 6.5, 10, "#e6d6b6", "#a8926e", du=3, ww=1.4, wh=5, dv=9)
    y = G - 17
    p.poly([(C - 5.5, y), (C - 4, y - 20), (C + 4, y - 20), (C + 5.5, y), (C, y + 2.4)], V); p.poly([(C + 1, y + 2), (C + 1.4, y - 20), (C + 4, y - 20), (C + 5.5, y)], D)
    for x0, x1 in ((-3.6, -2.2), (-1.4, -0.6), (2.6, 2)): p.line([(C + x0, y), (C + x1, y - 13)], D if x0 < 0 else dark(D), 0.7)
    p.line([(C - 4.4, y - 2), (C - 3, y - 15)], L, 0.9); p.line([(C - 3.5, y - 17), (C + 4, y - 9)], L, 1.3)
    p.line([(C - 3, y - 19), (C - 6.5, y - 26), (C - 6.8, y - 31)], V, 2.6); p.line([(C - 4, y - 20), (C - 7.2, y - 26)], L, 0.8)   # arm and torch
    p.poly([(C - 9.3, y - 33), (C - 4.5, y - 33), (C - 5.8, y - 30.5), (C - 8, y - 30.5)], GOLD); p.ball(C - 6.9, y - 35.2, 1.9, 2.8, "#ffb02e", 0.8)
    p.poly([(C + 2.5, y - 17), (C + 6.5, y - 15), (C + 5.5, y - 8), (C + 2, y - 10)], pale(V)); p.line([(C + 3.6, y - 14.6), (C + 5, y - 13.8)], D, 0.6)
    for k in range(-3, 4): p.line([(C + k * 0.9, y - 26), (C + k * 2.2, y - 31.3 + abs(k) * 0.8)], V, 0.9)
    p.ball(C, y - 23.3, 3.2, 3.6, V, 0.75); p.rect(C - 3.4, y - 26.6, 6.8, 1.5, L); p.oval(C - 1.2, y - 23.2, 0.5, 0.6, INK); p.oval(C + 1.3, y - 23.2, 0.5, 0.6, INK)

@sprite("ferry")
def _(p):
    O = "#ff8c3a"; p.sea(C, G - 4, 27, 6)
    p.poly([(C - 24, G - 13), (C + 24, G - 13), (C + 20, G - 4.5), (C - 20, G - 4.5)], O); p.poly([(C - 22, G - 8), (C + 22, G - 8), (C + 20, G - 4.5), (C - 20, G - 4.5)], dark(O, 0.35)); p.rect(C - 24, G - 13.6, 48, 1.3, pale(O, 0.6))
    p.rrect(C - 20, G - 20, 40, 7, 1.5, O); p.rect(C - 19, G - 20.4, 38, 1.2, pale(O, 0.7)); p.rect(C - 18, G - 18, 36, 2.8, "#3b3c6e")
    for x in range(-17, 18, 4): p.rect(C + x, G - 18, 0.9, 2.8, O); p.rect(C + x - 1.9, G - 11.6, 2, 2, "#fff0c0")
    p.rrect(C - 13, G - 25, 26, 5, 1, WHITE); p.rect(C - 11, G - 23.5, 22, 2, GLASS); p.tube(C + 2, G - 25, 2.6, 6, O); p.rect(C - 0.6, G - 29, 5.2, 1.4, INK); p.rrect(C - 12, G - 28.5, 6, 3.6, 1, WHITE); p.rect(C - 11, G - 27.6, 4, 1.4, "#4a8fc8")

@sprite("empire-state")
def _(p):
    c = "#dfd3c4"; p.block(C, G, 12, 12, 9, c, WIN); p.block(C, G - 7.5, 9.5, 9.5, 11, c, WIN); p.block(C, G - 17, 7.5, 7.5, 26, c, WIN, dv=2.9)
    p.block(C, G - 42, 5.4, 5.4, 5, c, WIN); p.tube(C, G - 49, 2.5, 5, STEEL); p.tube(C, G - 53.5, 1.6, 3, GLASS); p.line([(C, G - 56), (C, G - 66)], "#8b96bd", 1); p.ball(C, G - 66.3, 1, 1, RED)
    p.rect(C - 1.2, G - 4.4, 2.4, 4, GOLD)

@sprite("chrysler")
def _(p):
    c = "#e9e4e2"; p.block(C, G, 10.5, 10.5, 10, c, WIN); p.block(C, G - 9, 7.2, 7.2, 28, c, WIN, dv=3)
    y = G - 36
    for r, h, t in ((6.6, 7, 0), (5.1, 7.5, 4), (3.6, 7.5, 8), (2.1, 7, 12)):
        p.half(C, y - t - 1, r, h, "#b9c8e4", 0.8)
        for k in range(-2, 3):
            if abs(k) * 2.2 < r: p.poly([(C + k * 2.1 - 0.7, y - t - 1.6), (C + k * 2.1 + 0.7, y - t - 1.6), (C + k * 2.1, y - t - 3.4)], "#ffe27a")
    p.poly([(C - 1, y - 18), (C + 1, y - 18), (C, y - 30)], "#dbe6f7")
    for s in (-1, 1): p.line([(C + s * 7, y - 2), (C + s * 9, y - 3.2)], STEEL, 1.1)

@sprite("one-wtc")
def _(p):
    p.block(C, G, 9, 9, 7, "#c8d6ea", "#a4b6d6", dv=2, wh=1); y = G - 6; t = 45
    p.poly([(C - 9, y - 4.5), (C, y), (C - 5.5, y - t)], "#8fd3f6"); p.poly([(C, y), (C + 9, y - 4.5), (C + 5.5, y - t)], "#3d78bd"); p.poly([(C, y), (C - 5.5, y - t), (C + 5.5, y - t)], "#5fa9e0"); p.poly([(C - 9, y - 4.5), (C - 5.5, y - t), (C - 6.5, y - t)], "#c9efff")
    p.poly([(C - 1.5, y - 12), (C - 3.8, y - 34), (C - 2.6, y - 34), (C + 0.4, y - 12)], "#b9e8fd")
    for q in range(6, 44, 4): p.line([(C - 9 + 3.4 * q / t, y - 4.4 - q * 0.9), (C, y - q * 0.99), (C + 9 - 3.4 * q / t, y - 4.4 - q * 0.9)], "#4d8fca", 0.3)
    p.poly([(C - 5.5, y - t), (C, y - t + 2), (C + 5.5, y - t), (C, y - t - 2)], "#e6f5ff"); p.tube(C, y - t, 2, 1.6, STEEL); p.line([(C, y - t - 1), (C, y - t - 14)], "#93a2c6", 1); p.ball(C, y - t - 14, 0.9, 0.9, WHITE)

@sprite("flatiron")
def _(p):
    c = "#e2c9a2"; x = C - 8; p.poly([(x - 4, G - 2), (x, G), (x, G - 36), (x - 4, G - 38)], pale(c, 0.5)); p.poly([(x, G), (x + 24, G - 9), (x + 24, G - 45), (x, G - 36)], dark(c, 0.13)); p.poly([(x - 4, G - 38), (x, G - 36), (x + 24, G - 45), (x + 20, G - 46.5)], pale(c, 0.6))
    for j in range(8):
        for i in range(8): u = 2 + i * 2.8; p.poly([(x + u, G - u * 0.375 - 8 - j * 3.3), (x + u + 1.4, G - u * 0.375 - 8.5 - j * 3.3), (x + u + 1.4, G - u * 0.375 - 10.4 - j * 3.3), (x + u, G - u * 0.375 - 9.9 - j * 3.3)], "#7a6688")
        p.rect(x - 2.6, G - 11 - j * 3.3, 1.3, 1.8, "#9a86a0")
    for q in (5.5, 33.5): p.line([(x - 4, G - q - 2), (x, G - q), (x + 24, G - q - 9)], pale(c, 0.75), 1)
    p.line([(x - 4.6, G - 38.2), (x, G - 36), (x + 24.5, G - 45.2)], "#b08a63", 1.3)
    for i in range(5): u = 2.5 + i * 4.4; p.poly([(x + u, G - u * 0.375), (x + u + 2.8, G - u * 0.375 - 1), (x + u + 2.8, G - u * 0.375 - 4.2), (x + u, G - u * 0.375 - 3.2)], "#3f6f6a")
    p.tree(x - 8, G, 2.6)

@sprite("guggenheim")
def _(p):
    c = "#f6f2ec"; p.block(C - 2, G, 18, 20, 5, c); p.block(C - 12, G - 7, 8, 9, 10, c, "#b9b4cc", dv=4, wh=1.2, ww=3, du=4)
    for i, r in enumerate((9.5, 10.7, 11.9, 13.2)):
        y = G - 7.5 - i * 5; p.tube(C + 7, y, r, 3.9, c, top="#8f8bab" if i < 3 else "#fffdf6"); 
        if i < 3: p.oval(C + 7, y - 3.9, r - 0.4, r * 0.34, "#6d6990")
    p.oval(C + 7, G - 26.6, 8.5, 2.9, GLASS); p.oval(C + 7, G - 26.9, 5, 1.6, "#d5f1ff"); p.rect(C - 0.5, G - 5, 5, 4.6, "#4a4674"); p.tree(C - 20, G - 1, 2.8)

@sprite("grand-central")
def _(p):
    c = LIME; x = C - 25; p.rect(x, G - 21, 50, 21, c); p.rect(x + 38, G - 21, 12, 21, dark(c, 0.1)); p.rect(x - 1, G - 23, 52, 2.6, pale(c, 0.6)); p.rect(x, G - 20.4, 50, 1, LIME_D); p.poly([(x + 1, G - 23), (x + 5, G - 27), (x + 45, G - 27), (x + 49, G - 23)], "#6fb49b"); p.rect(x + 5, G - 27.4, 40, 1, "#a6e0c8")
    for i in range(3):
        ax = C - 16 + i * 16; p.oval(ax, G - 12.5, 4.8, 5, "#4f7fae"); p.rect(ax - 4.8, G - 12.5, 9.6, 9.5, "#4f7fae"); p.oval(ax - 1, G - 13, 2.8, 3.6, "#9fd4f2")
        for k in (-1.7, 1.7): p.rect(ax + k - 0.3, G - 17, 0.7, 14, c)
        p.rect(ax - 4.8, G - 9, 9.6, 0.7, c)
    for ax in (-24, -8.9, 7.1, 22.2): p.rect(C + ax, G - 20, 1.9, 17, WHITE); p.rect(C + ax + 1.9, G - 20, 0.8, 17, LIME_D)
    p.rect(x - 1, G - 3, 52, 3, LIME_D); p.ball(C, G - 27, 5.2, 4.8, "#e8dcc0"); p.oval(C, G - 27, 3.5, 3.5, WHITE); p.line([(C, G - 27), (C, G - 29.4)], INK, 0.7); p.line([(C, G - 27), (C + 1.8, G - 26.4)], INK, 0.7)
    for s in (-1, 1): p.ball(C + s * 6.5, G - 26, 2.3, 2.8, "#e0cfa8")
    p.ball(C, G - 33.4, 1.9, 2.6, "#e0cfa8")

@sprite("met-museum")
def _(p):
    c = "#eee2cb"; p.rect(C - 29, G - 17, 58, 14, c); p.rect(C - 30, G - 19, 60, 2.4, pale(c, 0.7)); p.rect(C - 15, G - 23, 30, 20, c); p.rect(C - 16, G - 25, 32, 2.6, WHITE); p.rect(C - 15, G - 22.3, 30, 0.9, LIME_D)
    for ax in (-9.3, 0, 9.3): p.oval(C + ax, G - 14.5, 3.1, 3.6, "#6a5c8c"); p.rect(C + ax - 3.1, G - 14.5, 6.2, 9.5, "#6a5c8c"); p.rect(C + ax - 1.1, G - 12, 2.2, 7, "#ffd98a")
    for ax in (-14.6, -5.3, 4, 13.2): p.rect(C + ax - 0.6, G - 21, 1.3, 16, WHITE); p.rect(C + ax + 0.9, G - 21, 1, 16, LIME_D); 
    for ax in (-26, -20.5, 18, 23.5): p.rect(C + ax, G - 14, 2.8, 7, "#8f84ac")
    p.rect(C - 7.2, G - 20, 3.4, 12, RED); p.rect(C + 3.6, G - 20, 3.4, 12, BLUE)
    for i in range(4): p.rect(C - 15 - i * 1.6, G - 4.6 + i * 1.25, 30 + i * 3.2, 1.3, (pale(c, 0.8), LIME_D)[i % 2])
    p.tree(C - 26, G, 2.9); p.tree(C + 26, G, 2.9)

@sprite("gracie-mansion")
def _(p):
    Y = "#ffe08a"; p.lawn(C, G - 6, 31, 8); x = C - 2
    p.block(x, G - 4, 17, 21, 17, Y); p.poly([(x - 19, G - 29.5), (x, G - 20), (x + 23.5, G - 31.6), (x + 4.5, G - 41)], "#5d6694"); p.poly([(x - 19, G - 29.5), (x, G - 20), (x + 3, G - 31), (x - 2.5, G - 33.8)], "#8a94c2"); p.poly([(x, G - 20), (x + 23.5, G - 31.6), (x + 8, G - 34.5), (x + 3, G - 31)], "#66709f"); p.line([(x - 19, G - 29.3), (x, G - 19.8), (x + 23.5, G - 31.4)], WHITE, 1.3)
    for bx, by in ((-5, -33), (11, -33)): p.block(x + bx, G + by + 1, 1.9, 1.9, 6, BRICK)
    for j in (8.7, 16):
        for u in (2.6, 7.4, 12.2): a = lambda q, v: (x - q, G - 4 - q / 2 - v); p.poly([a(u - 0.9, j - 4), a(u + 2.9, j - 4), a(u + 2.9, j), a(u - 0.9, j)], "#2f7a58"); p.poly([a(u, j - 4), a(u + 2, j - 4), a(u + 2, j), a(u, j)], "#c5ecff")
    for u in (3, 7.8, 12.6, 17.2): b = lambda q, v: (x + q, G - 4 - q / 2 - v); p.poly([b(u - 0.8, 12), b(u + 2.6, 12), b(u + 2.6, 16), b(u - 0.8, 16)], "#245f4c"); p.poly([b(u, 12), b(u + 1.8, 12), b(u + 1.8, 16), b(u, 16)], "#9fcfe8")
    b = lambda q, v, o=4: (x + q + o, G - 4 - q / 2 - v + o / 2)   # porch along the front
    p.poly([b(-1, 0), b(21, 0), b(21, 1.3), b(-1, 1.3)], WHITE); p.poly([b(0, 1.3), b(20.5, 1.3), b(20.5, 9), b(0, 9)], dark(Y, 0.35)); p.poly([b(8.6, 1.3), b(12, 1.3), b(12, 7.6), b(8.6, 7.6)], "#2f7a58")
    for u in (0, 4, 8, 12.4, 16.4, 20): p.line([b(u, 1), b(u, 9)], WHITE, 1)
    p.poly([b(-1.4, 8.8), b(21.6, 8.8), (x + 21, G - 24.5), (x, G - 14.5)], "#eef1ff"); p.line([b(-1.4, 8.8), b(21.6, 8.8)], WHITE, 1.2)
    p.tree(x - 22, G - 4, 4); p.tree(x - 15, G - 1, 2.6, "#7cc95e"); p.tree(x + 28, G - 8, 3.6)
    for fx in (-9, -5, -1): p.ball(x + fx, G - 0.6, 1, 1, "#ff6fa0")

@sprite("united-nations")
def _(p):
    p.block(C + 10, G - 6, 5.5, 15, 42, "#a9c7dc", "#6fb6e2", du=1.9, ww=1.4, dv=2.5, wh=1.7); p.block(C + 2, G - 1, 21, 9, 6, "#f4f1ec", "#b3bdd6", dv=9, wh=2.4)
    p.poly([(C - 20, G - 18), (C - 3, G - 10), (C + 9, G - 14), (C - 7, G - 21)], "#fffdf8"); p.half(C - 6, G - 15, 5, 4.4, "#cfd8e8", 0.8)
    for i, c in enumerate((RED, GOLD, GREEN, BLUE, "#ff8ac0", WHITE)): x, y = C - 21 + i * 4.6, G - 5 + i * 1.3; p.line([(x, y), (x, y - 8)], WHITE, 0.7); p.rect(x + 0.3, y - 8.2, 3, 2.2, c)

@sprite("apollo")
def _(p):
    p.rect(C - 15, G - 31, 30, 31, "#d98f62"); p.rect(C + 8, G - 31, 7, 31, "#c67c57"); p.rect(C - 16, G - 33.5, 32, 3, "#f5e2b8"); p.rect(C - 15, G - 30.6, 30, 0.9, "#9c5b48")
    for x in (-12, 8): 
        for y in (-27, -19): p.rrect(C + x, G + y, 4, 5.4, 1, "#fff0c0"); p.rect(C + x + 0.7, G + y + 0.9, 2.6, 3.8, "#6f9fd0")
    p.rrect(C - 5.5, G - 42, 11, 31, 1.4, "#c92f3c"); p.rrect(C - 4.4, G - 41, 8.8, 29, 1, RED)
    f = ImageFont.load_default(5.6 * K)
    for i, ch in enumerate("APOLLO"): p.d.text((C * K, (G - 37.9 + i * 4.5) * K), ch, font=f, fill="#fff3b0", anchor="mm", stroke_width=3, stroke_fill="#fff3b0")
    p.poly([(C - 17, G - 12), (C + 17, G - 12), (C + 18.5, G - 7), (C - 18.5, G - 7)], "#fff6d8"); p.rect(C - 18.5, G - 7.4, 37, 1.6, GOLD); p.rect(C - 17, G - 12.6, 34, 1.3, GOLD)
    for i in range(3): p.line([(C - 13 + i * 9.6, G - 9.6), (C - 6.5 + i * 9.6, G - 9.6)], "#7a4a7a", 1)
    p.rect(C - 12, G - 5.8, 24, 5.8, "#4a3566"); p.rect(C - 10, G - 5, 5, 5, GOLD); p.rect(C - 2.5, G - 5, 5, 5, "#ffe08a"); p.rect(C + 5, G - 5, 5, 5, GOLD)

@sprite("cloisters")
def _(p):
    c = "#dccaa8"; p.lawn(C, G - 6, 27, 7.5); p.block(C + 3, G - 3, 12, 20, 10, c); p.gable(C + 3, G - 3, 12, 20, 10, 6, "#d2694a")
    for i in range(4): u = 3 + i * 4.3; x, y = C + 3 + u, G - 4.4 - u / 2; p.oval(x + 1.2, y - 4.4, 1.4, 1.8, "#5b4a78"); p.rect(x - 0.2, y - 4.4, 2.8, 4, "#5b4a78")
    p.block(C - 8, G - 7, 6.5, 6.5, 29, c, "#5b4a78", du=3, dv=8.5, wh=4); 
    q = G - 36; p.poly([(C - 15.4, q - 3.2), (C - 8, q + 0.6), (C - 8, q - 9.5)], "#e88a68"); p.poly([(C - 8, q + 0.6), (C - 0.6, q - 3.2), (C - 8, q - 9.5)], "#b04e42")
    p.tree(C - 20, G - 4, 4); p.tree(C + 22, G - 5, 3.2, "#7cc95e"); p.tree(C - 13, G, 2.6, "#7cc95e")

@sprite("brooklyn-museum")
def _(p):
    c = "#ecdfc6"; p.rect(C - 28, G - 19, 56, 14, c); p.rect(C - 29, G - 21, 58, 2.4, pale(c, 0.7)); p.half(C, G - 27, 8, 6.5, "#d8c49c"); p.rect(C - 13, G - 24, 26, 19, pale(c, 0.3)); p.poly([(C - 15, G - 23), (C, G - 30), (C + 15, G - 23)], WHITE); p.poly([(C - 11.5, G - 23.6), (C, G - 28.8), (C + 11.5, G - 23.6)], "#cdb68e")
    for i in range(6): p.rect(C - 12 + i * 4.4, G - 22, 2, 16, WHITE); p.rect(C - 10 + i * 4.4, G - 22, 0.9, 16, "#a8946f")
    for x in (-25, -20, 16.5, 21.5): p.rect(C + x, G - 16, 3.2, 8, "#8f84ac")
    p.half(C, G, 22, 7.5, GLASS, 0.8)
    for k in range(-3, 4): p.line([(C + k * 3, G - 7.3 + abs(k) * 0.3), (C + k * 6.6, G - 0.5)], "#5f9fc8", 0.6)
    p.tree(C - 26, G, 2.8); p.tree(C + 26, G, 2.8)


# ---------------------------------------------------------------- stadiums, rides, parks
def bowl(p, wall, seats, rx=29, ry=12.5, h=8):
    y = G - ry; p.oval(C, y, rx, ry, dark(wall, 0.3)); p.rect(C - rx, y - h, 2 * rx, h, wall)
    for i in range(int(rx * 2)): u = i - rx; p.line([(C + u, y - h), (C + u, y + ry * math.sqrt(max(0, 1 - (u / rx) ** 2)) - 0.6)], mix(pale(wall, 0.3), dark(wall, 0.35), i / rx / 2), 1.1)
    for k in range(-5, 6): u = k * rx / 5.8; e = y + ry * math.sqrt(1 - (u / rx) ** 2); p.rrect(C + u - 1.3, e - 6.4, 2.6, 4.4, 1.2, dark(wall, 0.55))
    p.oval(C, y - h, rx, ry, pale(wall, 0.7)); p.oval(C, y - h + 0.3, rx - 1.8, ry - 1.1, seats); p.oval(C, y - h + 1, rx - 5, ry - 2.8, pale(seats, 0.25)); p.oval(C, y - h + 1.6, rx - 8, ry - 4.4, "#5fbf5a")
    f = y - h + 1.6; p.poly([(C, f + 7), (C - 9, f + 1.4), (C, f - 3.6), (C + 9, f + 1.4)], "#dfa468"); p.poly([(C, f + 4), (C - 5, f + 1.2), (C, f - 1.5), (C + 5, f + 1.2)], "#7fd46a"); p.oval(C, f + 1.2, 1, 0.7, "#dfa468")
    for q in ((0, 5.6), (-7, 1.4), (7, 1.4), (0, -2.6)): p.rect(C + q[0] - 0.5, f + q[1] - 0.5, 1.1, 1, WHITE)

def lights(p, x, y):
    p.line([(x, y), (x, y - 13)], "#9aa6c8", 1); p.rrect(x - 3, y - 17, 6, 4, 0.6, "#5b648f"); [p.rect(x - 2.3 + i * 1.7, y - 16.3 + j * 1.5, 1.1, 1, "#fff6b0") for i in range(3) for j in range(2)]

@sprite("yankee-stadium")
def _(p): lights(p, C - 20, G - 26); lights(p, C + 20, G - 26); bowl(p, "#e9ddc6", "#35509e"); [p.half(C + x, G - 33 + abs(x) * 0.12, 1.9, 2.6, WHITE) for x in range(-12, 13, 4)]

@sprite("citi-field")
def _(p): lights(p, C - 20, G - 26); lights(p, C + 20, G - 26); bowl(p, "#c4694e", "#2f6a58"); p.ball(C + 9, G - 31.6, 3, 2.9, RED); p.line([(C + 9, G - 34.4), (C + 10, G - 36)], "#6b4a2b", 0.8); p.oval(C + 11, G - 35.4, 1.3, 0.7, GREEN)

@sprite("unisphere")
def _(p):
    p.sea(C, G - 5, 21, 6.5); p.poly([(C - 2.5, G - 16), (C + 2.5, G - 16), (C + 5.5, G - 5), (C - 5.5, G - 5)], "#8d9ac0"); p.poly([(C + 0.5, G - 16), (C + 2.5, G - 16), (C + 5.5, G - 5), (C + 1, G - 5)], "#6a76a3")
    y = G - 32; p.ball(C, y, 17.5, 17.5, "#a9d8f2", 0.8)
    for r in (0.35, 0.72): p.d.ellipse([(C - 17.5 * r) * K, (y - 17.5) * K, (C + 17.5 * r) * K, (y + 17.5) * K], outline=rgb("#6b7fb2"), width=5)
    for dy in (-9.5, 0, 9.5): r = math.sqrt(17.5 ** 2 - dy ** 2); p.curve((C - r, y + dy), (C + r, y + dy), 1.3, "#6b7fb2", 0.6)
    L, LD = "#dfe8f5", "#4f6296"
    for shape in ([(-11, -11), (-3, -13.5), (0, -9), (-4, -4), (-6, -1), (-10, -5)], [(-5, 1), (1, 3), (0, 8), (-3, 13), (-5, 7)], [(5, -12), (12, -9), (14, -2), (9, 1), (6, -4)], [(8, 3), (13, 3), (11, 9), (8, 8)]): p.poly([(C + a + 0.8, y + b + 0.8) for a, b in shape], LD); p.poly([(C + a, y + b) for a, b in shape], L)
    p.d.arc([(C - 21) * K, (y - 9) * K, (C + 21) * K, (y + 9) * K], 8, 172, fill=rgb(GOLD), width=8)
    for x in (-15, -9, 9, 15): p.curve((C + x - 1.5, G - 5), (C + x + 1.5, G - 5), -5, "#e9faff", 0.9)

@sprite("wonder-wheel")
def _(p):
    y = G - 32; cs = (RED, BLUE, GOLD, "#ff7eb0", "#35b58a", "#9a6be0")
    for s in (-1, 1): p.line([(C + s * 1, y), (C + s * 13, G - 2)], "#dfe6f5", 1.9); p.line([(C + s * 2, y + 2), (C + s * 13.6, G - 2)], "#97a4c9", 0.8)
    p.line([(C - 8, G - 12), (C + 8, G - 12)], "#c3cde4", 1)
    for r, w in ((22.5, 10), (17, 6)): p.d.ellipse([(C - r) * K, (y - r) * K, (C + r) * K, (y + r) * K], outline=rgb("#35a37e"), width=w)
    for i in range(12): a = i * math.pi / 6; p.line([(C, y), (C + 22 * math.cos(a), y + 22 * math.sin(a))], "#57bd98", 0.6)
    for i in range(12):
        a = i * math.pi / 6 + math.pi / 12; r = 22.4 if i % 2 else 17; x, q = C + r * math.cos(a), y + r * math.sin(a); c = cs[i % 6]
        p.rrect(x - 2.8, q - 2.2, 5.6, 5.2, 1.6, c); p.rect(x - 2, q - 0.9, 4, 1.7, "#fff7d8"); p.rrect(x - 2.8, q - 2.8, 5.6, 1.5, 0.7, pale(c, 0.6))
    p.ball(C, y, 3.6, 3.6, GOLD, 0.8); p.rrect(C - 16, G - 4, 32, 4, 1, "#b57a4a"); p.rect(C - 16, G - 4, 32, 1.2, "#e0aa70")

@sprite("dinosaur")
def _(p):
    B, S = "#fff4da", "#c9b48d"; p.rrect(C - 22, G - 3.5, 44, 3.5, 1, "#8a5d3b"); p.rect(C - 22, G - 3.5, 44, 1, "#c08a58")
    p.curve((C - 27, G - 25), (C - 5, G - 22), 4, B, 2.2); [p.line([(C - 24 + i * 3, G - 24 + i * 0.7), (C - 24 + i * 3, G - 21 + i * 0.5)], S, 0.8) for i in range(6)]
    p.line([(C - 5, G - 22), (C + 5, G - 27), (C + 10, G - 36)], B, 3)
    for i in range(5): p.curve((C - 4 + i * 2.5, G - 23 - i), (C - 2 + i * 2.3, G - 13.5 - i * 0.8), 1.5, B if i % 2 == 0 else "#efdcb4", 1.2)
    p.oval(C - 6, G - 20, 3.4, 3.4, B); p.oval(C - 6, G - 20, 1.3, 1.3, S)
    for x, c in ((-9, S), (-3, B)): p.line([(x + C + 2, G - 19), (C + x + 5, G - 12), (C + x + 1, G - 8), (C + x + 1.5, G - 4.5), (C + x + 5, G - 4.3)], c, 2)
    p.line([(C + 6, G - 21), (C + 10, G - 18.5), (C + 9.5, G - 16.5)], B, 1.1)
    p.rrect(C + 5, G - 46, 20, 9, 3.4, B); p.poly([(C + 8, G - 36.5), (C + 23, G - 36), (C + 21, G - 32.5), (C + 10, G - 33.5)], "#efdcb4"); p.oval(C + 11.5, G - 42, 2.1, 2.1, INK); p.oval(C + 10.9, G - 42.8, 0.7, 0.7, WHITE); p.oval(C + 21.5, G - 43, 0.8, 0.7, S)
    for i in range(6): x = C + 12 + i * 2; p.poly([(x, G - 37.3), (x + 1.5, G - 37.3), (x + 0.75, G - 34.8)], WHITE)

@sprite("bronx-zoo")
def _(p):
    Y, B = "#ffcb58", "#b8703a"; p.lawn(C, G - 3.5, 15, 4.5)
    for x, c in ((-4, dark(Y, 0.2)), (6, dark(Y, 0.2)), (-7, Y), (3, Y)): p.rrect(C + x, G - 17, 3, 14, 1, c); p.rect(C + x, G - 5, 3, 2, B)
    p.ball(C - 0.5, G - 21, 9, 6.5, Y); p.poly([(C - 8, G - 22), (C - 1.5, G - 25), (C - 1.6, G - 48), (C - 6.6, G - 48)], Y); p.line([(C - 7, G - 24), (C - 6.2, G - 46)], pale(Y, 0.6), 1)
    for a in (-5.6, -1.6): p.line([(C + a, G - 53), (C + a - 0.4, G - 58)], B, 1.1); p.ball(C + a - 0.4, G - 58.4, 1.4, 1.4, B)
    p.oval(C + 2, G - 54, 2.6, 1.5, dark(Y, 0.15)); p.ball(C - 4.5, G - 50.5, 5.6, 5, Y, 0.6); p.ball(C - 9, G - 48.3, 4, 3.2, "#ffe7b5", 0.7); p.oval(C - 5.4, G - 51.4, 1.1, 1.4, INK); p.oval(C - 5.8, G - 52, 0.4, 0.5, WHITE); p.oval(C - 10.8, G - 48.6, 0.5, 0.5, B); p.curve((C - 10.5, G - 46.8), (C - 7.4, G - 46.8), 0.6, B, 0.5); p.oval(C - 3.2, G - 48.4, 1.2, 0.8, "#ffa08a")
    for x, y, r in ((-4.4, -43, 1.3), (-2.6, -39, 1.2), (-5.2, -36, 1.4), (-3, -32, 1.4), (-5.6, -28, 1.5), (-2, -24, 1.7), (3, -25, 1.6), (6, -21, 1.5), (1, -20, 1.5), (-5, -20, 1.5), (3.5, -16.6, 1.1)): p.oval(C + x, G + y, r, r * 1.1, B)
    p.curve((C + 8, G - 23), (C + 10.5, G - 15), -1, B, 0.9); p.ball(C + 10.7, G - 14, 1.3, 1.8, "#8a4f2b")

@sprite("botanical-garden")
def _(p):
    g, f = "#bfeaf5", "#7fa9c6"; p.lawn(C, G - 3, 33, 5)
    for s in (-1, 1): p.half(C + s * 23, G - 4, 7.5, 13, g, 0.8); p.rect(C + min(s * 23, s * 8), G - 13, 15, 9, g); p.rect(C + min(s * 23, s * 8), G - 14, 15, 1.2, WHITE)
    p.half(C, G - 13, 12.5, 17, g, 0.85); p.rect(C - 12.5, G - 14, 25, 10.5, g); p.rect(C + 7, G - 14, 5.5, 10.5, "#9fd2e6")
    for x in (-4.5, 0, 5): p.ball(C + x, G - 12 - (x == 0) * 4, 3.4, 4.6, "#74c26a")
    for k in range(-3, 4): p.line([(C + k * 1.5, G - 29.6 + abs(k) * 0.5), (C + k * 4.1, G - 14), (C + k * 4.1, G - 4)], f, 0.6)
    for k in (-27, -23, -19, -15, 15, 19, 23, 27): p.line([(C + k, G - 15), (C + k, G - 4)], f, 0.6)
    for y in (-14, -21): p.line([(C - 12 + (y < -15) * 2, G + y), (C + 12 - (y < -15) * 2, G + y)], WHITE, 0.9)
    p.tube(C, G - 29.5, 2.6, 3, WHITE); p.half(C, G - 32.5, 2.6, 2.6, g); p.rect(C - 2.5, G - 10, 5, 6.6, WHITE); p.rect(C - 1.6, G - 9, 3.2, 5.6, "#5a8fb4")
    for i, x in enumerate(range(-28, 29, 4)): abs(x) > 3 and p.ball(C + x, G - 1.5 - (i % 2), 1.3, 1.3, ("#ff6fa0", GOLD, "#b07be8")[i % 3])

@sprite("charging-bull")
def _(p):
    B = "#c9853a"; p.oval(C, G - 2, 24, 3, "#a9a2b8")
    for x, y, c in ((-9, -2.5, dark(B, 0.35)), (14, -2.5, dark(B, 0.35)), (-4, -1.5, B), (18, -1.5, B)): p.line([(C + x, G - 13), (C + x - 1.5, G - 7), (C + x + 0.5, G + y)], c, 3.2); p.rrect(C + x - 1.8, G + y - 1.4, 4, 2.4, 0.8, "#6b4325")
    p.curve((C + 20, G - 21), (C + 24, G - 31), -3, B, 1.5); p.ball(C + 24.3, G - 31.5, 2, 2, dark(B, 0.4))
    p.ball(C + 12, G - 17, 11, 8.5, B, 0.6); p.ball(C - 1, G - 19, 13, 10.5, B, 0.65); p.ball(C - 14, G - 14.5, 7.6, 7, B, 0.55); p.ball(C - 18.5, G - 10.8, 4.4, 3.8, "#e0aa68", 0.5)
    for s, x in ((-1, -18.5), (1, -9)): p.curve((C + x, G - 20), (C + x + s * 3.5, G - 28), 1.6 * s, "#fff4d8", 1.9)
    p.oval(C - 7, G - 18, 2.4, 1.4, dark(B, 0.25)); p.oval(C - 16.4, G - 15.6, 1, 1.2, INK); p.oval(C - 16.7, G - 16.1, 0.4, 0.4, WHITE); p.oval(C - 20.6, G - 11, 0.7, 0.7, "#5a3520"); p.oval(C - 17.8, G - 10.4, 0.7, 0.7, "#5a3520")
    p.curve((C - 4, G - 27), (C + 9, G - 24), -1.5, pale(B, 0.75), 1)

@sprite("intrepid")
def _(p):
    p.sea(C, G - 3.5, 36, 5.5); p.poly([(C - 33, G - 15), (C + 32, G - 15), (C + 26, G - 3.5), (C - 27, G - 3.5)], "#8e9abd"); p.poly([(C - 29, G - 7.5), (C + 28, G - 7.5), (C + 26, G - 3.5), (C - 27, G - 3.5)], "#a34a54"); p.poly([(C - 33, G - 15), (C - 27, G - 18.5), (C + 36, G - 18.5), (C + 32, G - 15)], "#c9d2e6"); p.line([(C - 27, G - 16.8), (C + 31, G - 16.8)], WHITE, 0.6)
    for x in range(-24, 26, 6): p.rect(C + x, G - 12.6, 2.6, 1.6, "#5a658f")
    p.rect(C + 6, G - 25, 14, 7.5, "#aab6d3"); p.rect(C + 15, G - 25, 5, 7.5, "#8a96ba"); p.rect(C + 8, G - 30, 9, 5, "#bcc7df"); p.rect(C + 9, G - 28.6, 7, 1.6, "#3b4677"); p.line([(C + 12, G - 30), (C + 12, G - 38)], "#7482aa", 1); p.line([(C + 9, G - 35), (C + 15, G - 35)], "#7482aa", 0.8); p.rect(C + 12, G - 38.4, 4.4, 2.6, RED)
    for x, c in ((-24, BLUE), (-12, GOLD), (26, "#e8eefa")): p.line([(C + x - 4, G - 19.5), (C + x + 4, G - 19.5)], c, 1.9); p.poly([(C + x - 4.5, G - 20), (C + x - 5, G - 23), (C + x - 2.4, G - 20)], dark(c, 0.2)); p.poly([(C + x - 1, G - 19.4), (C + x + 2, G - 19.4), (C + x - 1.5, G - 16.8)], dark(c, 0.3))

@sprite("lighthouse")
def _(p):
    p.ball(C - 7, G - 2.5, 5, 3.6, "#a9a2b8"); p.ball(C + 7, G - 2.6, 5.5, 3.8, "#9a93ac"); p.ball(C, G - 2.5, 8, 4, "#b9b2c6")
    for i in range(30): t = i / 30; p.tube(C, G - 4 - i, 6 - 2.2 * t, 1.5, "#e84a3a", top="#e84a3a")
    p.rect(C - 1.4, G - 10, 2.8, 5, "#5a2438"); p.rect(C - 1.1, G - 21, 2, 2.6, "#fff2c0"); p.rect(C - 0.6, G - 29, 1.7, 2.2, "#fff2c0")
    p.tube(C, G - 33.5, 5.4, 1.5, WHITE); p.tube(C, G - 35.6, 3.2, 5, "#fff0a0"); [p.line([(C + k, G - 36), (C + k, G - 40)], INK, 0.5) for k in (-1.7, 1.4)]; p.poly([(C - 4.6, G - 40), (C + 4.6, G - 40), (C, G - 46)], "#e84a3a"); p.poly([(C + 1, G - 40), (C + 4.6, G - 40), (C, G - 46)], "#a82b40"); p.ball(C, G - 46.5, 1.1, 1.1, GOLD)

@sprite("tram")
def _(p):
    p.line([(C - 26, G - 32), (C + 26, G - 38)], "#77829f", 1); p.line([(C - 26, G - 30), (C + 26, G - 36)], "#a7b1c9", 0.7); p.rrect(C - 5, G - 37, 10, 3, 1, "#59638c"); p.line([(C, G - 34), (C + 2, G - 29), (C, G - 24)], "#59638c", 1.8)
    p.poly([(C + 15, G - 21), (C + 20, G - 23.5), (C + 20, G - 7), (C + 15, G - 3)], "#b32f43"); p.rrect(C - 18, G - 24, 34, 21, 3.5, RED); p.poly([(C - 15, G - 24), (C - 10, G - 26.5), (C + 19, G - 26.5), (C + 15, G - 23.5)], "#ff9a7c"); p.rrect(C - 16, G - 20.5, 30, 9, 1.6, "#3c5a92")
    for i in range(3): p.rrect(C - 15 + i * 9.8, G - 19.6, 8.4, 7.2, 1, GLASS); p.poly([(C - 13 + i * 9.8, G - 13), (C - 10 + i * 9.8, G - 19.3), (C - 8.3 + i * 9.8, G - 19.3), (C - 11.3 + i * 9.8, G - 13)], "#dff6ff")
    p.rect(C - 18, G - 9.4, 34, 1.7, "#fff3d8"); p.rrect(C - 17, G - 5, 32, 2, 0.8, "#a82b40"); p.ball(C - 10, G - 14.4, 1.7, 1.9, "#a8684a"); p.ball(C + 9.4, G - 14.4, 1.7, 1.9, "#f0bc92")

@sprite("airplane")
def _(p):
    c = "#f2f6ff"; p.poly([(C - 2, G - 24), (C + 7, G - 24), (C - 3, G - 38), (C - 8, G - 38)], "#b7c4e0"); p.poly([(C - 27, G - 24), (C - 31, G - 39), (C - 24.5, G - 39), (C - 14, G - 25)], BLUE); p.poly([(C - 29.6, G - 34), (C - 31, G - 39), (C - 24.5, G - 39), (C - 21.5, G - 34)], "#8cb8f5")
    p.ball(C, G - 21, 30, 6.4, c, 0.9); p.poly([(C - 29, G - 20), (C + 28, G - 20), (C + 22, G - 16.5), (C - 12, G - 15)], "#b9c6e2"); p.line([(C - 27, G - 20), (C + 28.5, G - 20)], BLUE, 1.2)
    for i in range(12): p.rrect(C - 16 + i * 3, G - 23.8, 1.7, 2, 0.6, "#4f7fc0")
    p.poly([(C + 22, G - 25), (C + 26.5, G - 23), (C + 21.5, G - 22.4)], "#37518f"); p.poly([(C - 4, G - 18.5), (C + 9, G - 18.5), (C - 9, G - 3), (C - 15, G - 3)], "#dbe5f7"); p.poly([(C + 4, G - 18.5), (C + 9, G - 18.5), (C - 9, G - 3), (C - 11.5, G - 3)], "#98a8cc"); p.rrect(C - 4, G - 12.4, 9, 4.4, 2, "#6f80b0"); p.oval(C + 4.6, G - 10.2, 1.4, 2.1, INK); p.poly([(C - 28, G - 21), (C - 20, G - 21), (C - 31, G - 14.5), (C - 34, G - 14.5)], "#c9d6ee")

@sprite("boombox")
def _(p):
    p.d.arc([(C - 15) * K, (G - 40) * K, (C + 15) * K, (G - 14) * K], 180, 360, fill=rgb("#7d88b4"), width=18); p.rrect(C - 25, G - 28, 50, 27, 3, "#3b3f6e"); p.rrect(C - 25, G - 28, 50, 24.5, 3, "#5b62a0"); p.rect(C - 23, G - 27.4, 46, 1.2, "#9aa4dc")
    for s in (-1, 1): x = C + s * 14.5; p.oval(x, G - 13, 8.6, 8.6, "#2f3260"); p.ball(x, G - 13, 7.4, 7.4, "#c8d2ea", 0.7); p.ball(x, G - 13, 4.4, 4.4, "#4a4f86"); p.ball(x, G - 13, 1.8, 1.8, GOLD)
    p.rrect(C - 5, G - 14.5, 10, 8, 1, "#ffe08a"); p.rect(C - 3.6, G - 12.6, 7.2, 3.6, "#4a3566"); p.oval(C - 1.8, G - 10.8, 1, 1, WHITE); p.oval(C + 1.8, G - 10.8, 1, 1, WHITE); p.rect(C - 21, G - 25, 42, 2.4, "#22254e")
    for i, k in enumerate((RED, GOLD, "#4fd08a", "#57b8ff", "#ff7eb0")): p.rect(C - 20 + i * 2.6, G - 24.8, 1.8, 2, k); p.rrect(C - 4.6 + i * 2, G - 19.4, 1.5, 2.4, 0.4, k)

@sprite("trumpet")
def _(p):
    g, d = "#ffc63a", "#d98a1e"; y = G - 20; p.d.rounded_rectangle([(C - 12) * K, (y - 1) * K, (C + 9) * K, (y + 11) * K], 5 * K, outline=rgb(d), width=18); p.line([(C - 27, y), (C + 12, y)], g, 3); p.line([(C - 27, y - 0.8), (C + 10, y - 0.8)], "#fff0a8", 0.9)
    p.poly([(C + 10, y - 1.5), (C + 18, y - 4), (C + 25, y - 11), (C + 25, y + 11), (C + 18, y + 4), (C + 10, y + 1.5)], g); p.poly([(C + 10, y), (C + 18, y + 1), (C + 25, y + 3), (C + 25, y + 11), (C + 18, y + 4), (C + 10, y + 1.5)], d); p.oval(C + 25, y, 3, 11, "#ffe48a"); p.oval(C + 25.4, y, 1.8, 8.6, "#a8621e"); p.poly([(C - 30, y - 2.6), (C - 26, y - 1.2), (C - 26, y + 1.2), (C - 30, y + 2.6)], "#ffe48a")
    for x in (-6, -1, 4): p.tube(C + x, y + 8, 1.8, 13, g); p.tube(C + x, y - 5.2, 0.8, 3, "#e8eefa"); p.tube(C + x, y - 8, 1.7, 1.2, WHITE)
    for x, q, s in ((-18, -11, 1), (14, -17, 1.2)): p.oval(C + x, y + q, 2 * s, 1.5 * s, "#5b4a9a"); p.line([(C + x + 1.6 * s, y + q), (C + x + 1.6 * s, y + q - 7)], "#5b4a9a", 0.9); p.line([(C + x + 1.6 * s, y + q - 7), (C + x + 5 * s, y + q - 5)], "#5b4a9a", 1.2)

@sprite("heron")
def _(p):
    b = "#8ba6dc"; p.sea(C, G - 4, 16, 5)
    for x in (-3, 2): p.line([(C + x, G - 18), (C + x + 0.6, G - 11), (C + x, G - 4)], "#e0923a", 1.1)
    for i in range(3): p.curve((C - 14 - i, G - 3 - i), (C - 13 + i * 1.3, G - 17 - i * 3), 1, GREEN, 1)
    p.poly([(C - 6, G - 24), (C - 16, G - 15), (C - 5, G - 17)], "#4f67a8"); p.ball(C - 1, G - 22, 9.5, 6.6, b, 0.7); p.poly([(C - 12, G - 18), (C - 5, G - 27), (C + 5, G - 24), (C - 3, G - 17.5)], "#6c88c8"); p.line([(C - 10, G - 18.6), (C + 1, G - 21)], "#4f67a8", 0.8)
    p.line([(C + 5, G - 25), (C + 9, G - 31), (C + 4, G - 37), (C + 5.5, G - 43)], "#e4ecfb", 3); p.line([(C + 6, G - 24), (C + 10, G - 31)], "#a9bbe4", 0.9); p.ball(C + 6.5, G - 45, 3.9, 3.4, "#f4f8ff", 0.8); p.line([(C + 8, G - 47), (C + 1, G - 48), (C - 4, G - 45.6)], "#37427c", 1.3); p.poly([(C + 9.5, G - 46.3), (C + 19, G - 43.6), (C + 9.5, G - 43.2)], "#ffb03a"); p.oval(C + 7.6, G - 45.4, 0.9, 1, INK)

@sprite("hot-dog")
def _(p):
    p.oval(C, G - 3, 25, 3.6, "#b9b2c6"); p.oval(C, G - 4, 25, 3.6, WHITE); p.ball(C, G - 19, 23, 8, "#e8a552"); p.ball(C, G - 19, 28, 6.6, "#e0492c", 0.45); p.ball(C, G - 10, 24, 6.8, "#f7bd68", 0.6)
    q = [(C - 21 + i * 1.4, G - 20.6 + 2 * math.sin(i * 1.1)) for i in range(31)]; p.line([(x, y + 0.8) for x, y in q], "#c98a10", 1.7); p.line(q, "#ffd83a", 1.7); 
    p.oval(C - 5, G - 9.5, 1.1, 1.5, INK); p.oval(C + 5, G - 9.5, 1.1, 1.5, INK); p.oval(C - 5.3, G - 10.1, 0.4, 0.5, WHITE); p.oval(C + 4.7, G - 10.1, 0.4, 0.5, WHITE); p.curve((C - 2, G - 8), (C + 2, G - 8), 1.5, INK, 0.8); p.oval(C - 8.4, G - 7.6, 1.5, 0.9, "#ff8f76"); p.oval(C + 8.4, G - 7.6, 1.5, 0.9, "#ff8f76")
    p.line([(C + 15, G - 20), (C + 15, G - 38)], "#8a5d3b", 0.9); p.poly([(C + 15, G - 38), (C + 25, G - 35), (C + 15, G - 31.5)], BLUE); p.oval(C + 18, G - 34.8, 0.9, 0.9, WHITE)


# ---------------------------------------------------------------- bridges
def suspension(name, steel, span=33, tall=27, stone=False):
    @sprite(name)
    def _(p):
        s, d, deck, tx = steel, dark(steel, 0.35), G - 10, span * 0.52
        p.sea(C - tx, G - 1.6, 7, 2.2); p.sea(C + tx, G - 1.6, 7, 2.2); top = G - tall
        for off, col, wd in ((-1.6, mix(d, "#ffffff", 0.3), 0.6), (0, d, 0.9)):
            p.curve((C - tx, top + 1 + off), (C + tx, top + 1 + off), deck - top - 3.5, col, wd); p.curve((C - span, deck + off), (C - tx, top + 1 + off), 2, col, wd); p.curve((C + span, deck + off), (C + tx, top + 1 + off), 2, col, wd)
        for i in range(1, 12): t = i / 12; x = C - tx + 2 * tx * t; p.line([(x, top + 1 + 4 * (deck - top - 3.5) * t * (1 - t)), (x, deck)], mix(s, "#ffffff", 0.35), 0.45)
        for i in range(1, 5): t = i / 5; y = deck + (top + 1 - deck) * t + 8 * t * (1 - t); [p.line([(C + q * (span + (tx - span) * t), y), (C + q * (span + (tx - span) * t), deck)], mix(s, "#ffffff", 0.35), 0.45) for q in (-1, 1)]
        for x in (C - tx, C + tx):
            if stone:
                p.rect(x - 5, top, 8, tall, s); p.rect(x + 3, top - 0.8, 2.6, tall, d); p.rect(x - 5.8, top - 1.6, 11.6, 2.2, pale(s, 0.6)); p.rect(x - 5.6, deck + 2, 11.2, 1.4, pale(s, 0.3))
                for a in (-3.4, 0.2): p.poly([(x + a, deck), (x + a, top + 6), (x + a + 1.2, top + 3.6), (x + a + 2.4, top + 6), (x + a + 2.4, deck)], "#6fb9e6"); p.line([(x + a, deck), (x + a, top + 6)], d, 0.5)
                for y in range(int(top) + 3, G - 1, 3): p.line([(x - 5, y), (x - 4, y)], d, 0.5)
            else:
                p.rect(x + 1.8, top - 1.2, 1.9, tall, d); p.rect(x - 3, top, 2.4, tall, s); p.rect(x - 3, top, 0.8, tall, pale(s, 0.7))
                for y in (0.5, tall * 0.28, tall * 0.48): p.poly([(x - 3, top + y), (x + 3.7, top + y - 1.2), (x + 3.7, top + y + 0.9), (x - 3, top + y + 2)], pale(s, 0.25))
                p.line([(x - 1, deck + 3), (x + 2.6, G - 2)], d, 0.7); p.line([(x + 2.6, deck + 3), (x - 1, G - 2)], d, 0.7); p.rect(x - 4, G - 2.4, 8.6, 2, "#b9b2c6")
        p.rect(C - span, deck - 1, 2 * span, 1.4, pale(s, 0.7)); p.rect(C - span, deck + 0.4, 2 * span, 2, s); p.rect(C - span, deck + 2.2, 2 * span, 1, d)
        for x, c in ((-span * 0.78, RED), (-7, GOLD), (5, BLUE), (span * 0.74, WHITE)): p.rrect(C + x, deck - 2.8, 3.4, 1.9, 0.6, c)

suspension("brooklyn-bridge", "#cfa47c", stone=True, tall=29)
suspension("manhattan-bridge", "#5c95dc")
suspension("williamsburg-bridge", "#d38c9c")
suspension("george-washington-bridge", "#b4c0da", span=37, tall=31)
suspension("verrazzano-bridge", "#86bdb0", span=39, tall=32)
suspension("whitestone-bridge", "#9cc8e6")

@sprite("queensboro-bridge")
def _(p):
    c, d = "#dca565", "#96683f"; deck = G - 11
    for tx in (-18, 18):
        x = C + tx
        for off, col in ((-1.4, mix(d, "#ffffff", 0.25)), (0, c)): p.curve((x - 18, deck - 3 + off), (x, deck - 18 + off), 3.5, col, 1.1); p.curve((x, deck - 18 + off), (x + 18, deck - 3 + off), 3.5, col, 1.1)
        for k in range(-5, 6): 
            a = lambda q: deck - 18 + 15 * (abs(q) / 18) + 0 - 14 * (abs(q) / 18) * (1 - abs(q) / 18) * -1; u = k * 3.2; p.line([(x + u, a(u)), (x + u, deck)], d, 0.55); k < 5 and p.line([(x + u, deck) if k % 2 else (x + u, a(u)), (x + u + 3.2, a(u + 3.2)) if k % 2 else (x + u + 3.2, deck)], c, 0.5)
        p.sea(x, G - 1.5, 7, 2); p.rect(x - 2.4, deck, 4.8, 10, "#cbbba0"); p.rect(x + 0.8, deck, 1.6, 10, "#93836f"); p.rect(x - 1.5, deck - 19, 3, 19, c); p.rect(x + 0.4, deck - 19, 1.1, 19, d); p.poly([(x - 1.5, deck - 19), (x + 1.5, deck - 19), (x, deck - 24)], pale(c, 0.5))
    p.rect(C - 37, deck - 1, 74, 1.4, pale(c, 0.6)); p.rect(C - 37, deck + 0.3, 74, 2, c); p.rect(C - 37, deck + 2.2, 74, 1, d); [p.rrect(C + x, deck - 2.8, 3.4, 1.9, 0.6, k) for x, k in ((-29, GOLD), (-4, RED), (9, BLUE), (27, GOLD))]

@sprite("hell-gate-bridge")
def _(p):
    c, d = "#d4604c", "#8c3549"; deck = G - 11; r = lambda u: deck + 3 - 23 * (1 - (u / 25) ** 2); q = lambda u: deck + 5 - 18 * (1 - (u / 25) ** 2); xs = [k * 2.5 for k in range(-10, 11)]
    p.sea(C, G - 1.4, 24, 2.4)
    for i, u in enumerate(xs[:-1]): v = xs[i + 1]; p.line([(C + u, q(u)), (C + v, r(v))] if u < 0 else [(C + u, r(u)), (C + v, q(v))], d, 0.7); p.line([(C + u, r(u)), (C + u, q(u))], c, 0.6); q(u) < deck - 1 and i % 2 == 0 and p.line([(C + u, q(u)), (C + u, deck)], mix(d, "#ffffff", 0.2), 0.6)
    p.line([(C + u, r(u)) for u in xs], c, 1.7); p.line([(C + u, r(u) - 0.5) for u in xs], pale(c, 0.5), 0.6); p.line([(C + u, q(u)) for u in xs], c, 1.4)
    p.rect(C - 35, deck - 1, 70, 1.3, pale(c, 0.5)); p.rect(C - 35, deck + 0.3, 70, 2.4, c); p.rect(C - 35, deck + 2.4, 70, 0.9, d)
    for s in (-1, 1): x = C + s * 27.5; p.rect(x - 4, deck - 11, 8, 21, "#e0d0b2"); p.rect(x + 1.6, deck - 11, 2.4, 21, "#a8967c"); p.rect(x - 4.8, deck - 12.6, 9.6, 2, "#f6ecd6"); p.oval(x - 1, deck - 5, 1.3, 1.6, "#6a5c8c"); p.rect(x - 2.3, deck - 5, 2.6, 4, "#6a5c8c")
    for i in range(4): p.rrect(C - 12 + i * 6, deck - 4.2, 5.4, 3.2, 0.7, "#dfe7f6" if i else "#57b0e0"); p.rect(C - 11.2 + i * 6, deck - 3.5, 3.8, 1.1, "#3b5a92")


# ---------------------------------------------------------------- events
def face(p, x, y, s=1.0):
    for k in (-1, 1): p.oval(x + k * 2 * s, y, 0.75 * s, 1 * s, INK); p.oval(x + k * 3.4 * s, y + 1.6 * s, 0.9 * s, 0.55 * s, "#ff9a86")
    p.curve((x - 1 * s, y + 1.3 * s), (x + 1 * s, y + 1.3 * s), 0.8 * s, INK, 0.55 * s)

@sprite("new-years-ball")
def _(p):
    y = G - 32; p.tube(C, G - 6, 1.3, 52, STEEL); p.block(C, G, 10, 10, 7, "#3e3a72"); cs = ("#ff8ad0", GOLD, "#7fe0ff", "#ffffff", "#b48aff", "#7df0c0"); [p.poly([(C - 8 + i * 3, G - 7.6 + i * 1.5), (C - 6.2 + i * 3, G - 6.7 + i * 1.5), (C - 6.2 + i * 3, G - 4.2 + i * 1.5), (C - 8 + i * 3, G - 5.1 + i * 1.5)], GOLD) for i in range(3)]
    p.ball(C, y, 15, 15, "#9fb4ee", 0.8)
    for j in range(-4, 5):
        v = j * 3.3; r = math.sqrt(max(0, 14.6 ** 2 - v * v)); n = max(1, round(2 * r / 4.1))
        for i in range(n): x = C - r + (i + 0.5) * 2 * r / n; w = 2 * r / n * 0.44; c = mix(cs[(i * 2 + j * 3) % 6], "#5a4aa8", max(0, (x - C + v) / 34)); p.poly([(x, y + v - 1.6), (x + w, y + v), (x, y + v + 1.6), (x - w, y + v)], c)
    for x, q, r in ((-7, -8, 3.4), (13, -15, 2.6), (-17, 8, 2.2)): p.poly([(C + x, y + q - r), (C + x + r * 0.25, y + q - r * 0.25), (C + x + r, y + q), (C + x + r * 0.25, y + q + r * 0.25), (C + x, y + q + r), (C + x - r * 0.25, y + q + r * 0.25), (C + x - r, y + q), (C + x - r * 0.25, y + q - r * 0.25)], WHITE)

@sprite("parade-balloon")
def _(p):
    b = "#b56a3a"; y = G - 36
    for i, c in enumerate((RED, GOLD, "#ff8c3a", RED, "#ff8c3a", GOLD, RED)): a = math.pi * (1.08 + i * 0.14); x, q = C + 15 * math.cos(a), y - 2 + 17 * math.sin(a); p.ball((C + x) / 2 * 1.0 + (x - C) * 0.18, (y + q) / 2 + (q - y) * 0.2, 6, 8.5 if 1 < i < 5 else 7, c, 0.5)
    p.ball(C, y + 2, 13, 13, b, 0.6); p.ball(C, y + 6, 8, 7.6, "#f0c48a", 0.5); p.ball(C, y - 11, 8, 7.4, b, 0.65); p.oval(C - 3, y - 12, 1.9, 2.3, WHITE); p.oval(C + 3, y - 12, 1.9, 2.3, WHITE); p.oval(C - 2.6, y - 11.6, 1, 1.3, INK); p.oval(C + 2.6, y - 11.6, 1, 1.3, INK); p.poly([(C - 2.6, y - 9), (C + 2.6, y - 9), (C, y - 5.4)], "#ffb42e"); p.ball(C + 2.6, y - 4.6, 1.5, 2.8, RED)
    p.rrect(C - 6, y - 19.5, 12, 2, 0.8, INK); p.rect(C - 4, y - 26, 8, 7, "#4a3a78"); p.rect(C - 4, y - 21.6, 8, 1.8, GOLD); p.ball(C - 12.6, y + 2, 3, 6, dark(b, 0.15)); p.ball(C + 12.6, y + 2, 3, 6, dark(b, 0.2)); [p.ball(C + k * 5, y + 15, 3, 2, "#ffb42e") for k in (-1, 1)]
    for i, (x, e) in enumerate(((-9, -16), (-3, -6), (3, 6), (9, 16))): p.line([(C + x, y + 13), (C + e, G - 7)], "#f4f1ff", 0.55); p.ball(C + e, G - 3, 2, 3, (BLUE, RED, GREEN, GOLD)[i]); p.ball(C + e, G - 7, 1.7, 1.7, ("#8a5238", "#f0bc92", "#c98a5e", "#f0bc92")[i])

@sprite("rockefeller-tree")
def _(p):
    p.rrect(C - 14, G - 4, 28, 4, 1.4, "#e9f4ff"); p.rect(C - 14, G - 1.6, 28, 1.6, "#a9c8ea"); p.rect(C - 2, G - 9, 4, 6, "#8a5d3b")
    for i, (w, y, h) in enumerate(((16, -7, 17), (13.5, -16, 16), (10.5, -25, 15), (7.2, -34, 13))): p.poly([(C - w, G + y), (C, G + y - h), (C, G + y + 2)], mix("#3fa765", "#8fe08a", i * 0.1)); p.poly([(C + w, G + y), (C, G + y - h), (C, G + y + 2)], "#1f6f58"); [p.ball(C - w + (k + 0.5) * w / 3, G + y + 0.3, w / 5.4, 1.5, "#4fb56c" if k < 3 else "#287d5c", 0.3) for k in range(6)]
    cs = (RED, GOLD, "#6fd8ff", "#ff8ad0", WHITE)
    for i, (x, y) in enumerate(((-9, -10), (-3, -9), (4, -10), (10, -9.5), (-6, -14), (1, -14.5), (7, -15), (-8, -19), (-2, -19.5), (4, -19), (8.5, -19.5), (-4, -24), (2, -24.5), (-5.5, -28.5), (0, -29), (5, -29), (-2.5, -33.5), (2.5, -34), (0, -38.5), (-3.5, -37.5), (3.4, -38))): p.ball(C + x, G + y, 1.25, 1.25, cs[i % 5], 0.8)
    q = G - 49; p.poly([(C + (4.6 if i % 2 == 0 else 1.9) * math.sin(i * math.pi / 5), q - (4.6 if i % 2 == 0 else 1.9) * math.cos(i * math.pi / 5)) for i in range(10)], "#ffd83a"); p.oval(C - 0.4, q - 0.4, 1.2, 1.2, "#fff8c8")

@sprite("us-open")
def _(p):
    p.line([(C + 3, G - 22), (C + 12, G - 3)], "#2f5fc4", 3.6); p.line([(C + 7.5, G - 12.5), (C + 12, G - 3)], "#e8503a", 3.8); p.oval(C - 5, G - 34, 13, 16, "#2a56b4"); p.oval(C - 5.6, G - 34.6, 12, 15, "#5b9bf0"); p.oval(C - 5, G - 34, 9.8, 12.8, "#eaf6ea")
    for k in range(-4, 5): x = k * 2.1; r = 12.6 * math.sqrt(1 - (x / 9.8) ** 2); p.line([(C - 5 + x, G - 34 - r), (C - 5 + x, G - 34 + r)], "#a3b4d4", 0.45)
    for k in range(-5, 6): y = k * 2.2; r = 9.6 * math.sqrt(1 - (y / 12.8) ** 2); p.line([(C - 5 - r, G - 34 + y), (C - 5 + r, G - 34 + y)], "#a3b4d4", 0.45)
    p.ball(C + 14, G - 25, 6.4, 6.4, "#cdea3a", 0.7); p.curve((C + 9.6, G - 29), (C + 10.6, G - 20.6), 0, "#fbffe0", 0.9); p.curve((C + 17.6, G - 30), (C + 19, G - 21.6), 0, "#fbffe0", 0.9)

@sprite("mermaid-parade")
def _(p):
    t, s = "#2fc4ae", "#f0b48a"; h = "#e8569a"; p.sea(C, G - 3.5, 20, 4.6); p.ball(C, G - 41, 10.6, 11, h); p.ball(C - 8, G - 31, 4.6, 9, h); p.ball(C + 8, G - 31, 4.6, 9, dark(h, 0.15))
    p.curve((C + 2, G - 12), (C + 17, G - 16), 9, t, 7); p.poly([(C + 15, G - 17), (C + 12, G - 29), (C + 18.5, G - 23), (C + 26, G - 27), (C + 21, G - 15)], "#57e0c4"); p.line([(C + 17, G - 17), (C + 14.5, G - 25)], "#1f8f8a", 0.7); p.line([(C + 18.6, G - 17), (C + 22.6, G - 23)], "#1f8f8a", 0.7)
    p.ball(C, G - 25, 5.4, 6.6, s, 0.3); p.ball(C + 0.6, G - 14.5, 7.4, 8.4, t, 0.6)
    for y in range(3):
        for x in range(3): p.curve((C - 5.4 + x * 4 + (y % 2), G - 18 + y * 3.6), (C - 1.8 + x * 4 + (y % 2), G - 18 + y * 3.6), 1.5, "#1f9a92", 0.6)
    for k in (-1, 1): p.ball(C + k * 2.7, G - 26.6, 2.5, 2.1, "#b48af0")
    p.line([(C - 5, G - 28), (C - 11, G - 24), (C - 13, G - 30)], s, 2); p.line([(C + 5, G - 28), (C + 10, G - 31)], s, 2)
    p.ball(C, G - 39, 7.2, 7, s, 0.4); p.poly([(C - 7.6, G - 41), (C - 5, G - 47.5), (C + 6, G - 47.5), (C + 7.6, G - 41), (C + 2, G - 44)], h); face(p, C, G - 38.4, 1.1)
    p.poly([(C - 6, G - 47), (C - 7, G - 54), (C - 3.2, G - 50.6), (C, G - 56), (C + 3.2, G - 50.6), (C + 7, G - 54), (C + 6, G - 47)], GOLD); [p.ball(C + x, G - 48.8, 0.9, 0.9, c) for x, c in ((-3, RED), (0, "#57e0c4"), (3, RED))]
    p.ball(C - 13.4, G - 32.4, 3, 2.8, "#ffb0c8")

@sprite("lunar-new-year")
def _(p):
    r, o = "#e8402f", GOLD; pts = [(C - 4 + i, G - 17 - 6 * math.sin(i * 0.33) - i * 0.18) for i in range(32)]
    for x in (4, 13, 22): p.line([(C + x, G - 14), (C + x, G - 5)], "#3b6ec4", 3); p.rrect(C + x - 2.6, G - 5.4, 5.6, 2.6, 1, INK)
    p.line([(x, y + 1.6) for x, y in pts], "#a8283c", 9); p.line(pts, r, 8.4); p.line([(x, y + 3.6) for x, y in pts], o, 1.3); p.line([(x, y - 2) for x, y in pts], "#ff8a6a", 1.2)
    for i in range(1, 30, 4): x, y = pts[i]; p.poly([(x - 2, y - 3.6), (x + 2, y - 3.6), (x + 0.8, y - 7.4)], o)
    x, y = pts[-1]; p.poly([(x, y - 3), (x + 9, y - 11), (x + 7, y - 2), (x + 10, y + 3), (x, y + 3)], o)
    h = C - 15; p.line([(h - 4, G - 12), (h - 4, G - 4)], "#3b6ec4", 3); p.line([(h + 5, G - 12), (h + 5, G - 4)], "#3b6ec4", 3); p.ball(h, G - 20, 13, 12, r, 0.45)
    for k in (-1, 1): p.curve((h + k * 5, G - 30), (h + k * 9, G - 40), k * 2, o, 2); p.ball(h + k * 11.6, G - 23, 2.6, 4, o); p.oval(h + k * 5, G - 24, 3.9, 4, WHITE); p.oval(h + k * 4.4, G - 23.6, 1.9, 2.2, INK); p.oval(h + k * 4.4 - 0.7, G - 24.6, 0.7, 0.8, WHITE); p.curve((h + k * 1.6, G - 28.4), (h + k * 9, G - 28.6), -2, o, 1.5)
    p.ball(h, G - 18.6, 3, 2.2, o); p.rrect(h - 9, G - 16, 18, 6.6, 2.6, "#7a1f3a"); [p.rect(h - 8 + i * 2.8, G - 16, 2, 2.1, WHITE) for i in range(6)]; p.ball(h, G - 10.4, 4, 1.8, "#ff8a9a"); p.ball(h, G - 7.6, 9, 2.6, "#fff4dc"); p.ball(h, G - 32.4, 2.2, 2.2, "#57d0f0", 0.8)

@sprite("west-indian-parade")
def _(p):  # a carnival headpiece
    cs = ("#ff5f9e", "#ffb02e", "#2fc08a", "#e8503a", "#2fb4e8", "#a06be8", "#e8503a", "#2fc08a", "#ffb02e", "#ff5f9e")
    for ring, (r, w) in enumerate(((31, 4), (23, 3.6))):
        for i in range(10 - ring):
            a = math.pi * (1.04 + (i + ring * 0.5) * 0.1022); c = cs[(i + ring * 3) % 10]; ox, oy = C, G - 9
            for t in range(7, 21): q = t / 20; p.ball(ox + r * q * math.cos(a), oy + r * q * math.sin(a), w * math.sin(q * 2.6) + 0.5, w * math.sin(q * 2.6) + 0.5, c, 0.35)
            p.line([(ox + 8 * math.cos(a), oy + 8 * math.sin(a)), (ox + (r - 1) * math.cos(a), oy + (r - 1) * math.sin(a))], pale(c, 0.65), 0.6); p.ball(ox + r * math.cos(a), oy + r * math.sin(a), 1.4, 1.4, WHITE)
    p.half(C, G - 4, 13, 14, GOLD, 0.7); p.rrect(C - 14, G - 7, 28, 5, 2, "#e0901e"); p.rect(C - 13, G - 7, 26, 1.2, "#ffe9a0"); [p.ball(C - 11 + i * 4.4, G - 4.3, 1.5, 1.5, ("#2fb4e8", "#ff5f9e", "#2fc08a")[i % 3], 0.8) for i in range(6)]
    p.poly([(C, G - 17), (C + 4, G - 12), (C, G - 7.6), (C - 4, G - 12)], "#2fb4e8"); p.poly([(C, G - 17), (C, G - 12), (C - 4, G - 12)], "#b9f0ff")

@sprite("halloween-parade")
def _(p):
    o = "#ff8f2e"; p.ball(C - 11, G - 13, 9, 12, dark(o, 0.12)); p.ball(C + 11, G - 13, 9, 12, dark(o, 0.2)); p.ball(C - 5, G - 13.4, 9.5, 13, o); p.ball(C + 5, G - 13.4, 9.5, 13, dark(o, 0.06)); p.ball(C, G - 13.4, 8, 13.2, o, 0.55)
    for s in (-1, 1): p.poly([(C + s * 3, G - 15), (C + s * 7, G - 22), (C + s * 11, G - 15)], "#5a2340"); p.poly([(C + s * 4.4, G - 15.4), (C + s * 7, G - 20), (C + s * 9.6, G - 15.4)], "#ffe25a")
    p.poly([(C - 12, G - 12), (C - 6, G - 10.4), (C, G - 10), (C + 6, G - 10.4), (C + 12, G - 12), (C + 7, G - 4.4), (C, G - 3), (C - 7, G - 4.4)], "#5a2340"); p.poly([(C - 10, G - 10.6), (C - 4, G - 9), (C - 4, G - 6.8), (C - 1, G - 6.8), (C - 1, G - 8.8), (C + 10, G - 10.6), (C + 6, G - 5.4), (C + 3, G - 4.9), (C + 3, G - 6.8), (C + 1, G - 6.8), (C + 1, G - 4.4), (C - 6, G - 5.4)], "#ffd23a")
    p.oval(C, G - 26, 15, 3.6, "#3b2a66"); p.poly([(C - 8, G - 26.5), (C - 2, G - 44), (C + 6, G - 47), (C + 3, G - 42), (C + 8, G - 26.5)], "#5a4296"); p.poly([(C + 2, G - 25.5), (C + 1, G - 44), (C + 3, G - 42), (C + 8, G - 26.5)], "#43307a"); p.poly([(C - 8, G - 26.4), (C - 7, G - 29.6), (C + 7.2, G - 29.6), (C + 8, G - 26.4)], "#ff8f2e"); p.rect(C - 2, G - 30.4, 4, 4.4, GOLD); p.rect(C - 0.9, G - 29.3, 1.8, 2.2, "#43307a")

@sprite("san-gennaro")
def _(p):
    for x in (-19, 17): p.rect(C + x, G - 32, 2, 32, "#b57a4a")
    p.rect(C - 17, G - 26, 34, 14, "#7a3f4e"); 
    for i, x in enumerate((-12, -4, 4, 12)): p.line([(C + x, G - 26), (C + x, G - 22)], "#f0e4c8", 0.6); p.ball(C + x, G - 20 + (i % 2), 1.8, 3.2, ("#e88a5a", "#d8644a")[i % 2])
    p.rrect(C - 20, G - 13, 40, 13, 1, "#d98f5a"); p.rect(C - 20, G - 13, 40, 2, "#ffd9a0")
    for i, c in enumerate((GREEN, WHITE, RED)): p.rect(C - 12 + i * 8, G - 9.4, 8, 6.6, c)
    for i in range(5): p.ball(C - 14 + i * 7, G - 14.6, 3, 2.5, "#f2bf72", 0.5); p.oval(C - 14.5 + i * 7, G - 16, 1.3, 0.7, WHITE)
    for i in range(8): x = C - 24 + i * 6; c = (GREEN, WHITE, RED, WHITE)[i % 4]; p.poly([(C - 19 + i * 4.75, G - 39), (C - 14.25 + i * 4.75, G - 39), (x + 6, G - 30), (x, G - 30)], c); p.oval(x + 3, G - 30, 3, 2.4, c); p.oval(x + 3, G - 29.6, 2.9, 2, dark(c, 0.16)); p.poly([(C - 19 + i * 4.75, G - 39), (C - 14.25 + i * 4.75, G - 39), (x + 6, G - 31), (x, G - 31)], c)
    p.rrect(C - 20, G - 41, 40, 2.6, 1, pale(RED, 0.3))

@sprite("marathon")
def _(p):
    s = "#a8684a"; 
    for x in (-22, 20): p.rect(C + x, G - 44, 2.4, 44, "#dfe6f5"); p.rect(C + x + 1.5, G - 44, 0.9, 44, "#97a4c9")
    p.rrect(C - 24, G - 49, 48, 9, 1.4, "#2f6fd6"); p.rect(C - 24, G - 48.6, 48, 1.3, "#8cc0ff"); [p.rect(C - 19 + i * 2.3, G - 45.6 + j * 2, 2.3, 2, WHITE if (i + j) % 2 else INK) for i in range(17) for j in range(2)]
    o = "#ff6a3c"; p.curve((C - 19, G - 33), (C + 19, G - 33), 3, "#ff5f9e", 1.6)
    for k, (w, y) in enumerate(((13, -25), (11, -21), (8, -17))): p.poly([(C - 7, G + y + 5), (C - 7 - w, G + y - 2), (C - 5 - w * 0.6, G + y + 3.4), (C - 7, G + y + 8)], ("#ffffff", "#dfeaff", "#bcd0f5")[k])
    p.poly([(C - 10, G - 6), (C - 11, G - 21), (C - 7, G - 23), (C - 3, G - 20), (C + 2, G - 21.5), (C + 7, G - 14), (C + 15, G - 11.5), (C + 17, G - 6)], o); p.poly([(C - 10.6, G - 14), (C - 11, G - 21), (C - 7, G - 23), (C - 6, G - 14)], "#c93f4c"); p.oval(C + 12.5, G - 7.4, 5, 3.6, pale(o, 0.45))
    p.poly([(C - 4, G - 7), (C + 1, G - 14), (C + 4, G - 13), (C, G - 7)], WHITE)
    for i in range(3): p.line([(C + 1.4 + i * 2.2, G - 18.6 + i * 2.1), (C + 4.6 + i * 2.2, G - 20 + i * 2.1)], WHITE, 1.1)
    p.rrect(C - 12, G - 6.6, 30, 3, 1.4, WHITE); p.rrect(C - 12, G - 4.4, 30, 2.2, 1, "#3b4fa0")

@sprite("pride")
def _(p):
    p.tube(C - 17, G, 1.4, 48, "#c9905a"); p.ball(C - 17, G - 49, 2.2, 2.2, GOLD, 0.8); p.ball(C - 17, G - 1.4, 4, 1.8, "#9a93ac")
    f = lambda u: 2.6 * math.sin(u * 0.19)
    for i, c in enumerate((RED, "#ff9a2e", "#ffdc3a", "#3fb56a", "#3f7fe0", "#8f5bd8")):
        for u in range(0, 37): k = math.cos(u * 0.19); p.poly([(C - 15.6 + u, G - 46 + i * 4.3 + f(u)), (C - 14.5 + u, G - 46 + i * 4.3 + f(u + 1)), (C - 14.5 + u, G - 41.6 + i * 4.3 + f(u + 1)), (C - 15.6 + u, G - 41.6 + i * 4.3 + f(u))], pale(c, 0.3 * k) if k > 0 else dark(c, -0.28 * k))
    for x, q in ((6, -9), (14, -5)): p.ball(C + x - 1.7, G + q, 2.2, 2.1, "#ff5f7e"); p.ball(C + x + 1.7, G + q, 2.2, 2.1, "#ff5f7e"); p.poly([(C + x - 3.6, G + q + 0.9), (C + x + 3.6, G + q + 0.9), (C + x, G + q + 5)], "#f0506e")

print(json.dumps(SIZES))
