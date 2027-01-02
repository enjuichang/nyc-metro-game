"""The pen behind the map's landmarks and the station icons: shaded shapes drawn large, then shrunk to crisp pixels."""
import math

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

K = 8            # drawing scale
W, H = 84, 76    # drawing area in art pixels; the ground is at y = G and the middle at x = C
C, G = 42, 70
SMALL = 0.7
INK, WHITE = "#2b2450", "#ffffff"
LIME, LIME_D, BRICK, GOLD = "#eadfc8", "#b9a88c", "#c4694e", "#ffc93c"
RED, BLUE, GREEN, LEAF, GLASS, STEEL = "#e8503a", "#3f7fe0", "#2f9e62", "#5bb455", "#9ad8f5", "#aebbd6"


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


def shrink(im, scale, box=None):
    """Down to real pixels: hard edges, a few dozen colors, and a thin outline in a darker shade of what it borders.

    With a box, in drawing pixels, the picture keeps exactly that frame plus the outline's one pixel on each side."""
    fixed = box; box = box or im.getbbox(); m = K / scale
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
    return edge if fixed else edge.crop(edge.getbbox())
