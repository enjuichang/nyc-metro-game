#!/usr/bin/env python3
"""Draws the street scene used on the home page and behind plain pages.   

  npm pack @fontsource/lilita-one @fontsource/overpass   # unpack both, then pass the two latin .woff2 files
  python3 pipeline/build_art.py public/art lilita-one-latin-400-normal.woff2 overpass-latin-700-normal.woff2

An SVG used as an image can't load web fonts, so lettering is written as outlines (needs fonttools and brotli).
"""
import random, sys
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

INK, SKY, HAZE = "#16294D", "#7CCEF4", "#C9ECFA"
TAXI, RED, GREEN, BLUE, CREAM, WHITE = "#FFC629", "#E8452C", "#0B7A4B", "#1F6FD6", "#FFF3D6", "#FFFFFF"
W, H, GROUND = 1800, 700, 600
DISPLAY, SIGN = TTFont(sys.argv[2]), TTFont(sys.argv[3])
rnd = random.Random(4)
out = []
add = out.append


def rect(x, y, w, h, f, s=4, rx=0): add(f'<rect x="{x:g}" y="{y:g}" width="{w:g}" height="{h:g}" fill="{f}"' + (f' rx="{rx}"' if rx else "") + (f' stroke="{INK}" stroke-width="{s}"' if s else "") + "/>")
def path(d, f="none", s=4, c=INK, extra=""): add(f'<path d="{d}" fill="{f}"' + (f' stroke="{c}" stroke-width="{s}" stroke-linejoin="round" stroke-linecap="round"' if s else "") + f" {extra}/>")
def circ(x, y, r, f, s=4): add(f'<circle cx="{x:g}" cy="{y:g}" r="{r:g}" fill="{f}"' + (f' stroke="{INK}" stroke-width="{s}"' if s else "") + "/>")
def text(x, y, t, size, f, font=None, ls=1):
    """Lettering centered on x, as outlines."""
    font = font or DISPLAY
    gs, cmap, k = font.getGlyphSet(), font.getBestCmap(), size / font["head"].unitsPerEm
    adv = [gs[cmap[ord(c)]].width * k + ls for c in t]
    cx = x - (sum(adv) - ls) / 2
    for c, a in zip(t, adv):
        pen = SVGPathPen(gs, ntos=lambda v: f"{v:.0f}"); gs[cmap[ord(c)]].draw(pen)
        if pen.getCommands(): add(f'<path transform="translate({cx:.1f} {y}) scale({k:.4f} {-k:.4f})" d="{pen.getCommands()}" fill="{f}"/>')
        cx += a


def cloud(x, y, k):
    add(f'<g class="cloud"><path transform="translate({x} {y}) scale({k})" d="M0 40a22 22 0 0 1 14-41 34 34 0 0 1 64-10 26 26 0 0 1 40 20 20 20 0 0 1 2 31z" fill="{WHITE}"/></g>')


def windows(x, y, w, h, cw, ch, gx, gy, f, s=0):
    nx, ny = int((w + gx) // (cw + gx)), int((h + gy) // (ch + gy))
    ox = x + (w - nx * cw - (nx - 1) * gx) / 2
    for j in range(ny):
        for i in range(nx): rect(ox + i * (cw + gx), y + j * (ch + gy), cw, ch, f, s)


def awning(x, y, w, h, a, b, n):
    sw = w / n
    for i in range(n):
        f = a if i % 2 == 0 else b
        x0 = x + i * sw
        path(f"M{x0:g} {y}h{sw:g}v{h}a{sw/2:g} {sw/2:g} 0 0 1 {-sw:g} 0z", f, 3)


def water_tower(x, y, k=1.0, f="#C98B4E"):
    add(f'<g transform="translate({x} {y}) scale({k})">')
    for i in (-24, 0, 24): path(f"M{i} 0V-34", s=5)
    path("M-24 -4L0 -32L24 -4", s=3)
    rect(-31, -84, 62, 52, f); path("M-31 -66H31M-31 -50H31", s=2.5)
    path("M-37 -84L0 -112L37 -84z", RED)
    add("</g>")


# --- Sky and skyline -------------------------------------------------------
add("""<style>
.cab{animation:drive 34s linear infinite}.cab.b{animation-delay:-19s}.cab.a{animation-delay:-8s}
@keyframes drive{from{transform:translateX(-200px)}to{transform:translateX(2000px)}}
.cloud{animation:drift 24s ease-in-out infinite alternate}.cloud:nth-of-type(2n){animation-duration:31s;animation-direction:alternate-reverse}
@keyframes drift{from{transform:translateX(-28px)}to{transform:translateX(28px)}}
.bob{animation:bob 2.6s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
@keyframes bob{0%,70%,100%{transform:none}80%{transform:rotate(7deg)}90%{transform:rotate(-3deg)}}
.tail{animation:tail 3s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:0% 100%}
@keyframes tail{to{transform:rotate(16deg)}}
@media(prefers-reduced-motion:reduce){.cloud,.bob,.tail{animation:none}.cab{animation-play-state:paused}}
</style>""")
rect(0, 0, W, H, SKY, 0)
circ(1390, 120, 62, TAXI, 0)
for a in [(120, 90, 1.5), (560, 60, 1.1), (1110, 110, 1.3), (1560, 190, 1.2), (330, 190, .8)]: cloud(*a)
far = "#A9DDF6"
x = 0
while x < W:
    w, h = rnd.randint(46, 90), rnd.randint(130, 260); rect(x, GROUND - 90 - h, w, h + 90, far, 0); x += w + rnd.randint(-4, 8)
def tall(cx, top, f, win):
    """A stepped Art Deco tower."""
    for hw, t in [(66, .55), (50, .34), (34, .16), (20, .06)]:
        y = top + t * (GROUND - top); rect(cx - hw, y, hw * 2, GROUND - y, f, 3)
    path(f"M{cx} {top + .06 * (GROUND - top)}V{top - 46}", s=5)
    for y in range(int(top + .2 * (GROUND - top)), 430, 20):
        for i in (-18, -6, 6, 18): rect(cx + i - 2.5, y, 5, 11, win, 0)
def deco(cx, top, f):
    """A crowned tower with sunburst arches."""
    rect(cx - 44, top + 110, 88, GROUND - top, f, 3)
    path(f"M{cx-44} {top+112}Q{cx-40} {top+40} {cx} {top}Q{cx+40} {top+40} {cx+44} {top+112}z", "#EAF6FB", 3)
    for r in (34, 23, 12): path(f"M{cx-r} {top+112}Q{cx-r*.8:g} {top+112-r*1.7:g} {cx} {top+112-r*2.1:g}Q{cx+r*.8:g} {top+112-r*1.7:g} {cx+r} {top+112}", s=2.5)
    path(f"M{cx} {top}V{top-44}", s=4)
    windows(cx - 36, top + 128, 72, 300, 8, 14, 8, 12, "#5BA9D6")
def block(x, top, w, f, win):
    rect(x, top, w, GROUND - top, f, 3); windows(x + 10, top + 18, w - 20, 300, 12, 16, 10, 14, win)
block(20, 330, 110, "#FFD9A0", "#E79A5B"); block(300, 270, 96, "#F9B8A6", "#DC7B66"); block(520, 300, 84, "#BFE3C4", "#74B587")
tall(700, 128, "#FFE9BE", "#E0A24F"); block(830, 330, 90, "#FBC7B4", "#DE8570"); deco(1010, 170, "#BFE4F5"); block(1120, 290, 104, "#FFD98A", "#DE9A3C")
block(1330, 320, 100, "#C6E7CB", "#74B587"); block(1500, 250, 92, "#FFD9C2", "#E08D6B"); block(1690, 310, 110, "#CDE8F7", "#6FB4DA")

# --- The block: tenement, pizza, brownstones, deli ---------------------------
def cornice(x, y, w, f):
    rect(x - 8, y, w + 16, 18, f)
    for i in range(int(w // 24)): rect(x + 6 + i * 24, y + 18, 9, 9, f, 3)

def tenement(x, w, top, f, trim):
    rect(x, top, w, GROUND - top, f); cornice(x, top - 8, w, trim)
    cols = 3; cw = 30; gap = (w - cols * cw) / (cols + 1)
    for r in range(3):
        y = top + 40 + r * 62
        for c in range(cols):
            wx = x + gap + c * (cw + gap)
            rect(wx, y, cw, 38, "#BDE7F8", 3); path(f"M{wx} {y+19}h{cw}", s=2.5); rect(wx - 4, y + 38, cw + 8, 6, trim, 2.5)
    return gap, cw

def fire_escape(x, top, w):
    for r in range(3):
        y = top + 90 + r * 62
        path(f"M{x} {y}h{w}M{x} {y-20}h{w}" + "".join(f"M{x+i} {y}v-20" for i in range(0, w + 1, 12)), s=2.5)
        if r < 2: path(f"M{x+14} {y+42}L{x+w-20} {y}M{x+24} {y+42}L{x+w-10} {y}", s=2.5)

def shop(x, w, a, b, sign, sbg, sfg, n):
    y = GROUND - 130
    rect(x, y, w, 130, "#FFFDF6"); rect(x, y - 38, w, 40, sbg); text(x + w / 2, y - 8, sign, 30, sfg)
    rect(x + 12, y + 48, w * .56, 62, "#BDE7F8"); path(f"M{x+24} {y+98}l26 -38", s=4, c=WHITE)
    rect(x + w * .7, y + 40, w * .22, 90, GREEN); rect(x + w * .7 + 7, y + 48, w * .22 - 14, 44, "#BDE7F8", 3)
    awning(x - 8, y, w + 16, 26, a, b, n)

tenement(60, 190, 250, "#F28A5B", CREAM); fire_escape(76, 250, 158); shop(60, 190, RED, WHITE, "PIZZA", TAXI, RED, 11); water_tower(120, 240, .9)

def brownstone(x, w, f, dark, door):
    top = 318
    rect(x, top, w, GROUND - top, f); cornice(x, top - 8, w, dark)
    for r in range(2):
        for c in range(3):
            wx, wy = x + 18 + c * ((w - 36 - 32) / 2), top + 40 + r * 78
            path(f"M{wx} {wy+48}v-38q16 -16 32 0v38z", "#BDE7F8", 3); path(f"M{wx} {wy+26}h32", s=2.5); rect(wx - 4, wy + 48, 40, 6, dark, 2.5)
    dx = x + w - 62
    rect(dx, GROUND - 100, 40, 60, door); rect(dx - 8, GROUND - 110, 56, 12, dark, 3); circ(dx + 32, GROUND - 68, 2.5, TAXI, 0)
    for i in range(4): rect(dx - 8 - i * 10, GROUND - 40 + i * 10, 58 + i * 10, 10, CREAM, 3)
    for c in range(2): rect(x + 16 + c * 42, GROUND - 78, 28, 44, "#BDE7F8", 3)

brownstone(258, 170, "#C8643F", "#8F4029", GREEN); brownstone(428, 170, "#E39B5E", "#A8653A", RED)
tenement(1190, 200, 236, "#F7C04A", "#C4562E"); fire_escape(1208, 236, 164); shop(1190, 200, BLUE, WHITE, "DELI", GREEN, WHITE, 11); water_tower(1320, 226, 1)
brownstone(1398, 170, "#D2573B", "#93331F", BLUE); brownstone(1568, 170, "#D98C54", "#A05F34", GREEN)
rect(1738, 300, 100, 300, "#8CCB9A"); windows(1750, 330, 60, 200, 22, 30, 12, 20, "#BDE7F8", 3)

def cat(x, y):
    add(f'<g transform="translate({x} {y})">'); path("M22 -4q20 -2 18 -22", s=7, c="#F28A2E", extra='class="tail"')
    path("M-20 0q-2 -24 12 -30L-8 -46L2 -38h10L22 -46L22 -28q6 10 4 28z", "#F28A2E", 3); circ(2, -28, 2.2, INK, 0); circ(14, -28, 2.2, INK, 0); path("M5 -22q3 3 6 0", s=2); add("</g>")
cat(1262, GROUND - 22)

# Trees in the park between the two rows.
for x, k in [(628, 1), (1160, .95), (700, .7), (1090, .75)]:
    add(f'<g transform="translate({x} {GROUND}) scale({k})">'); rect(-7, -60, 14, 60, "#A8653A"); path("M-52 -76a34 34 0 0 1 14-52 38 38 0 0 1 70-8 34 34 0 0 1 22 58 30 30 0 0 1-32 20h-46a28 28 0 0 1-28-18z", "#54B266"); path("M-22 -104q10 -14 24 -10M14 -84q12 2 18 -8", s=3); add("</g>")

# --- Street ----------------------------------------------------------------
rect(0, GROUND, W, 34, "#F4EBDA"); path("".join(f"M{x} {GROUND}v34" for x in range(60, W, 120)), s=2.5, c="#CDBFA6")
rect(0, GROUND + 34, W, 10, "#D9CDB6"); rect(0, GROUND + 44, W, 60, "#7C8CA5", 0); path(f"M0 {GROUND+44}H{W}", s=4)
path(f"M0 {GROUND+84}H{W}", s=6, c=TAXI, extra='stroke-dasharray="46 30"')

# Subway entrance with a green globe.
def entrance(x, globe):
    y = GROUND + 8
    rect(x, y - 70, 132, 10, GREEN); rect(x, y - 14, 132, 12, GREEN)
    for i in range(0, 133, 16): rect(x + i - 2, y - 62, 5, 50, GREEN, 2)
    for px in (x - 8, x + 128): rect(px, y - 118, 12, 118, GREEN); circ(px + 6, y - 132, 17, globe); path(f"M{px-1} {y-139}q3 -6 9 -7", s=3, c=WHITE)
    rect(x + 12, y - 112, 108, 32, INK, 4); text(x + 66, y - 88, "SUBWAY", 22, WHITE)
entrance(820, "#39C46D")

# Hot dog cart.
add(f'<g transform="translate(1040 {GROUND+10})">'); path("M0 -60V-150", s=5); path("M-62 -146Q0 -214 62 -146z", RED); path("M-22 -146Q-18 -184 0 -180Q18 -184 22 -146z", TAXI, 3)
rect(-56, -62, 112, 44, "#EAF1F6"); rect(-56, -62, 112, 14, TAXI); text(0, -26, "HOT DOGS", 18, RED, ls=0); circ(-30, -8, 13, WHITE); circ(30, -8, 13, WHITE); add("</g>")

# Lamp post with green street signs.
add(f'<g transform="translate(676 {GROUND+18})">'); rect(-4, -330, 9, 330, INK, 0); rect(2, -318, 128, 32, GREEN); text(66, -294, "Broadway", 22, WHITE, SIGN, 0); rect(-108, -280, 108, 30, GREEN); text(-54, -258, "W 42 St", 21, WHITE, SIGN, 0)
rect(-24, -206, 46, 48, INK, 0, 5); path("M-3 -199a5 5 0 1 0 .1 0M-4 -186l-3 12-8 10M-5 -176l8 8 2 0M-10 -184l9 -2 9 8", s=4, c=WHITE); add("</g>")

# Hydrant and pigeons.
add(f'<g transform="translate(1180 {GROUND+22})">'); rect(-13, -44, 26, 42, RED, 4, 3); path("M-13 -44a13 13 0 0 1 26 0z", RED); rect(-19, -32, 38, 10, RED, 4, 3); rect(-17, -5, 34, 7, RED, 4); add("</g>")
def pigeon(x, y, k, flip=1):
    add(f'<g transform="translate({x} {y}) scale({k*flip} {k})"><g class="bob">'); path("M-6 26v14M8 26v14M-12 40h10M2 40h10", s=4, c="#E8604A"); path("M-46 8Q-24 -14 4 -12Q8 -40 26 -40Q42 -38 38 -18Q36 26 4 28Q-22 28 -46 8z", "#93A5C0"); path("M8 -14Q26 -6 37 -14Q34 0 14 2z", "#3FB68B", 0); path("M-30 6Q-8 -6 8 6Q-4 22 -30 6z", "#6E82A3", 3); path("M38 -30l14 5-14 5z", TAXI, 3); circ(29, -30, 4.5, "#F5753B", 2.5); add("</g></g>")
pigeon(780, GROUND - 14, .75); pigeon(604, GROUND - 6, .62, -1); pigeon(1262, GROUND - 6, .6)

# Yellow cabs.
def cab(name, y, k):
    add(f'<g class="cab {name}"><g transform="translate(0 {y}) scale({k})">'); path("M-120 -30Q-118 -56 -84 -58L-52 -98Q-46 -106 -34 -106H34Q46 -106 54 -96L82 -60Q118 -56 122 -32V-8H-120z", TAXI, 5)
    path("M-70 -60L-44 -92Q-40 -96 -34 -96H-4V-60zM8 -96H32Q40 -96 44 -90L66 -60H8z", "#BDE7F8", 4); rect(-24, -124, 48, 19, WHITE, 4, 3); text(0, -109, "TAXI", 15, INK, ls=0)
    for i in range(14):
        for j in range(2): rect(-84 + i * 12, -48 + j * 7, 12, 7, INK if (i + j) % 2 else WHITE, 0)
    path("M2 -56V-12", s=3); circ(116, -34, 7, WHITE, 3); rect(-124, -44, 10, 14, RED, 3)
    for w in (-70, 72): circ(w, -6, 24, INK, 0); circ(w, -6, 11, "#DCE6EE", 0)
    add("</g></g>")
cab("a", GROUND + 78, 1); cab("b", GROUND + 78, 1)

open(f"{sys.argv[1]}/street.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice">' + "".join(out) + "</svg>")
