#!/usr/bin/env python3
"""Makes the drawn pictures into two fonts for Godot, so any line of words can hold them.

    pip install fonttools brotli
    node tools/godot-check/ui/pictures.mjs /tmp/pictures.json
    python3 tools/godot-check/ui/pictures.py /tmp/pictures.json godot/ui/fonts

pictures-lit.ttf for dark ground, pictures-ink.ttf for gold buttons and parchment. Each emoji of the
wording is a letter in them, drawn by js/pictoart.js as SVG, so it is sharp at every size. The plain
signs our own fonts lack (arrows, crosses, ticks) are ordinary letters there, in the words' colour.
"""
import json
import math
import sys

from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import newTable
from fontTools.ttLib.tables.S_V_G_ import SVGDocument

EM = 1000
MID = 340  # how high over the line the middle of a picture stands
SLIM = {'★': (960, 1000), '◆': (900, 980), '⌖': (1000, 1000), '⚫': (1000, 1000)}  # sign: (room it takes, its size)
WIDE = (1230, 1180)


def body(layers, tone):
    out = []
    for layer in layers:
        how, rest = layer[0], layer[1:]
        wide, d = rest.split(':', 1)
        col = tone[how.lower()]
        line = lambda c, w: f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w:g}" stroke-linecap="round" stroke-linejoin="round"/>'
        if how in 'kw':
            out.append(line(col, float(wide or 1.5) or 1.5))
        elif how in 'ABC':
            out.append(line(tone['k'], float(wide) + 2))
            out.append(line(col, float(wide)))
        else:
            out.append(f'<path d="{d}" fill="{col}"/>')
            if how != 'K':
                out.append(line(tone['k'], 1.3))
    return ''.join(out)


# ---------- the plain signs ----------
def bar(pen, x1, y1, x2, y2, w=90):
    """A straight stroke with square ends."""
    a = math.atan2(y2 - y1, x2 - x1)
    dx, dy = math.cos(a) * w / 2, math.sin(a) * w / 2
    pts = [
        (x1 - dx + dy, y1 - dy - dx),
        (x1 - dx - dy, y1 - dy + dx),
        (x2 + dx - dy, y2 + dy + dx),
        (x2 + dx + dy, y2 + dy - dx),
    ]
    poly(pen, pts)


def poly(pen, pts):
    pen.moveTo(tuple(map(round, pts[0])))
    for p in pts[1:]:
        pen.lineTo(tuple(map(round, p)))
    pen.closePath()


def arc(pen, x, y, r, a1, a2, w=80):
    """Part of a ring, in short straight pieces, all turning the same way as bar()."""
    n = max(8, int(abs(a2 - a1) / 12))
    at = [math.radians(a1 + (a2 - a1) * i / n) for i in range(n + 1)]
    out = [(x + (r + w / 2) * math.cos(a), y + (r + w / 2) * math.sin(a)) for a in at]
    inn = [(x + (r - w / 2) * math.cos(a), y + (r - w / 2) * math.sin(a)) for a in at]
    poly(pen, (inn + out[::-1]) if a2 > a1 else (out + inn[::-1]))


def arrow(pen, deg, x=450, y=350, half=300, head=200):
    a = math.radians(deg)
    tip = (x + half * math.cos(a), y + half * math.sin(a))
    bar(pen, x - half * math.cos(a), y - half * math.sin(a), *tip, 80)
    for side in (140, -140):
        b = math.radians(deg + side)
        bar(pen, *tip, tip[0] + head * math.cos(b), tip[1] + head * math.sin(b), 80)


def cross(pen):
    bar(pen, 200, 100, 700, 600)
    bar(pen, 200, 600, 700, 100)


def tick(pen):
    bar(pen, 170, 330, 370, 120)
    bar(pen, 370, 120, 740, 620)


def star4(pen):
    pts = []
    for i in range(8):
        r = 380 if i % 2 == 0 else 105
        a = math.radians(90 - i * 45)
        pts.append((450 + r * math.cos(a), 350 + r * math.sin(a)))
    poly(pen, pts)


def info(pen):
    arc(pen, 500, 350, 370, 0, 360, 70)
    bar(pen, 500, 190, 500, 380, 90)
    bar(pen, 500, 520, 500, 530, 90)


def swap(pen):
    for y, deg, x in ((500, 0, 1), (200, 180, -1)):
        bar(pen, 160, y, 840, y, 80)
        tip = 850 if x > 0 else 150
        bar(pen, tip, y, tip - 170 * x, y + 140, 80)
        bar(pen, tip, y, tip - 170 * x, y - 140, 80)


def turn(pen, way):
    """Round and back: way 1 turns to the right, -1 to the left."""
    if way > 0:
        arc(pen, 480, 300, 280, 200, 20)
        tip = (480 + 280 * math.cos(math.radians(20)), 300 + 280 * math.sin(math.radians(20)))
        bar(pen, *tip, tip[0] - 210, tip[1] + 40, 80)
        bar(pen, *tip, tip[0] + 60, tip[1] + 200, 80)
    else:
        arc(pen, 480, 300, 280, -20, 160)
        tip = (480 + 280 * math.cos(math.radians(160)), 300 + 280 * math.sin(math.radians(160)))
        bar(pen, *tip, tip[0] + 210, tip[1] + 40, 80)
        bar(pen, *tip, tip[0] - 60, tip[1] + 200, 80)


def plus(pen):
    bar(pen, 180, 350, 720, 350)
    bar(pen, 450, 80, 450, 620)


SIGNS = {
    '✕': (900, cross), '✗': (900, cross), '✓': (900, tick), '✦': (900, star4), 'ⓘ': (1000, info),
    '＋': (900, plus), '⇄': (1000, swap),
    '▾': (700, lambda p: poly(p, [(130, 480), (570, 480), (350, 180)])),
    '▸': (700, lambda p: poly(p, [(200, 120), (200, 580), (520, 350)])),
    '↷': (960, lambda p: turn(p, 1)), '↶': (960, lambda p: turn(p, -1)), '↻': (960, lambda p: turn(p, 1)),
}
for ch, deg in {'→': 0, '↗': 45, '↑': 90, '↖': 135, '←': 180, '↙': 225, '↓': 270, '↘': 315}.items():
    SIGNS[ch] = (900, lambda p, d=deg: arrow(p, d))


def font(data, side, out):
    names, cmap, widths, glyphs, docs, joined = ['.notdef', 'space', 'fe0f', 'zwj'], {}, {}, {}, [], []
    cmap.update({0x20: 'space', 0xFE0F: 'fe0f', 0x200D: 'zwj'})
    empty = TTGlyphPen(None).glyph()
    for n in names:
        widths[n], glyphs[n] = (260 if n == 'space' else 0), empty
    for ch, (room, draw) in SIGNS.items():
        n = f'u{ord(ch):04X}'
        pen = TTGlyphPen(None)
        draw(pen)
        names.append(n)
        cmap[ord(ch)], widths[n], glyphs[n] = n, room, pen.glyph()
    # (Every picture's box is an outline too: what draws letters without colour still leaves its room.)
    for sign, pic in data['of'].items():
        points = [ord(c) for c in sign]
        n = 'p' + '_'.join(f'{c:X}' for c in points)
        room, size = SLIM.get(sign, WIDE)
        tone = {**data['palette'][side], **data['kept'].get(pic, {}).get(side, {})}
        names.append(n)
        widths[n], glyphs[n] = room, empty
        if len(points) == 1:
            cmap[points[0]] = n
        else:
            joined.append((points, n))
        x, y, k = (room - size) / 2, -MID - size / 2, size / 32
        docs.append((n, f'<g transform="translate({x:g} {y:g}) scale({k:g})">{body(data["art"][pic], tone)}</g>'))
    for points, _ in joined:  # (a joined sign's first and last need a letter of their own)
        for c in points:
            if c not in cmap:
                n = f'x{c:X}'
                names.append(n)
                cmap[c], widths[n], glyphs[n] = n, 0, empty
    fb = FontBuilder(EM, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({n: (w, 0) for n, w in widths.items()})
    fb.setupHorizontalHeader(ascent=1011, descent=-353)
    fb.setupNameTable({'familyName': 'Skyhold Pictures ' + side, 'styleName': 'Regular'})
    fb.setupOS2(sTypoAscender=1011, sTypoDescender=-353, usWinAscent=1011, usWinDescent=353)
    fb.setupPost()
    svg = fb.font['SVG '] = newTable('SVG ')
    ids = {n: i for i, n in enumerate(names)}
    svg.docList = [
        SVGDocument(f'<svg xmlns="http://www.w3.org/2000/svg" id="glyph{ids[n]}">{b}</svg>', ids[n], ids[n], False)
        for n, b in sorted(docs, key=lambda d: ids[d[0]])
    ]
    rules = ''.join(
        f'  sub {" ".join(cmap[c] for c in points)} by {n};\n  sub {" ".join(cmap[c] for c in points)} fe0f by {n};\n'
        for points, n in joined
    )
    addOpenTypeFeaturesFromString(fb.font, 'feature ccmp {\n' + rules + '} ccmp;\n')
    fb.save(out)


data = json.load(open(sys.argv[1]))
for side, name in (('light', 'lit'), ('dark', 'ink')):
    font(data, side, f'{sys.argv[2]}/pictures-{name}.ttf')
