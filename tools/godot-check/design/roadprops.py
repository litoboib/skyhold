# Three things along the road to the goblin town, made in code as the lookout is (lookout.py): the harvest cart that the
# goblins tipped over, a line of pans and bones that warns of their den, and rough planks to lay over a puddle.
# One picture each (colour with its own soft shade baked in). The game's copies: put the .glb files in
# godot/assets/models/shared/props/ and run godot/assets/bake/bake.js.
#   python roadprops.py <folder> [name]   writes <name>.glb, <name>-close.png and <name>-game.png (as the game's camera sees it)
import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix
OUT = sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def mat(name, a, b, scale, stretch=(1, 1, 1), rough=.9):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; l = n.links; B = n.nodes['Principled BSDF']; B.inputs['Roughness'].default_value = rough
    t = n.nodes.new('ShaderNodeTexCoord'); p = n.nodes.new('ShaderNodeMapping'); p.inputs['Scale'].default_value = stretch
    z = n.nodes.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = scale; z.inputs['Detail'].default_value = 6
    r = n.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .34; r.color_ramp.elements[1].position = .68
    r.color_ramp.elements[0].color = (*a, 1); r.color_ramp.elements[1].color = (*b, 1)
    l.new(t.outputs['Object'], p.inputs[0]); l.new(p.outputs[0], z.inputs['Vector']); l.new(z.outputs[0], r.inputs[0])
    ao = n.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .28; mx = n.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = .85
    l.new(r.outputs[0], mx.inputs[6]); l.new(ao.outputs[0], mx.inputs[7]); l.new(mx.outputs[2], B.inputs['Base Color']); return m
WOOD = mat('wood', (.050, .030, .017), (.20, .125, .068), 7, (3, 3, .5)); PALE = mat('pale', (.12, .074, .04), (.34, .225, .125), 9, (1, 5, 5))
ROPE = mat('rope', (.16, .11, .055), (.40, .29, .15), 40); RED = mat('cloth', (.085, .012, .008), (.27, .040, .020), 5); SACK = mat('sack', (.12, .07, .032), (.34, .22, .11), 9)
TIN = mat('tin', (.055, .026, .013), (.17, .135, .105), 8, rough=.5); IRON = mat('iron', (.02, .018, .016), (.075, .065, .055), 14); BONE = mat('bone', (.24, .19, .12), (.62, .55, .42), 7)
STRAW = mat('straw', (.20, .105, .026), (.66, .43, .15), 5, (15, 15, .7)); GRAIN = mat('grain', (.30, .16, .035), (.66, .42, .12), 60)
objs = []
def add(v, f, m, smooth=True):
    me = bpy.data.meshes.new('p'); me.from_pydata([tuple(q) for q in v], [], f); me.materials.append(m)
    me.polygons.foreach_set('use_smooth', [smooth]*len(f)); o = bpy.data.objects.new('p', me); sc.collection.objects.link(o); objs.append(o); return o
def tube(pts, rad, n, m, cap=True, smooth=True):
    pts = [Vector(p) for p in pts]; v, f = [], []; ref = Vector((.31, .17, .93)) if abs((pts[-1]-pts[0]).normalized().z) < .8 else Vector((1, .2, 0))
    for i, p in enumerate(pts):
        d = (pts[min(i+1, len(pts)-1)]-pts[max(i-1, 0)]).normalized(); x = d.cross(ref).normalized(); y = d.cross(x); r = rad[i] if isinstance(rad, (list, tuple)) else rad
        v += [p+(x*math.cos(k/n*math.tau)+y*math.sin(k/n*math.tau))*r*random.uniform(.9, 1.1) for k in range(n)]
    for i in range(len(pts)-1): f += [(i*n+k, i*n+(k+1) % n, (i+1)*n+(k+1) % n, (i+1)*n+k) for k in range(n)]
    if cap: f += [tuple(reversed(range(n))), tuple(range(len(v)-n, len(v)))]
    return add(v, f, m, smooth)
def box(c, s, m, R=Matrix(), wob=.0):
    v = [Vector(c)+R.to_3x3() @ Vector((x*s[0]/2+random.uniform(-wob, wob), y*s[1]/2+random.uniform(-wob, wob), z*s[2]/2)) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    return add(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, False)
def wind(c, d, r, n, m=ROPE):   # rope wound round
    d = Vector(d).normalized(); x = d.orthogonal().normalized(); y = d.cross(x); c = Vector(c)
    for i in range(n): tube([c+d*(i-(n-1)/2)*.036+(x*math.cos(k/8*math.tau)+y*math.sin(k/8*math.tau))*r+d*.012*math.sin(k) for k in range(9)], .017, 4, m, False)

# (The straw's streaks run along each sheaf, whichever way it lies; its ears are darker.)
n = STRAW.node_tree; q = n.nodes.new('ShaderNodeAttribute'); q.attribute_name = 'own'; n.links.new(q.outputs['Vector'], n.nodes['Mapping'].inputs[0])
def moved(first, M):   # turns all that has been made since `first`
    for o in objs[first:]: o.data.transform(M)
def sheaf(c, d, long=.72, fat=1.0):   # butts at c, ears the way d
    c, d = Vector(c), Vector(d).normalized(); x = d.orthogonal().normalized(); y = d.cross(x); n = 9; seed = random.uniform(0, 40); v, own, f = [], [], []
    def put(r, a, t):
        x_, y_ = math.cos(a)*r*fat, math.sin(a)*r*fat; v.append(c+d*(t*long)+Vector((0, 0, -.20))*max(0, t-.5)*long+x*x_+y*y_); own.append((x_+seed, y_, t)); return len(v)-1
    rings = [[put(r*random.uniform(.88, 1.12), k/n*math.tau, t+random.uniform(-.03, .03)*(t in (0, .84))) for k in range(n)] for t, r in ((0, .135), (.24, .115), (.42, .066), (.50, .070), (.70, .125), (.84, .150))]
    for p, q in zip(rings, rings[1:]): f += [(p[k], p[(k+1) % n], q[(k+1) % n], q[k]) for k in range(n)]
    f.append(tuple(reversed(rings[0])))
    # The ears: narrow points all round, some out of line, and a few in the middle.
    last = rings[-1]; m = put(0, 0, .92)
    for k in range(n):
        tip = put(random.uniform(.13, .26), (k+random.uniform(.2, .8))/n*math.tau, random.uniform(1.0, 1.30)); f += [(last[k], last[(k+1) % n], tip), (last[(k+1) % n], m, tip), (m, last[k], tip)]
    o = add(v, f, STRAW); o.data.attributes.new('own', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', [q for p in own for q in p]); wind(c+d*long*.46, d, .074*fat, 1)
def wheel(c, axis, r=.47, spokes=8):
    axis = Vector(axis).normalized(); x = axis.orthogonal().normalized(); y = axis.cross(x); c = Vector(c); n = 14
    P = lambda a, q, h: c+(x*math.cos(a)+y*math.sin(a))*q+axis*h
    v = [P(k/n*math.tau, q, h) for q, h in ((r, .032), (r, -.032), (r*.84, -.032), (r*.84, .032)) for k in range(n)]
    add(v, [(i*n+k, ((i+1) % 4)*n+k, ((i+1) % 4)*n+(k+1) % n, i*n+(k+1) % n) for i in range(4) for k in range(n)], WOOD, False)
    for k in range(spokes): a = k/spokes*math.tau; tube([P(a, .05, 0), P(a, r*.86, 0)], .021, 4, PALE, False, False)
    tube([c-axis*.09, c+axis*.09], .075, 7, WOOD, smooth=False)
def plank(a, b, w, t, m=PALE, up=(0, 0, 1)):   # a board from a to b
    a, b = Vector(a), Vector(b); d = (b-a).normalized(); s = Vector(up).cross(d).normalized(); u = d.cross(s); R = Matrix((d, s, u)).transposed()
    box((a+b)/2, ((b-a).length, w, t), m, R.to_4x4(), .010)
def heap(c, r, h, m, n=10):
    c = Vector(c); v = [c+Vector((math.cos(k/n*math.tau)*r*q*random.uniform(.8, 1.2), math.sin(k/n*math.tau)*r*q*random.uniform(.8, 1.2), h*z)) for q, z in ((1, -.25), (.62, .5)) for k in range(n)]+[c+Vector((0, 0, h))]
    add(v, [(k, (k+1) % n, n+(k+1) % n, n+k) for k in range(n)]+[(n+k, n+(k+1) % n, 2*n) for k in range(n)], m)

def cart():
    F, L, W = .60, .86, .47   # the floor's height, half its length and half its width
    for i in range(5): y = (i-2)*.187; plank((-L+random.uniform(-.03, .03), y, F), (L+random.uniform(-.03, .03), y, F), .176, .035)
    for y in (-W, W): plank((-1.0, y, F-.05), (1.0, y, F-.05), .07, .09, WOOD)
    for x in (-.62, .62): plank((x, -W, F-.05), (x, W, F-.05), .06, .07, WOOD)
    for s in (-1, 1):   # its ladder sides lean out
        for x in (-.72, -.36, 0, .36, .72): tube([(x, s*W, F-.05), (x+random.uniform(-.02, .02), s*(W+.17), F+.46)], .021, 5, PALE, False)
        for z, y in ((.24, .10), (.45, .165)): tube([(-.95, s*(W+y), F+z), (0, s*(W+y)+.01, F+z+.01), (.93, s*(W+y), F+z-.01)], .026, 5, WOOD)
    for x in (-.86, .86):   # its ends: a low board
        plank((x, -W, F+.12), (x, W, F+.12), .20, .028, PALE, (1, 0, 0))
    tube([(.05, -.66, .47), (.05, .66, .47)], .042, 6, WOOD); wheel((.05, .60, .47), (0, 1, .04))
    for y in (-.36, .36): tube([(.8, y, F-.05), (1.25, y*.95, F-.10), (1.62, y*.9, F-.02)], [.042, .036, .03], 6, WOOD)
    for c, d in (((-.60, -.10, F+.13), (1, .10, .10)), ((-.62, .20, F+.14), (1, -.05, .06)), ((.02, .02, F+.14), (.9, .2, .1))): sheaf(c, d)
    T = Matrix.Rotation(math.radians(57), 4, 'X'); T = Matrix.Rotation(math.radians(-7), 4, 'Y') @ T; moved(0, T)
    low = min((o.data.vertices[i].co.z for o in objs for i in range(len(o.data.vertices)))); moved(0, Matrix.Translation((0, .62, -low-.05)))
    # What fell out of it, before it: sheaves, the broken wheel, a torn sack and its grain.
    for c, d, l in (((-.62, -.42, .12), (.55, -.75, .02), .74), ((-.10, -.36, .13), (-.15, -1, .0), .74), ((.42, -.30, .13), (.75, -.6, .02), .72), ((-.95, -.05, .12), (-.8, -.5, .03), .70), ((.05, -.42, .33), (.85, -.35, -.10), .70), ((.98, .30, .12), (.5, .8, .02), .70)): sheaf(c, d, l)
    wheel((1.02, -.52, .09), (.16, -.10, 1))
    heap((-.62, -1.02, .0), .40, .10, GRAIN); heap((-.15, -1.18, .0), .22, .05, GRAIN, 8)
    c = Vector((-1.02, -.80, .13)); d = Vector((.86, -.36, -.06)).normalized(); x = Vector((0, 0, 1)); y = d.cross(x).normalized(); n = 8
    prof = [(-.34, .02), (-.30, .13), (-.10, .17), (.10, .15), (.24, .10), (.33, .14)]; v = [c+d*t+(x*math.cos(k/n*math.tau)*.8+y*math.sin(k/n*math.tau))*r*random.uniform(.9, 1.1) for t, r in prof for k in range(n)]
    add(v, [(i*n+k, i*n+(k+1) % n, (i+1)*n+(k+1) % n, (i+1)*n+k) for i in range(5) for k in range(n)]+[tuple(range(5*n, 6*n))], SACK)

def bone(a, b, r=.026):
    a, b = Vector(a), Vector(b); d = (b-a).normalized(); s = d.orthogonal().normalized(); tube([a, a.lerp(b, .5)+s*.01, b], [r, r*.72, r], 5, BONE)
    for p in (a, b):
        for k in (-1, 1): ball(p+s*r*.9*k, r*1.35, BONE)
def ball(c, r, m, sq=(1, 1, 1), sub=1):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r); c = Vector(c)
    for v in bm.verts: v.co = Vector((v.co.x*sq[0], v.co.y*sq[1], v.co.z*sq[2]))+c
    me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); me.materials.append(m); me.polygons.foreach_set('use_smooth', [True]*len(me.polygons)); o = bpy.data.objects.new('b', me); sc.collection.objects.link(o); objs.append(o)
def pan(c, rr):
    c = Vector(c); n = Vector((random.uniform(-.3, .3), -1, .15)).normalized(); x = n.orthogonal().normalized(); y = n.cross(x); N = 10
    v = [c+(x*math.cos(q/N*math.tau)+y*math.sin(q/N*math.tau))*rr for q in range(N)]+[c+n*rr*.42+(x*math.cos(q/N*math.tau)+y*math.sin(q/N*math.tau))*rr*.66 for q in range(N)]+[c-n*.004]
    add(v, [(q, (q+1) % N, N+(q+1) % N, N+q) for q in range(N)]+[tuple(range(N, 2*N))]+[(q, 2*N, (q+1) % N) for q in range(N)], TIN, False); tube([c+Vector((0, 0, rr*.95)), c+Vector((0, 0, rr+.16))], .016, 4, IRON)
def skull(c, r=.13):
    c = Vector(c); ball(c, r, BONE, (.92, 1.12, .95), 2); box(c+Vector((0, -r*.75, -r*.72)), (r*1.05, r*.85, r*.62), BONE, Matrix.Rotation(.2, 4, 'X'), .01)
    for s in (-1, 1): ball(c+Vector((s*r*.40, -r*.92, -r*.10)), r*.27, IRON, (1, .55, 1)); tube([c+Vector((s*r*.6, 0, r*.5)), c+Vector((s*r*1.3, -.01, r*.95)), c+Vector((s*r*1.5, -.03, r*1.7))], [.030, .022, .006], 5, BONE)
def line():
    tops = []
    for s, h, lean in ((-1, 2.15, -.13), (1, 1.95, .15)):
        a = Vector((s*1.22, 0, -.14)); t = Vector((s*1.22+lean, .06*s, h)); tube([a, a.lerp(t, .35)+Vector((.03*s, .02, 0)), a.lerp(t, .7)-Vector((.03*s, 0, 0)), t], [.080, .070, .062, .046], 7, WOOD)
        k = t-Vector((0, 0, .22)); tops.append(k); wind(k, (0, 0, 1), .072, 3)
        for q in range(4):
            ang = q*1.6+s; r = random.uniform(.09, .14); ball(Vector((a.x+.15*math.cos(ang), .15*math.sin(ang), r*.3)), r, STONE, (1.15, 1, .7))
    skull(tops[0]+Vector((0, -.05, .36))); g = tops[1]
    for k in range(3): bone(g+Vector((-.22, -.06, .02+k*.09)), g+Vector((.24, -.07, .10+k*.07-k*k*.03)), .022)   # bones bound across the other post
    a, b = tops; at = lambda u: a.lerp(b, u)-Vector((0, .03, .30*math.sin(u*math.pi)))
    tube([at(k/8) for k in range(9)], .014, 4, ROPE, False)
    for u, r in ((.17, .13), (.50, .17), (.80, .12)): p = at(u); pan((p.x, p.y-.01, p.z-r-.15), r)
    for u, l in ((.33, .30), (.37, .24), (.64, .34), (.68, .26)): p = at(u); tube([p, p-Vector((0, 0, .10))], .009, 3, ROPE, False); bone(p-Vector((0, 0, .10)), p-Vector((random.uniform(-.03, .03), 0, .10+l)), .021)
    # A torn red rag at the skull's post.
    p = tops[0]-Vector((0, .07, .02)); n = 4; k = 4
    v = [p+Vector((-.17+i/n*.34+.03*math.sin(j*2), -.03*math.sin(i*1.7+j), -j/k*(.62-.16*(i % 2)))) for j in range(k+1) for i in range(n+1)]
    o = add(v, [(j*(n+1)+i, j*(n+1)+i+1, (j+1)*(n+1)+i+1, (j+1)*(n+1)+i) for j in range(k) for i in range(n)], RED); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .014

def planks():
    for x in (-.52, .56): plank((x, -.40, .018), (x+.05, .42, .018), .11, .04, WOOD)
    for y, a, b, w in ((-.31, -.86, .80, .19), (-.095, -.78, .90, .20), (.115, -.90, .22, .18), (.125, .30, .86, .17), (.325, -.74, .84, .19)):
        plank((a, y+random.uniform(-.02, .02), .056), (b, y+random.uniform(-.03, .03), .056+random.uniform(-.003, .003)), w, .034)

STONE = mat('stone', (.075, .070, .062), (.25, .235, .205), 6)
def finish(name, top, size):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o = bpy.context.object; o.name = name
    tri = lambda: sum(len(p.vertices)-2 for p in o.data.polygons)
    was = tri()
    if was > top: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = top/was*.985; bpy.ops.object.modifier_apply(modifier='d')
    print(name, 'triangles', was, '->', tri(), 'size', [round(q, 2) for q in o.dimensions])
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24
    im = bpy.data.images.new(name, size, size)
    for m in o.data.materials: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t
    sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = False; sc.render.bake.margin = 4; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'})
    im.filepath_raw = OUT+'/%s.png' % name; im.file_format = 'PNG'; im.save()
    one = bpy.data.materials.new(name); one.use_nodes = True; n = one.node_tree; t = n.nodes.new('ShaderNodeTexImage'); t.image = im; B = n.nodes['Principled BSDF']; n.links.new(t.outputs[0], B.inputs['Base Color']); B.inputs['Roughness'].default_value = .9; B.inputs['Specular IOR Level'].default_value = .2
    o.data.materials.clear(); o.data.materials.append(one)
    for p in o.data.polygons: p.material_index = 0
    bpy.ops.export_scene.gltf(filepath=OUT+'/%s.glb' % name, use_selection=True)
    # Pictures, of the finished thing only.
    g = bpy.data.materials.new('g'); g.use_nodes = True; g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.19, .15, .085, 1); g.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
    bpy.ops.mesh.primitive_plane_add(size=60); floor = bpy.context.object; floor.data.materials.append(g)
    s = bpy.data.lights.new('s', 'SUN'); s.energy = 4.6; s.color = (1, .86, .66); s.angle = .02; q = bpy.data.objects.new('s', s); q.rotation_euler = (math.radians(38), math.radians(-28), 0); sc.collection.objects.link(q)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .70, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    c = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', c); sc.collection.objects.link(cam); sc.camera = cam; sc.view_settings.view_transform = 'Standard'; sc.cycles.samples = 40; sc.cycles.use_denoising = True
    def shot(kind, down, far, turn, lens, w, h, at):
        d = Vector((math.sin(turn)*math.cos(down), -math.cos(turn)*math.cos(down), math.sin(down))); cam.location = Vector((0, 0, at))+d*far; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); c.angle = lens
        sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.filepath = OUT+'/%s-%s.png' % (name, kind); bpy.ops.render.render(write_still=True)
    shot('close', math.radians(22), 5.4, .5, math.radians(40), 760, 640, o.dimensions.z*.45); shot('game', math.radians(45), 14, 0, math.radians(16), 700, 600, o.dimensions.z*.35)

ALL = {'harvest-cart': (cart, 2000, 512, 11), 'warning-line': (line, 1500, 512, 4), 'puddle-planks': (planks, 200, 256, 2)}
for name in sys.argv[2:] or ALL:
    make, top, size, seed = ALL[name]; random.seed(seed); objs = []
    for q in list(sc.collection.objects): bpy.data.objects.remove(q)
    make(); finish(name, top, size)
