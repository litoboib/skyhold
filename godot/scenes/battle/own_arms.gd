## What monsters with a model of their own carry (js/ownarms.js): the goblin's dagger, the archer's bow, the knight's
## sword and shield, the warchief's cleaver and war horn: models too (but for the bow's string, made here). Each lies in the hand that
## holds it: along y the way the arm points, along z the thumb. Only to be seen (own_moves.gd has their moves).
class_name OwnArms

## Those made here. rod: from and to (y, z), how thick it is there (and at its end).
const MADE := {
	string = [{rod = [-0.15, 0.4, -0.15, -0.4], r = 0.006, col = Color(0.75, 0.7, 0.55)}],
}
## The models: each stands upright, its back or edge to the left. tall: how long it is in the hand; grip: where the hand
## holds it (to the side, up), as shares of its height; flip: its edge is on the right; roll: turned so far in the hand.
const MODELS := {
	bow = {pack = "goblin-bow", tall = 0.85, grip = Vector2(-0.08, 0.5)},
	dagger = {pack = "goblin-dagger", tall = 0.42, grip = Vector2(0, 0.22)},
	sword = {pack = "goblin-sword", tall = 0.72, grip = Vector2(0, 0.2), flip = true},
	cleaver = {pack = "goblin-cleaver", tall = 1.5, grip = Vector2(-0.07, 0.25), flip = true},
	# (It lies on its side, its mouthpiece to the left.)
	horn = {pack = "goblin-horn", tall = 0.29, grip = Vector2(-0.3, 0.35), flip = true, roll = 0.95},
	shield = {pack = "goblin-shield", tall = 0.96, grip = Vector2(0, 0.5)},
}
## Who carries what, in which hand. horn: only while he blows it, his cleaver in the other hand.
const CARRIES := {
	"goblin": [{id = "dagger", hand = "main"}],
	"goblin-archer": [{id = "bow", hand = "off"}, {id = "string", hand = "off"}],
	"goblin-knight": [{id = "sword", hand = "main"}],
	"goblin-warchief": [
		{id = "cleaver", hand = "main", horn = false},
		{id = "cleaver", hand = "off", horn = true},
		{id = "horn", hand = "main", horn = true},
	],
}
const PACKED := 1.15  ## every pack is measured to this height (js/town3dart.js)
static var _made := {}
static var _measured := {}


## What a monster of this pack holds: [{hand, horn (or null), mesh, picture (or null), at: how it lies in the hand}].
static func of(pack: String) -> Array:
	var got := []
	for c: Dictionary in CARRIES.get(pack, []):
		for p: Array in pieces(c.id, true):
			got.append({hand = c.hand, horn = c.get("horn"), mesh = p[0], at = p[1], picture = p[2]})
	return got


## [mesh, where it is, picture] of a thing. in_hand: turned to lie in one, its height along the thumb, its back or edge
## the way the arm points.
static func pieces(id: String, in_hand: bool) -> Array:
	return [[_shape(id), Transform3D.IDENTITY, null]] if MADE.has(id) else model(MODELS[id], in_hand)


## The same of a line like those of MODELS, or like those of GEAR3D in js/gearmodels.js (what champions win from them).
static func model(how: Dictionary, in_hand: bool) -> Array:
	var rig := _rig(how.pack)
	var h: float = PACKED / rig.s
	var k := 1.0 if how.get("flip") else -1.0
	var turn := Basis(Vector3(0, k, 0), Vector3(0, 0, 1), Vector3(k, 0, 0)) * Basis(Vector3.BACK, how.get("roll", 0.0)) if in_hand else Basis.IDENTITY
	var at := Transform3D(turn * Basis.from_scale(Vector3.ONE * (how.tall / h)), Vector3.ZERO)
	at = at.translated_local(Vector3(-rig.cx - how.grip[0] * h, -rig.y0 - how.grip[1] * h, -rig.cz))
	return Models.parts(Models.at(how.pack)).map(func(p: Array) -> Array: return [p[0], at * (p[1] as Transform3D), p[2]])


# How large a model is. (Those that are the Godot game's own are not in that list: they are measured.)
static func _rig(pack: String) -> Dictionary:
	if Models.rigs().has(pack):
		return Models.rigs()[pack]
	if not _measured.has(pack):
		var box := AABB()
		for p in Models.parts(Models.at(pack)):
			var fills := (p[1] as Transform3D) * (p[0] as Mesh).get_aabb()
			box = box.merge(fills) if box.size else fills
		var mid := box.get_center()
		_measured[pack] = {s = PACKED / box.size.y, cx = mid.x, y0 = box.position.y, cz = mid.z}
	return _measured[pack]


## The string of a bow of GEAR3D, whose model has none: a list like that of model(), empty for other things.
static func thread(how: Dictionary) -> Array:
	if not how.get("string"):
		return []
	var s := Shapes.new()
	s.add(Shapes.tube(0.006, 0.006, how.tall * 0.94, 5), Shapes.hue(0xd8cca8), Shapes.put(how.string * how.tall, 0, 0))
	return [[s.mesh(), Transform3D.IDENTITY, null]]


# One of MADE, all its parts in one: one shape for all who carry it.
static func _shape(id: String) -> Mesh:
	if not _made.has(id):
		var s := Shapes.new()
		for p: Dictionary in MADE[id]:
			var from := Vector3(0, p.rod[0], p.rod[1])
			var way := Vector3(0, p.rod[2], p.rod[3]) - from
			var tube := Shapes.tube(p.get("end", p.r), p.r, way.length(), 8 if p.r > 0.03 else 5)
			s.add(tube, p.col, Transform3D(Basis(Quaternion(Vector3.UP, way.normalized())), from + way / 2))
		_made[id] = s.mesh()
	return _made[id]
