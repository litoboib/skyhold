# Lays the mist over the land of mistmap.py, as a real layer with a height: what stands taller looks out of it, and round
# whatever has been reached it has burnt away.   python mistmap_fog.py <folder> <out folder> <reached 0..3> [how wide the mist]
#   reached: 0 only the town, 1 the Fields, 2 the Wood, 3 the goblin town.
# Into the out folder: land.webp and drift.webp (with 0 only), mist-<reached>.webp to lay over it, and look-<reached>.png, both together.
import sys, json, numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter, zoom
D, out, reached, wide = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]) if len(sys.argv) > 4 else 1024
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
    m = spot(mist, x, y); n = .72*(at(fbm, x*13+z*20, y*13-z*12)+at(fbm, x*13-z*22+170, y*13+z*15+90)) + .4*(at(thin, x*26, y*26+z*30)+at(thin, x*26+z*28+77, y*26-z*18+31))  # (leaning two ways, or it stands in streaks)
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

def film(img):  # as the eye takes it: light spills over, the brightest turn pale
    bright = np.clip(img-.75, 0, 3); s = W/844
    img = img+gaussian_filter(bright, (5*s, 5*s, 0))*.8+gaussian_filter(bright, (16*s, 16*s, 0))*.6
    img = img*(1+img/9)/(1+img*.55)
    img = np.clip(np.where(img <= .0031308, img*12.92, 1.055*np.maximum(img, 1e-6)**(1/2.4)-.055), 0, 1)
    g = img.mean(-1, keepdims=True); img = np.clip(g+(img-g)*1.10, 0, 1); return np.clip(img+(img-.5)*.10*(1-np.abs(img-.5)*2), 0, 1)
bare, whole = film(land*1.5*light), film(land*1.5*hue*seen[..., None]+add)
# What has to lie over the bare land so that the whole comes out: as much as the mist hides, more where it could not be done.
a = np.maximum(1-seen, np.maximum((bare-whole)/np.maximum(bare, 1e-3), (whole-bare)/np.maximum(1-bare, 1e-3)).max(-1))
a = np.clip(gaussian_filter(a, .6), 0, 1)
hue_ = np.clip((whole-bare*(1-a[..., None]))/np.maximum(a, .02)[..., None], 0, 1)
def small(x): return np.asarray(Image.fromarray(x.astype('f')).resize((wide, round(wide*H/W)), Image.Resampling.BOX if wide < W else 0))
over = np.stack([small(hue_[..., i]*a)/np.maximum(small(a), .004) for i in range(3)]+[small(a)], -1)
bits = lambda x: (np.clip(x, 0, 1)*255+r.random(x.shape)).clip(0, 255).astype('uint8')
Image.fromarray(bits(over), 'RGBA').save(out+f'/mist-{reached}.webp', quality=84, alpha_quality=90, method=6)
if reached == 0:
    Image.fromarray(bits(bare)).save(out+'/land.webp', quality=88, method=6)
    r = np.random.default_rng(8); N = 256  # two kinds of billows, for the game to drift over it
    two = [tile(18)*.7+tile(8)*.45+tile(3)*.15, tile(9)*.7+tile(4)*.4+tile(1.6)*.15]
    Image.fromarray(np.stack([np.clip(.5+a/a.std()*.17, 0, 1)*255 for a in two]+[two[0]*0], -1).astype('uint8')).save(out+'/drift.webp', lossless=True, method=6)
Image.fromarray(bits(whole)).save(out+f'/look-{reached}.png')
