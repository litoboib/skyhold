## What changes in a level as it is explored (js/delve3dprops.js): its doors, its chests (in the Mist: heaps of
## supplies) and the fires that burn there.
class_name BattleProps
extends Node3D

const LIT := 8  ## so many of the nearest fires light the ground

var _battle: BattleView
var _doors: Array[Dictionary] = []
var _chests: Array[Dictionary] = []
var _fires: Array = []
var _burning: Array[Dictionary] = []
var _found_at := 0  # so many pictures until it is asked again which have been found
var _sticks := MultiMesh.new()
var _flames := MultiMesh.new()


func _init(of: BattleView) -> void:
	_battle = of
	var m: Dictionary = Fray.R.map
	for d: Dictionary in Fray.list(m, "doors"):
		_door(d)
	for c: Dictionary in Fray.list(m, "chests"):
		if Fray.R.get("mist"):
			_heap(c)
		else:
			_chest(c)
	_fires = (of.goblins.fires if of.goblins else Fray.list(m, "fires")) + (of.place.fires if of.field else [])
	if _fires:
		_fire()


func _wood(shape: Array, at: Transform3D, to: Node, casts := true) -> void:
	var s := Shapes.new()
	s.add(shape, Color.WHITE, at)
	_battle.thing(s.mesh(), _battle.stone("planks", 0x9a7a58, {fogged = true}), to, Transform3D.IDENTITY, casts)


static func _at(x: float, y: float, z: float) -> Transform3D:
	return Transform3D(Basis.IDENTITY, Vector3(x, y, z))


# A wooden door hung on one side, swinging back when it opens.
func _door(d: Dictionary) -> void:
	var w := 60 * Fray.S
	var g := Node3D.new()
	var hinge := Node3D.new()
	add_child(g)
	g.add_child(hinge)
	hinge.position.x = -w / 2
	_wood(Shapes.box(1.5, 1.05, 0.12), _at(w / 2, 0.525, 0), hinge)
	var iron := Shapes.new()
	for y: float in [0.25, 0.8]:
		iron.add(Shapes.box(1.5, 0.06, 0.14), Shapes.hue(0x3a3a40), _at(w / 2, y, 0))
	_battle.thing(iron.mesh(), Paint.make({corners = true, fogged = true, open = true}), hinge, Transform3D.IDENTITY, false)
	g.position = Vector3(d.x * Fray.S, 0, d.y * Fray.S)
	if d.get("vert"):
		g.rotation.y = PI / 2
	_doors.append({d = d, node = g, hinge = hinge, a = 1.0 if d.get("open") else 0.0})


func _chest(c: Dictionary) -> void:
	var g := Node3D.new()
	var lid := Node3D.new()
	add_child(g)
	g.add_child(lid)
	_wood(Shapes.box(0.6, 0.32, 0.4), _at(0, 0.16, 0), g)
	_wood(Shapes.box(0.62, 0.14, 0.42), _at(0, 0.07, 0.21), lid, false)
	lid.position = Vector3(0, 0.32, -0.21)
	var gold := Shapes.new()
	gold.add(Shapes.box(0.64, 0.05, 0.44), Shapes.hue(0xc9a227), _at(0, 0.3, 0))
	gold.add(Shapes.box(0.1, 0.12, 0.05), Shapes.hue(0xc9a227), _at(0, 0.28, 0.21))
	var paint := Paint.make({corners = true, fogged = true, open = true, glow = Paint.light(Color.hex(0x3a2a00ff))})
	_battle.thing(gold.mesh(), paint, g, Transform3D.IDENTITY, false)
	g.position = Vector3(c.x * Fray.S, 0, c.y * Fray.S)
	_chests.append({c = c, node = g, lid = lid, a = 1.0 if c.get("open") else 0.0})


# In the Mist: logs, stones and a glimmer. Taken, they fold away below the ground.
func _heap(c: Dictionary) -> void:
	var g := Node3D.new()
	var lid := Node3D.new()
	add_child(g)
	g.add_child(lid)
	var rocks := Shapes.new()
	var logs := Shapes.new()
	for i in 3:
		var y := 0.28 if i == 2 else 0.11
		var z := -0.6 if i == 2 else -0.7 + i * 0.2
		logs.add(Shapes.tube(0.102, 0.102, 0.65, 7), Color.WHITE, Transform3D(Basis(Vector3.BACK, PI / 2), Vector3(-0.25, y, z)))
		rocks.add(Shapes.ball(0.22, 5, 3), Shapes.hue(0x95a9ad), Transform3D(Basis(Vector3.UP, i), Vector3(0.23 + 0.15 * (i % 2), 0.12 + 0.1 * i, -0.7 + 0.14 * (i % 2))))
	var paint := Paint.make({corners = true, fogged = true, open = true})
	_battle.thing(logs.mesh(), _battle.stone("planks", 0x9a7a58, {fogged = true, open = true}), lid, Transform3D.IDENTITY, false)
	_battle.thing(rocks.mesh(), paint, lid, Transform3D.IDENTITY, false)
	var gem := Shapes.new()
	gem.add(Shapes.ball(0.14, 4, 2), Shapes.hue(0xa0ffdd), Transform3D(Basis.from_scale(Vector3(1, 1.45, 1)), Vector3(0, 0.83, -0.6)))
	_battle.thing(gem.mesh(), Paint.make({corners = true, plain = true, fogged = true}), lid, Transform3D.IDENTITY, false)
	g.position = Vector3(c.x * Fray.S, 0, c.y * Fray.S + 0.6)
	_chests.append({c = c, node = g, lid = lid, a = 1.0 if c.get("open") else 0.0})


func _crowd(mm: MultiMesh, mesh: Mesh, paint: Material) -> void:
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = _fires.size()
	mm.visible_instance_count = 0
	mm.custom_aabb = AABB(Vector3.ONE * -300, Vector3.ONE * 600)
	var node := MultiMeshInstance3D.new()
	node.multimesh = mm
	node.material_override = paint
	node.layers = Paint.MAIN
	add_child(node)


func _fire() -> void:
	var stick := Shapes.new()
	if _battle.town:
		stick.add(Shapes.tube(0.05, 0.05, 0.6, 5), Shapes.hue(0x2a1a10), Transform3D(Basis(Vector3.BACK, PI / 2), Vector3(0, 0.05, 0)))
	else:
		stick.add(Shapes.box(0.06, 0.32, 0.06), Shapes.hue(0x4a3a2a), Transform3D(Basis(Vector3.RIGHT, 0.35), Vector3(0, 0.8, 0.07)))
	_crowd(_sticks, stick.mesh(), Paint.make({corners = true, open = true, fogged = not _battle.town}))
	var flame := QuadMesh.new()
	flame.size = Vector2.ONE
	_crowd(_flames, flame, Paint.make({picture = _flame(), plain = true, add = true, both = true, order = 2}))


# A soft flame: from pale yellow at its foot to nothing.
static func _flame() -> ImageTexture:
	var im := Image.create_empty(32, 48, false, Image.FORMAT_RGBA8)
	var pen := Pen.new()
	pen.soft = Pen.sunny(16, 31, 20, [[0.0, Color(1, 0.94, 0.706)], [0.35, Color(1, 0.667, 0.235, 0.9)], [1.0, Color(1, 0.235, 0.04, 0)]])
	for y in 48:
		for x in 32:
			var p := Vector2(x + 0.5, y + 0.5)
			var inside := ((p - Vector2(16, 30)) / Vector2(12, 18)).length()
			var c := pen._tone(p)
			c.a *= clampf((1 - inside) * 12, 0, 1)
			im.set_pixel(x, y, c)
	im.generate_mipmaps()
	return ImageTexture.create_from_image(im)


## The fires that light the ground now: the nearest of those that burn and that the party has found.
func lit(at: Vector3) -> Array[Dictionary]:
	if _found_at > 0:
		_found_at -= 1
		return _near(at)
	_found_at = 6
	_burning.clear()
	var camps: Array = Fray.list(Fray.R.map, "camps")
	for f: Dictionary in _fires:
		if _battle.town and f.get("camp") != null and int(f.camp) < camps.size() and f.camp >= 0 and camps[int(f.camp)].get("freed"):
			continue
		if Fray.seen(f) or Fray.seen({x = f.x, y = f.y + 20}) or (_battle.goblins and _battle.goblins.found(f)):
			_burning.append(f)
	return _near(at)


func _near(at: Vector3) -> Array[Dictionary]:
	var here := Vector2(at.x, at.z) / Fray.S
	var near: Array[Dictionary] = _burning.duplicate()
	near.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		return here.distance_squared_to(Vector2(a.x, a.y)) < here.distance_squared_to(Vector2(b.x, b.y)))
	return near.slice(0, LIT)


func step(dt: float) -> void:
	for o in _doors:
		o.a += ((1.0 if o.d.get("open") else 0.0) - o.a) * minf(1, dt * 5)
		o.hinge.rotation.y = -o.a * 1.6
		o.node.visible = Fray.seen(o.d)
	for o in _chests:
		o.a += ((1.0 if o.c.get("open") else 0.0) - o.a) * minf(1, dt * 5)
		o.lid.rotation.x = -o.a * 1.9
		o.node.visible = Fray.seen(o.c) and _battle.sees(o.node.position, 1.2)
	if not _fires:
		return
	# (Only what is in view is put in: there are dozens.)
	var n := 0
	var t: float = Fray.R.t
	var eye := _battle.camera.global_basis
	var town := _battle.town
	for f in _burning:
		var at := Vector3(f.x * Fray.S, 0, f.y * Fray.S)
		if not _battle.sees(at, 1.5):
			continue
		_sticks.set_instance_transform(n, Transform3D(Basis.IDENTITY, at))
		var s: float = 1 + sin(t * 11 + f.p) * 0.08 + sin(t * 23 + f.p) * 0.04
		var size := Vector3(0.7, 0.9 * s, 1) if town else Vector3(0.38, 0.5 * s, 1)
		_flames.set_instance_transform(n, Transform3D(eye * Basis.from_scale(size), at + (Vector3(0, 0.4, 0) if town else Vector3(0, 1.05, 0.14))))
		n += 1
	_sticks.visible_instance_count = n
	_flames.visible_instance_count = n
