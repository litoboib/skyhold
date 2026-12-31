# Draws step 1's layout (step1layout.mjs) square by square, for whoever builds it: what is closed, today's roads and
# monsters, and what step 1 adds.   node step1layout.mjs l.json && python step1layout.py l.json <folder>
import sys, os, io, json
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')
data, OUT = json.load(open(sys.argv[1])), sys.argv[2]
C, SS = 44, 2  # a square's side in the picture, and how much larger it is drawn to come out smooth
def font(px, name='nunito-sans-700'):
    f = TTFont(os.path.join(ROOT, 'art/fonts', name + '.woff2')); f.flavor = None
    b = io.BytesIO(); f.save(b); b.seek(0); return ImageFont.truetype(b, int(px * SS))
F, B, T = font(13), font(15), font(22, 'medievalsharp-400')
def sq(k): return ((ord(k[0]) - 65 + .5), int(k[1:]) - .5)
LOOK = {
    'furrow2': dict(title='Old Furrow Fields: the bank path', ground=(150, 140, 84), shut=(96, 104, 58),
                    notes={'E20': ('Sackfingers', 'r'), 'D16': ('a: the scarecrow that moves', 'r'), 'E11': ('b: the tipped cart', 'r'),
                           'D9': ('c: the lookout', 'b')},
                    marks=[('C20', 'hayricks'), ('F12', 'cart')]),
    'briarhook': dict(title='Briarhook Wood: the Briar Walk', ground=(104, 96, 60), shut=(48, 62, 40),
                      notes={'C21': ('Mother Bramble', 'r'), 'F27': ('f: the thorn arch', 'l'), 'J26': ('e: the warning line', 'r')},
                      marks=[('B21', 'oak')], arch=('H27', 'H28')),
}
for name, d in data.items():
    L, S, look = d['layout'], d['step1'], LOOK[name]
    u = C * SS; left, top = 34 * SS, 48 * SS
    im = Image.new('RGB', (left + 20 * u + 300 * SS, top + 30 * u + 14 * SS), (238, 226, 194)); g = ImageDraw.Draw(im)
    at = lambda p: (left + p[0] * u, top + p[1] * u)
    for y in range(30):
        for x in range(20):
            g.rectangle([left + x * u, top + y * u, left + (x + 1) * u, top + (y + 1) * u], fill=look['shut'] if d['shut'][y][x] else look['ground'])
    new = set(S.get('open', []))
    for k in new:
        x, y = sq(k); g.rectangle([left + (x - .5) * u, top + (y - .5) * u, left + (x + .5) * u, top + (y + .5) * u], fill=(168, 150, 96))
    for i in range(21): g.line([left + i * u, top, left + i * u, top + 30 * u], fill=(0, 0, 0), width=1)
    for i in range(31): g.line([left, top + i * u, left + 20 * u, top + i * u], fill=(0, 0, 0), width=1)
    for i in range(20): g.text((left + (i + .5) * u, top - 10 * SS), chr(65 + i), font=F, fill=(52, 36, 26), anchor='mm')
    for i in range(30): g.text((left - 14 * SS, top + (i + .5) * u), str(i + 1), font=F, fill=(52, 36, 26), anchor='mm')
    g.text((left, 16 * SS), look['title'], font=T, fill=(52, 36, 26), anchor='lm')
    for line in L['roads']: g.line([at(sq(k)) for k in line.split(' ')], fill=(236, 196, 116), width=9 * SS, joint='curve')
    pts = [at(sq(k)) for k in S['road'].split(' ')]
    g.line(pts, fill=(40, 28, 20), width=7 * SS, joint='curve'); g.line(pts, fill=(255, 244, 214), width=4 * SS, joint='curve')
    def dot(k, fill, edge, r=.3):
        c = at(sq(k)); g.ellipse([c[0] - r * u, c[1] - r * u, c[0] + r * u, c[1] + r * u], fill=fill, outline=edge, width=2 * SS); return c
    for gr in L['groups']:
        for s in gr: dot(s[1], (120, 120, 120), (40, 40, 40), .24)
    for f in L['finds']:
        c = at(sq(f[1])); g.rectangle([c[0] - .2 * u, c[1] - .2 * u, c[0] + .2 * u, c[1] + .2 * u], fill=(120, 120, 120), outline=(40, 40, 40))
    for gr in S['groups']:
        for s in gr:
            named = len(s) > 2 and s[2].startswith('named')
            dot(s[1], (150, 30, 40) if named else (214, 96, 60), (255, 230, 150) if named else (40, 28, 20), .36 if named else .27)
    for f in S.get('finds', []):
        c = at(sq(f[1])); g.rectangle([c[0] - .22 * u, c[1] - .22 * u, c[0] + .22 * u, c[1] + .22 * u], fill=(96, 214, 208), outline=(40, 28, 20), width=2 * SS)
    for k, words in look['marks']:
        c = at(sq(k)); g.text(c, words, font=F, fill=(255, 255, 255), anchor='mm', stroke_width=2 * SS, stroke_fill=(30, 30, 30))
    if look.get('arch'):  # (it spans the walk's mouth, from closed ground to closed ground)
        a, b = at(sq(look['arch'][0])), at(sq(look['arch'][1])); g.line([(a[0], a[1] - .6 * u), (b[0], b[1] + .6 * u)], fill=(60, 30, 20), width=6 * SS)
        g.text((a[0], a[1] - .75 * u), 'arch', font=F, fill=(255, 255, 255), anchor='mb', stroke_width=2 * SS, stroke_fill=(30, 30, 30))
    if name == 'briarhook':
        a, b = at(sq('I26')), at(sq('K26')); g.line([(a[0] - .4 * u, a[1]), (b[0] + .4 * u, b[1])], fill=(255, 244, 214), width=3 * SS)
    for k, (words, side) in look['notes'].items():
        c = at(sq(k)); o = .45 * u
        p, a = {'r': ((c[0] + o, c[1]), 'lm'), 'l': ((c[0] - o, c[1]), 'rm'), 'b': ((c[0], c[1] + o), 'mt')}[side]
        g.text(p, words, font=B, fill=(255, 250, 230), anchor=a, stroke_width=3 * SS, stroke_fill=(30, 22, 16))
    for k, words in [(L['entrance'], 'in'), (L['circle'], 'circle'), (L['exit'], 'out')]:
        g.text(at(sq(k)), words, font=F, fill=(20, 60, 70), anchor='mm', stroke_width=2 * SS, stroke_fill=(220, 250, 250))
    x, y = left + 20 * u + 16 * SS, top + 8 * SS
    def key(draw, words):
        global y
        draw(x + 14 * SS, y); g.text((x + 36 * SS, y), words, font=F, fill=(52, 36, 26), anchor='lm'); y += 26 * SS
    key(lambda a, b: g.rectangle([a - 10 * SS, b - 8 * SS, a + 10 * SS, b + 8 * SS], fill=look['shut']), 'closed ground')
    key(lambda a, b: g.rectangle([a - 10 * SS, b - 8 * SS, a + 10 * SS, b + 8 * SS], fill=look['ground']), 'open ground')
    if new: key(lambda a, b: g.rectangle([a - 10 * SS, b - 8 * SS, a + 10 * SS, b + 8 * SS], fill=(168, 150, 96)), 'opened by step 1')
    key(lambda a, b: g.line([a - 12 * SS, b, a + 12 * SS, b], fill=(236, 196, 116), width=8 * SS), "today's road and trail")
    key(lambda a, b: (g.line([a - 12 * SS, b, a + 12 * SS, b], fill=(40, 28, 20), width=7 * SS), g.line([a - 12 * SS, b, a + 12 * SS, b], fill=(255, 244, 214), width=4 * SS)), 'the new path')
    key(lambda a, b: g.ellipse([a - 7 * SS, b - 7 * SS, a + 7 * SS, b + 7 * SS], fill=(120, 120, 120), outline=(40, 40, 40)), "today's monsters and finds")
    key(lambda a, b: g.ellipse([a - 8 * SS, b - 8 * SS, a + 8 * SS, b + 8 * SS], fill=(214, 96, 60), outline=(40, 28, 20), width=2 * SS), 'a new monster')
    key(lambda a, b: g.ellipse([a - 10 * SS, b - 10 * SS, a + 10 * SS, b + 10 * SS], fill=(150, 30, 40), outline=(255, 230, 150), width=2 * SS), 'a named monster')
    if S.get('finds'): key(lambda a, b: g.rectangle([a - 7 * SS, b - 7 * SS, a + 7 * SS, b + 7 * SS], fill=(96, 214, 208), outline=(40, 28, 20), width=2 * SS), 'a new find')
    y += 10 * SS
    for words in ['One square is 100 steps.', 'North (the way out) is up.', 'Everything here is a proposal.']:
        g.text((x, y), words, font=F, fill=(52, 36, 26), anchor='lm'); y += 22 * SS
    im.resize((im.width // SS, im.height // SS), Image.LANCZOS).save(os.path.join(OUT, 'step1-%s.png' % ('fields' if name == 'furrow2' else 'wood')), optimize=True)
    print(name)
