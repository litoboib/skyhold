## The place of a battle in the open (js/delve3dtown.js): the goblin-held town by night, its town
## hall and its wall (goblin_props.gd has what stands where its houses were); or the Mist's woods and ice.
class_name RuinedTown
extends Node3D

const STEP := 0.2  ## how fine the ground's grid is
const GRID := Vector2(28, 16)  ## and how large: more than the camera sees

var _battle: BattleView
var _grid: MeshInstance3D
var _plane: PlaneMesh
var _size := Vector2.ZERO
var _m: Dictionary


func _init(of: BattleView) -> void:
	_battle = of
	_m = Fray.R.map
	var mist: Variant = Fray.R.get("mist")
	var frost: bool = mist != null and mist.get("region") == "frost"
	var pic := GroundPaint.picture(of, _m, _floors)
	_ground(pic)
	var zone := Zones.here()
	if zone.has("light"):  # (the road: no town stands round it)
		_heath(Paint.make({open = true, tint = Paint.tone(zone.ground.beyond)}))
		of.sky_hue = Color(zone.light.sky[0])
		if zone.light.has("rim"):
			of.rim_hue = Color(zone.light.rim[0])
		return
	# Dark heath beyond the town's edge, so that the view never ends in a black void.
	var heath := Shapes.hue(0x26374e if frost else (0x102923 if mist else 0x241c15))
	_heath(Paint.make({plain = true, tint = Vector4(heath.r, heath.g, heath.b, 1)}))
	if mist:
		_wilds(frost)
		of.sky_hue = Color.hex(0x94bbefff if frost else 0x83ada3ff)
		of.rim_hue = Color.hex(0xd6faffff if frost else 0x87ddc7ff)
		return
	_hall()
	_wall()


# The ground under the camera: a fine grid, for its light is worked out at the corners (GROUND in thing.gdshaderinc).
func _ground(pic: Texture2D) -> void:
	var p := PlaneMesh.new()
	_plane = p
	p.size = GRID
	p.subdivide_width = int(GRID.x / STEP) - 1
	p.subdivide_depth = int(GRID.y / STEP) - 1
	var paint := Paint.make({picture = pic, fogged = true, ground = true, whole = Vector2(_m.w, _m.h) * Fray.S, outer = Zones.here().get("ground", {}).get("outer", 0.0) * Fray.S})
	paint.set_shader_parameter("picture", GroundPaint.wet)
	pic.changed.connect(func() -> void: paint.set_shader_parameter("picture", pic), CONNECT_ONE_SHOT)
	_grid = _battle.thing(p, paint, self, Transform3D.IDENTITY, false)
	# (Drawn after what stands on it, which hides much of it.)
	_grid.sorting_offset = -100


## The ground's grid lies under where the camera looks, moved by whole steps.
func step(look: Vector3) -> void:
	if _battle.goblins:
		var size := get_viewport().get_visible_rect().size
		if size != _size:
			_size = size
			_grid.mesh = _visible_ground(size)
	_grid.position = (Vector3(look.x, 0, look.z - 1) / STEP).round() * STEP


# The floor is a trapezoid on the ground. Keep the very same vertices and diagonals,
# trimming whole runs of cells from each row. Leave room for snapping and camera shake.
func _visible_ground(size: Vector2) -> ArrayMesh:
	var a := _plane.get_mesh_arrays()
	var indices: PackedInt32Array = a[Mesh.ARRAY_INDEX]
	var kept := PackedInt32Array()
	var cols := _plane.subdivide_width + 1
	var half := Lens.half(size)
	# Half a cell of rounding and the largest camera jolt (7 map units).
	var margin := STEP / 2 + 7 * Fray.S + 0.01
	var near := Lens.south(half)
	var far := Lens.south(-half) if half < tan(Lens.EYE) else -INF
	for row in _plane.subdivide_depth + 1:
		# Grid centre is one unit north of the aim point. Rows start at the south edge.
		var z := GRID.y / 2 - 1 - row * STEP
		if z < far - margin or z - STEP > near + margin:
			continue
		# The north edge of each row is the widest. At extreme aspect ratios
		# the horizon can enter the picture, leaving the entire north end visible.
		var depth := Lens.FAR - (z - STEP - margin) * cos(Lens.EYE)
		var width := depth * half * size.aspect() + margin
		var trim := maxi(0, floori((GRID.x / 2 - width) / STEP))
		kept.append_array(indices.slice((row * cols + trim) * 6, ((row + 1) * cols - trim) * 6))
	a[Mesh.ARRAY_INDEX] = kept
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	return mesh


# (Only round the ground, not under it.)
func _heath(paint: Material) -> void:
	var w: float = _m.w * Fray.S
	var h: float = _m.h * Fray.S
	for r: Rect2 in [Rect2(-w, -h, w * 3, h), Rect2(-w, h, w * 3, h), Rect2(-w, 0, w, h), Rect2(w, 0, w, h)]:
		var p := PlaneMesh.new()
		p.size = r.size
		var mid := r.get_center()
		_battle.thing(p, paint, self, Transform3D(Basis.IDENTITY, Vector3(mid.x, -0.03, mid.y)), false)


# The ground where the houses were: burnt, darkest in the middle, with a soft and rounded edge.
func _floors(x: Pen) -> void:
	for h: Dictionary in _m.houses if not Fray.R.get("mist") else []:
		x.save()
		x.shift(h.x, h.y)
		x.turn(h.rot)
		x.ink = Pen.hue("#241d1840")
		for o in range(12, -9, -3):
			var r := 14.0 + o
			var far := Vector2(h.w / 2 + o - r, h.h / 2 + o - r)
			x.begin()
			for q in 4:
				var a := q * PI / 2
				x.arc(far.x * (1 if q in [0, 3] else -1), far.y * (1 if q < 2 else -1), r, a, a + PI / 2)
			x.shut()
			x.fill()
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
	# (It opens before the leader as houses do: the party can walk round behind it, at the town's north edge.)
	_stand(b, {fogged = true, hole = true}, true)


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
