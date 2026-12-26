## Stonebridge: its ground, walls, houses and light, and what lives in it, around your champion (follow()). What
## is where comes from today's game (assets/bake/). It draws; the rules say what is built and who is out:
## hour(), lots.show_lots(), folk.show_people().
class_name Town
extends Node3D

const FADES_NOT := ["bench", "lamp", "stair-grand", "stair-small"]
const EYE := 0.9075712  ## the camera looks 52 degrees down
const FAR := 9.438  ## how far off the camera stands (CAM3 in js/town3dcam.js), times how far it is pulled back
const SUN := Vector3(-9, 22, 12)
# (js/square3dlife.js: the sky, the light from it, the ground's, the sun's, how bright the lamps' halos are)
const HOURS := {
	day = ["8199a8", "cbdfff", "8c7a66", 2.25, "ffe0b3", 2.15, 23.0, 1.0, 0.0, 0.42, 4.0],
	dusk = ["9e7670", "b2c7ef", "6e5248", 1.4, "ffa463", 1.8, 18.0, 0.7, 0.75, 0.8, 12.0],
	dawn = ["9e7670", "b2c7ef", "6e5248", 1.4, "ffa463", 1.8, 18.0, 0.7, 0.5, 0.8, 12.0],
	night = ["213251", "a5c5ff", "435277", 1.24, "a1bcff", 0.95, 18.0, 0.2, 1.0, 1.0, 18.0],
}

var camera := Camera3D.new()
var light := Light.new()
var zoom := 1.62
var turn := 0.0
var look := Vector3.ZERO
var data: Dictionary
var ground: Ground
var phase := ""
var hero := Vector3.ZERO  ## where your champion stands
var time := 0.0
var air: Air
var lots: Lots
var folk: Folk
var animals: Animals
var residents: Residents
var trades: Trades
var _planes: Array[Plane] = []
var _caps: ShaderMaterial  # the lanterns on the market's posts
var _crowds := {}
var _walls: Array[Dictionary] = []
var _unlit: Array[Array] = []  # paints that take no light, and darken with the hour here
var _halos: ShaderMaterial
var _pools: ShaderMaterial
var _panes: Array[ShaderMaterial] = []
var _lamps := PackedVector3Array()
var _drawn_at := Vector3.INF


func _ready() -> void:
	data = JSON.parse_string(FileAccess.get_file_as_string(Models.MADE + "town/town.json"))
	ground = Ground.new(data.grid)
	add_child(light)
	camera.near = 0.5
	camera.far = 120
	camera.cull_mask = Paint.MAIN
	add_child(camera)
	_still()
	_fading("walls", 0.055)
	_fading("bridges", Crowd.FADED)
	for kind: String in data.placed:
		_place(kind, data.placed[kind])
	air = Air.new(self, _halos.get_shader_parameter("picture"))
	lots = Lots.new(self)
	folk = Folk.new(self)
	animals = Animals.new(self)
	residents = Residents.new(self)
	trades = Trades.new(self)
	for part: Node in [air, lots, folk, animals, residents, trades]:
		add_child(part)
	var none := []
	none.resize(data.lots.size())
	none.fill("empty")
	hour("day")
	lots.show_lots(none)


## Whether a ball may be in view (as the camera stands).
func sees(ball: Vector3, r: float) -> bool:
	for p in _planes:
		if p.distance_to(ball) > r:
			return false
	return true


## Whether a champion standing there, or their shadow, may be.
func sees_body(at: Vector3) -> bool:
	return sees(at + Vector3.UP * 0.8, 1.4)


## Puts something still in the town. casts: whether it throws a shadow. into: null for nowhere yet.
func thing(mesh: Mesh, paint: Material, at := Transform3D.IDENTITY, casts := false, into: Node = self) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.material_override = paint
	m.transform = at
	m.layers = Paint.MAIN
	if into:
		into.add_child(m)
	if casts:
		var s := MeshInstance3D.new()
		s.mesh = mesh
		s.material_override = Paint.shade()
		s.layers = Paint.SHADE
		m.add_child(s)
	return m


func _still() -> void:
	var casts := []
	for part in Models.parts("town/still.glb"):
		var note: Dictionary = data.notes.still[part[4]]
		var paint := Models.paint(part, note)
		thing(part[0], paint, part[1])
		if note.cast:
			casts.append(part)
		var kind: String = note.paint.kind
		if note.paint.add:
			_halos = paint
			_lamps = (part[0] as Mesh).surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
		elif kind == "Basic" and not note.paint.transparent:
			_caps = paint
		elif kind == "Points" or (kind == "Basic" and note.paint.transparent):
			_unlit.append([paint, paint.get_shader_parameter("tint")])
	# (what stands still throws its shadow in one go)
	var shade := thing(_joined(casts), Paint.shade())
	shade.layers = Paint.SHADE
	for part in Models.parts("town/pools.glb"):
		_pools = Models.paint(part, data.notes.pools[part[4]])
		thing(part[0], _pools, part[1])


# One mesh of the shapes of several, for their shadow.
static func _joined(parts: Array) -> ArrayMesh:
	var spots := PackedVector3Array()
	var index := PackedInt32Array()
	for p: Array in parts:
		for s in (p[0] as Mesh).get_surface_count():
			var a := (p[0] as Mesh).surface_get_arrays(s)
			var from := spots.size()
			spots.append_array((p[1] as Transform3D) * (a[Mesh.ARRAY_VERTEX] as PackedVector3Array))
			if a[Mesh.ARRAY_INDEX]:
				for i: int in a[Mesh.ARRAY_INDEX]:
					index.append(from + i)
			else:
				index.append_array(range(from, spots.size()))
	var all := []
	all.resize(Mesh.ARRAY_MAX)
	all[Mesh.ARRAY_VERTEX] = spots
	all[Mesh.ARRAY_INDEX] = index
	var out := ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, all)
	return out


## Things that stand once each and are seen through when they are in the way.
func _fading(what: String, left: float) -> void:
	for part in Models.parts("town/%s.glb" % what):
		var note: Dictionary = data.notes[what][part[4]]
		var more := {roofs = what == "bridges"}
		var paint := Models.paint(part, note, more)
		var t: Vector4 = paint.get_shader_parameter("tint")
		more.merge({through = true, tint = Vector4(t.x, t.y, t.z, left)})
		var m := thing(part[0], paint, part[1], true)
		_walls.append({node = m, box = (part[0] as Mesh).get_aabb(), solid = paint, through = Models.paint(part, note, more), hidden = false})


func _place(kind: String, list: Array) -> void:
	var spots: Array[Transform3D] = []
	for m: Array in list:
		spots.append(
			Transform3D(Vector3(m[0], m[1], m[2]), Vector3(m[3], m[4], m[5]), Vector3(m[6], m[7], m[8]), Vector3(m[9], m[10], m[11]))
		)
	var shade: float = data.models[kind].tint
	var house := kind.begins_with("house-")
	var parts := []
	for p in Models.parts("models/town-%s.glb" % kind):
		var what := {picture = p[2], panes = p[3], roofs = house, tint = Vector4(shade, shade, shade, 1)}
		var through := what.duplicate()
		through.merge({through = true, tint = Vector4(shade, shade, shade, Crowd.FADED)}, true)
		parts.append([p[0], p[1], Paint.make(what), Paint.make(through)])
	var crowd := Crowd.new()
	add_child(crowd)
	# (The forge's door faces away from the camera: the smith was a dark shape in the shade of a see-through house.)
	crowd.setup(parts, spots, kind not in FADES_NOT, kind == "blacksmith")
	_crowds[kind] = crowd


## How many triangles the crowds take in this picture (houses, stalls, trees: nearly all there are).
func triangles() -> int:
	var n := 0
	for crowd: Crowd in _crowds.values():
		n += crowd.triangles()
	return n


# ---------- the hour ----------
## The light of a part of the day: day, dusk, night or dawn.
func hour(now: String) -> void:
	phase = now
	var h: Array = HOURS[now]
	light.sky(Color(h[0]), Paint.light(Color(h[1]), h[3]), Paint.light(Color(h[2]), h[3]), Paint.light(Color(h[4]), h[5]))
	for u: Array in _unlit:
		var c: Vector4 = u[1]
		var k: float = h[7]
		(u[0] as ShaderMaterial).set_shader_parameter("tint", Vector4(c.x * k, c.y * k, c.z * k * (1.35 if now == "night" else 1.0), c.w))
	_halos.set_shader_parameter("tint", Vector4(1, 1, 1, h[9]))
	_pools.set_shader_parameter("tint", Vector4(1, 1, 1, 0.68 * h[8]))
	for kind: String in _crowds:
		var crowd: Crowd = _crowds[kind]
		for i in crowd.size():
			var m: Array = data.placed[kind][i]
			var up := not kind.begins_with("house") or bedtime(m[9], m[11]) < 0.85
			crowd.windows(i, 1.6 * float(h[8]) if up else 0.0)
	_caps.set_shader_parameter("tint", Vector4(1, 0.41 + 0.33 * h[8], 0.07 + 0.2 * h[8], 1))
	air.hour()
	lots.hour()
	_drawn_at = Vector3.INF


## When a house goes dark: 0 to 1, always the same for the same house (js/square3dnight.js).
## (Not from a Vector3: those keep too few figures, and other houses would go dark.)
static func bedtime(x: float, z: float) -> float:
	return fposmod(sin(x * 12.9898 + z * 78.233) * 43758.5453, 1.0)


# ---------- each picture ----------
## Follows a champion who stands at (x, z): the camera, the shadows, what is drawn and what is seen through.
func follow(x: float, z: float, dt: float) -> void:
	time += dt
	var stands := Vector3(x, ground.height(x, z), z)
	look = look.lerp(stands, minf(1, dt * 5)) if look.distance_to(stands) < 12 else stands
	hero = stands
	var size := get_viewport().get_visible_rect().size
	var half := tan(deg_to_rad(19))
	camera.fov = 38.0 if size.x >= size.y else rad_to_deg(2 * atan(half / (size.x / size.y)))
	var far := FAR * zoom
	var flat := cos(EYE) * far
	camera.look_at_from_position(look + Vector3(sin(turn) * flat, sin(EYE) * far, cos(turn) * flat), look)
	light.haze(far - 0.35, HOURS[phase][6])
	light.sun(look, SUN)
	_flames(stands)
	if _drawn_at.distance_to(camera.position) >= 0.2:
		_drawn_at = camera.position
		_pick(stands)
	for part: Node in [air, lots, folk, animals, residents, trades]:
		part.step(dt)


# What is drawn, thrown as shadow and seen through, from where the camera is now.
func _pick(stands: Vector3) -> void:
	var planes := camera.get_frustum()
	# (a little wider than the view, as this is not done anew for every step)
	for i in planes.size():
		planes[i] = Plane(planes[i].normal, planes[i].d + 0.3)
	_planes = planes
	lots.clear_sight(stands + Vector3.UP, camera.position)
	var eye := stands + Vector3.UP
	for crowd: Crowd in _crowds.values():
		crowd.clear_sight(eye, camera.position)
		crowd.draw(planes, light)
	for w in _walls:
		var back := (w.node as Node3D).global_transform.affine_inverse()
		var hide := (w.box as AABB).intersects_segment(back * eye, back * camera.position) != null
		if hide != w.hidden:
			w.hidden = hide
			(w.node as MeshInstance3D).material_override = w.through if hide else w.solid


# The two lamps nearest your champion light the street, flickering.
func _flames(who: Vector3) -> void:
	var best := [INF, INF]
	var spots := [Vector3.ZERO, Vector3.ZERO]
	for p in _lamps:
		var d := Vector2(p.x - who.x, p.z - who.z).length_squared()
		if d < best[0]:
			best = [d, best[0]]
			spots = [p, spots[0]]
		elif d < best[1]:
			best[1] = d
			spots[1] = p
	for i in 2:
		var p: Vector3 = spots[i]
		var o := p.x * 1.7 + p.z * 0.83
		var f := 0.045 * sin(time * 6.3 + o) + 0.026 * sin(time * 11.7 - o) + 0.013 * sin(time * 17.1 + o * 2)
		var power: float = HOURS[phase][10] * (1 + f) * maxf(0, 1 - best[i] / 144)
		light.lamp(i, p + Vector3.UP * f * 0.38, 6.5, Paint.light(Color("ffa451"), power))
