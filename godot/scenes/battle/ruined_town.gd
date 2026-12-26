## The place of a battle in the open (js/delve3dtown.js): the goblin-held town by night, its roofless ruins, the
## town hall and the wall; or the Mist's woods and ice.
class_name RuinedTown
extends Node3D

const STEP := 0.2  ## how fine the ground's grid is
const GRID := Vector2(28, 16)  ## and how large: more than the camera sees

var _battle: BattleView
var _grid: MeshInstance3D
var _m: Dictionary


func _init(of: BattleView) -> void:
	_battle = of
	_m = Fray.R.map
	var mist: Variant = Fray.R.get("mist")
	var frost: bool = mist != null and mist.get("region") == "frost"
	var pic := GroundPaint.picture(of, _m, _floors)
	_ground(pic)
	# Dark heath beyond the town's edge, so that the view never ends in a black void.
	var heath := Shapes.hue(0x26374e if frost else (0x102923 if mist else 0x241c15))
	_heath(Paint.make({plain = true, tint = Vector4(heath.r, heath.g, heath.b, 1)}))
	if mist:
		_wilds(frost)
		of.sky_hue = Color.hex(0x94bbefff if frost else 0x83ada3ff)
		of.rim_hue = Color.hex(0xd6faffff if frost else 0x87ddc7ff)
		return
	_ruins()
	_hall()
	_wall()
	var stones := Batch.new()
	for i in range(0, _m.rubble.size(), 4):
		var r: Dictionary = _m.rubble[i]
		stones.add("bricks", r.x * Fray.S, 0, r.y * Fray.S, i % 4, Vector3.ONE * (0.3 + r.s * 0.05))
	_stand(stones, {fogged = true})


# The ground under the camera: a fine grid, for its light is worked out at the corners (GROUND in thing.gdshaderinc).
func _ground(pic: Texture2D) -> void:
	var p := PlaneMesh.new()
	p.size = GRID
	p.subdivide_width = int(GRID.x / STEP) - 1
	p.subdivide_depth = int(GRID.y / STEP) - 1
	var paint := Paint.make({picture = pic, fogged = true, ground = true, whole = Vector2(_m.w, _m.h) * Fray.S})
	_grid = _battle.thing(p, paint, self, Transform3D.IDENTITY, false)
	# (Drawn after what stands on it, which hides much of it.)
	_grid.sorting_offset = -100


## The ground's grid lies under where the camera looks, moved by whole steps.
func step(look: Vector3) -> void:
	_grid.position = (Vector3(look.x, 0, look.z - 1) / STEP).round() * STEP


# (Only round the ground, not under it.)
func _heath(paint: Material) -> void:
	var w: float = _m.w * Fray.S
	var h: float = _m.h * Fray.S
	for r: Rect2 in [Rect2(-w, -h, w * 3, h), Rect2(-w, h, w * 3, h), Rect2(-w, 0, w, h), Rect2(w, 0, w, h)]:
		var p := PlaneMesh.new()
		p.size = r.size
		var mid := r.get_center()
		_battle.thing(p, paint, self, Transform3D(Basis.IDENTITY, Vector3(mid.x, -0.03, mid.y)), false)


# The floors of the houses, burnt black.
func _floors(x: Pen) -> void:
	for h: Dictionary in _m.houses if not Fray.R.get("mist") else []:
		x.save()
		x.shift(h.x, h.y)
		x.turn(h.rot)
		x.ink = Pen.hue("#241d18")
		x.fill_rect(-h.w / 2, -h.h / 2, h.w, h.h)
		x.restore()


func _stand(b: Batch, how: Dictionary, apart := false) -> void:
	var node := Node3D.new()
	add_child(node)
	var box := AABB()
	for p in b.done(how):
		_battle.thing(p[0], p[1], node)
		box = (p[0] as Mesh).get_aabb().merge(box) if box.size else (p[0] as Mesh).get_aabb()
	if apart:
		_battle.apart(node, box)


# Broken stone walls of uneven height, and a charred beam or two.
func _ruins() -> void:
	var rnd := Fray.dice(99)
	var stone := Shapes.new()
	var beams := Shapes.new()
	for h: Dictionary in _m.houses:
		var w: float = h.w * Fray.S
		var d: float = h.h * Fray.S
		var place := Transform3D(Basis(Vector3.UP, -h.rot), Vector3(h.x * Fray.S, 0, h.y * Fray.S))
		for side: Array in [[0.0, -d / 2, w, false], [0.0, d / 2, w, false], [-w / 2, 0.0, d, true], [w / 2, 0.0, d, true]]:
			var long: float = side[2]
			var t := -long / 2
			while t < long / 2 - 0.01:
				var high: float = 0.0 if rnd.call() < 0.25 else 0.15 + rnd.call() * 0.85 * (1 - h.br * 0.5)
				if high:
					var l := minf(0.5, long / 2 - t)
					var at := Vector3(side[0] if side[3] else t + l / 2, high / 2, t + l / 2 if side[3] else side[1])
					stone.add(Shapes.box(0.16 if side[3] else l, high, l if side[3] else 0.16), Color.WHITE, place * Transform3D(Basis.IDENTITY, at))
				t += 0.5
		for i in 2:
			var turn := Basis.from_euler(Vector3(0.2, 0.3 * (i - 0.5), 0.35 if i else -0.35), EULER_ORDER_XYZ)
			beams.add(Shapes.box(w * 0.9, 0.08, 0.1), Color.WHITE, place * Transform3D(turn, Vector3(0, 0.25 + i * 0.3, (i - 0.5) * d * 0.4)))
	_battle.thing(stone.mesh(), _battle.stone("cobblestone", 0x7a7068, {fogged = true}), self)
	_battle.thing(beams.mesh(), _battle.stone("planks", 0x3a2a20, {fogged = true}), self)


# The town hall at the north end still stands.
func _hall() -> void:
	var th: Dictionary = _m.camps[-1]
	var b := Batch.new()
	for i in 6:
		for z in 2:
			var x: float = th.x * Fray.S + (i - 2.5) * 1.08
			var zz: float = (th.y - 175) * Fray.S + (z - 0.5) * 1.37
			var piece := "wall-door" if z and i == 2 else ("wall-window" if z and i % 2 else "wall")
			b.add(piece, x, 0, zz, 2 if z else 0, Vector3(1.08, 1.2, 1.37))
			b.add("roof-high-side", x, 1.2, zz, 1 if z else 3, Vector3(1.08, 1, 1.37), "#5a3a2a")
	_stand(b, {fogged = true}, true)


# The town wall with its broken gate at the south, just past the edge that champions may walk to.
func _wall() -> void:
	var b := Batch.new()
	var w: float = _m.w * Fray.S
	var x := 0.5
	while x < w:
		var off := absf(x - w / 2)
		if off > 1.6:
			b.add("wall-fortified", x, 0, (_m.h + 14) * Fray.S, 2, Vector3(1, 0.45 if off < 2.6 else 0.9, 0.6))
		x += 1
	_stand(b, {fogged = true}, true)


# The Mist: trees, the wall behind, and in the Frozen Reach snow banks with ice standing out of them.
func _wilds(frost: bool) -> void:
	var woods := Batch.new()
	var wall := Batch.new()
	var half: float = _m.get("divide") if _m.get("divide") else _m.w
	for i: int in _m.trees.size():
		var p: Dictionary = _m.trees[i]
		woods.add("tree-large", p.x * Fray.S, 0, p.y * Fray.S, i % 4, Vector3.ONE * p.s)
	var x := 0.5
	while x < _m.w * Fray.S:
		if absf(fmod(x, half * Fray.S) - half * Fray.S / 2) > 1.6:
			wall.add("wall-fortified", x, 0, (_m.h + 14) * Fray.S, 2, Vector3(1, 0.7, 0.6))
		x += 1
	_stand(woods, {fogged = true, hole = true})
	_stand(wall, {fogged = true, hole = true}, true)
	if not frost and not _m.get("divide"):
		return
	var ice := Shapes.new()
	for i: int in _m.trees.size():
		var p: Dictionary = _m.trees[i]
		if _m.get("divide") and p.x < _m.divide:
			continue
		var at := Vector3(p.x * Fray.S, 0, p.y * Fray.S)
		ice.add(Shapes.ball(0.85, 7, 4), Shapes.hue(0xe4f5ff), Transform3D(Basis.from_scale(Vector3(p.s, 0.24, p.s * 0.8)), at))
		if i % 3:
			continue
		for j in 3:
			var turn := Basis(Vector3.BACK, (1 - j) * 0.38)
			ice.add(Shapes.cone(0.19, 0.62 + p.s * 0.5, 5), Shapes.hue(0x72bede), Transform3D(turn, at + Vector3(0.4 + j * 0.19, 0.32, 0.24)))
	# (today's lies in the light without throwing a shadow)
	_battle.thing(ice.mesh(), Paint.make({corners = true, fogged = true, hole = true, open = true}), self, Transform3D.IDENTITY, false)
	add_child(Snowfall.new(_battle, (_m.divide if _m.get("divide") else 0.0) * Fray.S))
