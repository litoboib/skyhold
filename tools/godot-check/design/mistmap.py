# The map of the road (godot/ui/road/) as a small land seen from above: builds it in Blender out of the game's own models
# (made by the bake), draws it with Cycles, and keeps where every dot of the picture lies, so that mistmap_fog.py can
# lay the mist over it.   /path/to/venv/bin/python mistmap.py <folder> [samples] [width]
# It needs bpy and scipy; the pictures of the game took 56 samples at 2048 wide. A phone shows as much of its height as
# its screen has: ROAD and the places lie in the middle, where the widest phones still see them.
import sys, os, json, math, random
import bpy, bmesh, numpy as np
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view
from scipy.ndimage import gaussian_filter

OUT, SPP, W = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 24, int(sys.argv[3]) if len(sys.argv) > 3 else 844
ASPECT = 1.30  # as wide as it is high: a phone unfolded, or a tablet
MADE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../godot/assets/made')
rng = random.Random(5)
nr = np.random.default_rng(5)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

TOWN, FIELD, WOOD, GOB = (-17.5, -4.5), (-3.2, -2.2), (7.8, 2.0), (18.6, 6.6)
ROAD = [(-11, -5.0), (-8.3, -4.2), (-5.8, -3.2), (-3.2, -2.2), (-0.6, -2.0), (2.0, -1.0), (4.6, 0.9), (7.8, 2.0), (10.8, 2.3), (13.2, 3.9), (15.4, 5.2), (18.6, 6.6)]
RIVER = [(-4, 50), (-8, 34), (-6, 22), (-4.5, 13), (-1.5, 8), (1.2, 4), (1.9, 0), (0.7, -4), (-1.5, -8), (-6, -11), (-9, -16), (-10, -22), (-14, -30)]
# Footpaths that leave the road and come back to it (step 1 of the first zone: docs/proposals/FIRST_ZONE_STEP1.md): the
# bank path in the Fields and the Briar Walk in the Wood, both on the left of whoever walks to the goblin town.
PATHS = [[(-6.6, -3.5), (-6.35, -2.3), (-5.75, -1.0), (-4.6, -.45), (-3.0, -.8), (-1.8, -1.5), (-1.0, -2.0)],
         [(5.9, 1.35), (6.5, 2.6), (7.5, 3.4), (8.9, 3.5), (10.0, 3.0), (10.7, 2.3)]]
T = 0.118  # how small the town is

def smooth(pts, n=40):
    p = [np.array(q, float) for q in [pts[0]] + pts + [pts[-1]]]
    out = []
    for i in range(1, len(p) - 2):
        for k in range(n):
            t = k / n
            out.append(0.5 * (2*p[i] + (p[i+1]-p[i-1])*t + (2*p[i-1]-5*p[i]+4*p[i+1]-p[i+2])*t*t + (3*p[i]-p[i-1]-3*p[i+1]+p[i+2])*t**3))
    return np.array(out + [p[-1]])
road, river = smooth(ROAD), smooth(RIVER)

# ---------- the ground ----------
X0, X1, Y0, Y1, NX, NY = -34, 34, -17, 30, 1020, 705
# (The land goes on past that, as its bumps repeat: so many more dots left and right, below, above.)
SIDE, LOW, UP, CORE = 300, 130, 330, (NY, NX)
X0, X1 = X0-SIDE*(X1-X0)/(NX-1), X1+SIDE*(X1-X0)/(NX-1)
Y0, Y1 = Y0-LOW*(Y1-Y0)/(NY-1), Y1+UP*(Y1-Y0)/(NY-1)
NX, NY = NX+2*SIDE, NY+LOW+UP
gx, gy = np.meshgrid(np.linspace(X0, X1, NX), np.linspace(Y0, Y1, NY))
def far(line):
    d = np.full(gx.shape, 1e9)
    for a, b in zip(line[:-1:3], list(line[3::3]) + [line[-1]]):
        ab = b - a; L = max(1e-9, ab @ ab)
        t = np.clip(((gx-a[0])*ab[0] + (gy-a[1])*ab[1]) / L, 0, 1)
        d = np.minimum(d, np.hypot(gx-a[0]-t*ab[0], gy-a[1]-t*ab[1]))
    return d
def noise(s, seed):
    r = np.random.default_rng(seed).standard_normal(CORE)
    n = gaussian_filter(r, s, mode='wrap'); return np.pad(n / n.std(), ((LOW, UP), (SIDE, SIDE)), mode='wrap')
def round_(c, r, soft): return 1 / (1 + np.exp((np.hypot(gx-c[0], gy-c[1]) - r) / soft))
droad, driver = far(road), far(river)
dpath = np.minimum.reduce([far(smooth(p, 12)) for p in PATHS])
rough = noise(55, 1)*0.5 + noise(24, 2)*0.24 + noise(9, 3)*0.07 + noise(3, 4)*0.02
flat = np.clip(round_(TOWN, 8.2, .4) + round_(GOB, 4.2, .6) + np.exp(-(droad/1.6)**2) + round_((-3.5,-3), 5, .8)*.8, 0, 1)
ridge = 1 - np.abs(noise(30, 8))/1.6
peak = lambda x, y, r, t: t*np.clip(1-np.hypot(gx-x, gy-y)/r, 0, 1)**1.25
hills = np.clip((gy-9)/12, 0, 1)**1.3 * (3.2 + 3.4*np.clip(ridge, 0, 1)) + np.clip((np.abs(gx)-25)/8, 0, 1)*2.2
hills = hills + (peak(-9, 17, 8, 7.5) + peak(3, 20, 9, 8.5) + peak(14, 18, 8, 7) + peak(-24, 19, 9, 6) + peak(27, 17, 8, 6.5))*(.82+.18*np.clip(ridge, -1, 1)) + peak(-20, 12.4, 3.6, 1.6)
hills = np.maximum(0, hills + np.clip(hills/2.5, 0, 1)*((.5-np.abs(noise(11, 31)))*.42 + (.5-np.abs(noise(4.5, 32)))*.16))  # ribs of rock
h = (rough*0.8 + hills) * (1-flat) + 0.12
bed = np.exp(-(driver/0.62)**2)
h = h*(1-np.exp(-(driver/1.6)**2)*(1-hills.clip(0,1)*0)) - bed*0.42 + 0.02
h = np.where(driver > .9, np.maximum(h, .02 + .05*np.clip(rough, -1, 1)), h)
wet = driver < 0.8
def zat(x, y):
    i = (x-X0)/(X1-X0)*(NX-1); j = (y-Y0)/(Y1-Y0)*(NY-1)
    return float(h[min(NY-1, max(0, int(round(j)))), min(NX-1, max(0, int(round(i))))])
def lookup(a, x, y): return float(a[min(NY-1, max(0, int((y-Y0)/(Y1-Y0)*(NY-1)))), min(NX-1, max(0, int((x-X0)/(X1-X0)*(NX-1))))])

col = np.zeros(gx.shape + (3,))
n1 = noise(14, 11)[..., None]; n2 = noise(2.2, 12)[..., None]; n3 = noise(1, 13)[..., None]
col[:] = np.array([.105, .100, .045]) + n1*np.array([.022, .010, .004]) + n2*np.array([.012, .011, .006])
def mix(m, c):
    global col
    m = np.clip(m, 0, 1)[..., None]; col = col*(1-m) + np.array(c)*m
rock = np.clip((np.hypot(*np.gradient(h))*15 - .75)*2 + n2[..., 0]*.25, 0, 1); mix(rock, (.10, .095, .09))
mix(np.clip((h-4.6)/1.4 + n2[..., 0]*.2, 0, 1), (.42, .46, .52))  # snow on the heights
mix(round_(WOOD, 5.5, 1.2)*.7, (.075, .050, .022))
mix(round_(GOB, 5.0, .7)*.95, (.060, .042, .030)); mix(round_(GOB, 5.6, .5)*np.clip(n1[..., 0], 0, 1)*.7, (.028, .022, .018))
FIELDS = []  # middle, size, turn, kind
for f in [((-6.7, -5.9), (2.7, 1.9), .25, 'crop'), ((-3.6, -5.5), (2.6, 2.2), .1, 'plough'), ((-6.3, -.9), (2.3, 1.9), .35, 'plough'), ((-3.9, .7), (2.5, 2.1), .3, 'crop'), ((-1.0, -4.6), (1.6, 1.8), -.1, 'crop'), ((-7.0, 1.6), (2.2, 1.9), .4, 'stubble'), ((-1.2, 1.1), (1.7, 1.8), .15, 'plough'), ((-4.5, -8.0), (2.8, 1.8), .1, 'stubble')]:
    (cx, cy), (w, d), a, kind = f
    u = (gx-cx)*math.cos(a) + (gy-cy)*math.sin(a); v = -(gx-cx)*math.sin(a) + (gy-cy)*math.cos(a)
    m = 1/(1+np.exp((np.maximum(np.abs(u)-w/2, np.abs(v)-d/2))/.03)) * (droad > .42) * (driver > .75) * (dpath > .2)
    rows = .5 + .5*np.sin(u*2*math.pi/.17)
    c0, c1 = {'plough': ((.085, .050, .028), (.040, .024, .014)), 'crop': ((.36, .235, .065), (.20, .125, .035)), 'stubble': ((.25, .18, .07), (.13, .095, .038))}[kind]
    for k in range(3): col[..., k] = col[..., k]*(1-m) + m*(c1[k]*(1-rows) + c0[k]*rows)
    h += m*rows*.02
    FIELDS.append((cx, cy, w, d, a, kind))
mix(np.exp(-(droad/.26)**4)*(.92 + .1*n2[..., 0]), (.27, .20, .125))
mix((np.exp(-((droad-.10)/.035)**2))*.5, (.15, .105, .065))
mix(np.exp(-(dpath/.135)**4)*(.86 + .1*n2[..., 0])*(droad > .2), (.30, .225, .14))  # (trodden earth, no ruts)
mix(np.clip(1.6-driver/.75, 0, 1)*.8, (.07, .058, .04))
col = np.clip(col*(1+n3*.10), 0.004, 1)

def mesh_of(name, v, f, cols=None, mat=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', np.asarray(v, 'f').ravel())
    f = np.asarray(f, 'i'); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, f.shape[1], 'i'))
    me.update(calc_edges=True)
    if cols is not None:
        a = me.color_attributes.new('hue', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.asarray(cols, 'f').ravel())
    me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    if mat: me.materials.append(mat)
    return o
def mat_(name, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
    return m, m.node_tree, b
mg, nt, b = mat_('ground', Roughness=.95)
at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'hue'; nt.links.new(at.outputs['Color'], b.inputs['Base Color'])
idx = np.arange(NX*NY).reshape(NY, NX)
quads = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
mesh_of('ground', np.stack([gx, gy, h], -1).reshape(-1, 3), quads, np.concatenate([col, np.ones(gx.shape+(1,))], -1).reshape(-1, 4), mg)
mw, nt, b = mat_('water', Base_Color=(.012, .028, .034, 1), Roughness=.12, Metallic=0.0)
nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 5; bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .25; bp.inputs['Distance'].default_value = .05
nt.links.new(nz.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
mesh_of('water', [(X0, Y0, -.13), (X1, Y0, -.13), (X1, Y1, -.13), (X0, Y1, -.13)], [(0, 1, 2, 3)], None, mw)

# ---------- the game's models ----------
KIT = {}
HUES = {'tree-square-light': [(.62, .60, .30), (1.0, .62, .34), (1.5, 1.05, .45), (.95, .42, .30), (.5, .62, .35)], 'tree-cypress-light': [(.42, .55, .42), (.32, .45, .36), (.6, .62, .36)],
        'goblin-tent-light': [(1.0, .85, .6), (.75, .6, .45), (1.1, .7, .5)], 'standing-crops-light': [(1.6, 1.3, .8), (1.3, 1.0, .6)]}
LIGHTER = {'walls': 1.35, 'still': 1.15}
def paint(k, name):
    if not k or not k.use_nodes or k.get('done'): return
    k['done'] = 1; n = k.node_tree; b = next((x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'), None)
    if not b: return
    for l in list(b.inputs['Metallic'].links): n.links.remove(l)
    b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = .9
    hues = HUES.get(name); up = LIGHTER.get(name, 1.5)
    if not b.inputs['Base Color'].links: return
    of = b.inputs['Base Color'].links[0].from_socket
    x = n.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1
    n.links.new(of, x.inputs[6]); x.inputs[7].default_value = (up, up, up, 1); n.links.new(x.outputs[2], b.inputs['Base Color'])
    if hues:
        i = n.nodes.new('ShaderNodeObjectInfo'); c = n.nodes.new('ShaderNodeValToRGB'); e = c.color_ramp.elements
        while len(e) < len(hues): e.new(.5)
        for j, q in enumerate(hues): e[j].position = j/(len(hues)-1); e[j].color = (*[v*1.25 for v in q], 1)
        n.links.new(i.outputs['Random'], c.inputs[0]); n.links.new(c.outputs[0], x.inputs[7])
def kit(name):
    if name in KIT: return KIT[name]
    for d in ['shared/props', 'stonebridge/buildings', 'stonebridge/props']:
        p = f'{MADE}/{d}/{name}.glb'
        if os.path.exists(p): break
    else: raise SystemExit('no model ' + name)
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=p); bpy.context.view_layer.update()
    got = [(o.data, o.matrix_world.copy()) for o in set(bpy.data.objects)-before if o.type == 'MESH']
    for me, m in got:
        for k in me.materials: paint(k, name)
    for me, m in got:  # (the river banks outside the town's walls belong to the game's land, not to this one)
        if name == 'still' and me.name.startswith('Banks'):
            cut = bmesh.new(); cut.from_mesh(me)
            bmesh.ops.delete(cut, geom=[f for f in cut.faces if (m @ f.calc_center_median()).xy.length > 61], context='FACES'); cut.to_mesh(me); cut.free()
    for o in set(bpy.data.objects)-before: bpy.data.objects.remove(o)
    pts = [m @ Vector(c) for me, m in got for c in [v.co for v in me.vertices]]
    lo = [min(p[i] for p in pts) for i in range(3)]; hi = [max(p[i] for p in pts) for i in range(3)]
    KIT[name] = (got, lo, hi); return KIT[name]
def put(name, x, y, high, turn=None, sink=.0, z=None, wide=False, tip=0, fat=1):
    got, lo, hi = kit(name); s = high / ((max(hi[0]-lo[0], hi[1]-lo[1])) if wide else hi[2]-lo[2])
    on_path = lookup(dpath, x, y) < .45  # (nothing stands on a footpath; the dice are thrown all the same, so the rest of the land stays as it was)
    M = Matrix.Translation((x, y, (zat(x, y) if z is None else z) - sink)) @ Matrix.Rotation(rng.random()*6.28 if turn is None else turn, 4, 'Z') @ Matrix.Rotation(tip, 4, 'X') @ Matrix.Diagonal((s*fat, s*fat, s, 1)) @ Matrix.Translation((-(lo[0]+hi[0])/2, -(lo[1]+hi[1])/2, -lo[2]))
    if on_path: return
    for me, m in got:
        o = bpy.data.objects.new(name, me); o.matrix_world = M @ m; scene.collection.objects.link(o)

# Stonebridge as it stands in the game, small.
town = json.load(open(MADE + '/stonebridge/town.json'))
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
BASE = Matrix.Translation((*TOWN, zat(*TOWN)+.02)) @ Matrix.Rotation(math.radians(88), 4, 'Z') @ Matrix.Scale(T, 4)
def world(name, M):
    for me, m in kit(name)[0]:
        if any(w in me.name.lower() for w in ('glow', 'shadow', 'sky')): continue
        o = bpy.data.objects.new(name, me); o.matrix_world = BASE @ M @ m; scene.collection.objects.link(o)
for name, all_ in town['placed'].items():
    try: kit(name)
    except SystemExit: print('left out', name); continue
    for a in all_: 
        M = Matrix((a[0:4], a[4:8], a[8:12])).to_4x4() if False else Matrix(((a[0], a[1], a[2], a[9]), (a[3], a[4], a[5], a[10]), (a[6], a[7], a[8], a[11]), (0, 0, 0, 1)))
        world(name, C @ M @ C.inverted())
for name in ['walls', 'still', 'bridges']: world(name, Matrix.Identity(4))

# ---------- what grows ----------
taken = []
def grow(n, where, kinds, apart=.3):
    for _ in range(n):
        x, y = rng.uniform(-33, 33), rng.uniform(-15, 26)
        p = where(x, y)
        if rng.random() > p or lookup(droad, x, y) < .62 or lookup(driver, x, y) < .95: continue
        if math.hypot(x-TOWN[0], y-TOWN[1]) < 7.9: continue
        k, a, b_ = kinds[int(rng.random()**1.5*len(kinds))]
        put(k, x, y, rng.uniform(a, b_), sink=.03, fat=2.3 if 'cypress' in k else 1)
def in_field(x, y, more=.15):
    return any(abs((x-c)*math.cos(a)+(y-d)*math.sin(a)) < w/2+more and abs(-(x-c)*math.sin(a)+(y-d)*math.cos(a)) < e/2+more for c, d, w, e, a, _ in FIELDS)
thick = noise(20, 21)
def woods(x, y):
    if in_field(x, y) or math.hypot(x-GOB[0], y-GOB[1]) < 5.4 or lookup(h, x, y) > 3.4: return 0
    near = math.exp(-((math.hypot((x-WOOD[0])/1.25, y-WOOD[1])/5.2)**4))
    return max(near, .75*max(0, min(1, lookup(thick, x, y)*.9+.1)))
grow(30000, woods, [('tree-cypress-light', .6, 1.15), ('tree-square-light', .45, .8), ('tree-cypress-light', .4, .8), ('tree-square-light', .32, .55)])
def scrub(x, y): return 0 if in_field(x, y, 0) or lookup(h, x, y) > 4.4 else .35
grow(2600, scrub, [('flower-bush-light', .13, .28), ('thorn-bush', .12, .22), ('mossy-stone', .1, .3), ('fern', .1, .16)])
def burnt(x, y):
    d = math.hypot(x-GOB[0], y-GOB[1]); return .8 if 4.4 < d < 7.4 else 0
def beyond(x, y):  # past what the first look showed
    if -14 < y < 25 and abs(x) < 32: return 0
    return 0 if lookup(h, x, y) > 4.4 else .8*max(0, min(1, lookup(thick, x, y)*.9+.25))
def far_grow(n, kinds):
    keep = rng.getstate()
    for _ in range(n):
        x, y = rng.uniform(-48, 48), rng.uniform(-24, 46)
        if rng.random() > beyond(x, y) or lookup(driver, x, y) < 1: continue
        k, a, b_ = kinds[int(rng.random()**1.5*len(kinds))]; put(k, x, y, rng.uniform(a, b_), sink=.03, fat=2.3 if 'cypress' in k else 1)
    rng.setstate(keep)
far_grow(26000, [('tree-cypress-light', .6, 1.15), ('tree-square-light', .45, .8), ('tree-cypress-light', .4, .8)])
grow(1000, burnt, [('burnt-tree-light', .7, 1.2), ('tree-stump-light', .14, .22), ('tall-rock-light', .3, .7)])
for c, d, w, e, a, kind in FIELDS:
    if kind == 'crop':
        for i in range(int(w/.3)):
            for j in range(int(e/.3)):
                u, v = -w/2+.15+i*.3, -e/2+.15+j*.3; x, y = c+u*math.cos(a)-v*math.sin(a), d+u*math.sin(a)+v*math.cos(a)
                if lookup(droad, x, y) > .5 and lookup(driver, x, y) > .85: put('standing-crops-light', x, y, .34, turn=a, wide=True)
    if kind == 'stubble':
        for _ in range(7): put('haystack-light', c+rng.uniform(-.4, .4)*w, d+rng.uniform(-.4, .4)*e, rng.uniform(.26, .4))
    for side in range(4):
        L = w if side < 2 else e; n = int(L/.34)
        for i in range(n):
            if rng.random() < .22: continue
            u, v = ((-L/2+(i+.5)*L/n, (e/2+.12)*(1 if side else -1)) if side < 2 else ((w/2+.12)*(1 if side == 2 else -1), -L/2+(i+.5)*L/n))
            x, y = c+u*math.cos(a)-v*math.sin(a), d+u*math.sin(a)+v*math.cos(a)
            if lookup(droad, x, y) > .5 and lookup(driver, x, y) > .85: put('wild-hedge-light' if rng.random() < .7 else 'broken-fence-light', x, y, .36, turn=a+(0 if side < 2 else math.pi/2), wide=True, sink=.01)
put('ruined-farmhouse-light', -5.0, -3.9+2.3, 1.5, turn=.3, wide=True); put('haystack-light', -4.2, -1.1, .4)
put('scarecrow-light', -3.7, .8, .62, turn=.2); put('scarecrow-light', -6.4, -5.8, .62, turn=-.3); put('goods-cart', -1.6, -3.1, .55, wide=True)
put('tree-square-light', 8.15, 4.05, 1.5, turn=.7, sink=.03)  # (the great tree the Briar Walk passes)
put('wood-shed', 6.0, 4.0, .8, wide=True); put('wayside-shrine', 5.2, 1.9, .6); put('goblin-tent-light', 10.7, 1.2, .7, wide=True)

i = int(np.argmin([min(np.hypot(*(river-p).T)) for p in road])); p, q = road[i], road[min(len(road)-1, i+3)]; turn = math.atan2(*(q-p)[::-1])
mb, _, _ = mat_('bridge', Base_Color=(.23, .19, .14, 1), Roughness=.95)
v, f = [], []
for k in range(13):
    u = (k/12-.5)*2.6; z = .16+.22*math.cos((k/12-.5)*math.pi)
    for side, zz in ((-.3, .13), (-.24, .13), (-.24, 0), (.24, 0), (.24, .13), (.3, .13), (.3, -.35), (-.3, -.35)):
        v.append((p[0]+u*math.cos(turn)-side*math.sin(turn), p[1]+u*math.sin(turn)+side*math.cos(turn), z+zz))
for k in range(12):
    for j in range(8): f.append((k*8+j, k*8+(j+1) % 8, k*8+8+(j+1) % 8, k*8+8+j))
o = mesh_of('bridge', v, f, None, mb); o.data.polygons.foreach_set('use_smooth', np.zeros(len(f), bool))

# ---------- the goblin town ----------
for i in range(26):
    a = i*2.4; r = .75+3.1*math.sqrt((i+.3)/26); x, y = GOB[0]+r*math.cos(a)*1.15, GOB[1]+r*math.sin(a)*.95
    if lookup(droad, x, y) < .6: continue
    put('goblin-ruin' if i % 4 == 0 else 'goblin-tent-light', x, y, rng.uniform(1.0, 1.35) if i % 4 == 0 else rng.uniform(.85, 1.15), wide=True)
for i in range(34):
    a = i/34*math.tau; x, y = GOB[0]+4.5*math.cos(a)*1.12, GOB[1]+4.3*math.sin(a)
    if lookup(droad, x, y) > .7: put('goblin-barricade', x, y, .95, turn=a+math.pi/2, wide=True)
put('goblin-greatbanner', GOB[0]+.2, GOB[1]+1.0, 1.7, turn=.2); put('goblin-throne', GOB[0]+.5, GOB[1]+.8, .9)
for x, y in [(15.0, 4.2), (14.4, 5.4), (17.2, 8.3), (20.6, 7.7)]: put('goblin-banner', x, y, 1.0, turn=.2)

# ---------- shapes far off: a broken watchtower, a ring of stones ----------
ms, _, _ = mat_('stone', Base_Color=(.34, .32, .28, 1), Roughness=.95)
def tower(x, y, r, high):
    n = 28; v, f = [], []; z = zat(x, y)-.3
    tops = [high*(.62+.38*math.sin(i/n*math.pi)**.6)*(.93+.12*((i*7) % 5)/5) for i in range(n)]
    for i in range(n):
        a = i/n*math.tau
        for rr, zz in ((r*1.12, 0), (r, tops[i]), (r*.74, tops[i]), (r*.74, 0)): v.append((x+rr*math.cos(a), y+rr*math.sin(a), z+zz))
    for i in range(n):
        for k in range(3): f.append((i*4+k, ((i+1) % n)*4+k, ((i+1) % n)*4+k+1, i*4+k+1))
    o = mesh_of('tower', v, f, None, ms); o.data.polygons.foreach_set('use_smooth', np.zeros(len(f), bool))
tower(-20.2, 12.2, .55, 2.6); tower(-19.1, 12.5, .36, 1.4)
for i in range(9): put('tall-rock-light', -20+1.5*math.cos(i*.8+3), 11.7+1.1*math.sin(i*.8+3), .2+.13*(i % 3), sink=.05)
for i in range(11): put('tall-rock-light', 6+1.7*math.cos(i/11*math.tau), 12.2+1.2*math.sin(i/11*math.tau), .34+.2*(i % 3), sink=.04)

# ---------- light ----------
def lamp(x, y, z, c, e, r=.12):
    l = bpy.data.lights.new('l', 'POINT'); l.energy = e; l.color = c; l.shadow_soft_size = r
    o = bpy.data.objects.new('l', l); o.location = (x, y, z); scene.collection.objects.link(o)
FIRE = (1, .42, .12)
for x, y, e in [(GOB[0], GOB[1], 95), (17.0, 7.9, 40), (20.7, 5.6, 45), (19.6, 8.9, 40), (16.4, 5.0, 30), (10.9, 1.5, 22)]: lamp(x, y, zat(x, y)+.45, FIRE, e*.8)
for i in range(26):
    a = i*2.4; r = 6.0*math.sqrt((i+.5)/26); lamp(TOWN[0]+r*math.cos(a), TOWN[1]+r*math.sin(a), zat(*TOWN)+.62, (1, .62, .28), 9)
lamp(TOWN[0], TOWN[1], 3.4, (1, .72, .44), 230, 1.2)
lamp(-5.0, -1.1, .7, (1, .62, .28), 8)
def ring(x, y, r):  # (the game lights them)
    m, _, b = mat_('ring', Base_Color=(.34, .32, .28, 1), Roughness=.9); b.inputs['Emission Color'].default_value = (.5, .42, .22, 1); b.inputs['Emission Strength'].default_value = .35
    v, f = [], []
    for ra, rb in ((r, r*.90), (r*.70, r*.66)):
        n0 = len(v); n = 72
        for i in range(n):
            a = i/n*math.tau
            for rr in (ra, rb): px, py = x+rr*math.cos(a), y+rr*math.sin(a); v.append((px, py, zat(px, py)+.07))
        f += [(n0+i*2, n0+((i+1) % n)*2, n0+((i+1) % n)*2+1, n0+i*2+1) for i in range(n)]
    for i in range(12):
        a = i/12*math.tau; n0 = len(v)
        for rr, da in ((r*.88, -.05), (r*.88, .05), (r*.72, .05), (r*.72, -.05)): px, py = x+rr*math.cos(a+da), y+rr*math.sin(a+da); v.append((px, py, zat(px, py)+.07))
        f.append((n0, n0+1, n0+2, n0+3))
    mesh_of('ring', v, f, None, m)
RINGS = [(-9.0, -4.45), (-2.6, -2.15), (8.2, 2.05), (15.9, 5.45)]
for q in RINGS[:3]: ring(*q, .62)
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.2; sun.color = (1, .80, .56); sun.angle = .03
o = bpy.data.objects.new('sun', sun); o.rotation_euler = (math.radians(20), math.radians(-52), 0); scene.collection.objects.link(o)
w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.20, .30, .42, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .5

cam = bpy.data.cameras.new('c'); cam.angle = math.radians(48.5); cam.clip_end = 300
o = bpy.data.objects.new('c', cam); scene.collection.objects.link(o); scene.camera = o
aim = Vector((-1.6, 2.0, 0)); pitch = math.radians(48); dist = 58
o.location = aim + Vector((0, -math.cos(pitch)*dist, math.sin(pitch)*dist)); o.rotation_euler = (math.pi/2-pitch, 0, 0)
np.save(OUT+'/ground.npy', np.array([[zat(x, y) for x in np.linspace(-46, 46, 140)] for y in np.linspace(-26, 52, 120)], 'f'))
bpy.context.view_layer.update()
def seen(x, y, z=0):  # where that is on the picture, from its top left corner, 0 to 1
    q = world_to_camera_view(scene, o, Vector((x, y, zat(x, y)+z))); return [round(q.x, 4), round(1-q.y, 4)]
r = scene.render; r.resolution_x = W; r.resolution_y = round(W/ASPECT); r.resolution_percentage = 100
PLACES = {'gate': RINGS[0], 'fields': RINGS[1], 'wood': RINGS[2], 'goblins': GOB, 'town': TOWN}
json.dump({'eye': list(o.location), 'town': TOWN, 'road': road.tolist(), 'seen': {k: seen(*q, .07) for k, q in PLACES.items()}, 'ring': [[round(abs(seen(x+.62, y)[0]-seen(x, y)[0]), 4), round(abs(seen(x, y+.62)[1]-seen(x, y-.62)[1])/2, 4)] for x, y in RINGS], 'way': [seen(*q, .1) for q in road[::20]]}, open(OUT+'/scene.json', 'w'))
r.engine = 'CYCLES'
c = scene.cycles; c.samples = SPP; c.use_denoising = True; c.device = 'CPU'; c.max_bounces = 4; c.transparent_max_bounces = 12
r.threads_mode = 'FIXED'; r.threads = 3
scene.view_settings.view_transform = 'Standard'
vl = scene.view_layers[0]; vl.use_pass_position = True
r.image_settings.file_format = 'OPEN_EXR_MULTILAYER' if False else 'OPEN_EXR'; r.image_settings.color_depth = '32'
# (The place of every dot: a second, quick picture of the same land.)
r.filepath = OUT+'/land.exr'; bpy.ops.render.render(write_still=True)
em = bpy.data.materials.new('where'); em.use_nodes = True; n = em.node_tree; n.nodes.clear()
g = n.nodes.new('ShaderNodeNewGeometry'); e = n.nodes.new('ShaderNodeEmission'); u = n.nodes.new('ShaderNodeOutputMaterial'); add = n.nodes.new('ShaderNodeVectorMath'); add.inputs[1].default_value = (100, 100, 100)
n.links.new(g.outputs['Position'], add.inputs[0]); n.links.new(add.outputs[0], e.inputs[0]); n.links.new(e.outputs[0], u.inputs[0])
vl.material_override = em; c.samples = 1; c.use_denoising = False; c.max_bounces = 0
r.filter_size = .01
r.filepath = OUT+'/where.exr'; bpy.ops.render.render(write_still=True)
for name in ('land', 'where'):
    im = bpy.data.images.load(OUT+f'/{name}.exr'); a = np.empty(im.size[0]*im.size[1]*4, 'f'); im.pixels.foreach_get(a)
    np.save(OUT+f'/{name}.npy', a.reshape(im.size[1], im.size[0], 4)[::-1])
print('drawn')
