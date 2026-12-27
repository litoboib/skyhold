## What monsters with a model of their own carry (js/ownarms.js): the goblin's dagger, the archer's bow, the knight's
## sword and shield, which are models too, and the warchief's cleaver and war horn, made here. Each lies in the hand that
## holds it: along y the way the arm points, along z the thumb. Only to be seen (own_moves.gd has their moves).
class_name OwnArms

const WOOD := Color(0.3, 0.17, 0.08)
const IRON := Color(0.2, 0.19, 0.19)
const EDGE := Color(0.5, 0.49, 0.47)
const WRAP := Color(0.36, 0.12, 0.07)
## Those made here. rod: from and to (y, z), how thick it is there (and at its end); slab: a flat shape with this outline.
const MADE := {
	string = [{rod = [-0.15, 0.4, -0.15, -0.4], r = 0.006, col = Color(0.75, 0.7, 0.55)}],
	# A hinge torn off a gate: a long iron slab with a bright edge, on a handle for two hands.
	cleaver = [
		{rod = [0, -0.34, 0, 0.36], r = 0.032, col = WOOD},
		{rod = [0, -0.22, 0, 0.1], r = 0.038, col = WRAP},
		{rod = [0, -0.38, 0, -0.32], r = 0.05, col = IRON},
		{slab = [-0.07, 0.28, 0.1, 0.28, 0.24, 0.45, 0.27, 1.02, 0.1, 1.14, -0.02, 1.02, -0.07, 1.1], thick = 0.05, col = IRON},
		{slab = [0.18, 0.36, 0.28, 0.44, 0.32, 1.03, 0.2, 1.08, 0.24, 0.98, 0.21, 0.46], thick = 0.03, col = EDGE},
		{rod = [0.05, 0.42, 0.05, 0.48], r = 0.045, col = Color(0.09, 0.08, 0.08)},
		{rod = [0.05, 0.65, 0.05, 0.71], r = 0.045, col = Color(0.09, 0.08, 0.08)},
		{rod = [0.05, 0.88, 0.05, 0.94], r = 0.045, col = Color(0.09, 0.08, 0.08)},
	],
	horn = [
		{rod = [-0.05, -0.16, 0, 0], r = 0.02, end = 0.035, col = Color(0.2, 0.14, 0.09)},
		{rod = [0, 0, 0.09, 0.14], r = 0.035, end = 0.06, col = Color(0.62, 0.52, 0.36)},
		{rod = [0.09, 0.14, 0.24, 0.23], r = 0.06, end = 0.1, col = Color(0.72, 0.62, 0.45)},
	],
}
## The models: each stands upright, its back or edge to the left. tall: how long it is in the hand; grip: where the hand
## holds it (to the side, up), as shares of its height; flip: its edge is on the right.
const MODELS := {
	bow = {pack = "goblin-bow", tall = 0.85, grip = Vector2(-0.08, 0.5)},
	dagger = {pack = "goblin-dagger", tall = 0.42, grip = Vector2(0, 0.22)},
	sword = {pack = "goblin-sword", tall = 0.72, grip = Vector2(0, 0.2), flip = true},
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
	if MADE.has(id):
		return [[_shape(id), Transform3D.IDENTITY, null]]
	var how: Dictionary = MODELS[id]
	var rig: Dictionary = Models.rigs()[how.pack]
	var h: float = PACKED / rig.s
	var k := 1.0 if how.get("flip") else -1.0
	var turn := Basis(Vector3(0, k, 0), Vector3(0, 0, 1), Vector3(k, 0, 0)) if in_hand else Basis.IDENTITY
	var at := Transform3D(turn * Basis.from_scale(Vector3.ONE * (how.tall / h)), Vector3.ZERO)
	at = at.translated_local(Vector3(-rig.cx - how.grip.x * h, -rig.y0 - how.grip.y * h, -rig.cz))
	return Models.parts(Models.at(how.pack)).map(func(p: Array) -> Array: return [p[0], at * (p[1] as Transform3D), p[2]])


# One of MADE, all its parts in one: one shape for all who carry it.
static func _shape(id: String) -> Mesh:
	if not _made.has(id):
		var s := Shapes.new()
		for p: Dictionary in MADE[id]:
			if p.has("rod"):
				var from := Vector3(0, p.rod[0], p.rod[1])
				var way := Vector3(0, p.rod[2], p.rod[3]) - from
				var tube := Shapes.tube(p.get("end", p.r), p.r, way.length(), 8 if p.r > 0.03 else 5)
				s.add(tube, p.col, Transform3D(Basis(Quaternion(Vector3.UP, way.normalized())), from + way / 2))
			else:
				s.add(_slab(p.slab, p.thick), p.col)
		_made[id] = s.mesh()
	return _made[id]


# A flat shape as thick as said, thinner along its rim: a fan from its middle on both sides.
static func _slab(rim: Array, thick: float) -> Array:
	var n := rim.size() / 2
	var mid := Vector3.ZERO
	for i in n:
		mid += Vector3(0, rim[2 * i], rim[2 * i + 1]) / n
	var spots := PackedVector3Array()
	var looks := PackedVector3Array()
	var sides := PackedInt32Array()
	for side: float in [1.0, -1.0]:
		var top := mid + Vector3(side * thick / 2, 0, 0)
		for i in n:
			var j := (i + 1) % n
			var a := Vector3(0, rim[2 * i], rim[2 * i + 1])
			var b := Vector3(0, rim[2 * j], rim[2 * j + 1])
			var look := (a - top).cross(b - top).normalized()
			if look.x * side < 0:
				var was := a
				a = b
				b = was
				look = -look
			for v: Vector3 in [top, a, b]:
				sides.append(spots.size())
				spots.append(v)
				looks.append(look)
	return [spots, looks, sides]
