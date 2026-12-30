# Lays survey.gd's pictures out as strips, one row a move.   python strips.py <pictures> <out folder> <who,who|all> [scale]
import sys, os, re, glob
from PIL import Image, ImageDraw, ImageFont
D, OUT = sys.argv[1], sys.argv[2]; scale = float(sys.argv[4]) if len(sys.argv) > 4 else .72
os.makedirs(OUT, exist_ok=True); got = {}
for p in glob.glob(D+'/*.png'):
    m = re.match(r'(.+?)-(.+)-(\d+)\.png', os.path.basename(p))
    if m: got.setdefault(m[1], {}).setdefault(m[2], {})[int(m[3])] = p
f = ImageFont.load_default(15); order = ['stand', 'blow', 'walk', 'run', 'hit', 'death']
for who in (sorted(got) if sys.argv[3] == 'all' else sys.argv[3].split(',')):
    rows = sorted(got[who], key=lambda k: (order.index(k) if k in order[:5] else 9 if k == 'death' else 6, k))
    w, h = round(300*scale), round(236*scale)
    im = Image.new('RGB', (92+w*6, (h+2)*len(rows)), (18, 20, 22)); d = ImageDraw.Draw(im)
    for j, k in enumerate(rows):
        d.text((6, j*(h+2)+h//2-8), k, font=f, fill=(235, 215, 160))
        for i, p in got[who][k].items(): im.paste(Image.open(p).convert('RGB').resize((w, h), 3), (92+i*w, j*(h+2)))
    im.save(f'{OUT}/{who}.png'); print(who, rows)
