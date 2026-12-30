## A battle in 3D (js/delve3d.js, js/delve3dframe.js): the level, its light, the fog over what nobody has seen,
## the fighters and everything drawn over them. show_battle() takes the battle as the rules hold it (a Dictionary with
## the names of today's game); step() draws how it stands; heard() takes the rules' signals ("fx", "loot" and "gear").
class_name BattleView
extends Node3D

# Its light, as in a dark action RPG: a dim, cool dark; a warm pool round the party (their lantern and a soft
# light from above); warm torches; and a cool light from behind, so that everyone stands out.
# By pairs: [underground, the goblin town].
const HEMI := [0.3, 0.75]
const RIM := [1.3, 0.9]
const LAMP := 15.0
const SPOT := 30.0
const TORCH := [9.0, 11.0]
const REACH := 7.5
const Tables := preload("res://rules/core/tables.gd")

var camera := Camera3D.new()
var light: Light
var town := true  ## open ground, with no halls
var field := false  ## a town's defense, by day
var day := false  ## by daylight, without the lantern
var time := 0.0
var look := Vector3.INF
var place: Node3D
var goblins: GoblinProps
var scenery: Scenery  ## grass and stones, where the place has a table (zones.gd)
var props: BattleProps
var camp: Camp
var fighters: Fighters
var marks: FloorMarks
var over: Overlay
var glows: Glows  ## by night
var fx: Fx
var effects: Effects
var sweep: Sweep
var rim_way := Vector3.UP
var sky_hue := Color.hex(0x5a6aa8ff)
var rim_hue := Color.hex(0x86a4ffff)
var planes: Array[Plane] = []
var shown_lights: Array[Dictionary] = []  ## the fires that light the ground now
var _parts: Array[Node] = []
var _placing := false
var _still: Array[Array] = []  # what stands still and throws a shadow: they throw it in one go
var _apart: Array[Dictionary] = []
var _seen: ImageTexture
var _seen_at := -1.0
var _fog_was := [null, null]


func _init() -> void:
	light = Light.new()
	add_child(light)
	camera.near = 0.5
	camera.far = 90
	camera.cull_mask = Paint.MAIN
	add_child(camera)


## Builds the place for battle R and everyone in it. (Again for another battle.)
func show_battle(battle: Dictionary) -> void:
	for p in _parts:
		p.free()
	_parts.clear()
	_apart.clear()
	Fray.begin(battle)
	Paint.night = true
	var m: Dictionary = battle.map
	field = battle.mode == "defense"
	var zone := Zones.here()
	day = field or zone.get("light", {}).has("sun")
	town = not m.get("rooms")
	look = Vector3.INF
	_seen = null
	_seen_at = -1
	fx = Fx.new()
	_fog(true)
	goblins = null
	# The goblin wall and hall are far apart. Joining their shadows would
	# submit both even halfway across town.
	var has_props := GoblinProps.here() or not zone.is_empty()
	_placing = not has_props
	place = _part(HallsView.new(self) if not town else (FieldView.new(self) if field else RuinedTown.new(self)))
	_placing = false
	if _still:
		_part(_shadow_of(Shapes.joined(_still)))
		_still.clear()
	if has_props:
		goblins = _part(GoblinProps.new(self))
	scenery = _part(Scenery.new(self, zone)) if zone else null
	props = _part(BattleProps.new(self))
	camp = _part(Camp.new(self))
	marks = _part(FloorMarks.new(self))
	fighters = _part(Fighters.new(self))
	effects = _part(Effects.new(self))
	sweep = _part(Sweep.new(self))
	over = _part(Overlay.new(self))
	glows = null if day else _part(Glows.new(self))
	if glows:  # (what puts the bars and numbers out puts these out too: the speed test)
		over._face.visibility_changed.connect(func() -> void: glows.visible = over._face.visible)
	over.loot.taken = effects.taken
	Paint.night = false
	Light.tell(&"haze", Vector4(1000, 1, 0, 0))


func _part(n: Node) -> Node:
	add_child(n)
	_parts.append(n)
	return n


## A thing of the place: seen and throwing a shadow. apart: left out while it is off the screen.
func thing(mesh: Mesh, paint: Material, to: Node, at := Transform3D.IDENTITY, casts := true) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.material_override = paint
	m.layers = Paint.MAIN
	m.transform = at
	to.add_child(m)
	if casts and _placing:
		_still.append([mesh, at])
	elif casts:
		var s := _shadow_of(mesh)
		s.transform = at
		to.add_child(s)
	return m


static func _shadow_of(mesh: Mesh) -> MeshInstance3D:
	var s := MeshInstance3D.new()
	s.mesh = mesh
	s.material_override = Paint.shade()
	s.layers = Paint.SHADE
	return s


## Paint with one of the stone or wood pictures, in a colour. more: as Paint.make.
func stone(picture: String, hex: int, more := {}) -> ShaderMaterial:
	var c := Shapes.hue(hex)
	var what := {picture = load(Models.MADE + "shared/props/%s.png" % picture), crisp = true, tint = Vector4(c.r, c.g, c.b, 1)}
	what.merge(more, true)
	return Paint.make(what)


func heard(kind: String, args: Array) -> void:
	if kind == "loot":
		# (What a monster carried shows once it has fallen apart.)
		over.loot.drop(args[0], args[1], Fighter.crystal_after(args[0]) if args[0].has("boss") else 0.0, args[0].has("boss"))
	elif kind == "gear":  # (what fell, and its name)
		over.loot.gear(args[0], args[1], Fighter.crystal_after(args[0]))
	else:
		fx.heard(kind, args)
		over.heard(kind, args)
		effects.heard(kind, args)


# Who the camera stays on: the selected champion, else the leader, else the whole party.
func watched() -> Array:
	var R := Fray.R
	for who: Variant in [R.get("sel"), R.get("lead")]:
		if who and not who.dead:
			return [who]
	var up: Array = R.units.filter(func(u: Dictionary) -> bool: return not u.dead)
	return up if up else R.units


## Draws the battle as it stands, dt seconds after the last time. still: the camera is there at once.
func step(dt: float, still := false) -> void:
	var R := Fray.R
	var gone := dt * Fray.num(R, "speed", 1)
	time += dt
	if Fray.yes(R.get("over")):
		Fray.past += gone
	Quality.drawn("battle")
	Fray.watch()
	for n in effects.look():
		fx.uses(n[0], n[1])
	sweep.look()
	fx.look()
	# (While a heavy blow lands nobody moves; the view does.)
	var moves := 0.0 if fx.stands() else dt
	fx.tick(moves, dt)
	var size := get_viewport().get_visible_rect().size
	var al := watched()
	var mid := Vector2.ZERO
	for u: Dictionary in al:
		mid += Vector2(u.x, u.y) / al.size()
	var m: Dictionary = R.map
	var halls: bool = not town
	var wide := (float(m.cols) * 30 if halls else float(m.w)) * Fray.S
	var south := (float(m.rows) * 30 if halls else float(m.h)) * Fray.S - Lens.south(Lens.half(size)) + 0.2
	var goal := Vector3(clampf(mid.x * Fray.S, 0, wide), 0, clampf(mid.y * Fray.S - Lens.north(), 0, south))
	if look == Vector3.INF or still:
		look = goal
	look += (goal - look) * minf(1, dt * 4)
	var jolt := fx.jolt() * Fray.S
	Lens.aim(camera, size, look + Vector3(jolt.x, 0, jolt.y))
	planes = camera.get_frustum()
	var lead: Dictionary = al[0]
	var at := Vector3(lead.x * Fray.S, 0, lead.y * Fray.S)
	var xs := Vector4.ZERO
	var zs := Vector4.ONE * 1e6  # (nobody: before them stands nothing)
	var up: Array = R.units.filter(func(u: Dictionary) -> bool: return not u.dead)
	for i in mini(4, up.size()):
		xs[i] = up[i].x * Fray.S
		zs[i] = up[i].y * Fray.S
	Light.tell(&"party_x", xs)
	Light.tell(&"party_z", zs)
	_fog()
	for a in _apart:
		a.node.visible = sees_box(a.box)
	place.step(look)
	if scenery:
		scenery.step()
	camp.step()
	_light(at)
	props.step(dt)
	fighters.step(moves, 0.0 if fx.still else gone)
	effects.step(moves)
	sweep.step(moves, dt)
	marks.step()
	if glows:
		glows.step()
	over.step(dt)


func sees(ball: Vector3, r: float) -> bool:
	for p in planes:
		if p.distance_to(ball) > r:
			return false
	return true


func sees_box(box: AABB) -> bool:
	for p in planes:
		if p.is_point_over(box.get_support(-p.normal)):
			return false
	return true


## A part of the place that is left out while it is off the screen, with its shadow.
func apart(node: Node3D, box: AABB) -> void:
	_apart.append({node = node, box = box.grow(2)})


# How strong a light is where the place has lights of its own.
static func _own(zone: Dictionary, what: String, usual: float) -> float:
	return zone[what][1] if zone else usual


# The light of this moment: the party's lantern, the nearest fires they have found, and spells in flight.
func _light(at: Vector3) -> void:
	var R := Fray.R
	var i := 1 if town else 0
	var zone: Dictionary = scenery.light if scenery else {}
	var back := Color.hex(0x8aa0b8ff) if field else (Color(zone.back) if zone else Color.hex(0x0c0e16ff) if town else Color.hex(0x050406ff))
	if field:
		light.sky(back, Paint.light(Color.hex(0xdfe8ffff), 1.5), Paint.light(Color.hex(0x4a3c2cff), 1.5), Paint.light(Color.hex(0xffe6c0ff), 1.8))
		light.spot(at + Vector3(0, 7, 0), at, Vector3.ZERO, 0.6, 0.5, 1)
		light.sun(at, Vector3(-6, 14, 6))
	elif day:
		var from: Vector3 = zone.from
		light.sky(Color(zone.back), Paint.light(Color(zone.sky[0]), zone.sky[1]), Paint.light(Color(zone.floor[0]), zone.floor[1]), Paint.light(Color(zone.sun[0]), zone.sun[1]))
		light.spot(at + Vector3(0, 7, 0), at, Vector3.ZERO, 0.6, 0.5, 1)
		light.sun(at, from)
		# (The sun is as good as a lamp very far off.)
		goblins.step(at + from.normalized() * 400, -from.normalized(), 0.035)
	else:
		light.sky(back, Paint.light(sky_hue if town else Color.hex(0x3d4a7aff), _own(zone, "sky", HEMI[i])), Paint.light(Color(zone.floor[0]) if zone else Color.hex(0x1a0f08ff), _own(zone, "floor", HEMI[i])), Vector3.ZERO)
		light.rim(Vector3(1.5, 6, -6), Paint.light(rim_hue, _own(zone, "rim", RIM[i])))
		var source := at + Vector3(-2.5, 7, 3.5)
		var target := at + Vector3(0, 0, -0.5)
		const ANGLE := 0.62
		light.spot(source, target, Paint.light(Color(zone.spot[0]) if zone else Color.hex(0xffd8a8ff), _own(zone, "spot", SPOT)), ANGLE, 0.85, 22)
		if goblins:
			goblins.step(source, (target - source).normalized(), ANGLE)
	var lamp_at := at + Vector3(0, 1.7, 0)
	var bright: float = LAMP * (1 + sin(R.t * 7) * 0.04)
	if day and not field:
		bright = 0
	if camp.visible:
		lamp_at = camp.lamp()
		bright *= 1.12 + 0.12 * sin(19 * R.t)
	light.lamp(0, lamp_at, Tables.DELVE.light * Fray.S * 1.8 / (0.8 if town else 1.0), Paint.light(Color.hex(0xffb877ff), bright), 1.4)
	var n := 1
	shown_lights = props.lit(at)
	for f in shown_lights:
		var up := Vector3(f.x * Fray.S, 0.6 if town else 1.1, f.y * Fray.S + (0.0 if town else 0.35))
		light.lamp(n, up, REACH, Paint.light(Color.hex(0xff8530ff), TORCH[i] * (1 + sin(R.t * 9 + f.p) * 0.08)), 1.5)
		n += 1
	var sparks := 0
	for f: Dictionary in R.fx:
		if sparks == 3 or f.k not in ["bolt", "beam", "heal"]:
			continue
		sparks += 1
		var p := Vector2(f.x, f.y)
		if f.k == "beam":
			p = Vector2(f.x2, f.y2)
		elif f.k == "bolt":
			p = p.lerp(Vector2(f.x2, f.y2), Overlay._flown(f))
		var hue := Pen.hue(f.get("col") if f.get("col") else "#9ab8ff") if f.k == "bolt" else Pen.hue(f.get("shines", "#7dffa8"))
		var much: float = 5.0 if f.k == "bolt" else (minf(5, f.t * 10) if Fray.moves else 0.0)
		light.lamp(n, Vector3(p.x * Fray.S, 0.8, p.y * Fray.S), 4, Paint.light(hue, much), 1.6)
		n += 1
	if field:
		light.lamp(n, place.at + Vector3(0, 1.2, 0), 9, Paint.light(Color.hex(0xb070ffff), 14 + 4 * sin(R.t * 3)), 1.4)
		n += 1
	light.burning(n, day)


# The picture every surface reads: red where the party has been, green where they see now.
func _fog(anew := false) -> void:
	var R := Fray.R
	var F: Variant = R.get("fog") if not (day and not field) else null
	if not F:
		if anew:
			var im := Image.create_empty(1, 1, false, Image.FORMAT_RG8)
			im.fill(Color.WHITE)
			_seen = ImageTexture.create_from_image(im)
			_tell_fog(Vector2(1e6, 1e6), 1)
		return
	if not anew and _seen_at == F.t:
		return
	_seen_at = F.t
	if not anew and F.seen == _fog_was[0] and F.vis == _fog_was[1]:
		return
	_fog_was = [F.seen.duplicate(), F.vis.duplicate()]
	var dark: Array = Tables.DELVE.townDark if town else Tables.DELVE.dark
	var never := roundi((1 - float(dark[0])) * 255)
	var n: int = F.seen.size()
	var bytes := PackedByteArray()
	bytes.resize(n * 2)
	var was: Variant = F.seen
	var now: Variant = F.vis
	for i in n:
		bytes[i * 2] = 255 if was[i] else never
		bytes[i * 2 + 1] = 255 if now[i] else 0
	# (A yard's edge seen: all of it is.)
	for y: Dictionary in goblins.yards if goblins else []:
		for k in 2:
			var bits: Variant = now if k else was
			for i: int in y.round:
				if bits[i]:
					for j: int in y.cells:
						bytes[j * 2 + k] = 255
					break
	var pic := Image.create_from_data(int(F.cols), int(F.rows), false, Image.FORMAT_RG8, bytes)
	if _seen:
		_seen.update(pic)
	else:
		_seen = ImageTexture.create_from_image(pic)
		_tell_fog(Vector2(F.cols, F.rows) * 30 * Fray.S, 1 - float(dark[1]))


func _tell_fog(size: Vector2, kept: float) -> void:
	Light.tell(&"seen_map", _seen)
	Light.tell(&"seen_fit", Vector4(size.x, size.y, kept, 0))


## Where a spot of the level, h up, is on the screen.
func screen(x: float, h: float, y: float) -> Vector2:
	var p := Vector3(x * Fray.S, h, y * Fray.S)
	# What lies under the camera or behind it is moved out before it, still below the picture: seen from next to nothing
	# a thing is without end, and the glow of a crystal left behind painted the whole screen blue.
	var way := camera.global_basis.z
	var eye := camera.global_position
	var near := eye.distance_to(look) * 0.4 if look != Vector3.INF else 1.0
	p -= way * maxf(0, near - (eye - p).dot(way))
	return camera.unproject_position(p)


## The spot of the level under a finger: on a fighter close by, else on the ground. Nothing: Vector2.INF.
func pick(finger: Vector2) -> Vector2:
	var best := Vector2.INF
	var how := 28.0
	var low := -INF
	for s in over.shown:
		if s.o.dead or not (s.unit or Fray.in_sight(s.o)):
			continue
		var near := Geometry2D.get_closest_point_to_segment(finger, s.foot, s.p)
		var d := near.distance_to(finger)
		# (where two overlap, the one standing nearer is the one tapped)
		if d < how - 8 or (d < 28 and absf(d - how) < 8 and s.foot.y > low):
			best = Vector2(s.o.x, s.o.y)
			how = d
			low = s.foot.y
	if best != Vector2.INF:
		return best
	var from := camera.project_ray_origin(finger)
	var hit: Variant = Plane(Vector3.UP, 0).intersects_ray(from, camera.project_ray_normal(finger))
	return Vector2(hit.x, hit.z) / Fray.S if hit != null else Vector2.INF
