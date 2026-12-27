## Who is seen in town besides your champion: the townspeople nearest you, the people of the shops, and the soft
## shade at everyone's feet (js/square3dfolk.js, square3dkeepers.js). The rules say who is where: show_people().
class_name Folk
extends Node3D

const FAR := 20.0  ## people this near your champion have a figure on screen
## How much larger people stand in the streets than in battles and rooms: the town is built in metres, and they are
## made 1.3 tall (the owner, 26 December 2026: a champion in proportion to the bench). Their steps keep their
## timing: at 1.65 m a second a foot still slid at the old size, and slides less at this one.
const GROWN := 1.8 / 1.3
const MOST := 6  ## the nearest this many: each is an animated figure, the dearest thing to draw

var town: Town
var _people: Array = []
var _figures := {}  # whose -> {f, was, late, who}
var _near := {}
var _keepers: Array[Dictionary] = []
var _feet := MultiMesh.new()


func _init(of: Town) -> void:
	town = of
	for k: Dictionary in town.data.keepers:
		_keep(k)
	var disc := Shapes.new()
	var p := PackedVector3Array()
	var n := PackedVector3Array()
	var t := PackedInt32Array()
	for row in 7:
		for i in 21:
			var a := TAU * i / 20
			p.append(Vector3(cos(a), 0, sin(a)) * row / 6.0)
			n.append(Vector3.UP)
			if row and i:
				var b := row * 21 + i
				t.append_array([b, b - 1, b - 22, b, b - 22, b - 21])
	disc.add([p, n, t], Color.WHITE)
	for i in p.size():
		disc.colors[i] = Color(1, 1, 1, 0.55 * pow(maxf(0, 1 - p[i].length_squared()), 3))
	_feet.transform_format = MultiMesh.TRANSFORM_3D
	_feet.mesh = disc.mesh()
	_feet.instance_count = MOST + _keepers.size() + 1
	_feet.custom_aabb = AABB(Vector3.ONE * -200, Vector3.ONE * 400)
	var shade := MultiMeshInstance3D.new()
	shade.multimesh = _feet
	var dark := Paint.light(Color("171118"))
	shade.material_override = Paint.make({corners = true, plain = true, through = true, both = true, order = -1, tint = Vector4(dark.x, dark.y, dark.z, 1)})
	shade.layers = Paint.MAIN
	add_child(shade)


func _grown() -> Figure:
	var f := Figure.new()
	f.scale = Vector3.ONE * GROWN
	add_child(f)
	return f


func _keep(k: Dictionary) -> void:
	var f := _grown()
	if k.model:
		f.scale = Vector3.ONE  # (their size is that of a champion in these streets already)
		f.setup_model("%s/characters/%s.glb" % [town.place, String(k.model).trim_prefix("npc-")], {idle = k.clips[0], hello = k.clips[1]}, k.size, k.up, k.bright)
	else:
		var c: Dictionary = (k.look as Dictionary).duplicate()
		c.merge({hero = true, plain = true, name = "", eq = {}})
		f.setup(c)
	f.position = Vector3(k.at[0], k.at[1], k.at[2])
	f.yaw = k.yaw
	f.rotation.y = k.yaw
	_keepers.append({f = f, near = false, reach = k.near, greets = k.clips[0] != k.clips[1], late = 0.0, hello = 0.0, days = k.get("hours") != null})


## Everyone who is out: [{id, c (who, as in a save), x, z, moves, pose (Work, Eat, Sit, Talk or ""), face ([x, z]
## to look at, or null), duty}], in any order.
func show_people(people: Array) -> void:
	_people = people


func shows(who: Variant) -> bool:
	return _near.has(who) and _figures.has(who)


func figure(who: Variant) -> Figure:
	return _figures[who].f


## Those out for a walk (a hound may go with one).
func walkers() -> Array:
	var out := []
	for who: Variant in _figures:
		var m: Dictionary = _figures[who].who
		if _near.has(who) and not m.get("pose") and not String(m.get("duty", "")) in ["fruit", "herbs", "cloth", "market"]:
			out.append(who)
	return out


# A guard scans the street between pauses. Shoppers look along the counter a little faster.
func _glance(m: Dictionary) -> float:
	var duty: String = m.get("duty", "")
	var guard := duty in ["watch", "patrol"]
	if m.moves or m.get("pose") or not (guard or (duty in ["fruit", "herbs", "cloth"] and m.get("face"))):
		return 0
	var look := sin(town.time * (0.68 if guard else 1.55) + m.x * 1.7 + m.z * 0.9)
	return signf(look) * (0.24 if guard else 0.15) * smoothstep(0.5, 0.9, absf(look))


func step(dt: float) -> void:
	var you := town.hero
	var near := []
	for m: Dictionary in _people:
		var d := Vector2(m.x - you.x, m.z - you.z).length()
		if d < FAR:
			near.append([d, m])
	near.sort_custom(func(a: Array, b: Array) -> bool: return a[0] < b[0])
	near.resize(mini(near.size(), MOST))
	_near.clear()
	var here := {}
	for m: Dictionary in _people:
		here[m.id] = true
	# New figures come one in a picture, so walking into a crowd does not stutter.
	var made := false
	for n: Array in near:
		var m: Dictionary = n[1]
		_near[m.id] = true
		var wears := Dress.key(m.c)
		if _figures.has(m.id) and _figures[m.id].wears != wears:  # (they have put on something else)
			_figures[m.id].f.queue_free()
			_figures.erase(m.id)
		if not _figures.has(m.id):
			if made:
				continue
			made = true
			var f := _grown()
			f.setup(m.c, Models.rigs())
			f.position = Vector3(m.x, 0, m.z)
			_figures[m.id] = {f = f, late = 0.0, who = m, wears = wears}
		var had: Dictionary = _figures[m.id]
		had.who = m
		_place(had, m, dt)
	for who: Variant in _figures.keys():
		if not here.has(who):
			(_figures[who].f as Node).queue_free()
			_figures.erase(who)
		elif not _near.has(who):
			(_figures[who].f as Node3D).visible = false
	_stand_by(dt)
	_shade()


func _place(had: Dictionary, m: Dictionary, dt: float) -> void:
	var f: Figure = had.f
	var way := Vector2(m.x - f.position.x, m.z - f.position.z)
	if m.get("face"):
		way = Vector2(m.face[0] - m.x, m.face[1] - m.z)
	if way.length() > 1e-3:
		had.yaw = atan2(way.x, way.y)
	f.face(float(had.get("yaw", f.yaw)) + _glance(m), dt)
	f.position = Vector3(m.x, town.ground.height(m.x, m.z), m.z)
	f.pace("walk" if m.moves else "idle")
	had.late += dt
	# (Anyone out of view keeps still, and catches up on coming into it.)
	f.visible = town.sees_body(f.position)
	if f.visible:
		f.move(had.late, m.get("pose") if m.get("pose") and not m.moves else "", town.time)
		had.late = 0.0


# Each of the shops' people stands; one greets your champion as they come up.
func _stand_by(dt: float) -> void:
	for k in _keepers:
		var f: Figure = k.f
		# (gone home for the night)
		if k.days and town.phase != "day":
			f.visible = false
			k.near = false
			continue
		var near: bool = f.position.distance_to(town.hero) < k.reach
		if near and not k.near and k.greets:
			f.pace("hello", true)
			k.hello = f.length("hello")
		k.near = near
		if k.hello > 0:
			k.hello -= dt
			if k.hello <= 0:
				f.pace("idle")
		k.late += dt
		f.visible = town.sees_body(f.position)
		if f.visible:
			f.move(k.late)
			k.late = 0.0


func _shade() -> void:
	var at: Array[Vector3] = [town.hero]
	for who: Variant in _near:
		if _figures.has(who) and (_figures[who].f as Node3D).visible:
			at.append((_figures[who].f as Node3D).position)
	for k in _keepers:
		if (k.f as Node3D).visible:
			at.append((k.f as Node3D).position)
	_feet.visible_instance_count = at.size()
	for i in at.size():
		var p := at[i]
		# (laid along the slope on stairs, and lifted onto their treads)
		var x := (town.ground.height(p.x + 0.2, p.z) - town.ground.height(p.x - 0.2, p.z)) / 0.4
		var z := (town.ground.height(p.x, p.z + 0.2) - town.ground.height(p.x, p.z - 0.2)) / 0.4
		var up := 0.028 + minf(0.09, (absf(x) + absf(z)) * 0.15)
		_feet.set_instance_transform(i, Transform3D(Vector3(0.43, x * 0.43, 0) * GROWN, Vector3.UP, Vector3(0, z * 0.35, 0.35) * GROWN, p + Vector3.UP * up))
