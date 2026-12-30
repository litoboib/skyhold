## What stands on the goblin town's closed ground (js/goblinprops.js; the owner's models): burnt corners of houses, hide
## tents, and yards with a cooking pot, stolen goods and a banner behind a barricade. Each takes the place of one ruined
## house of the map and fills it, so that what stops a champion is what is seen there. And the warchief's throne before the
## town hall. Only to be seen: what is solid, and where, is rules/battle/townwalls.gd's.
class_name GoblinProps
extends Node3D

const POT := Vector2(-0.2, 0.12)  ## a yard's cooking pot
## Too low to hide anyone from where they can stand: these do not open before the leader, as walls do.
const LOW := ["campfire", "loot", "drum"]
const REGION := 6.0  ## how large the squares are that a crowd is looked through by, in metres
const TALL := {throne = 2.3, banner = 2.9, drum = 0.9}

var fires: Array
## The yards: h, its house of the map; cells, those of the fog of war it covers, by the fog's own numbers; and round, the
## same with the ground beside it. A yard is closed ground, but open to the eye: whoever has seen any of `round` has seen
## all of it (battle.gd).
var yards: Array[Dictionary] = []
var bare := false  ## without what the scenery has added (more)
var _battle: BattleView
var _shadows := false
var _last_source := Vector3.INF
var _last_view: Array[Plane] = []
var _groups: Array[Group] = []
var _made := {}  # by name: [mesh, where it is in the model, paint, group]


func _init(of: BattleView) -> void:
	_battle = of
	var m: Dictionary = Fray.R.map
	var homes := _homes(m.houses)
	fires = _fires(m, homes)
	for i in homes.size():
		_home(m.houses[i], homes[i], i)
		if homes[i].kind == "yard" and Fray.R.get("fog"):
			yards.append({h = m.houses[i], cells = _cells(m.houses[i], Fray.R.fog), round = _cells(m.houses[i], Fray.R.fog, 30)})
	# The warchief's throne before the town hall, between his banners and his drums.
	for o: Dictionary in Fray.list(m, "solid"):
		var turned: float = o.x / 75 if o.what == "drum" else 0.0
		if o.what != "hall":
			_put("greatbanner" if o.what == "banner" else o.what, o.merged({rot = 0.0}), 0, 0, Vector3.ONE * float(TALL[o.what]), turned)
	# Bricks share a single material. A map-wide batch used to submit every brick twice.
	for part: Array in Batch.kit().bricks:
		var group := Group.new()
		for i in range(0, m.rubble.size(), 4):
			var r: Dictionary = m.rubble[i]
			var size: Vector3 = Vector3.ONE * (0.3 + r.s * 0.05)
			group.add(part[0], Transform3D(Basis.from_scale(size), Vector3(r.x * Fray.S, 0, r.y * Fray.S)) * part[1])
		if group.places:
			group.build(self, part[0], Paint.make({picture = part[2], crisp = true, fogged = true}))
			_groups.append(group)
	for own: Array in _made.values():
		own[3].build(self, own[0], own[2])
		_groups.append(own[3])
	_made.clear()


## More of one mesh to be drawn with them. casts: they throw shadows too. On Low every second one is left out.
func more(mesh: Mesh, places: Array[Transform3D], paint: Material, casts: bool) -> void:
	var group := Group.new()
	group.casts = casts
	group.thin = true
	for at in places:
		group.add(mesh, at)
	group.build(self, mesh, paint)
	_groups.append(group)
	look_again()


## A great many of one mesh, each in its own colour (as light), over the whole place: looked through by regions. shadow: a
## rougher mesh of the same size that throws their shadows.
func crowd(mesh: Mesh, places: Array[Transform3D], hues: Array[Color], paint: Material, casts: bool, shadow: Mesh = null) -> void:
	var order := range(places.size())
	var region := func(i: int) -> Vector2i: return Vector2i(floori(places[i].origin.x / REGION), floori(places[i].origin.z / REGION))
	# (Those nearest the camera first, from the south: what they hide is then not painted.)
	order.sort_custom(func(a: int, b: int) -> bool:
		var one: Vector2i = region.call(a)
		var two: Vector2i = region.call(b)
		if one != two:
			return one.y > two.y or one.y == two.y and one.x < two.x
		return places[a].origin.z > places[b].origin.z)
	var group := Group.new()
	group.casts = casts
	for i: int in order:
		group.add(mesh, places[i])
		group.hues.append(hues[i])
		if not group.regions or group.regions[-1].key != region.call(i):
			group.regions.append({key = region.call(i), from = group.places.size() - 1, box = group.boxes[-1]})
		var last: Dictionary = group.regions[-1]
		last.to = group.places.size()
		last.box = (last.box as AABB).merge(group.boxes[-1])
	group.build(self, mesh, paint, shadow)
	_groups.append(group)
	look_again()


## What is in view is asked again with the next picture.
func look_again() -> void:
	_last_source = Vector3.INF


## Whether this battle has them.
static func here() -> bool:
	return Fray.R.mode != "defense" and not Fray.R.get("mist") and Fray.list(Fray.R.map, "houses").size() > 0


# What each house of the map is: {kind, dx, dy}. One that stands into another is a heap of goods at its far end.
static func _homes(houses: Array) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	var alone := 0
	for i in houses.size():
		var h: Dictionary = houses[i]
		var into: Variant = null
		for j in i:
			var o: Dictionary = houses[j]
			if absf(o.x - h.x) < (o.w + h.w) / 2.2 and absf(o.y - h.y) < (o.h + h.h) / 2.2:
				into = o
				break
		if into:
			out.append({kind = "heap", dx = signf(h.x - into.x), dy = signf(h.y - into.y)})
			continue
		out.append({kind = ["ruin", "tent", "ruin", "yard"][alone % 4]})
		alone += 1
	return out


# Where a spot of house h lies on the map, u and v from -0.5 to 0.5 across and down it.
static func _spot(h: Dictionary, u: float, v: float) -> Vector2:
	return Vector2(h.x, h.y) + Vector2(u * h.w, v * h.h).rotated(h.rot)


static func _within(h: Dictionary, f: Dictionary) -> bool:
	var p := (Vector2(f.x, f.y) - Vector2(h.x, h.y)).rotated(-h.rot)
	return absf(p.x) <= h.w / 2 and absf(p.y) <= h.h / 2


# The fog's cells whose middle lies on house h, or so far beside it.
static func _cells(h: Dictionary, fog: Variant, beside := 0.0) -> PackedInt32Array:
	var out := PackedInt32Array()
	h = h.merged({w = h.w + beside * 2, h = h.h + beside * 2}, true)
	var far := Vector2(h.w, h.h).length() / 2
	for r in range(maxi(0, floori((h.y - far) / 30.0)), mini(int(fog.rows) - 1, floori((h.y + far) / 30.0)) + 1):
		for c in range(maxi(0, floori((h.x - far) / 30.0)), mini(int(fog.cols) - 1, floori((h.x + far) / 30.0)) + 1):
			if _within(h, {x = (c + 0.5) * 30.0, y = (r + 0.5) * 30.0}):
				out.append(r * int(fog.cols) + c)
	return out


## Whether fire f burns in a yard of which the party has seen some.
func found(f: Dictionary) -> bool:
	var seen: Variant = Fray.R.fog.seen if Fray.R.get("fog") else PackedByteArray()
	for y in yards:
		if _within(y.h, f):
			for i: int in y.round:
				if i < seen.size() and seen[i]:
					return true
	return false


## The map's fires (two to a house, in the houses' order), moved to where they suit what stands there: under a yard's
## pot, and at the corners of a tent. Copies: the map stays as it is.
static func _fires(m: Dictionary, homes: Array[Dictionary]) -> Array:
	var all := Fray.list(m, "fires")
	var houses := Fray.list(m, "houses")
	if not houses or all.size() != houses.size() * 2:
		return all
	var out := []
	for i in all.size():
		var f: Dictionary = all[i]
		var h: Dictionary = houses[i >> 1]
		var kind: String = homes[i >> 1].kind
		# (A burnt house keeps its own, unless one has strayed off its ground.)
		if kind != "ruin" or not _within(h, f):
			var at := _spot(h, -0.44 if i % 2 == 0 else 0.44, 0.42)
			if kind == "yard" and i % 2 == 0:
				at = _spot(h, POT.x, POT.y)
			f = f.merged({x = at.x, y = at.y}, true)
		out.append(f)
	return out


func _home(h: Dictionary, home: Dictionary, i: int) -> void:
	var w: float = h.w * Fray.S
	var d: float = h.h * Fray.S
	match home.kind:
		"ruin":
			# (No taller: a goblin behind it must still be seen.)
			_put("ruin", h, 0, 0, Vector3(w, minf(w, 1.9), d / 0.8))
			if i % 3 == 0:
				_put("banner", h, -0.42, 0.42, Vector3.ONE * 1.7)
			else:
				_put("loot", h, -0.12, 0.2, Vector3.ONE * 0.9, i)
		"tent":
			_put("tent", h, 0, 0, Vector3(w, 3, d / 0.94))
		"yard":
			_put("barricade", h, 0, -0.42, Vector3(w, w * 0.8, w * 0.8), PI)
			_put("campfire", h, POT.x, POT.y, Vector3.ONE * 1.15)
			_put("loot", h, 0.27, 0, Vector3.ONE * 1.1)
			_put("banner", h, 0.44, -0.3, Vector3.ONE * 1.8)
		_:
			_put("loot", h, home.dx * 0.22, home.dy * 0.2, Vector3.ONE * 1.2, i)


# One prop on house h: at (u, v) of it, so wide, tall and deep, turned.
func _put(what: String, h: Dictionary, u: float, v: float, size: Vector3, turn := 0.0) -> void:
	if not _made.has(what):
		var p: Array = Models.parts(Models.at("goblin-" + what))[0]
		var rig: Dictionary = Models.rigs()["goblin-" + what]
		var foot := Transform3D(Basis.IDENTITY, -Vector3(rig.cx, rig.y0, rig.cz))
		_made[what] = [p[0], foot * (p[1] as Transform3D), Paint.make({picture = p[2], fogged = true, hole = not what in LOW}), Group.new()]
	var own: Array = _made[what]
	var at := _spot(h, u, v) * Fray.S
	var place := Transform3D(Basis(Vector3.UP, turn - h.rot) * Basis.from_scale(size), Vector3(at.x, 0, at.y))
	own[3].add(own[0], place * (own[1] as Transform3D))


# A separate instance list for each camera. A prop outside the picture can still cast into it.
class Group:
	var places: Array[Transform3D] = []
	var boxes: Array[AABB] = []
	var balls: Array[Vector4] = []  # round each: its middle and how far it reaches
	var local: AABB
	var shown := PackedInt32Array()
	var casting := PackedInt32Array()
	var body: MultiMesh
	var shade: MultiMesh
	var nodes: Array[MultiMeshInstance3D] = []  # that draw the two
	var casts := true
	var thin := false
	var hues: Array[Color] = []  # (of a crowd)
	var regions: Array[Dictionary] = []

	func add(mesh: Mesh, at: Transform3D) -> void:
		places.append(at)
		var box := at * mesh.get_aabb()
		var mid := box.get_center()
		boxes.append(box)
		balls.append(Vector4(mid.x, mid.y, mid.z, box.size.length() / 2))

	func build(host: Node, mesh: Mesh, paint: Material, shadow: Mesh = null) -> void:
		local = mesh.get_aabb()
		shown.resize(places.size())
		shown.fill(-1)
		casting = shown.duplicate()
		var bounds := boxes[0]
		for box in boxes:
			bounds = bounds.merge(box)
		body = _batch(host, bounds, mesh, paint, Paint.MAIN)
		shade = _batch(host, bounds, shadow if shadow else mesh, Paint.shade(), Paint.SHADE)

	func _batch(host: Node, bounds: AABB, mesh: Mesh, paint: Material, layer: int) -> MultiMesh:
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = not hues.is_empty() and layer == Paint.MAIN
		mm.mesh = mesh
		mm.instance_count = places.size()
		mm.custom_aabb = bounds
		var node := MultiMeshInstance3D.new()
		node.multimesh = mm
		node.layers = layer
		node.material_override = paint
		host.add_child(node)
		nodes.append(node)
		return mm


# A plane tangent to the light cone, on the side nearest the box. Only reject a box
# wholly outside it. Leave a border for the filtered shadow and the normal offset.
func step(source: Vector3, axis: Vector3, angle: float) -> void:
	if source == _last_source and _battle.planes == _last_view and _shadows == _battle.light.shadows:
		return
	_shadows = _battle.light.shadows
	_last_source = source
	_last_view = _battle.planes
	var slope := tan(angle)
	# Extend each side of the view towards the light. If the source is outside,
	# pivot that plane about its ground line until it passes through the source.
	# Anything outside the enlarged view casts beyond the picture, even at floor level.
	var sides: Array[Plane] = []
	for p in _last_view:
		var lean := maxf(0, p.distance_to(source) / source.y)
		sides.append(Plane(p.normal - Vector3.UP * lean, p.d + 0.15))
	# Most of the town is far off, and one cheap test each leaves it out: what is beyond a widened side is neither seen
	# nor throws a shadow into the picture. (w: how much of a ball's reach counts, as these normals are longer than 1.)
	var quick: Array[Vector4] = []
	for i: int in [2, 4, 3, 5]:  # (left, right, top, bottom)
		var n := sides[i].normal
		quick.append(Vector4(n.x, n.y, n.z, -n.length()))
	var ends := Vector4(sides[2].d, sides[4].d, sides[3].d, sides[5].d)
	var left := quick[0]
	var right := quick[1]
	var top := quick[2]
	var low := quick[3]

	for group in _groups:
		var seen := 0
		var shadows := 0
		for i: int in _asked(group, sides):
			var ball := group.balls[i]
			if ball.dot(left) > ends.x or ball.dot(right) > ends.y or ball.dot(top) > ends.z or ball.dot(low) > ends.w:
				continue
			var box := group.boxes[i]
			var at := group.places[i]
			# Most of town lies outside a side of both views. Test those sides
			# once before checking the narrower view and the light cone.
			if not _inside(group.local, at, sides):
				continue
			if _inside(group.local, at, _last_view):
				if group.shown[seen] != i:
					group.body.set_instance_transform(seen, at)
					if group.hues:
						group.body.set_instance_color(seen, group.hues[i])
					group.shown[seen] = i
				seen += 1
			if not _shadows or not group.casts:
				continue
			var delta := box.get_center() - source
			var normal := delta.slide(axis).normalized() - axis * slope
			if normal.dot(at * group.local.get_support(-(at.basis.transposed() * normal)) - source) > 0.15:
				continue
			if group.casting[shadows] != i:
				group.shade.set_instance_transform(shadows, at)
				group.casting[shadows] = i
			shadows += 1
		_show(group.body, group.nodes[0], seen, Paint.MAIN)
		_show(group.shade, group.nodes[1], shadows, Paint.SHADE)


# (One with none in view is on no layer: else it is still handed to the graphics card, empty. Not by `visible`: that is
# the speed test's.)
func _show(many: MultiMesh, node: VisualInstance3D, count: int, layer: int) -> void:
	if many.visible_instance_count != count:
		many.visible_instance_count = count
		node.layers = layer if count > 0 else 0


# Which of a group are looked at one by one: of a crowd, those in the regions that touch the view.
func _asked(group: Group, sides: Array[Plane]) -> Array:
	if not group.regions:
		return range(0, 0 if bare and group.thin else group.places.size(), 2 if group.thin and Quality.sparse() else 1)
	var out := []
	for r in group.regions:
		if _inside(r.box, Transform3D.IDENTITY, sides):
			out.append_array(range(r.from, r.to))
	return out


# Test the original oriented box. A rotated banner or barricade can have a much
# wider world box, especially near a corner of the picture.
static func _inside(box: AABB, at: Transform3D, sides: Array[Plane]) -> bool:
	var axes := at.basis.transposed()
	for side in sides:
		if side.is_point_over(at * box.get_support(-(axes * side.normal))):
			return false
	return true
