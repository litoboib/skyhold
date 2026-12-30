"""Draws the pictures of the skill effects, all on one sheet (godot/scenes/effects/art/sheet.png), and writes down where
each stands on it and how little of its place it fills (sheet.json). All drawn by the sums below, so they are the project's own.
    python3 tools/godot-check/scenes/effectart.py      (needs numpy and Pillow)
Red is how bright a dot is, blue how much it covers what is behind it, green the grain along which it comes apart."""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

TO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../godot/scenes/effects/art/')
WIDE, HIGH, FINE = 2048, 800, 3  # the sheet; and every dot is worked out 3 x 3 times
TAU = 2 * np.pi
exp, sin, cos, sqrt, hyp = np.exp, np.sin, np.cos, np.sqrt, np.hypot
unit = lambda v: np.clip(v, 0, 1)


def soft(a, b, v):
    t = unit((v - a) / (b - a))
    return t * t * (3 - 2 * t)


def dice(x, y, s=0):
    v = sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453
    return v - np.floor(v)


def cloud(x, y, s=0, n=4, around=None):
    """Smooth cloudiness, 0 to 1. around: x begins again after so many."""
    out, k, total = 0, 0.5, 0
    for i in range(n):
        a, b = np.floor(x), np.floor(y)
        u, v = soft(0, 1, x - a), soft(0, 1, y - b)
        a2 = a + 1
        if around:
            a, a2 = a % (around * 2**i), a2 % (around * 2**i)
        out = out + k * ((dice(a, b, s) * (1 - u) + dice(a2, b, s) * u) * (1 - v) + (dice(a, b + 1, s) * (1 - u) + dice(a2, b + 1, s) * u) * v)
        total += k
        x, y, k = x * 2, y * 2, k / 2
    return out / total


def line(d, w):
    """A line of light: d away from its middle, w wide, with a faint glow."""
    return exp(-((d / w) ** 2)) + 0.22 * exp(-np.abs(d) / (w * 3.5))


def polar(x, y):
    return hyp(x, y), np.arctan2(y, x)


def stroke(x, y, points, w, thin=0.0):
    """Light along a line through these points, thinner toward its end."""
    out = 0
    n = len(points) - 1
    for i in range(n):
        (ax, ay), (bx, by) = points[i], points[i + 1]
        dx, dy = bx - ax, by - ay
        t = unit(((x - ax) * dx + (y - ay) * dy) / max(1e-9, dx * dx + dy * dy))
        wide = w * (1 - thin * (i + t) / n)
        out = np.maximum(out, exp(-((hyp(x - ax - t * dx, y - ay - t * dy) / np.maximum(wide, 1e-4)) ** 2)))
    return out


def solid(x, y, points, r):
    """How deep inside a limb through these points, r wide at each."""
    out = -9.0
    for i in range(len(points) - 1):
        (ax, ay), (bx, by) = points[i], points[i + 1]
        dx, dy = bx - ax, by - ay
        t = unit(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))
        out = np.maximum(out, r[i] + (r[i + 1] - r[i]) * t - hyp(x - ax - t * dx, y - ay - t * dy))
    return out


# ---------- the pictures: x to the right, y upward, both from -1 to 1. They give light, or (light, cover) ----------
def glow(x, y):
    d = hyp(x, y)
    l = (1 - soft(0, 1, d)) ** 1.7
    return l, l * 0.35


def star(x, y):
    d = hyp(x, y)
    arms = exp(-np.abs(y) * (26 + 30 * np.abs(x))) + exp(-np.abs(x) * (34 + 40 * np.abs(y))) * 0.8
    u, v = (x + y) * 0.707, (x - y) * 0.707
    small = (exp(-np.abs(v) * 40) + exp(-np.abs(u) * 40)) * (1 - soft(0.05, 0.42, d)) * 0.5
    return arms * (1 - soft(0.05, 1, d)) ** 1.5 + small + exp(-d * 9)


def ember(x, y):
    d, a = polar(x, y)
    r = 0.55 + 0.22 * cloud(cos(a) * 1.6 + 5, sin(a) * 1.6 + 5, 3)
    return soft(r, r * 0.35, d) + 0.3 * (1 - soft(0, 1, d)) ** 2


def streak(x, y):
    k = unit((x + 1) / 1.8)
    head = np.where(x > 0.8, sqrt(unit(1 - ((x - 0.8) / 0.2) ** 2)), 1)
    wide = 0.62 * k**1.7 * head + 1e-4
    core = exp(-((y / (wide * 0.42)) ** 2)) * k**1.4 * head
    return core + 0.45 * k**2 * (1 - soft(0, 1, np.abs(y) / wide))


def cut(x, y):
    """One clean cut: a needle of light, thickest a little past its middle."""
    k = unit(1 - np.abs(x - 0.12) / np.where(x < 0.12, 1.1, 0.86))
    wide = 0.5 * k**1.25 + 1e-4
    bend = 0.18 * (1 - x * x) - 0.1
    e = np.abs(y - bend) / wide
    return exp(-((e / 0.42) ** 2)) * soft(0, 0.12, k) + 0.35 * (1 - soft(0, 1, e)) * k


def shock(x, y):
    d, a = polar(x, y)
    rag = cloud(a / TAU * 24 + 24, d * 1.5, 1, 4, 24)
    rim = 0.86 + (rag - 0.5) * 0.07
    front = exp(-(((d - rim) / 0.022) ** 2)) + 0.5 * exp(-(((d - rim + 0.045) / 0.035) ** 2))
    rays = cloud(a / TAU * 90 + 90, d * 2.2, 2, 2, 90) ** 3 * 2.6
    tail = soft(0.32, 0.86, d) ** 2.2 * (d < rim) * (0.12 + rays)
    return (front * (0.7 + 0.6 * rag) + tail) * soft(1, 0.95, d)


def shout(x, y):
    """Broken waves of a roar, one inside the other."""
    d, a = polar(x, y)
    out = 0
    for r, w, n, s in [(0.88, 0.028, 7, 0.0), (0.7, 0.02, 9, 0.4), (0.54, 0.014, 11, 0.9)]:
        part = (a / TAU * n + s + 0.12 * cloud(a / TAU * 12 + 12, r * 9, 4, 2, 12)) % 1
        long = soft(0.06, 0.3, part) * soft(0.86, 0.6, part)
        out = out + exp(-(((d - r + 0.03 * (part - 0.5) ** 2 * 4) / (w * (0.25 + long))) ** 2)) * long
    return out


def crescent(x, y):
    """What a blade leaves in the air, its middle to the right."""
    d, a = polar(x, y)
    a = np.abs(a) / 1.35
    deep = 0.44 * unit(1 - a * a) + 1e-3
    k = unit((d - (0.95 - deep)) / deep)
    lines = 0.45 + 0.9 * cloud(d * 34, a * 1.3 + 3, 5, 3)
    edge = exp(-(((d - 0.93) / (0.024 * unit(1.1 - a) + 1e-3)) ** 2))
    return ((k**2.4 * lines * 0.8 + edge) * soft(0.99, 0.95, d) * unit(1 - a**3)) * (a < 1)


def swirl(x, y):
    """Air that goes round: long thin arcs running inward."""
    d, a = polar(x, y)
    out = 0
    for i in range(9):
        r = 0.3 + 0.62 * dice(i, 3)
        at = ((a - TAU * dice(i, 8)) / TAU) % 1
        long = 0.3 + 0.3 * dice(i, 5)
        k = unit(at / long)
        out = out + exp(-(((d - r + 0.12 * (1 - k)) / (0.006 + 0.02 * k * dice(i, 6) + 0.006 * k)) ** 2)) * k**1.5 * (at < long) * soft(1, 0.93, k)
    return out + 0.16 * soft(0.2, 0.7, d) * soft(1, 0.8, d) * cloud(a / TAU * 14 + 14 + d * 3, d * 7, 7, 3, 14)


def burst(x, y):
    """The flare of something striking: rays of many lengths."""
    d, a = polar(x, y)
    out = exp(-d * 6)
    for i in range(26):
        way = TAU * (i + 0.8 * dice(i, 1)) / 26
        off = np.abs((a - way + np.pi) % TAU - np.pi)
        long = 0.38 + 0.6 * dice(i, 2) ** 1.6
        k = unit(d / long)
        out = out + exp(-((off * d / (0.018 * (1 - k) * (0.6 + dice(i, 4)) + 1e-4)) ** 2)) * (1 - k) ** 0.6 * soft(0.02, 0.12, d) * (off < 0.5)
    return out


_FLAME = {}


def fire(n):
    def one(x, y):
        up = unit((y + 1) / 2)
        t = n / 8
        out = np.zeros_like(x)
        # Three tongues, each with a time of its own, torn by what rises through them.
        for px, tall, w, s in [(0.0, 1.0, 0.5, 0), (-0.36, 0.62, 0.32, 3), (0.38, 0.7, 0.34, 6)]:
            u = up / (tall * (0.9 + 0.12 * sin(TAU * (t + s / 9))))
            sway = 0.34 * sin(u * 4.2 - TAU * (t + s / 7)) * u + (cloud(u * 3 - t * 0 + s, t * 0 + s * 1.3, 11, 2) - 0.5) * 0.5 * u
            wide = w * sqrt(unit(u * 4.5)) * unit(1 - u) ** 0.7
            out = np.maximum(out, (1 - np.abs(x - px * (1 - 0.35 * u) - sway) / (wide + 0.015)) * (u < 1))
        torn = cloud(x * 3.4 + 4, up * 4 - t * 8 + 40, 12, 4)
        f = out - unit(1.25 - torn * 1.75) * (0.3 + 0.95 * up)
        shape = soft(0.0, 0.2, f) * soft(0, 0.06, up)
        hot = soft(0.12, 0.85, f) * unit(1 - 0.95 * up)
        return shape * (0.3 + 0.66 * hot) * (0.75 + 0.35 * torn), shape * 0.85
    return one


def smoke(n):
    def one(x, y):
        d = hyp(x, y)
        at = lambda u, v: cloud(u * 1.7 + 9 + n * 7.3, v * 1.7 + 4 + n * 3.1, 20, 5)
        c, above = at(x, y), at(x - 0.1, y + 0.16)
        a = soft(0.0, 0.42, 1.3 * c - 0.16 - 0.75 * d**1.5) * soft(1, 0.75, d) * 0.9
        lit = unit(0.55 + 0.95 * (c - above) + 0.22 * y)
        return a * lit, a
    return one


def shaft(x, y):
    """Light standing on the ground: many thin rays, strong at the foot."""
    up = (y + 1) / 2
    e = np.abs(x)
    rays = 0.35 + 1.1 * cloud(x * 6 + 20, up * 0.7, 31, 3) ** 2
    core = exp(-((x / 0.2) ** 2)) * 0.8
    l = (rays * exp(-((x / 0.52) ** 2) * 1.6) + core) * unit(1 - up) ** 1.25 * soft(0, 0.05, up) * soft(1, 0.75, e)
    return l, l * 0.4


def _crack(seed, n):
    rng = np.random.default_rng(seed)
    out = []
    for i in range(n):
        a = TAU * (i + rng.uniform(-0.32, 0.32)) / n
        far, at, p = rng.uniform(0.6, 0.96), 0.03, []
        while at < far:
            p.append((at * cos(a), at * sin(a)))
            if len(p) > 1 and rng.random() < 0.5:
                b, q = a + rng.choice([-1, 1]) * rng.uniform(0.5, 1.0), [p[-1]]
                for _ in range(rng.integers(1, 4)):
                    step = rng.uniform(0.06, 0.12)
                    q.append((q[-1][0] + step * cos(b), q[-1][1] + step * sin(b)))
                    b += rng.uniform(-0.5, 0.5)
                out.append((q, 0.5))
            a += rng.uniform(-0.2, 0.2)
            at += rng.uniform(0.09, 0.17)
        out.append((p, 1.0))
    return out


def crack(x, y):
    """Broken ground, glowing from below."""
    l, c = 0, 0
    for p, w in _crack(4, 9):
        l = np.maximum(l, stroke(x, y, p, 0.02 * w, 0.85))
        c = np.maximum(c, stroke(x, y, p, 0.055 * w, 0.8))
    d = hyp(x, y)
    return l * soft(1, 0.35, d) + 0.35 * exp(-d * 5), unit(c * 1.15 + 0.7 * exp(-((d / 0.2) ** 2)))


def scorch(x, y):
    """Burnt ground, with veins that still glow."""
    d, a = polar(x, y)
    ray = cloud(cos(a) * 2.6 + 5, sin(a) * 2.6 + 5, 41, 4)
    cover = soft(0.62 + ray * 0.6, 0.16 + ray * 0.45, d) * (0.62 + 0.5 * cloud(x * 5 + 8, y * 5 + 8, 42))
    v = np.abs(cloud(x * 3.2 + 3, y * 3.2 + 6, 43, 3) - 0.5)
    veins = exp(-((v / 0.022) ** 2)) * soft(0.85, 0.1, d) * cover
    return veins * 0.9, unit(cover)


def _ring(d, r, w):
    return line(d - r, w)


# Letters of no tongue: hooks, bows and dots.
_RUNES = [
    [[(-0.6, 0.8), (0.1, 0.9), (0.6, 0.3), (0.3, -0.3), (-0.3, -0.2)], [(0, -0.7), (0.02, -0.8)]],
    [[(-0.5, -0.9), (-0.6, 0), (-0.1, 0.8), (0.5, 0.5)], [(-0.55, -0.1), (0.4, -0.2), (0.6, -0.9)]],
    [[(0.6, 0.8), (-0.1, 0.7), (-0.6, 0), (-0.1, -0.7), (0.6, -0.8)], [(0.1, 0), (0.3, 0)]],
    [[(-0.6, 0.5), (0, 0.9), (0.6, 0.5)], [(0, 0.5), (0, -0.4)], [(-0.4, -0.8), (0.4, -0.8)]],
    [[(-0.6, 0.9), (-0.5, 0.1), (0, -0.2), (0.5, 0.1), (0.6, 0.9)], [(0, -0.2), (0.1, -0.9)], [(0, 0.5), (0.02, 0.6)]],
    [[(-0.6, 0.7), (0.5, 0.8)], [(0.5, 0.8), (0.2, 0), (-0.4, -0.3), (-0.3, -0.9), (0.5, -0.8)]],
    [[(-0.5, 0.9), (-0.5, -0.4), (0, -0.9), (0.5, -0.5), (0.4, 0.1), (0, 0.2)]],
    [[(-0.6, 0), (-0.2, 0.7), (0.4, 0.6), (0.6, 0)], [(-0.4, -0.5), (0.4, -0.5)], [(0, 0), (0.02, 0.1)]],
]


def _runes(x, y, r, n, size, first=0, w=0.011):
    d, a = polar(x, y)
    out = 0
    near = np.abs(d - r) < size * 1.5
    for i in range(n):
        at = TAU * (i + 0.5) / n
        u = -x * sin(at) + y * cos(at)
        v = x * cos(at) + y * sin(at) - r
        here = near & (np.abs(u) < size * 1.3) & (v > -r)
        if not here.any():
            continue
        l = np.zeros_like(x)
        for p in _RUNES[(i * 3 + first) % len(_RUNES)]:
            l[here] = np.maximum(l[here], stroke(u[here], v[here], [(px * size * 0.8, py * size) for px, py in p], w))
        out = out + l
    return out


def _poly(x, y, n, r, skip=1, turn=0.0, w=0.011):
    p = [(r * cos(turn + TAU * i / n), r * sin(turn + TAU * i / n)) for i in range(n)]
    out = 0
    for i in range(n):
        out = np.maximum(out, stroke(x, y, [p[i], p[(i + skip) % n]], w))
    return out


def _worn(x, y, l, s):
    return l * (0.62 + 0.6 * cloud(x * 4 + 9, y * 4 + 9, s, 3))


def sun(x, y):
    """The healers' seal: a sun of long and short rays in a ring of letters."""
    d, a = polar(x, y)
    n = 16
    part = (a / TAU * n) % 1 - 0.5
    even = np.floor(a / TAU * n) % 2
    far = np.where(even > 0, 0.62, 0.5)
    k = unit((d - 0.3) / (far - 0.3))
    rays = exp(-((part * TAU / n * d / (0.026 * (1 - k) + 1e-4)) ** 2)) * (d > 0.3) * (k < 1)
    l = _ring(d, 0.94, 0.012) + _ring(d, 0.9, 0.006) * 0.7 + _ring(d, 0.68, 0.009) + _ring(d, 0.27, 0.009) + _runes(x, y, 0.79, 14, 0.062) + rays
    petals = np.abs(d - 0.17 * (1 + 0.45 * cos(a * 8)))
    return _worn(x, y, l + exp(-((petals / 0.009) ** 2)) * 0.9, 51)


def pact(x, y):
    """The dark seal: a five-pointed star, thorns on its rim, an eye in the middle."""
    d, a = polar(x, y)
    n = 20
    part = np.abs((a / TAU * n + 0.18 * (d - 0.88) * 20) % 1 - 0.5) * TAU / n * d
    thorn = exp(-((part / (0.05 * unit((0.99 - d) / 0.11) + 1e-4)) ** 2)) * (d > 0.88) * (d < 0.99)
    l = _ring(d, 0.88, 0.012) + _ring(d, 0.67, 0.008) + thorn * 0.9 + _poly(x, y, 5, 0.67, 2, np.pi / 2) + _runes(x, y, 0.775, 12, 0.058, 4)
    eye = np.abs(y) - 0.13 * unit(1 - (x / 0.2) ** 2)
    l = l + exp(-((eye / 0.012) ** 2)) * (np.abs(x) < 0.2) + exp(-((hyp(x * 2.4, y) / 0.075) ** 2))
    return _worn(x, y, l, 52)


def arcane(x, y):
    """The mages' seal: a star of seven points, a small circle on each."""
    d, a = polar(x, y)
    l = _ring(d, 0.94, 0.013) + _ring(d, 0.72, 0.008) + _poly(x, y, 7, 0.72, 3, np.pi / 2, 0.009) + _runes(x, y, 0.83, 16, 0.058, 2)
    for i in range(7):
        at = TAU * i / 7 + np.pi / 2
        o = hyp(x - 0.72 * cos(at), y - 0.72 * sin(at))
        l = l * soft(0.06, 0.09, o) + _ring(o, 0.075, 0.009) + exp(-((o / 0.025) ** 2))
    return _worn(x, y, l * soft(0.13, 0.17, d) + _ring(d, 0.16, 0.01) + exp(-((d / 0.06) ** 2)), 53)


def banner(x, y):
    """The war seal: blades pointing outward round a shield ring."""
    d, a = polar(x, y)
    n = 8
    off = np.abs((a / TAU * n) % 1 - 0.5) * TAU / n * d
    k = unit((d - 0.5) / 0.46)
    blade = np.where(k < 0.3, k / 0.3, (1 - k) / 0.7) * 0.062
    edge = exp(-(((off - blade) / 0.008) ** 2)) + exp(-((off / 0.005) ** 2)) * 0.6
    l = edge * (k > 0) * (k < 1) + _ring(d, 0.5, 0.013) + _ring(d, 0.44, 0.006) + _ring(d, 0.72, 0.007) * soft(0.07, 0.1, off) + _runes(x, y, 0.33, 9, 0.058, 6)
    return _worn(x, y, l, 54)


def thorns(x, y):
    """A crown of thorns, its points inward."""
    d, a = polar(x, y)
    l, c = 0, 0
    for i in range(3):
        r = 0.8 + 0.05 * sin(a * 5 + i * TAU / 3) + 0.02 * sin(a * 11 + i)
        l = l + exp(-(((d - r) / 0.014) ** 2)) * (0.7 + 0.3 * cos(a * 5 + i * TAU / 3))
    for i in range(22):
        at = TAU * (i + 0.5 * dice(i, 2)) / 22
        r = 0.79 + 0.04 * sin(at * 5 + i)
        inward = 0.2 + 0.16 * dice(i, 4) if i % 3 else -0.12
        l = np.maximum(l, stroke(x, y, [(r * cos(at), r * sin(at)), ((r - inward * 0.5) * cos(at + 0.05), (r - inward * 0.5) * sin(at + 0.05)), ((r - inward) * cos(at + 0.13), (r - inward) * sin(at + 0.13))], 0.024, 0.92))
    return l


def web(x, y):
    d, a = polar(x, y)
    n = 9
    rng = np.random.default_rng(7)
    ways = [TAU * (i + rng.uniform(-0.2, 0.2)) / n for i in range(n)]
    l = 0
    for w in ways:
        l = np.maximum(l, stroke(x, y, [(0, 0), (0.96 * cos(w), 0.96 * sin(w))], 0.013, 0.35))
    for r in (0.2, 0.36, 0.53, 0.71, 0.88):
        for i in range(n):
            u, v = ways[i], ways[(i + 1) % n] + (TAU if i == n - 1 else 0)
            q, s = r * rng.uniform(0.95, 1.05), r * rng.uniform(0.95, 1.05)
            m = (u + v) / 2
            l = np.maximum(l, stroke(x, y, [(q * cos(u), q * sin(u)), (r * 0.86 * cos(m), r * 0.86 * sin(m)), (s * cos(v), s * sin(v))], 0.008))
    return l * (0.75 + 0.4 * cloud(x * 5 + 9, y * 5 + 9, 8)) + 0.12 * exp(-d * 3)


def orb(x, y):
    """A bubble of light: bright at its rim, a gleam high on the left."""
    d, a = polar(x, y)
    r = d / 0.92
    inside = d < 0.92
    rim = unit(r) ** 6 * inside * 0.75 + exp(-(((d - 0.91) / 0.016) ** 2)) * 0.8
    veil = cloud(x * 2.2 + 5 + 0.7 * y, y * 2.2 + 5, 61, 3)
    bands = exp(-(((veil - 0.5) / 0.035) ** 2)) * inside * 0.28 * unit(r) ** 1.5
    gleam = exp(-(((d - 0.72) / 0.05) ** 2)) * exp(-(((a - 2.25) / 0.38) ** 2)) * 0.9 + exp(-((hyp(x - 0.42, y + 0.5) / 0.05) ** 2)) * 0.5
    l = rim + bands + gleam
    return l, unit(l * 0.5 + 0.1 * inside)


def shield(x, y):
    """A knight's shield of light."""
    top = 0.8 - 0.1 * np.abs(x) ** 2
    side = np.where(y > 0.1, 0.68, 0.68 * sqrt(unit(1 - ((y - 0.1) / -1.02) ** 2)))
    inside = np.minimum(np.minimum(side - np.abs(x), top - y), (y + 0.92) * 0.8)
    edge = line(inside - 0.03, 0.017) + line(inside - 0.12, 0.008) * 0.7
    cross = sum(exp(-(((y - at + 0.55 * np.abs(x)) / 0.026) ** 2)) for at in (-0.12, -0.32, -0.52)) * soft(0.15, 0.2, inside)
    star_ = (_poly(x, y - 0.32, 4, 0.24, 1, 0, 0.014) + _poly(x, y - 0.32, 4, 0.1, 1, 0, 0.012)) * (inside > 0.12)
    fill = 0.2 * (inside > 0) * (0.4 + 0.6 * soft(-1, 1, y)) * (0.6 + 0.7 * cloud(x * 2 + 5, y * 5 + 5, 62))
    return edge + 0.5 * cross + star_ + fill, unit(edge * 0.8 + star_ * 0.5 + 0.42 * (inside > 0))


def hand(n):
    """A dead hand out of the ground, clutching."""
    def one(x, y):
        g = [0.0, 0.5][n]
        y = y + 0.02
        far = solid(x, y, [(0.1 - 0.1 * g, -1.1), (0.02, -0.45), (0.0, -0.1)], [0.15, 0.1, 0.12])
        far = np.maximum(far, solid(x, y, [(-0.13, 0.02), (0.13, 0.05)], [0.14, 0.13]))
        for i, (px, long, lean) in enumerate([(-0.21, 0.5, -0.32), (-0.07, 0.66, -0.1), (0.08, 0.64, 0.1), (0.22, 0.5, 0.3)]):
            lean -= g * 0.18
            k = (px + lean * 0.55, 0.1 + long * (0.52 - 0.12 * g))
            t = (k[0] + lean * 0.35 + 0.12 + g * 0.12, k[1] + long * (0.44 - 0.26 * g))
            e = (t[0] + 0.12 + g * 0.06, t[1] + 0.03 - 0.16 * g)
            far = np.maximum(far, solid(x, y, [(px, 0.08), k, t, e], [0.066, 0.058, 0.043, 0.008]))
        thumb = [(-0.18, -0.06), (-0.42, 0.12), (-0.44 + 0.1 * g, 0.36), (-0.36 + 0.14 * g, 0.46)]
        far = np.maximum(far, solid(x, y, thumb, [0.075, 0.058, 0.04, 0.008]))
        foot = soft(-0.98, -0.55, y)
        a = soft(0, 0.022, far) * foot
        rim = exp(-((far / 0.02) ** 2)) * foot
        bone = 0.3 + 0.35 * soft(0.0, 0.1, far) * cloud(x * 5 + 5, y * 2.4 + 5, 71, 3) + 0.25 * unit(-x * 2 + 0.2)
        return a * bone * 0.8 + rim * 0.8, a * 0.95
    return one


def spire(n):
    """A shard standing out of the ground, cut in planes: ice or stone, as its colour says."""
    def one(x, y):
        out, cover = 0, 0
        for px, top, w, lean, tone in [[(-0.38, 0.05, 0.2, -0.3, 0.55), (0.42, -0.1, 0.18, 0.28, 0.75), (0.02, 0.9, 0.3, 0.05, 1.0)], [(0.36, 0.3, 0.2, 0.3, 0.6), (-0.42, -0.25, 0.17, -0.3, 0.7), (-0.06, 0.78, 0.31, -0.12, 1.0)]][n]:
            up = unit((y + 1) / (top + 1))
            mid = px + lean * up
            half = w * np.where(up < 0.62, 0.72 + 0.28 * up / 0.62, 1 - (up - 0.62) / 0.38)
            half = np.where(y < top, half, 0)
            e = (x - mid) / np.maximum(half, 1e-3)
            a = soft(1.0, 0.94, np.abs(e)) * (y < top)
            ridge = 0.25 - 0.35 * up
            l = np.where(e < ridge, 0.72, 0.3) * tone * (0.7 + 0.5 * cloud(x * 3 + 5, y * 6 + 5, 72)) + 0.35 * exp(-(((e - ridge) / 0.05) ** 2)) + 0.4 * exp(-(((np.abs(e) - 0.95) / 0.06) ** 2))
            out = out * (1 - a) + l * a
            cover = np.maximum(cover, a)
        foot = soft(-1, -0.7, y)
        return out * foot, cover * foot
    return one


def bolt(n):
    """Lightning from left to right, with side branches."""
    rng = np.random.default_rng(90 + n)

    def path(a, b, rough, depth):
        p = [a, b]
        for _ in range(depth):
            q = [p[0]]
            for i in range(len(p) - 1):
                m = ((p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2 + rng.uniform(-rough, rough))
                q += [m, p[i + 1]]
            p, rough = q, rough * 0.55
        return p
    main = path((-1, 0), (1, 0), 0.62, 5)
    sides = []
    for i in rng.choice(np.arange(5, 27), 4, replace=False):
        a = main[i]
        sides.append(path(a, (a[0] + rng.uniform(0.2, 0.42), unit(rng.uniform(0, 1)) * 1.5 - 0.75), 0.2, 3))

    def one(x, y):
        # (the picture is four times as wide as it is high)
        s = lambda p, w, t=0.0: stroke(x * 4, y, [(q[0] * 4, q[1]) for q in p], w, t)
        l = s(main, 0.075) + 0.3 * s(main, 0.28)
        for p in sides:
            l = np.maximum(l, s(p, 0.05, 0.7) * 0.8)
        return l * soft(1, 0.9, np.abs(y))
    return one


def arrow(x, y):
    """An arrow with light trailing behind it: its head to the right. (Eight times as wide as high.)"""
    X = x * 8
    shaft_ = exp(-((y / 0.1) ** 2)) * soft(-4.5, 3, X) * (X < 7)
    head = soft(0.05, -0.08, np.abs(y) - (7.8 - X) * 0.32) * (X > 5.9) * (X < 7.8)
    trail = 0.45 * exp(-((y / (0.42 * unit((X + 8) / 13) + 1e-3)) ** 2)) * unit((X + 8) / 14) ** 2 * (X < 6.5)
    return shaft_ * 0.8 + head + trail


def leaf(x, y):
    w = 0.42 * unit(1 - x * x) ** 0.9 * (1 - 0.3 * x)
    e = np.abs(y - 0.12 * x * x) / (w + 1e-3)
    a = soft(1, 0.85, e)
    return a * (0.55 + 0.4 * (y > 0.12 * x * x)) + 0.5 * a * exp(-((e / 0.14) ** 2)), a * 0.7


def wisp(x, y):
    """A soul on its way up: a curl of pale smoke with a hollow face."""
    up = unit((y + 1) / 2)
    mid = 0.3 * sin(up * 6.5 + 0.6) * (1 - up) ** 0.7
    w = 0.03 + 0.36 * up**1.4 * soft(1.0, 0.72, up)
    e = (x - mid) / w
    veil = 0.45 + 0.8 * cloud(e * 1.5 + 5, up * 5 + 5, 81, 4)
    l = exp(-(e**2)) * veil * soft(0, 0.25, up) * soft(0.98, 0.84, up)
    hx, hy = 0.02, 0.44
    skull = soft(0.29, 0.12, hyp((x - hx) / (0.95 + 0.35 * unit(y - hy)), (y - hy) / 1.05)) * veil
    s_ = np.abs(x - hx)
    eyes = soft(0.07, 0.03, hyp(s_ - 0.11, (y - hy) * 1.25 - 0.35 * (s_ - 0.11)))
    l = np.maximum(l * 0.75, skull * 0.8) * (1 - 0.9 * unit(eyes))
    return l, unit(l * 0.6 + 0.5 * unit(eyes))


def bone(x, y):
    a = solid(x, y, [(-0.62, 0), (0.62, 0)], [0.13, 0.13])
    for s in (-1, 1):
        for t in (-1, 1):
            a = np.maximum(a, 0.21 - hyp(x - s * 0.7, y - t * 0.17))
    c = soft(0, 0.05, a)
    return c * (0.55 + 0.45 * soft(-0.3, 0.3, y)), c


def splash(x, y):
    """Drops flung outward from the middle."""
    d, a = polar(x, y)
    l = 0
    for i in range(34):
        way, r = TAU * dice(i, 1), 0.2 + 0.72 * dice(i, 2) ** 0.8
        s = 0.018 + 0.042 * dice(i, 3) * (1.1 - r)
        u = x * cos(way) + y * sin(way) - r
        v = -x * sin(way) + y * cos(way)
        l = np.maximum(l, soft(1.1, 0.5, hyp(u / (s * 2.4), v / s)))
    c = 0.3 + 0.14 * cloud(cos(a) * 2.4 + 5, sin(a) * 2.4 + 5, 91, 3) * 2
    pool = soft(c, c - 0.1, d + 0.12)
    return np.maximum(l, pool) * (0.6 + 0.4 * cloud(x * 4 + 5, y * 4 + 5, 92)), unit(np.maximum(l, pool) * 0.9)


def bottle(x, y):
    """A small bottle being emptied: its bottom up, its neck down, the light in what is still in it. (Twice as high as wide.)"""
    y = y * 2
    belly = np.maximum(np.abs(x) - 0.5, np.abs(y - 0.7) - 0.75)
    round_ = hyp(np.maximum(np.abs(x) - 0.5, 0), np.maximum(np.abs(y - 0.7) - 0.75, 0)) - 0.36
    neck = np.maximum(np.abs(x) - 0.3, np.abs(y + 0.8) - 0.6)
    lip = np.maximum(np.abs(x) - 0.46, np.abs(y + 1.35) - 0.16)
    d = np.minimum(np.minimum(np.where(belly < 0, belly - 0.36, round_), neck), lip)
    glass = soft(0.05, -0.05, d)
    rim = exp(-(((d + 0.1) / 0.09) ** 2))
    wet = soft(0.95, 0.75, y) * soft(-0.1, -0.24, d)
    shine_ = soft(0.2, 0.05, hyp((x + 0.36) * 1.6, y - 0.75))
    return glass * (0.28 + 0.5 * rim + 0.45 * wet) + shine_, glass


# Where each stands: name, how wide and high, its pictures (more than one: beside each other, played in turn).
ALL = [
    ('shock', 256, 256, [shock]), ('crescent', 256, 256, [crescent]), ('crack', 256, 256, [crack]), ('scorch', 256, 256, [scorch]),
    ('sun', 256, 256, [sun]), ('pact', 256, 256, [pact]), ('arcane', 256, 256, [arcane]), ('banner', 256, 256, [banner]),
    ('thorns', 256, 256, [thorns]), ('web', 256, 256, [web]), ('swirl', 256, 256, [swirl]), ('shout', 256, 256, [shout]),
    ('burst', 256, 256, [burst]), ('hand', 128, 256, [hand(0), hand(1)]), ('spire', 128, 256, [spire(0), spire(1)]), ('shaft', 128, 256, [shaft]),
    ('wisp', 128, 256, [wisp]),
    ('fire', 128, 192, [fire(i) for i in range(8)]), ('smoke', 128, 128, [smoke(i) for i in range(4)]), ('orb', 192, 192, [orb]), ('shield', 160, 192, [shield]), ('splash', 128, 128, [splash]),
    ('bolt', 256, 64, [bolt(i) for i in range(4)]), ('streak', 128, 32, [streak]), ('cut', 256, 64, [cut]),
    ('arrow', 256, 32, [arrow]), ('glow', 96, 96, [glow]), ('spark', 96, 96, [star]), ('leaf', 48, 48, [leaf]), ('ember', 32, 32, [ember]), ('bone', 64, 64, [bone]),
    ('bottle', 48, 96, [bottle]),
]


def picture(how, w, h, seed):
    """One picture as three layers."""
    n = FINE
    x, y = np.meshgrid((np.arange(w * n) + 0.5) / (w * n) * 2 - 1, 1 - (np.arange(h * n) + 0.5) / (h * n) * 2)
    # (nothing reaches the rim of its place: a hair of black lies between one picture and the next)
    rim = 1 + 4.0 / min(w, h)
    x, y = x * (1 + 4.0 / w), y * (1 + 4.0 / h)
    got = how(x, y)
    light, cover = got if isinstance(got, tuple) else (got, None)
    small = lambda v: np.asarray(v * np.ones_like(x)).reshape(h, n, w, n).mean((1, 3))
    light = small(unit(light))
    if cover is None:
        # The dark round what shines: as wide as a line and a half, so that it stands out before bright ground.
        im = Image.fromarray((light * 255).astype('uint8'))
        cover = np.maximum(np.asarray(im.filter(ImageFilter.GaussianBlur(min(w, h) / 90)), dtype=float) / 255 * 1.5, light)
    else:
        cover = small(unit(cover))
    fit = lambda k: (np.arange(k) + 0.5) / k * 2 - 1
    u, v = np.meshgrid(fit(w) * w / 128, fit(h) * h / 128)
    grain = cloud(u * 4 + 11, v * 4 + 7, seed, 4)
    grain = unit((grain - 0.22) / 0.56)
    edge = np.minimum(np.minimum(np.arange(w), np.arange(w)[::-1])[None, :], np.minimum(np.arange(h), np.arange(h)[::-1])[:, None])
    hush = unit((edge - 0.5) / 2)
    return np.stack([light * hush, grain, unit(cover) * hush], 2)


def trim(cells):
    """How to cut the place of a picture (all its frames): left, top, right and bottom as parts of it, how much its corners
    can go (1: it becomes eight-sided) and how large the hole in its middle can be, with nothing to be seen lost."""
    seen = (np.maximum(cells[..., 0], cells[..., 2]) > 0.035).any(0)
    h, w = seen.shape
    ys, xs = np.where(seen)
    l, r, t, b = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    x = np.abs(xs + 0.5 - (l + r) / 2) / ((r - l) / 2)
    y = np.abs(ys + 0.5 - (t + b) / 2) / ((b - t) / 2)
    cut = np.floor(unit((2 - (x + y).max()) / 0.586) * 31) / 31
    hole = np.maximum(np.maximum(x, y), (x + y) / (2 - 0.586 * cut)).min() * 0.96
    hole = np.floor(hole * 31) / 31 if hole > 0.15 else 0
    return [round(float(v), 4) for v in (l / w, t / h, r / w, b / h, cut, hole)]


def main():
    sheet = np.zeros((HIGH, WIDE, 3))
    where, x, y, row = {}, 0, 0, 0
    for i, (name, w, h, hows) in enumerate(ALL):
        wide = w * len(hows)
        if x + wide > WIDE:
            x, y, row = 0, y + row, 0
        assert y + h <= HIGH, (name, x, y)
        for k, how in enumerate(hows):
            sheet[y:y + h, x + k * w:x + (k + 1) * w] = picture(how, w, h, i + 1)
        cells = np.stack([sheet[y:y + h, x + k * w:x + (k + 1) * w] for k in range(len(hows))])
        where[name] = [x, y, w, h, len(hows)] + trim(cells)
        x, row = x + wide, max(row, h)
    print('used to', y + row, 'of', HIGH)
    Image.fromarray((unit(sheet) * 255 + 0.5).astype('uint8')).save(TO + 'sheet.png', optimize=True)
    with open(TO + 'sheet.json', 'w') as f:
        f.write('{\n' + ',\n'.join('  "%s": %s' % (n, json.dumps(v)) for n, v in where.items()) + '\n}\n')
    print(os.path.getsize(TO + 'sheet.png'))


main()
