# The plan of the first zone (docs/proposals/FIRST_ZONE.md), drawn over the road map's own land picture
# (godot/ui/roadmap/land.webp): the whole zone, and one picture for each district. Nothing here is in either game.
#   python firstzone.py <folder>        needs Pillow and fontTools (with brotli, for the game's own fonts)
# Every place is written as a dot of the land picture at 1866 wide (it is 1435 high then).
import sys, os, io, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')
OUT = sys.argv[1]
W, H, SS = 1866, 1408, 2  # a picture's size (twice a 933x704 phone), and how much larger it is drawn to come out smooth
U = 2 * SS  # one dot of the phone's screen, while drawing
TOP = 27  # the land is a little higher than the phone: so many rows are left off at the top
CREAM, INK, GOLD, TEAL, PAPER = (250, 240, 214), (40, 28, 20), (236, 196, 116), (96, 214, 208), (240, 226, 190)

_fonts = {}
def font(name, px):
    if name not in _fonts:
        f = TTFont(os.path.join(ROOT, 'art/fonts', name + '.woff2')); f.flavor = None
        b = io.BytesIO(); f.save(b); _fonts[name] = b.getvalue()
    return ImageFont.truetype(io.BytesIO(_fonts[name]), int(px * U))
TITLE, TEXT = 'medievalsharp-400', 'nunito-sans-700'

def smooth(pts, n=14):
    p = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(1, len(p) - 2):
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2*p[i][j] + (p[i+1][j]-p[i-1][j])*t + (2*p[i-1][j]-5*p[i][j]+4*p[i+1][j]-p[i+2][j])*t*t
                                    + (3*p[i][j]-p[i-1][j]-3*p[i+1][j]+p[i+2][j])*t**3) for j in (0, 1)))
    return out + [p[-1]]
def inside(p, poly):
    x, y = p; n = False
    for (a, b), (c, d) in zip(poly, poly[1:] + poly[:1]):
        if (b > y) != (d > y) and x < (c - a) * (y - b) / (d - b) + a: n = not n
    return n

# ---------- the zone ----------
# name, where its name stands, what is said under it, its edge
DISTRICTS = {
    'fields': ('Old Furrow Fields', (850, 668), 'in the game · step 1 adds a loop',
               [(612, 880), (640, 700), (800, 690), (1000, 700), (1075, 770), (1060, 860), (975, 965), (870, 1035), (750, 1062), (650, 1040), (600, 960)]),
    'wood': ('Briarhook Wood', (1210, 932), 'in the game · step 1 adds a loop',
             [(1100, 640), (1200, 585), (1400, 560), (1445, 600), (1440, 700), (1470, 760), (1440, 860), (1330, 900), (1200, 895), (1120, 850), (1095, 780)]),
    'rise': ('Greywatch Rise', (520, 338), 'step 2 · kobolds',
             [(150, 320), (760, 315), (790, 470), (770, 600), (650, 672), (480, 660), (330, 660), (180, 620), (120, 470)]),
    'flats': ('Reedwater Flats', (860, 1318), 'step 3 · the river',
              [(310, 1135), (600, 1068), (750, 1080), (900, 1048), (1010, 1010), (1050, 1110), (1000, 1260), (930, 1400), (430, 1400), (360, 1260)]),
    'heath': ('Emberwick Heath', (1560, 1335), 'step 4 · powder goblins',
              [(1075, 985), (1250, 955), (1440, 915), (1600, 850), (1780, 800), (1845, 950), (1810, 1250), (1620, 1390), (1250, 1390), (1075, 1260), (1060, 1110)]),
    'stones': ('The Hush Stones', (1330, 352), 'step 5 · the Mist',
               [(850, 345), (1500, 370), (1560, 470), (1440, 530), (1220, 565), (1090, 610), (980, 560), (890, 500), (835, 420)]),
}
PLACES = [('Stonebridge', (300, 905), ''), ('Goblin town', (1640, 462), 'in the game')]

# kind: 'road' today's road, 'trail' today's side trails, 'one' new in step 1, 'new' the new districts' roads
ROADS = [
    ('road', [(655, 895), (700, 880), (760, 862), (830, 848), (896, 833), (950, 822), (1010, 805), (1060, 790), (1110, 765), (1180, 727), (1283, 709), (1370, 697), (1450, 678), (1512, 648)]),
    ('trail', [(775, 858), (790, 826), (812, 802)]),
    ('trail', [(1150, 742), (1190, 680), (1260, 640), (1350, 612), (1420, 640), (1450, 678)]),
    ('one', [(790, 855), (798, 900), (800, 985), (812, 1016), (880, 1000), (950, 962), (1000, 912), (1022, 858), (1010, 805)]),
    ('one', [(1125, 758), (1170, 820), (1260, 850), (1350, 835), (1420, 780), (1450, 722), (1450, 678)]),
    # Greywatch Rise
    ('new', [(700, 880), (690, 800), (678, 720), (640, 640), (560, 560), (470, 500), (380, 440), (312, 392)]),
    ('new', [(300, 690), (288, 600), (282, 500), (300, 402)]),
    ('new', [(312, 392), (420, 402), (540, 422), (660, 410), (760, 440), (850, 482)]),
    # Reedwater Flats
    ('new', [(812, 1016), (775, 1034), (735, 1055), (690, 1100), (645, 1158), (612, 1222), (604, 1246)]),
    ('new', [(300, 1115), (380, 1170), (480, 1212), (560, 1238), (604, 1246)]),
    ('rope', [(604, 1246), (688, 1261)]),
    ('new', [(688, 1261), (780, 1230), (880, 1180), (980, 1130), (1060, 1090)]),
    # Emberwick Heath
    ('new', [(1060, 1090), (1150, 1080), (1250, 1110), (1336, 1150), (1420, 1150), (1500, 1100), (1560, 1030), (1605, 940), (1640, 820), (1652, 724)]),
    ('new', [(1350, 835), (1402, 930), (1418, 1040), (1380, 1118), (1336, 1150)]),
    ('new', [(1060, 1090), (1120, 1220), (1250, 1292), (1400, 1288), (1500, 1240), (1470, 1185), (1420, 1150)]),
    # The Hush Stones
    ('new', [(850, 482), (930, 470), (1030, 455), (1130, 445), (1200, 440), (1300, 470), (1380, 520), (1405, 580), (1420, 640)]),
    ('new', [(1110, 765), (1106, 690), (1072, 612), (1012, 548), (945, 494), (930, 470)]),
]

# number or letter, where, its name, where its name goes in a district's picture (l r t b), the district
NAMED = [
    (1, (812, 1018), 'Sackfingers', 'b', 'fields'), (2, (1262, 852), 'Mother Bramble', 'b', 'wood'),
    (3, (1468, 668), 'The Hobgoblin (in the game)', 't', 'wood'), (4, (630, 382), 'Deepnose', 't', 'rise'),
    (5, (332, 368), 'Longeye', 'r', 'rise'), (6, (716, 1284), 'Eelhook', 'b', 'flats'),
    (7, (1404, 1212), 'Old Sootwick', 'b', 'heath'), (8, (1640, 770), 'Ironhat', 'l', 'heath'),
    (9, (1180, 1084), 'The Hauler and the sack cart (roams)', 't', 'heath'), (10, (1206, 408), 'The Chanter', 't', 'stones'),
    (11, (1575, 572), 'Granary Troll (in the game)', 't', 'wood'), (12, (1668, 612), 'Goblin warchief (in the game)', 'b', 'wood'),
]
EVENTS = [
    ('a', (735, 946), 'The scarecrow that moves', 'l', 'fields'), ('b', (942, 862), 'The tipped harvest cart', 'b', 'fields'),
    ('c', (985, 934), 'The lookout on the bank', 'b', 'fields'),
    ('d', (1300, 624), 'The sleeping den (in the game)', 't', 'wood'), ('e', (1375, 696), 'The warning line', 'b', 'wood'),
    ('f', (1392, 806), 'The thorn arch', 'r', 'wood'),
    ('g', (540, 440), 'The crystal vein', 'b', 'rise'), ('h', (287, 462), 'Light the beacon', 'l', 'rise'), ('i', (694, 434), 'The tunnel mouth', 'b', 'rise'),
    ('j', (578, 1292), 'The raft at the landing', 'b', 'flats'), ('k', (668, 1128), 'The stranded traveler', 'l', 'flats'), ('l', (832, 1214), 'The eel traps', 'b', 'flats'),
    ('m', (1300, 1296), 'The powder store', 'b', 'heath'), ('n', (1506, 1240), "The burners' hut", 'r', 'heath'), ('o', (1578, 1000), 'The signal smoke', 'r', 'heath'),
    ('p', (1150, 470), "The chanters' ring", 'b', 'stones'), ('q', (1040, 452), 'The offering stone', 't', 'stones'), ('r', (1332, 486), 'The bank of thick mist', 'r', 'stones'),
]
TRAVEL = [  # where, its name, where the name goes, is it in the game
    ((647, 897), 'South Gate circle (in the game)', 'b', True), ((896, 833), 'Fields circle (in the game)', 't', True),
    ((1283, 709), 'Wood circle (in the game)', 'b', True),
    ((300, 402), 'Greywatch beacon', 'l', False), ((585, 1222), 'Ferry landing', 't', False), ((1336, 1150), "Charcoal burners' camp", 't', False),
]
GATES = [((590, 900), 'South Gate', 'tt'), ((300, 688), 'River Gate (new way out)', 'tr'), ((300, 1118), 'West Gate (new way out)', 'br')]  # the name's place: on the whole zone, in a district

# name, the part of the land it shows (left, top, width), the lines under its title
VIEWS = {
    'zone': (0, TOP, 1866),
    'fields': (560, 645, 560), 'wood': (1085, 400, 760), 'rise': (125, 250, 760),
    'flats': (262, 847, 780), 'heath': (938, 705, 928), 'stones': (815, 305, 660),
}
TITLES = {
    'fields': ('Old Furrow Fields', 'In the game today. Step 1 adds the bank path, one named monster and three small events.'),
    'wood': ('Briarhook Wood and the goblin town', 'In the game today. Step 1 adds the Briar Walk, one named monster and two small events.'),
    'rise': ('Greywatch Rise', 'Step 2. The hill above the fields: the old watchtower, and kobolds digging for crystals.'),
    'flats': ('Reedwater Flats', "Step 3. The river below the bridge: reeds, the goblins' rafts and a rope ferry."),
    'heath': ('Emberwick Heath', 'Step 4. Burnt heath where powder goblins make their kegs, and a back way to the goblin town.'),
    'stones': ('The Hush Stones', 'Step 5. Old stones under the mountains where the Mist never lifts, and shamans chant.'),
}

# ---------- the land ----------
def land():
    a = Image.open(os.path.join(ROOT, 'godot/ui/roadmap/land.webp')).convert('RGB').resize((1866, 1435), Image.LANCZOS)
    g = a.convert('L')
    warm = Image.merge('RGB', [g.point(lambda v: min(255, int(v * 1.06 + 22))), g.point(lambda v: min(255, int(v * 0.95 + 16))), g.point(lambda v: int(v * 0.78 + 8))])
    a = Image.blend(a, warm, 0.42)
    def wash(poly, color, strength, soft):
        nonlocal a
        m = Image.new('L', a.size, 0); ImageDraw.Draw(m).polygon(poly, fill=strength)
        a = Image.composite(Image.new('RGB', a.size, color), a, m.filter(ImageFilter.GaussianBlur(soft)))
    wash(DISTRICTS['flats'][3], (66, 104, 98), 120, 38)
    wash(DISTRICTS['heath'][3], (58, 40, 44), 130, 44)
    wash(DISTRICTS['rise'][3], (150, 146, 138), 70, 40)
    # The Mist: over the stones, and along the edges where the zone ends
    m = Image.new('L', a.size, 0); d = ImageDraw.Draw(m); r = random.Random(3)
    for x, y, w, h, s in [(1180, 440, 330, 90, 150), (1000, 480, 150, 60, 120), (1380, 470, 150, 60, 130)]:
        d.ellipse([x - w, y - h, x + w, y + h], fill=s)
    for i in range(46):
        x = r.uniform(0, 1866); y = r.choice([1435, 1420, 1400]) + r.uniform(-20, 30); w = r.uniform(70, 160)
        d.ellipse([x - w, y - w * .45, x + w, y + w * .45], fill=150)
    for i in range(26):
        y = r.uniform(420, 1435); x = 1866 + r.uniform(-25, 30); w = r.uniform(60, 130)
        d.ellipse([x - w * .5, y - w, x + w * .5, y + w], fill=150)
    for i in range(16):
        y = r.uniform(1150, 1435); x = r.uniform(-30, 25); w = r.uniform(60, 130)
        d.ellipse([x - w * .5, y - w, x + w * .5, y + w], fill=140)
    a = Image.composite(Image.new('RGB', a.size, (232, 232, 226)), a, m.filter(ImageFilter.GaussianBlur(34)))
    return a
LAND = land()

# ---------- drawing one picture ----------
class View:
    def __init__(s, name):
        s.name = name; s.x0, s.y0, s.w = VIEWS[name]; s.k = W * SS / s.w; s.h = s.w * H / W
        box = (s.x0, s.y0, s.x0 + s.w, s.y0 + s.h)
        s.im = LAND.crop(tuple(int(round(v)) for v in box)).resize((W * SS, H * SS), Image.BICUBIC).convert('RGBA')
        s.d = ImageDraw.Draw(s.im, 'RGBA'); s.whole = name == 'zone'; s.m = 1 if s.whole else 1.2  # signs a little larger close up
        s.hide = None
    def at(s, p): return ((p[0] - s.x0) * s.k, (p[1] - s.y0) * s.k)
    def seen(s, p, edge=0):
        c = s.at(p)  # (not under the title either)
        if s.hide and c[0] < s.hide[0] + (14 + edge) * U and c[1] < s.hide[1] + (14 + edge) * U: return False
        return s.x0 + edge <= p[0] <= s.x0 + s.w - edge and s.y0 + edge <= p[1] <= s.y0 + s.h - edge
    def line(s, pts, width, fill, on=0, off=0):
        q = [s.at(p) for p in pts]
        if not on:
            s.d.line(q, fill=fill, width=int(width * U), joint='curve'); return
        on, off = on * U, off * U; left, draw, run = on, True, [q[0]]
        for a, b in zip(q, q[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1]); t = 0
            while L - t > left:
                t += left; c = (a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L)
                if draw:
                    run.append(c)
                    if len(run) > 1: s.d.line(run, fill=fill, width=int(width * U), joint='curve')
                run = [c]; draw = not draw; left = on if draw else off
            left -= L - t
            if draw: run.append(b)
            else: run = [b]
        if draw and len(run) > 1: s.d.line(run, fill=fill, width=int(width * U), joint='curve')
    def text(s, p, words, size, name=TEXT, anchor='mm', fill=CREAM, edge=INK, wide=1.6):
        s.d.text(p, words, font=font(name, size), fill=fill, anchor=anchor, stroke_width=int(wide * U), stroke_fill=edge)
    def beside(s, c, r, words, where, size=0):
        size = size or (11.5 if s.whole else 13.5)
        g = (r + 3.5) * U
        p, a = {'r': ((c[0] + g, c[1]), 'lm'), 'l': ((c[0] - g, c[1]), 'rm'), 't': ((c[0], c[1] - g), 'mb'), 'b': ((c[0], c[1] + g), 'mt')}[where]
        box = s.d.textbbox(p, words, font=font(TEXT, size), anchor=a)
        if box[0] < 4 * U or box[2] > W * SS - 4 * U or box[1] < 4 * U or box[3] > H * SS - 4 * U: return  # it would be cut off
        if s.hide and box[0] < s.hide[0] + 4 * U and box[1] < s.hide[1] + 4 * U: return
        s.text(p, words, size, anchor=a)

def marks(v):
    """Small strokes that say what the new ground is: reeds, heather, boulders."""
    r = random.Random(11); d = v.d
    def scatter(poly, n, each):
        xs, ys = [p[0] for p in poly], [p[1] for p in poly]
        for _ in range(n):
            p = (r.uniform(min(xs), max(xs)), r.uniform(min(ys), max(ys)))
            if inside(p, poly) and v.seen(p): each(v.at(p))
    def reed(c):
        for i in (-1, 0, 1):
            d.line([(c[0] + i * 1.2 * U, c[1]), (c[0] + i * 2.4 * U, c[1] - (5 + r.random() * 3) * U)], fill=(196, 190, 120, 210), width=max(1, int(.8 * U)))
    def heather(c): d.ellipse([c[0] - 2 * U, c[1] - 1.2 * U, c[0] + 2 * U, c[1] + 1.2 * U], fill=(150, 96, 132, 150))
    def boulder(c):
        w = r.uniform(2.5, 4.5) * U
        d.ellipse([c[0] - w, c[1] - w * .65, c[0] + w, c[1] + w * .65], fill=(176, 170, 160, 235), outline=(70, 64, 60, 255), width=max(1, int(.5 * U)))
    scatter(DISTRICTS['flats'][3], 260, reed); scatter(DISTRICTS['heath'][3], 320, heather); scatter(DISTRICTS['rise'][3], 70, boulder)

def landmarks(v):
    d = v.d; z = U * (1 if v.whole else 1.5)
    def put(p): return v.at(p)
    brown, dark = (120, 84, 52, 255), (34, 24, 20, 255)
    # the beacon on the old watchtower
    x, y = put((288, 334))
    d.polygon([(x - 4 * z, y), (x, y - 11 * z), (x + 4 * z, y)], fill=(255, 196, 88, 255), outline=dark)
    # the kobolds' diggings: a mouth in the hill with timber round it
    x, y = put((668, 404))
    d.pieslice([x - 9 * z, y - 9 * z, x + 9 * z, y + 9 * z], 180, 360, fill=dark, outline=brown, width=int(1.6 * z))
    d.line([(x - 10 * z, y), (x + 10 * z, y)], fill=brown, width=int(1.6 * z))
    # the ring of stones
    x, y = put((1200, 442))
    for i in range(8):
        a = i * math.pi / 4; cx, cy = x + math.cos(a) * 15 * z, y + math.sin(a) * 9 * z
        d.rounded_rectangle([cx - 2.2 * z, cy - 5 * z, cx + 2.2 * z, cy + 2 * z], radius=1.5 * z, fill=(214, 210, 200, 255), outline=dark, width=max(1, int(.5 * z)))
    # the two landings, and a raft
    for p in ((604, 1246), (688, 1261)):
        x, y = put(p); d.rectangle([x - 6 * z, y - 2.5 * z, x + 6 * z, y + 2.5 * z], fill=brown, outline=dark)
    x, y = put((612, 1298)); d.polygon([(x - 8 * z, y - 3 * z), (x + 6 * z, y - 5 * z), (x + 8 * z, y + 3 * z), (x - 6 * z, y + 5 * z)], fill=(150, 112, 70, 255), outline=dark)
    # the powder yard: charcoal mounds and kegs
    x, y = put((1440, 1196))
    for dx, dy, s in ((-13, 0, 7), (0, -4, 9), (13, 1, 6)):
        d.pieslice([x + (dx - s) * z, y + (dy - s) * z, x + (dx + s) * z, y + (dy + s) * z], 180, 360, fill=(52, 44, 44, 255), outline=dark)
    for dx in (-8, -2, 4):
        d.ellipse([x + (dx - 2.5) * z, y + 3 * z, x + (dx + 2.5) * z, y + 8 * z], fill=(164, 110, 60, 255), outline=dark)
    # the great hollow oak
    x, y = put((1262, 832))
    d.ellipse([x - 12 * z, y - 12 * z, x + 12 * z, y + 8 * z], fill=(60, 84, 44, 255), outline=dark, width=max(1, int(.7 * z)))
    d.rectangle([x - 3 * z, y + 4 * z, x + 3 * z, y + 13 * z], fill=(96, 70, 46, 255), outline=dark)
    d.ellipse([x - 1.6 * z, y + 7 * z, x + 1.6 * z, y + 12 * z], fill=dark)
    # the gap in the goblin town's fence
    x, y = put((1652, 712)); d.line([(x - 7 * z, y), (x - 2.5 * z, y)], fill=CREAM, width=int(2 * z)); d.line([(x + 2.5 * z, y), (x + 7 * z, y)], fill=CREAM, width=int(2 * z))

def roads(v):
    look = {'road': (4.2, GOLD, 0, 0), 'trail': (2.6, GOLD, 0, 0), 'one': (2.8, GOLD, 6, 4), 'new': (2.4, CREAM, 3, 4), 'rope': (1.4, CREAM, 1.5, 2)}
    for edge in (True, False):
        for kind, pts in ROADS:
            w, c, on, off = look[kind]; p = smooth(pts)
            if edge: v.line(p, w + 2.2, INK + (150,), on, off)
            else: v.line(p, w, c + (255,), on, off)

def edges(v):
    for key, (name, at, under, poly) in DISTRICTS.items():
        v.line(smooth(poly + poly[:1], 8), 1.3, CREAM + (120,), 2, 5)

def names(v):
    for key, (name, at, under, poly) in DISTRICTS.items():
        if not v.seen(at, 30 if v.whole else 70) or key == v.name: continue  # its title says it
        c = v.at(at); v.text(c, name, 21 if v.whole else 15, TITLE, wide=2)
        if v.whole: v.text((c[0], c[1] + 17 * U), under, 10.5)
    for name, at, under in PLACES:
        if not v.seen(at, 30 if v.whole else 70): continue
        c = v.at(at); v.text(c, name, 21, TITLE, wide=2)
        if under and v.whole: v.text((c[0], c[1] + 17 * U), under, 10.5)

def markers(v):
    d = v.d
    for at, name, where, old in TRAVEL:
        if not v.seen(at): continue
        c = v.at(at); r = 21 * v.k
        d.ellipse([c[0] - r, c[1] - r * .72, c[0] + r, c[1] + r * .72], outline=INK + (200,), width=int(4.6 * U))
        d.ellipse([c[0] - r, c[1] - r * .72, c[0] + r, c[1] + r * .72], outline=TEAL + (255,), width=int(2.6 * U))
        if not old: d.ellipse([c[0] - r * .26, c[1] - r * .2, c[0] + r * .26, c[1] + r * .2], fill=TEAL + (255,), outline=INK)
        if not v.whole: v.beside(c, r * .72 / U, name, where)
    for at, name, where in GATES:
        if not v.seen(at): continue
        c = v.at(at); a = 6 * U
        d.rounded_rectangle([c[0] - a, c[1] - a, c[0] + a, c[1] + a], radius=2 * U, fill=CREAM + (255,), outline=INK, width=int(1.2 * U))
        d.pieslice([c[0] - 3 * U, c[1] - 3 * U, c[0] + 3 * U, c[1] + 5 * U], 180, 360, fill=INK); d.rectangle([c[0] - 3 * U, c[1] + 1 * U, c[0] + 3 * U, c[1] + 6 * U - U], fill=INK)
        v.beside(c, 6, name if not v.whole else name.split(' (')[0], where[0 if v.whole else 1])
    for letter, at, name, where, key in EVENTS:
        if not v.seen(at): continue
        c = v.at(at); r = 8.5 * U * v.m
        d.polygon([(c[0], c[1] - r), (c[0] + r, c[1]), (c[0], c[1] + r), (c[0] - r, c[1])], fill=CREAM + (255,), outline=INK, width=int(1.3 * U))
        d.text((c[0], c[1] - .4 * U), letter, font=font(TEXT, 10.5 * v.m), fill=INK, anchor='mm')
        if not v.whole: v.beside(c, 8 * v.m, name, where)
    for n, at, name, where, key in NAMED:
        if not v.seen(at): continue
        c = v.at(at); r = 8.6 * U * v.m
        for sx in (-1, 1):
            d.polygon([(c[0] + sx * r * .35, c[1] - r * .8), (c[0] + sx * r * 1.05, c[1] - r * 1.45), (c[0] + sx * r * .95, c[1] - r * .35)], fill=GOLD + (255,), outline=INK)
        d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=(58, 30, 34, 255), outline=GOLD + (255,), width=int(1.5 * U))
        d.text((c[0], c[1] - .3 * U), str(n), font=font(TEXT, (10.5 if n < 10 else 9.5) * v.m), fill=CREAM, anchor='mm')
        if not v.whole: v.beside(c, 10 * v.m, name, where)

def panel(v, box, lines=None):
    x0, y0, x1, y1 = [t * U for t in box]
    v.d.rounded_rectangle([x0, y0, x1, y1], radius=6 * U, fill=PAPER + (236,), outline=(96, 70, 46, 255), width=int(1.4 * U))

def key(v):
    """The whole zone's picture: what the signs mean, and who the named monsters are."""
    d = v.d; ink = (52, 36, 26)
    panel(v, (8, 8, 366, 128))
    d.text((20 * U, 26 * U), 'The first zone: a plan', font=font(TITLE, 19), fill=ink, anchor='lm')
    d.text((20 * U, 45 * U), 'Nothing here is built. Names are proposals.', font=font(TEXT, 10), fill=ink, anchor='lm')
    rows = [(4.2, GOLD, 0, 0, "today's road"), (2.8, GOLD, 6, 4, 'side paths of step 1'), (2.4, CREAM, 3, 4, "the new districts' roads")]
    for i, (w, c, on, off, words) in enumerate(rows):
        y = (62 + i * 15) * U; pts = [(20 * U + t * U, y) for t in range(0, 37, 4)]
        s = View.__new__(View); s.d = d; s.at = lambda p: p
        View.line(s, pts, w + 2.2, INK + (255,), on, off); View.line(s, pts, w, c + (255,), on, off)
        d.text((64 * U, y), words, font=font(TEXT, 10.5), fill=ink, anchor='lm')
    def sign(x, y, what, words):
        c = (x * U, y * U)
        if what == 'named':
            r = 6.5 * U
            for sx in (-1, 1): d.polygon([(c[0] + sx * r * .35, c[1] - r * .8), (c[0] + sx * r * 1.05, c[1] - r * 1.45), (c[0] + sx * r * .95, c[1] - r * .35)], fill=GOLD, outline=INK)
            d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=(58, 30, 34), outline=GOLD, width=int(1.3 * U))
        elif what == 'event':
            r = 6.5 * U; d.polygon([(c[0], c[1] - r), (c[0] + r, c[1]), (c[0], c[1] + r), (c[0] - r, c[1])], fill=CREAM, outline=INK, width=int(1.2 * U))
        elif what == 'travel':
            r = 7 * U; d.ellipse([c[0] - r, c[1] - r * .72, c[0] + r, c[1] + r * .72], outline=INK, width=int(4 * U)); d.ellipse([c[0] - r, c[1] - r * .72, c[0] + r, c[1] + r * .72], outline=TEAL, width=int(2.2 * U))
        else:
            a = 5 * U; d.rounded_rectangle([c[0] - a, c[1] - a, c[0] + a, c[1] + a], radius=2 * U, fill=CREAM, outline=INK, width=int(1.1 * U)); d.rectangle([c[0] - 2 * U, c[1] - 1 * U, c[0] + 2 * U, c[1] + 4 * U], fill=INK)
        d.text((c[0] + 11 * U, c[1]), words, font=font(TEXT, 10.5), fill=ink, anchor='lm')
    sign(206, 62, 'named', 'a named monster'); sign(206, 77, 'event', 'a small event')
    sign(206, 92, 'travel', 'a travel point'); sign(206, 108, 'gate', "one of the town's gates")
    d.text((20 * U, 112 * U), 'a travel point with a dot is new', font=font(TEXT, 9.5), fill=ink, anchor='lm')
    panel(v, (528, 8, 925, 128))
    d.text((540 * U, 22 * U), 'The named monsters', font=font(TITLE, 14), fill=ink, anchor='lm')
    short = {3: 'The Hobgoblin *', 9: 'The Hauler and the sack cart', 11: 'Granary Troll *', 12: 'Goblin warchief *'}
    for i, (n, at, name, where, key_) in enumerate(NAMED):
        x, y = (540 + (i // 6) * 172) * U, (40 + (i % 6) * 14.2) * U
        d.text((x + 14 * U, y), str(n), font=font(TEXT, 10.5), fill=ink, anchor='rm')
        d.text((x + 20 * U, y), short.get(n, name), font=font(TEXT, 10.5), fill=ink, anchor='lm')
    d.text((913 * U, 22 * U), '* in the game today', font=font(TEXT, 9.5), fill=ink, anchor='rm')

def title(v, draw=True):
    name, under = TITLES[v.name]; ink = (52, 36, 26)
    f, g = font(TITLE, 19), font(TEXT, 10.5)
    wide = max(v.d.textlength(name, font=f), v.d.textlength(under, font=g)) / U + 24
    v.hide = ((8 + wide) * U, 56 * U)
    if not draw: return
    panel(v, (8, 8, 8 + wide, 56))
    v.d.text((20 * U, 24 * U), name, font=f, fill=ink, anchor='lm'); v.d.text((20 * U, 43 * U), under, font=g, fill=ink, anchor='lm')

os.makedirs(OUT, exist_ok=True)
for name in VIEWS:
    v = View(name)
    if not v.whole: title(v, False)
    marks(v); edges(v); roads(v); landmarks(v); names(v); markers(v)
    key(v) if v.whole else title(v)
    size = (W, H) if v.whole else (1400, 1056)
    v.im.convert('RGB').resize(size, Image.LANCZOS).save(os.path.join(OUT, 'first-zone%s.jpg' % ('' if v.whole else '-' + name)), quality=86)
    print(name)
