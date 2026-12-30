# Lays the mist over the land of mistmap.py, as a real layer with a height: what stands taller looks out of it, and round
# whatever has been reached it has burnt away.   python mistmap_fog.py <folder> <out.png> [reached 0..3] [names] [drift]
#   reached: 0 only the town, 1 the Fields, 2 the Wood, 3 the goblin town.
import sys, json, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import map_coordinates, gaussian_filter, zoom
D, out, reached = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1
names, drift = '1' in sys.argv[4:5], float(sys.argv[5]) if len(sys.argv) > 5 else 0.
land = np.load(D+'/land.npy')[..., :3]; P = np.load(D+'/where.npy')[..., :3]-100
sc = json.load(open(D+'/scene.json')); eye = np.array(sc['eye'], 'f'); road = np.array(sc['road'])
H, W = land.shape[:2]
TOWN, FIELD, WOOD, GOB, GATE = sc['town'], (-2.6, -2.15), (8.2, 2.05), (18.6, 6.6), (-9.0, -4.45)
TOP, N, STEPS = 2.5, 512, 56

r = np.random.default_rng(3)
def tile(s): a = gaussian_filter(r.standard_normal((N, N)).astype('f'), s, mode='wrap'); return a/a.std()
fbm = (tile(34)*.62 + tile(15)*.46 + tile(7)*.20 + tile(3.2)*.09 + tile(1.5)*.04).astype('f')
thin = (tile(18)*.5 + tile(6)*.4 + tile(2.4)*.25).astype('f')
def at(a, x, y): return map_coordinates(a, [(y % N), (x % N)], order=1, mode='wrap')

# How much mist lies over each spot of the land: a table once, then only looked up.
xs, ys = np.linspace(-46, 46, 700), np.linspace(-26, 52, 600); gx, gy = np.meshgrid(xs, ys)
def near(c, r0, soft, wx=1): return 1/(1+np.exp((np.hypot((gx-c[0])/wx, gy-c[1])-r0)/soft))
def along(a, b, r0, soft):
    p = road[a:b:4]; d = np.min(np.hypot(gx[..., None]-p[:, 0], gy[..., None]-p[:, 1]), -1); return 1/(1+np.exp((d-r0)/soft))
i_f, i_w = int(np.argmin(np.hypot(*(road-FIELD).T))), int(np.argmin(np.hypot(*(road-WOOD).T)))
clear = np.maximum(near(TOWN, 9.6, .55), near(GATE, 2.4, .4))
if reached >= 1: clear = np.maximum.reduce([clear, near((-3.6, -2.6), 5.6, .55, 1.15), along(0, i_f, 2.6, .4), along(i_f, i_w, 1.0, .35)*.75])
if reached >= 2: clear = np.maximum.reduce([clear, near(WOOD, 5.8, .6, 1.15), along(i_f, i_w, 2.6, .4), along(i_w, len(road), 1.0, .35)*.75])
if reached >= 3: clear = np.maximum.reduce([clear, near(GOB, 6.6, .55, 1.12), along(i_w, len(road), 2.4, .4)])
nextup = {0: (-3.2, -2.2), 1: WOOD, 2: GOB, 3: GOB}[reached]
mist = 1-clear; mist *= 1-.34*near(nextup, 4.6, 1.2, 1.2)
wild = np.clip((np.maximum(np.abs(gx)/27, np.where(gy < 0, -gy/11.5, gy/30)) - .72)/.3, 0, 1); mist *= 1+1.3*wild
mist = mist.astype('f'); wild = (wild*(1-clear)).astype('f'); clear = clear.astype('f')
def spot(a, x, y): return map_coordinates(a, [(y-ys[0])/(ys[-1]-ys[0])*(len(ys)-1), (x-xs[0])/(xs[-1]-xs[0])*(len(xs)-1)], order=1, mode='nearest')

low = np.load(D+'/ground.npy'); low = gaussian_filter(zoom(low, (600/120, 700/140), order=1), 14).astype('f'); low = np.clip(low, 0, 6)*.8
def density(x, y, z):
    m = spot(mist, x, y); n = at(fbm, x*13+z*22+drift*9, y*13-z*8) + .5*at(thin, x*30-drift*22, y*30+z*30)
    top = spot(low, x, y)+TOP*(.58+.22*n)*(.55+.45*m)+.9*spot(wild, x, y)          # its upper side rolls like a sea
    lying = np.clip((top-z)/.55, 0, 1)
    return np.clip(m*1.3+.10*n-.10, 0, 2.2)*lying

way = P-eye; L = np.linalg.norm(way, axis=-1); way = way/L[..., None]
t0 = np.clip((TOP*3.4-eye[2])/way[..., 2], 0, L); dt = (L-t0)/STEPS
def glow(x, y, z, c, rad): return np.exp(-((x-c[0])**2+(y-c[1])**2+(z-.5)**2)/rad**2)
COOL, SHADE = np.array([.43, .56, .61]), np.array([.030, .052, .070])
seen = np.ones((H, W), 'f'); add = np.zeros((H, W, 3), 'f'); dither = r.random((H, W)).astype('f')
SUN = np.array([-.74, .28, .61])
for k in range(STEPS):
    t = t0+(k+dither)*dt; x, y, z = (eye[i]+way[..., i]*t for i in range(3)); x, y, z = x.astype('f'), y.astype('f'), z.astype('f')
    d = density(x, y, z); lit = np.exp(-1.25*density(x+SUN[0]*.75, y+SUN[1]*.75, z+SUN[2]*.75)-.5*density(x+SUN[0]*1.8, y+SUN[1]*1.8, z+SUN[2]*1.8))
    c = SHADE+(COOL-SHADE)*(lit**1.15*(.62+.38*np.clip(z/1.6, 0, 1)))[..., None]*.78
    fire = glow(x, y, z, GOB, 4.2)[..., None]; c = c*(1-.75*fire)+fire*np.array([.95, .27, .035])*(.25+.75*lit[..., None])*.6+glow(x, y, z, TOWN, 10.5)[..., None]*np.array([.40, .24, .10])*.4
    for q in [GATE]+([FIELD] if reached >= 1 else [])+([WOOD] if reached >= 2 else []): c = c+glow(x, y, z, q, 2.6)[..., None]*np.array([.05, .42, .38])*.6
    a = 1-np.exp(-d*dt*1.55); add += (seen*a)[..., None]*c; seen *= 1-a
# (The grain of so few steps is taken out, the land itself stays sharp.)
add = gaussian_filter(add, (1.1, 1.1, 0)); seen = gaussian_filter(seen, 1.1)
light = np.array([1.13, 1.0, .84])
known = spot(clear, P[..., 0].astype('f'), P[..., 1].astype('f'))[..., None]; hue = np.array([.50, .62, .74])*.55*(1-known)+light*known
if reached >= 2:   # the Wood's circle lights up like the others
    q = np.hypot(P[..., 0]-WOOD[0], P[..., 1]-WOOD[1])/.62; low_ = P[..., 2] < P[..., 2][q < 1].min()+.35
    on_ = ((np.abs(q-.95) < .06) | (np.abs(q-.68) < .03)) & low_; land = land+on_[..., None]*np.array([.5, 3.2, 2.9])+(np.exp(-q**2/2.2)*.35)[..., None]*np.array([.1, .9, .8])
img = land*1.5*hue*seen[..., None]+add
bright = np.clip(img-.75, 0, 3); s = W/844
img += gaussian_filter(bright, (5*s, 5*s, 0))*.8+gaussian_filter(bright, (16*s, 16*s, 0))*.6
yy, xx = np.mgrid[0:H, 0:W]; img *= (1-.42*np.clip(((xx/W-.5)**2*2.1+(yy/H-.52)**2*2.4)*1.9-.32, 0, 1))[..., None]
img = img*(1+img/9)/(1+img*.55)
img = np.clip(np.where(img <= .0031308, img*12.92, 1.055*np.maximum(img, 1e-6)**(1/2.4)-.055), 0, 1)
g = img.mean(-1, keepdims=True); img = np.clip(g+(img-g)*1.10, 0, 1); img = np.clip(img+(img-.5)*.10*(1-np.abs(img-.5)*2), 0, 1)
pic = Image.fromarray((img*255).astype('uint8'))
if names:
    if W < 1688: pic = pic.resize((1688, 780), 3)
    k = pic.width/844; R = np.array([[1, 0, 0]])
    F = json.load(open(D+'/scene.json')); head = lambda n: ImageFont.truetype(D+'/medievalsharp-400.ttf', round(n*k)); body = lambda n: ImageFont.truetype(D+'/nunito-sans-700.ttf', round(n*k))
    def on(x, y, z=0):
        d = np.hypot(P[..., 0]-x, P[..., 1]-y); j, i = np.unravel_index(np.argmin(d), d.shape); return i/W*844, j/H*390
    dark = Image.new('L', pic.size, 0); dd = ImageDraw.Draw(dark); todo = []
    def say(x, y, text, f, hue):
        w = f.getlength(text)/k; todo.append((x-w/2, y, text, f, hue)); dd.text(((x-w/2)*k, y*k), text, font=f, fill=255, stroke_width=round(3*k))
    AQUA, GOLD, IVORY, FAINT = (150, 245, 232), (255, 214, 130), (240, 228, 204), (170, 178, 180)
    states = [('Old Furrow Fields', (-2.6, -2.15)), ('Briarhook Wood', WOOD), ('Goblin town', GOB)]
    x, y = on(TOWN[0], TOWN[1]-6.8); say(x, y-4, 'Stonebridge', head(17), IVORY)
    for i, (n, c) in enumerate(states):
        x, y = on(*c); s_ = 'Travel' if i < reached else 'Next' if i == reached else 'Unknown'
        hue = AQUA if i < reached else GOLD if i == reached else FAINT
        say(x, y+13, n if i <= reached else '?', head(15 if i <= reached else 22), hue); say(x, y+31 if i <= reached else y+38, s_, body(10.5), hue)
    say(422, 9, 'Road to the goblin town', head(20), (232, 200, 132))
    sh = gaussian_filter(np.asarray(dark, 'f'), 4*k)/255; a = np.asarray(pic, 'f')*(1-np.clip(sh*.95, 0, .72))[..., None]
    pic = Image.fromarray(a.astype('uint8')); d = ImageDraw.Draw(pic)
    for x, y, t, f, hue in todo: d.text((x*k, y*k), t, font=f, fill=hue, stroke_width=round(.7*k), stroke_fill=(12, 14, 15))
pic.save(out)
