# A sample prop, made in code: the goblin lookout. Three crooked poles, a perch, a rag roof, a stolen lantern and an alarm
# of pans. At most 2,000 triangles and one 512 picture (colour with its own soft shade baked in), and a small one of what the
# lantern lights up, so that the game needs no light for it. The game's copy: put goblin-lookout.glb in
# godot/assets/models/shared/props/ and run godot/assets/bake/bake.js.
#   python lookout.py <folder>   writes goblin-lookout.glb, lookout-close.png, lookout-game.png (as the game's camera sees it)
import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix
OUT = sys.argv[1]; random.seed(4)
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
WOOD = mat('wood', (.050, .030, .017), (.20, .125, .068), 7, (3, 3, .5)); PALE = mat('pale', (.13, .080, .042), (.36, .245, .14), 9, (1, 5, 5))
ROPE = mat('rope', (.16, .11, .055), (.40, .29, .15), 40); RED = mat('cloth', (.085, .012, .008), (.27, .040, .020), 5); SACK = mat('sack', (.13, .10, .06), (.36, .29, .18), 7)
TIN = mat('tin', (.10, .055, .03), (.42, .39, .34), 8, rough=.5); GLOW = mat('glow', (.15, .045, .005), (.18, .07, .01), 3); IRON = mat('iron', (.02, .018, .016), (.075, .065, .055), 14)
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
# Three poles that cross under the top; one goes on up, with the flag.
FLOOR = 1.62; feet = [(-.72, -.46), (.78, -.40), (.02, .82)]; legs = []
for i, (x, y) in enumerate(feet):
    top = Vector((-x*.42+[.02, -.05, .0][i], -y*.42, [2.75, 2.62, 3.55][i])); a = Vector((x, y, -.12)); side = Vector((-y, x, 0))*.09*[1, -1, 1][i]
    p = [a.lerp(top, k/5)+side*math.sin(k/5*math.pi)*[1, .6, 1.2][i]+Vector((random.uniform(-.02, .02), random.uniform(-.02, .02), 0)) for k in range(6)]; legs.append(p); tube(p, [.078, .072, .066, .06, .052, .036], 7, WOOD)
def on(i, z):
    p = legs[i]
    for a, b in zip(p, p[1:]):
        if a.z <= z <= b.z: return a.lerp(b, (z-a.z)/(b.z-a.z))
# Cross timbers under the perch, and the perch itself: rough boards of any length.
for i, j, z in ((0, 1, FLOOR-.10), (1, 2, FLOOR-.06), (2, 0, FLOOR-.13), (0, 1, .62)):
    a, b = on(i, z), on(j, z+random.uniform(-.05, .05)); d = (b-a).normalized(); tube([a-d*.2, a.lerp(b, .5)-Vector((0, 0, .02)), b+d*.18], [.044, .05, .04], 6, WOOD)
    wind(a, d+Vector((0, 0, .8)), .095, 2); wind(b, d+Vector((0, 0, -.8)), .092, 2)
mid = sum((on(i, FLOOR) for i in range(3)), Vector())/3
for i in range(7):
    y = (i-3)*.155; box((mid.x+random.uniform(-.05, .05), mid.y+y, FLOOR+random.uniform(-.008, .012)), (random.uniform(.84, 1.2), .138, .045), PALE, Matrix.Rotation(random.uniform(-.06, .06), 4, 'Z') @ Matrix.Rotation(random.uniform(-.03, .03), 4, 'Y'), .012)
# A low rail with a red rag tied on.
r = [mid+Vector((x, y, z)) for x, y, z in ((-.50, -.46, .0), (-.52, -.50, .46), (.50, -.48, .42), (.50, -.45, 0))]
tube([r[0], r[1]+Vector((0, 0, .08))], .03, 5, WOOD); tube([r[3], r[2]+Vector((0, 0, .12))], .03, 5, WOOD); tube([r[1]-Vector((.13, 0, 0)), r[1].lerp(r[2], .5)-Vector((0, 0, .03)), r[2]+Vector((.12, 0, 0))], .027, 5, WOOD)
def cloth(P, m, n=6, k=4, tear=.0, thick=True):   # P(u, v) -> place
    v = [P(i/n, j/k) for j in range(k+1) for i in range(n+1)]; f = [(j*(n+1)+i, j*(n+1)+i+1, (j+1)*(n+1)+i+1, (j+1)*(n+1)+i) for j in range(k) for i in range(n)]
    if tear: f = [q for q in f if not (q[2]//(n+1) == k and (q[0] % (n+1)) in tear)]
    o = add(v, f+[tuple(reversed(q)) for q in f] if False else f, m)
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .014; return o
A, Bq = r[1], r[2]
cloth(lambda u, v: A.lerp(Bq, .16+u*.62)+Vector((.03*math.sin(u*9), -.045-.05*math.sin(v*2.2)*(1+math.sin(u*7)*.5), .02-v*(.42+.10*math.sin(u*11+1)))), RED, 7, 3, (2, 5))
# The roof: patched sacking slung from the crossing to two sticks.
hi = legs[2][4]; lo = [mid+Vector((-.70, -.56, 1.0)), mid+Vector((.72, -.52, .90))]; bk = [mid+Vector((-.62, .60, 1.02)), mid+Vector((.66, .62, .95))]
top = mid+Vector((0, .02, 1.36))
def roof(u, v):
    p = lo[0].lerp(lo[1], u).lerp(bk[0].lerp(bk[1], u), v); up = 1-max(abs(u-.5), abs(v-.5))*2; p = p+(top-p)*0+Vector((0, 0, .40*up**1.25)); return p+Vector((0, 0, .03*math.sin(u*13+v*5)-.05*math.sin(u*math.pi)*(v < .01)))
cloth(roof, SACK, 8, 8); cloth(lambda u, v: roof(.56+u*.3, .06+v*.34)+Vector((0, 0, .022)), RED, 3, 3)
for c, i in ((lo[0], 0), (lo[1], 1)): tube([mid+Vector(((-.5, .5)[i], -.46, .3)), c+Vector((0, 0, .06))], .023, 5, WOOD)
for c, i in ((bk[0], 2), (bk[1], 2)): tube([on(i, 2.35), c], .011, 4, ROPE, False)
wind(legs[2][4]*.55+legs[2][3]*.45, legs[2][4]-legs[2][3], .075, 4)
# The flag: long, torn, and no sign on it but three slashes left bare.
t0 = legs[2][5]-Vector((0, 0, .05))
tube([t0+Vector((-.12, .02, -.02)), t0+Vector((.62, -.05, .05))], .019, 5, WOOD); wind(t0, (0, 0, 1), .05, 2)
cloth(lambda u, v: t0+Vector((.05+u*.50+v*.10, -.02-.09*v*math.sin(u*5+v*4), .03+.03*u-v*(.80-.20*abs(u-.5)*2+.06*math.sin(u*12)))), RED, 5, 6, (1, 3))
# A stolen lantern, and pans on a line: the alarm.
arm = [on(1, 2.0), on(1, 2.0)+Vector((.36, -.16, .16)), on(1, 2.0)+Vector((.52, -.22, .10))]; tube(arm, [.03, .025, .018], 5, WOOD); L = arm[2]-Vector((0, 0, .26))
tube([arm[2], L+Vector((0, 0, .12))], .008, 3, IRON, False); tube([L+Vector((0, 0, z)) for z in (-.09, .08)], .055, 6, GLOW)
tube([L+Vector((0, 0, z)) for z in (.08, .15)], [.082, .02], 6, IRON, smooth=False); tube([L+Vector((0, 0, z)) for z in (-.125, -.09)], .075, 6, IRON, smooth=False)
for k in range(3): a = k/3*math.tau; tube([L+Vector((.068*math.cos(a), .068*math.sin(a), z)) for z in (-.09, .085)], .008, 3, IRON, False)
a, b = on(0, 1.25), on(1, 1.12); tube([a.lerp(b, k/4)-Vector((0, .07, .13*math.sin(k/4*math.pi))) for k in range(5)], .009, 3, ROPE, False)
for k, rr in ((.24, .10), (.47, .13), (.72, .085)):
    c = a.lerp(b, k)-Vector((0, .075, .13*math.sin(k*math.pi)+rr+.05)); n = Vector((random.uniform(-.3, .3), -1, .15)).normalized(); x = n.orthogonal().normalized(); y = n.cross(x); N = 9
    v = [c+(x*math.cos(q/N*math.tau)+y*math.sin(q/N*math.tau))*rr for q in range(N)]+[c+n*rr*.42+(x*math.cos(q/N*math.tau)+y*math.sin(q/N*math.tau))*rr*.66 for q in range(N)]+[c-n*.004]
    add(v, [(q, (q+1) % N, N+(q+1) % N, N+q) for q in range(N)]+[tuple(range(N, 2*N))]+[(q, 2*N, (q+1) % N) for q in range(N)], TIN, False); tube([c+Vector((0, 0, rr)), c+Vector((0, 0, rr+.07))], .011, 3, IRON, False)
# A ladder of a pole with pegs, and stones packed round the feet.
la, lb = Vector((mid.x-.30, mid.y-1.0, -.08)), Vector((mid.x-.16, mid.y-.52, FLOOR+.26)); tube([la, la.lerp(lb, .5)+Vector((.03, -.02, 0)), lb], [.05, .046, .038], 6, WOOD)
for k in range(5): c = la.lerp(lb, .20+k*.155); s = .17-.012*k; tube([c+Vector((-s, .01, random.uniform(-.02, .02))), c+Vector((s, -.01, random.uniform(-.02, .02)))], .019, 5, PALE)
STONE = mat('stone', (.075, .070, .062), (.25, .235, .205), 6)
for x, y in feet:
    for k in range(4):
        q = k*1.7+x*3; s = random.uniform(.085, .15); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=s)
        for v in bm.verts: v.co = Vector((v.co.x*random.uniform(.85, 1.25), v.co.y*random.uniform(.85, 1.25), v.co.z*random.uniform(.55, .8)))+Vector((x+.15*math.cos(q), y+.15*math.sin(q), s*.25))
        me = bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free(); me.materials.append(STONE); o = bpy.data.objects.new('s', me); sc.collection.objects.link(o); objs.append(o)

bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o = bpy.context.object; o.name = 'goblin-lookout'
tri = lambda: sum(len(p.vertices)-2 for p in o.data.polygons)
was = tri(); TOP = 1990
if was > TOP: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = TOP/was*.985; bpy.ops.object.modifier_apply(modifier='d')
print('triangles', was, '->', tri(), 'high', round(o.dimensions.z, 2))
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.render.threads_mode = 'FIXED'; sc.render.threads = 3
im = bpy.data.images.new('lookout', 512, 512)
for m in o.data.materials: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t
sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = False; sc.render.bake.margin = 4; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'})
im.filepath_raw = OUT+'/goblin-lookout.png'; im.file_format = 'PNG'; im.save()
# What the lantern lights up (only it: there is no other light yet), and the lantern itself.
gl = bpy.data.images.new('lookout-glow', 256, 256)
for m in o.data.materials:
    t = m.node_tree.nodes['Image Texture']; t.image = gl
    if m == GLOW:   # (it shines, and takes no light from the lamp beside it: else it is white)
        B = m.node_tree.nodes['Principled BSDF']; k = B.inputs['Base Color'].links[0]; m.node_tree.links.new(k.from_socket, B.inputs['Emission Color']); m.node_tree.links.remove(B.inputs['Base Color'].links[0])
        B.inputs['Base Color'].default_value = (0, 0, 0, 1); B.inputs['Emission Strength'].default_value = 1.5
p = bpy.data.lights.new('p', 'POINT'); p.energy = 10; p.color = (1, .36, .07); p.shadow_soft_size = .02; q = bpy.data.objects.new('p', p); q.location = L+Vector((.02, -.16, 0)); sc.collection.objects.link(q)
sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = sc.render.bake.use_pass_diffuse = sc.render.bake.use_pass_color = sc.render.bake.use_pass_emit = True; sc.render.bake.use_pass_glossy = sc.render.bake.use_pass_transmission = False
sc.cycles.samples = 64; bpy.ops.object.bake(type='COMBINED'); gl.filepath_raw = OUT+'/goblin-lookout-glow.png'; gl.file_format = 'PNG'; gl.save(); bpy.data.objects.remove(q)
one = bpy.data.materials.new('goblin-lookout'); one.use_nodes = True; n = one.node_tree; t = n.nodes.new('ShaderNodeTexImage'); t.image = im; B = n.nodes['Principled BSDF']; n.links.new(t.outputs[0], B.inputs['Base Color']); B.inputs['Roughness'].default_value = .9; B.inputs['Specular IOR Level'].default_value = .2
t = n.nodes.new('ShaderNodeTexImage'); t.image = gl; n.links.new(t.outputs[0], B.inputs['Emission Color']); B.inputs['Emission Strength'].default_value = 1
o.data.materials.clear(); o.data.materials.append(one)
for p in o.data.polygons: p.material_index = 0
bpy.ops.export_scene.gltf(filepath=OUT+'/goblin-lookout.glb', use_selection=True)
# Pictures, of the finished thing only.
g = bpy.data.materials.new('g'); g.use_nodes = True; g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.19, .15, .085, 1); g.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
bpy.ops.mesh.primitive_plane_add(size=60); floor = bpy.context.object; floor.data.materials.append(g)
s = bpy.data.lights.new('s', 'SUN'); s.energy = 4.6; s.color = (1, .86, .66); s.angle = .02; q = bpy.data.objects.new('s', s); q.rotation_euler = (math.radians(38), math.radians(-28), 0); sc.collection.objects.link(q)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .70, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
p = bpy.data.lights.new('p', 'POINT'); p.energy = 9; p.color = (1, .55, .2); q = bpy.data.objects.new('p', p); q.location = L+Vector((.02, -.16, 0)); sc.collection.objects.link(q)
c = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', c); sc.collection.objects.link(cam); sc.camera = cam; sc.view_settings.view_transform = 'Standard'; sc.cycles.samples = 40; sc.cycles.use_denoising = True
def shot(name, down, far, turn, lens, w, h, at=1.7, clear=False):
    d = Vector((math.sin(turn)*math.cos(down), -math.cos(turn)*math.cos(down), math.sin(down))); cam.location = Vector((0, 0, at))+d*far; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); c.angle = lens
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.film_transparent = clear; floor.is_shadow_catcher = clear; sc.render.filepath = OUT+'/'+name; bpy.ops.render.render(write_still=True)
shot('lookout-close.png', math.radians(16), 6.4, .5, math.radians(40), 760, 860)
shot('lookout-game.png', math.radians(45), 14, 0, math.radians(20), 700, 780, 1.3, True)
