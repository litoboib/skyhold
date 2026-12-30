## Stonebridge: its ground, walls, houses and light, and what lives in it, around your champion (follow()). What
## is where comes from today's game (assets/bake/). It draws; the rules say what is built and who is out:
## hour(), lots.show_lots(), folk.show_people().
class_name Town
extends Node3D

const Places := preload("res://rules/town/townplaces.gd")
## What hangs on a house wall or leans on it: gone while that house is seen through (js/square3dsight.js, LEANS).
const LEANS := ["wall-lamp", "ladder"]
const SUN := Vector3(-9, 22, 12)
# (js/square3dlife.js: the sky, the light from it, the ground's, the sun's, how bright the lamps' halos are)
const HOURS := {
	day = ["8199a8", "cbdfff", "8c7a66", 2.25, "ffe0b3", 2.15, 23.0, 1.0, 0.0, 0.42, 4.0],
	dusk = ["9e7670", "b2c7ef", "6e5248", 1.4, "ffa463", 1.8, 18.0, 0.7, 0.75, 0.8, 12.0],
	dawn = ["9e7670", "b2c7ef", "6e5248", 1.4, "ffa463", 1.8, 18.0, 0.7, 0.5, 0.8, 12.0],
	night = ["213251", "a5c5ff", "435277", 1.24, "a1bcff", 0.95, 18.0, 0.2, 1.0, 1.0, 18.0],
}
## Bad weather: a grey sky, a weaker sun, and the far roofs fade sooner. (What falls: fall.gd.)
const WET := ["rain", "storm", "snow", "fog"]

var place := "stonebridge"  ## which town: its folder in godot/assets/made/ (set it before the town is added)
var camera := Camera3D.new()
var light := Light.new()
var zoom: float = Lens.ZOOM[2]
var turn := 0.0
var look := Vector3.ZERO
var data: Dictionary
var ground: Ground
var phase := ""
var level := 0.0  ## how far the lights of the houses are up, 0 to 1: they go up and down over a few seconds
var weather := "clear"  ## as the rules call it (js/life.js, WX)
var late := false  ## from 11 at night until 5 most homes are dark
var hero := Vector3.ZERO  ## where your champion stands
var time := 0.0
var air: Air
var lots: Lots
var folk: Folk
var animals: Animals
var residents: Residents
var trades: Trades
var works: Works
var grass: Grass
var fall := Fall.new()
var _planes: Array[Plane] = []
var _caps: ShaderMaterial  # the lanterns on the market's posts
var _crowds := {}
var _walls: Array[Dictionary] = []
var _unlit: Array[Array] = []  # paints that take no light, and darken with the hour here
var _halos: Array[ShaderMaterial] = []  # round the lamps, and round the crystals
var _panes: Array[ShaderMaterial] = []
var _lamps := PackedVector3Array()
var _drawn_at := Vector3.INF
var _open := false  # somebody has seen the town: from then on its lights change slowly
var _casts := []


func _ready() -> void:
	data = Models.json(place + "/town.json")
	ground = Ground.new(data.grid, place)
	add_child(light)
	light.finest = 2048
	add_to_group("quality")
	camera.near = 0.5
	camera.far = 120
	camera.cull_mask = Paint.MAIN
	add_child(camera)
	_still()
	_fading("walls", 0.055)
	_fading("bridges", Crowd.FADED)
	# (what stands still throws its shadow in one go)
	thing(Shapes.joined(_casts), Paint.shade()).layers = Paint.SHADE
	for kind: String in data.placed:
		_place(kind, data.placed[kind])
	for kind: String in LEANS:
		if _crowds.has(kind):
			_crowds[kind].lean(_crowds.values(), _walls)
	air = Air.new(self, _halos[0].get_shader_parameter("picture"))
	works = Works.new(self)
	add_child(works)
	add_child(fall)
	grass = Grass.new(self)
	add_child(grass)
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
	add_child(Beforehand.new(self))


func renew_quality() -> void:
	_drawn_at = Vector3.INF


## The file of a model of this town, by its name.
func model(called: String) -> String:
	return Models.at(called, place)


## Whether a ball may be in view (as the camera stands).
func sees(ball: Vector3, r: float) -> bool:
	for p in _planes:
		if p.distance_to(ball) > r:
			return false
	return true


## Whether a champion standing there, or their shadow, may be.
func sees_body(at: Vector3) -> bool:
	return sees(at + Vector3.UP * 1.1, 1.9)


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
	var parts := Models.parts(model("still"))
	var wear := parts.filter(func(p: Array) -> bool:
		var how: Dictionary = data.notes.still[p[4]].paint
		return how.transparent and how.kind == "Lambert" and p[2] != null)
	for part in parts:
		if part in wear:
			continue
		var note: Dictionary = data.notes.still[part[4]]
		var paint := Models.paint(part, note, _worn(part, note, wear))
		thing(part[0], paint, part[1])
		if note.cast:
			_casts.append(part)
		var kind: String = note.paint.kind
		if note.paint.add:
			# (The crystals' come after the lamps', and light nothing by themselves.)
			if _halos.is_empty():
				_lamps = (part[0] as Mesh).surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
			_halos.append(paint)
		elif kind == "Basic" and not note.paint.transparent:
			_caps = paint
		elif kind == "Points" or (kind == "Basic" and note.paint.transparent):
			_unlit.append([paint, paint.get_shader_parameter("tint")])


# The wear on the paving (ruts, straw, damp) comes as a see-through sheet a finger's breadth over it. It goes into the
# paving's own paint, or most of the picture would be painted and lit twice.
# Which sheet lies on this part, if any: the smallest that covers it.
func _worn(part: Array, note: Dictionary, wear: Array) -> Dictionary:
	var box := (part[0] as Mesh).get_aabb()
	if note.paint.transparent or part[2] == null or box.size.y > 0.01:
		return {}
	var over := wear.filter(func(w: Array) -> bool: return _on_map(w[0]).grow(0.01).encloses(_on_map(part[0])))
	over.sort_custom(func(a: Array, b: Array) -> bool: return (a[0] as Mesh).get_aabb().size.x < (b[0] as Mesh).get_aabb().size.x)
	return {worn = over[0][2], worn_wide = (over[0][0] as Mesh).get_aabb().size.x} if over else {}


static func _on_map(mesh: Mesh) -> Rect2:
	var box := mesh.get_aabb()
	return Rect2(box.position.x, box.position.z, box.size.x, box.size.z)


## Things that stand once each and are seen through when they are in the way.
func _fading(what: String, left: float) -> void:
	for part in Models.parts(model(what)):
		var note: Dictionary = data.notes[what][part[4]]
		var more := {roofs = what == "bridges"}
		var paint := Models.paint(part, note, more)
		var t: Vector4 = paint.get_shader_parameter("tint")
		more.merge({through = true, tint = Vector4(t.x, t.y, t.z, left)})
		var m := thing(part[0], paint, part[1])
		_casts.append(part)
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
	for p in Models.parts(model(kind)):
		var what := {picture = p[2], panes = p[3], roofs = house, tint = Vector4(shade, shade, shade, 1)}
		var through := what.duplicate()
		through.merge({through = true, tint = Vector4(shade, shade, shade, Crowd.FADED)}, true)
		parts.append([p[0], p[1], Paint.make(what), Paint.make(through)])
	var crowd := Crowd.new()
	add_child(crowd)
	# (The forge's door faces away from the camera: the smith was a dark shape in the shade of a see-through house.)
	# (What is too low or too thin to hide anyone never fades.)
	var slight: bool = kind in Places.SMALL or Places.hung(kind)
	crowd.setup(parts, spots, not slight and not kind.begins_with("stair"), kind == "blacksmith", kind != "mossy-stone")
	crowd.litter = kind == "mossy-stone"
	_crowds[kind] = crowd


## How many triangles the crowds take in this picture (houses, stalls, trees: nearly all there are).
func triangles() -> int:
	var n := 0
	for crowd: Crowd in _crowds.values():
		n += crowd.triangles()
	return n


# ---------- the hour ----------
## What the town has built or celebrates (road, garden, fountain, banner, festival, vigil), how many live in each of
## the quarter's homes ("201000", or "" while it is not open), and the models whose place lies in ruins.
func show_works(built: Array, fronts := "", dark := []) -> void:
	works.built = built
	works.fronts = fronts
	works.dark = dark
	_windows()


## The light of a part of the day (day, dusk, night or dawn), the weather, and whether most people sleep.
func hour(now: String, sky := weather, sleeping := late) -> void:
	phase = now
	weather = sky
	late = sleeping
	var h: Array = HOURS[now]
	var back := Color(h[0])
	var shine: float = h[5]
	if weather in WET:
		shine *= 0.55
		back = back.srgb_to_linear().lerp(Color("7a8088").srgb_to_linear(), 0.15 if now == "night" else 0.55).linear_to_srgb()
	light.sky(back, Paint.light(Color(h[1]), h[3]), Paint.light(Color(h[2]), h[3]), Paint.light(Color(h[4]), shine))
	fall.hour(h[7], 1.35 if now == "night" else 1.0)
	for u: Array in _unlit:
		var c: Vector4 = u[1]
		var k: float = h[7]
		(u[0] as ShaderMaterial).set_shader_parameter("tint", Vector4(c.x * k, c.y * k, c.z * k * (1.35 if now == "night" else 1.0), c.w))
	for halo in _halos:
		halo.set_shader_parameter("tint", Vector4(1, 1, 1, h[9]))
	if not _open or not Fray.moves:
		level = h[8]
	_glow()
	air.hour()
	lots.glow()
	_drawn_at = Vector3.INF


func _glow() -> void:
	works.pools.set_shader_parameter("tint", Vector4(1, 1, 1, 0.68 * level))
	works.shine(level > 0)
	_caps.set_shader_parameter("tint", Vector4(1, 0.41 + 0.33 * level, 0.07 + 0.2 * level, 1))
	_windows()


# Which windows have light, and which doors light the street.
func _windows() -> void:
	var glow := 1.6 * level
	var beds := []
	for kind: String in _crowds:
		var crowd: Crowd = _crowds[kind]
		# (The quarter's homes come last among the houses like them: bake.js, placed().)
		var homes := crowd.size() - Works.HOMES if kind == "house-a" else crowd.size()
		for i in crowd.size():
			var m: Array = data.placed[kind][i]
			var bed := bedtime(m[9], m[11])
			if i >= homes:
				beds.append(bed)
			crowd.windows(i, glow if (works.lit_place(kind, bed) if i < homes else works.lit(i - homes, bed)) else 0.0)
	works.renew(beds)


## When a house goes dark: 0 to 1, always the same for the same house (js/square3dnight.js).
## (Not from a Vector3: those keep too few figures, and other houses would go dark.)
static func bedtime(x: float, z: float) -> float:
	return fposmod(sin(x * 12.9898 + z * 78.233) * 43758.5453, 1.0)


# ---------- each picture ----------
## Follows a champion who stands at (x, z): the camera, the shadows, what is drawn and what is seen through.
func follow(x: float, z: float, dt: float) -> void:
	time += dt
	_open = true
	if dt:  # (else it is the start screen that goes round the town)
		Quality.drawn("town")
	if level != HOURS[phase][8]:
		level = move_toward(level, HOURS[phase][8], dt * 0.35)
		_glow()
		lots.glow()
		_drawn_at = Vector3.INF
	var stands := Vector3(x, ground.height(x, z), z)
	look = look.lerp(stands, minf(1, dt * 5)) if look.distance_to(stands) < 12 else stands
	hero = stands
	var size := get_viewport().get_visible_rect().size
	var far := Lens.FAR * zoom
	Lens.aim(camera, size, look + Vector3.UP * Lens.MIDDLE * Lens.TALL * Folk.GROWN, zoom, turn)
	if weather == "fog":
		light.haze(far - 2.8, 12)
	elif weather in WET:
		light.haze(far - 1.3, 16)
	else:
		light.haze(far - 0.35, HOURS[phase][6])
	light.sun(look, SUN)
	fall.step(dt, weather, look)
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
	grass.draw(planes, zoom)
	for w in _walls:
		var back := (w.node as Node3D).global_transform.affine_inverse()
		var hide := Crowd.between(w.box, back * eye, back * camera.position)
		if hide != w.hidden:
			w.hidden = hide
			(w.node as MeshInstance3D).material_override = w.through if hide else w.solid
	var shade := Crowd.shadow_planes(planes, SUN)
	for crowd: Crowd in _crowds.values():
		crowd.draw(planes, light, shade)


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
