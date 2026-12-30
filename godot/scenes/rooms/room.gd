## A room inside a building in 3D (js/inside3d.js, js/inside3dframe.js): a cutaway seen from high up, its furniture,
## its fires and the people in it. show_room() takes the room as the rules hold it (a Dictionary with the names of
## today's IN); step() draws how it stands; pick() says where in the room a finger points.
class_name Room
extends Node3D

const WIDE := 360.0  ## the room in the rules' measure (js/interiorroom.js)
const DEEP := 480.0
const WALL := 100.0
const TILE := 40.0
const BACK := 40.0 * Fray.S  ## the back wall's face
const HIGH := 2.4  ## how high the walls are
const LAMPS := 4  ## so many fires give light
const NEAR := 0.5

var camera := Camera3D.new()
var light := Light.new()
var time := 0.0
## What the bars and panels of ui/ leave of the screen: so much is taken above, below and at the right.
var top := 56.0
var below := 60.0
var right := 0.0
var hour := "day"  ## day, dusk, dawn or night
## What stands close enough to use (js/nearby.js): x, y, r, name. None: {}.
var near := {}
var shown: Array[Dictionary] = []  ## who is on the screen and where: m, head, foot, label
var room := {}
var _solid := Node3D.new()  # the bare room and its furniture
var _boxes: Array[Array] = []  # where each piece stands: [its box, the piece]
var _flames := MultiMesh.new()
var _fires: Array = []
var _lamps: Array = []
var _orb: ShaderMaterial
var _rune: MeshInstance3D
var _glass: ShaderMaterial
var _grid := Node3D.new()
var _outlines: Array[Array] = []
var _chosen: MeshInstance3D  # the ring round what is chosen
var _people := {}
var _built := ""
var _fit := ""
var _far := 8.0
var _shift := Vector2.ZERO
var _rise := 0.0
var _from := Vector2.INF  # where you came in
var _walked := false
var _look := Vector4.INF  # where the camera looks, x and z; from how far; how far the picture is moved up
var _face := Node2D.new()
var _edges := ColorRect.new()
var _pen := Pen.new()
var _font: Font
var _rigs := {}


func _init() -> void:
	add_child(light)
	light.across = 18
	camera.near = NEAR
	camera.far = 80
	camera.cull_mask = Paint.MAIN
	add_child(camera)
	add_child(_solid)
	add_child(_grid)
	_font = Overlay._write("res://ui/fonts/nunito-sans-700.woff2")
	var over := CanvasLayer.new()
	over.layer = 0
	add_child(over)
	over.add_child(_face)
	_face.draw.connect(_draw_face)
	var m := ShaderMaterial.new()
	m.shader = Paint.file("res://scenes/rooms/edges.gdshader")
	_edges.material = m
	_edges.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_edges.set_anchors_preset(Control.PRESET_FULL_RECT)
	over.add_child(_edges)
	Paint.night = true
	var flame := QuadMesh.new()
	_flames.transform_format = MultiMesh.TRANSFORM_3D
	_flames.mesh = flame
	_flames.custom_aabb = AABB(Vector3.ONE * -50, Vector3.ONE * 100)
	var fires := MultiMeshInstance3D.new()
	fires.multimesh = _flames
	fires.material_override = Paint.make({picture = BattleProps._flame(), plain = true, add = true, both = true, order = 4})
	fires.layers = Paint.MAIN
	add_child(fires)
	_chosen = _ring(0.92, 1, 40)
	Paint.night = false


## Shows a room and everyone in it: k (which building), room.props (the furniture), men, you, sel, tap, build, bsel.
## rigs: the sizes of the models champions have of their own (Models.rigs()).
func show_room(inside: Dictionary, rigs: Dictionary) -> void:
	room = inside
	_rigs = rigs
	for f: Dictionary in _people.values():
		(f.figure as Node).free()
	_people.clear()
	_built = ""
	_look = Vector4.INF
	_from = Vector2.INF
	_walked = false
	Light.tell(&"haze", Vector4(1000, 1, 0, 0))


func _ring(inner: float, outer: float, sides: int) -> MeshInstance3D:
	var s := SurfaceTool.new()
	s.begin(Mesh.PRIMITIVE_TRIANGLE_STRIP)
	for i in sides + 1:
		var v := Vector3(cos(TAU * i / sides), 0, sin(TAU * i / sides))
		s.set_normal(Vector3.UP)
		s.add_vertex(v * inner)
		s.set_normal(Vector3.UP)
		s.add_vertex(v * outer)
	var m := MeshInstance3D.new()
	m.mesh = s.commit()
	m.material_override = Paint.make({plain = true, through = true, both = true, order = 3})
	m.layers = Paint.MAIN
	add_child(m)
	return m


static func _ink(m: MeshInstance3D, hue: Color, alpha: float) -> void:
	var l := Paint.light(hue)
	(m.material_override as ShaderMaterial).set_shader_parameter("tint", Vector4(l.x, l.y, l.z, alpha))


# ---------- the room ----------
# Which furniture stands where: when this changes, it is put in anew.
func _sign() -> String:
	var out: String = room.k
	for q: Dictionary in room.room.props:
		out += "|%s%d,%d" % [q.n, q.x, q.y]
	return out


func _furnish() -> void:
	for old in _solid.get_children() + _grid.get_children():
		old.free()
	_boxes.clear()
	_fires.clear()
	_lamps.clear()
	_outlines.clear()
	_orb = null
	_rune = null
	Paint.night = true
	var all := Furniture.new()
	var hues: Dictionary = Furniture.data().shells[room.k]
	for what: String in ["floor", "wall", "sill", "wood"]:
		for p: Array in Furniture.parts(what):
			all.add(p, Transform3D.IDENTITY, hues.get(what))
	var glass: Array = Furniture.parts("glass")[0]
	_glass = Paint.make({glow = Vector3.ONE, tint = Vector4(0, 0, 0, 1)})
	_alone(glass, _glass, Transform3D.IDENTITY)
	for q: Dictionary in room.room.props:
		_put(all, q)
	all.done(_solid)
	_flames.instance_count = _fires.size()
	_lines()
	Paint.night = false


func _alone(part: Array, paint: Material, at: Transform3D) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = part[0]
	m.material_override = paint
	m.transform = at * (part[1] as Transform3D)
	m.layers = Paint.MAIN
	_solid.add_child(m)
	return m


func _put(all: Furniture, q: Dictionary) -> void:
	var at := Vector3(q.x + q.w / 2.0, 0, q.y + q.h / 2.0) * Fray.S
	var place := Transform3D(Basis.IDENTITY, at)
	var made := Furniture.piece(q)
	var box := AABB()
	if made.is_empty():
		# A piece this version was not made with: a plain block in its colour.
		var c := Paint.light(Color(q.c) if q.get("c") else Color.hex(0x8a6648ff))
		var s := Shapes.new()
		s.add(Shapes.box(q.w * Fray.S * 0.9, 0.45, q.h * Fray.S * 0.9), Color(c.x, c.y, c.z), Transform3D(Basis.IDENTITY, Vector3(0, 0.225, 0)))
		_alone([s.mesh(), Transform3D.IDENTITY], Paint.make({corners = true}), place)
		box = s.mesh().get_aabb()
	else:
		for p: Array in Furniture.parts(made.id):
			all.add(p, place)
			box = _join(box, p)
		for p: Array in Furniture.parts(made.id + "-orb"):
			var o: Array = p[5].paint.color
			_orb = Paint.make({glow = Vector3.ONE, through = true, open = true, tint = Vector4(o[0], o[1], o[2], p[5].paint.opacity)})
			_alone(p, _orb, place)
			box = _join(box, p)
		for p: Array in Furniture.parts(made.id + "-rune"):
			_rune = _alone(p, Paint.make({glow = Vector3.ONE, through = true, open = true, tint = Vector4(0, 0, 0, p[5].paint.opacity)}), place)
			box = _join(box, p)
		for f: Array in made.flames:
			_fires.append([at + Vector3(f[0], f[1], f[2]), f[3]])
		for l: Array in made.lights:
			if _lamps.size() < LAMPS:
				_lamps.append([at + Vector3(l[0], l[1], l[2]), Vector3(l[3], l[4], l[5]) * l[6], l[7]])
	_boxes.append([place * box, q])


static func _join(box: AABB, part: Array) -> AABB:
	var more: AABB = (part[1] as Transform3D) * (part[0] as Mesh).get_aabb()
	return box.merge(more) if box.size else more


# For building: the squares furniture stands on, the patch before the door that stays clear, and an outline round
# each piece the player has placed.
func _lines() -> void:
	var s := Fray.S
	var net := PackedVector3Array()
	var x := 0.0
	while x <= WIDE:
		net.append_array([Vector3(x * s, 0.02, WALL * s), Vector3(x * s, 0.02, (DEEP - 40) * s)])
		x += TILE
	var z := WALL
	while z <= DEEP - 40:
		net.append_array([Vector3(0, 0.02, z * s), Vector3(WIDE * s, 0.02, z * s)])
		z += TILE
	_strokes(net, Color.WHITE, 0.35)
	var patch := PlaneMesh.new()
	patch.size = Vector2(80, 40) * s
	var red := Paint.light(Color.hex(0xc83c28ff))
	var keep := MeshInstance3D.new()
	keep.mesh = patch
	keep.material_override = Paint.make({plain = true, through = true, tint = Vector4(red.x, red.y, red.z, 0.3)})
	keep.layers = Paint.MAIN
	keep.position = Vector3(WIDE / 2 * s, 0.022, (DEEP - 60) * s)
	_grid.add_child(keep)
	for q: Dictionary in room.room.props:
		if not q.get("decor"):
			continue
		var a := Vector2(q.x, q.y) * s + Vector2.ONE * 0.03
		var b := Vector2(q.x + q.w, q.y + q.h) * s - Vector2.ONE * 0.03
		var round_it := [Vector3(a.x, 0.03, a.y), Vector3(b.x, 0.03, a.y), Vector3(b.x, 0.03, b.y), Vector3(a.x, 0.03, b.y), Vector3(a.x, 0.03, a.y)]
		var dashes := PackedVector3Array()
		var gone := 0.0
		for i in 4:
			var from: Vector3 = round_it[i]
			var long := from.distance_to(round_it[i + 1])
			var way := from.direction_to(round_it[i + 1])
			var t := -fposmod(gone, 0.2)
			while t < long:
				if t + 0.12 > 0:
					dashes.append_array([from + way * maxf(0, t), from + way * minf(long, t + 0.12)])
				t += 0.2
			gone += long
		_outlines.append([_strokes(dashes, Color.WHITE, 1), q.decor])


func _strokes(spots: PackedVector3Array, hue: Color, alpha: float) -> MeshInstance3D:
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = spots
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_LINES, a)
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.material_override = Paint.make({plain = true, through = true})
	m.layers = Paint.MAIN
	_grid.add_child(m)
	_ink(m, hue, alpha)
	return m


# ---------- every picture ----------
## Draws the room as it stands, dt seconds after the last time.
func step(dt: float) -> void:
	time += dt
	Quality.drawn("room")
	var now := _sign()
	if now != _built:
		_built = now
		_furnish()
	_follow(dt)
	_shine()
	_grid.visible = Fray.yes(room.get("build"))
	if _grid.visible:
		for o in _outlines:
			_ink(o[0], Color.WHITE if is_same(o[1], room.get("bsel")) else Color(1, 0.827, 0.302), 1)
	for m: Dictionary in room.men:
		_person(m, dt)
	for id: int in _people.keys():
		if not _people[id].seen:
			(_people[id].figure as Node).queue_free()
			_people.erase(id)
		else:
			_people[id].seen = false
	var sel: Variant = room.get("sel")
	var q: Variant = sel.get("q") if sel else null
	_chosen.visible = q != null and not _grid.visible
	if _chosen.visible:
		_chosen.position = Vector3(q.x + q.w / 2, 0, q.y + q.h / 2) * Fray.S + Vector3(0, 0.03, 0)
		_chosen.scale = Vector3(q.w * Fray.S / 1.6 + 0.2, 1, q.h * Fray.S / 1.6 + 0.2)
		_ink(_chosen, Color(1, 0.827, 0.302), 0.6 + sin(time * 5) * 0.3 if Fray.moves else 0.75)
	_edges.material.set_shader_parameter("size", get_viewport().get_visible_rect().size)
	_face.queue_redraw()


# Fires flicker, the orb and the rune circle pulse, the windows follow the time of day.
func _shine() -> void:
	var t := time
	var night: float = {night = 1.0, dusk = 0.5, dawn = 0.5}.get(hour, 0.0)
	var eye := camera.global_basis
	for i in _fires.size():
		var s: float = _fires[i][1]
		var k := 1 + sin(t * 13 + i * 2.3) * 0.08 + sin(t * 7.1 + i) * 0.06
		_flames.set_instance_transform(i, Transform3D(eye * Basis.from_scale(Vector3(s * 0.66 * k, s * k, 1)), _fires[i][0] + Vector3(0, (k - 1) * s * 0.3, 0)))
	var middle := Vector3(WIDE / 2, 0, DEEP / 2) * Fray.S
	light.sky(Color.hex(0x15110eff), Paint.light(Color.hex(0xfff0d8ff), 1.5 - night * 0.6), Paint.light(Color.hex(0x4a3a2cff), 1.5 - night * 0.6), Paint.light(Color.hex(0x8a9ad0ff if night > 0.7 else 0xffe8c8ff), 1.5 - night * 0.9))
	light.spot(middle + Vector3(0, 7, 0), middle, Vector3.ZERO, 0.6, 0.5, 1)
	light.sun(middle, Vector3(2, 9, 14) - middle)
	for i in _lamps.size():
		light.lamp(i, _lamps[i][0], _lamps[i][2], _lamps[i][1] * (0.85 + sin(t * 9 + i * 1.7) * 0.1 + sin(t * 23 + i) * 0.05), 1.6)
	if _lamps.is_empty():
		light.lamp(0, Vector3.ZERO, 0.1, Vector3.ZERO, 1.6)
	light.burning(maxi(1, _lamps.size()), true)
	_glass.set_shader_parameter("glow", Paint.light(Color.hex(0x2a3a6aff if night > 0.7 else (0xffa860ff if night else 0xffe2a8ff)), 0.8))
	if _orb:
		_orb.set_shader_parameter("glow", Paint.light(Color.hex(0x4a70ffff), 0.7 + sin(t * 2) * 0.3))
	if _rune:
		_rune.basis = Basis(Vector3.UP, t * 0.3)
		var hue: Array = Furniture.data().notes.pieces.values().filter(func(n: Dictionary) -> bool: return n.paint.transparent and n.paint.color[0] == 0)[0].paint.glow
		_rune.material_override.set_shader_parameter("glow", Vector3(hue[0], hue[1], hue[2]) * (0.7 + sin(t * 1.5) * 0.3))


# From how far off the camera sees the whole room in what the bars leave free, and how far the picture is moved up
# so that the room is in the middle of that: for furnishing.
func _fit_in(size: Vector2) -> void:
	var key := str([size, top, below, right])
	if key == _fit:
		return
	_fit = key
	var free := size.y - top - below
	var ends := Rect2()
	_far = 8
	for i in 61:
		ends = _ends(Lens.half(size), size.x / size.y)
		if ends.size.x / 2 * size.x <= (size.x - right) * 0.96 and ends.size.y / 2 * size.y <= free * 0.98:
			break
		if i < 60:
			_far *= 1.04
	_rise = (1 - ends.get_center().y) / 2 * size.y - (top + free / 2)


# The room's outline on the screen, from -1 to 1, seen from _far off.
func _ends(half: float, wide: float) -> Rect2:
	var middle := Vector3(WIDE / 2, 0, (DEEP + 40) / 2) * Fray.S
	var way := Vector3(0, sin(Lens.EYE), cos(Lens.EYE))
	var up := Vector3(0, cos(Lens.EYE), -sin(Lens.EYE))
	var out := Rect2()
	var w := WIDE * Fray.S
	var front := DEEP * Fray.S + 0.3
	for p: Vector3 in [Vector3(0, 0, BACK), Vector3(w, 0, BACK), Vector3(0, HIGH, BACK), Vector3(w, HIGH, BACK), Vector3(0, 0, front), Vector3(w, 0, front)]:
		var v := p - middle
		var deep := _far - v.dot(way)
		var at := Vector2(v.x / wide, v.dot(up)) / (deep * half)
		out = out.expand(at) if out.has_area() or out.position else Rect2(at, Vector2.ZERO)
	return out


# The game's own camera, on you as you walk about, in the middle of what the bars leave free; the whole room while
# furnishing, and as you come in, until you take a step: on a low screen little but the floor by the door would show.
func _follow(dt: float) -> void:
	var size := get_viewport().get_visible_rect().size
	_fit_in(size)
	var half := Lens.half(size)
	var wide := WIDE * Fray.S
	var goal := Vector4(wide / 2, (DEEP + 40) / 2 * Fray.S, _far, _rise)
	var you: Variant = room.get("you")
	if _from == Vector2.INF:
		_from = Vector2(you.x, you.y) if you else Vector2.ZERO
	var stood: bool = not _walked and you != null and _from.distance_to(Vector2(you.x, you.y)) < 6
	_walked = _walked or not stood
	if not stood and not Fray.yes(room.get("build")):
		var at := Vector2(you.x, you.y) * Fray.S if you else Vector2(WIDE, DEEP) / 2 * Fray.S
		# (Not so far to a side or to the front that much of what lies outside the room shows.)
		var side := maxf(0, wide / 2 + 0.6 - Lens.SPAN / 2 * (size.x - right) / minf(size.x, size.y))
		var south := maxf(BACK + 1.5, DEEP * Fray.S + 0.6 - Lens.south(half))
		goal = Vector4(
			clampf(at.x, wide / 2 - side, wide / 2 + side), clampf(at.y - Lens.north(), BACK + 1.5, south), Lens.FAR, (below - top) / 2
		)
	_look = goal if _look == Vector4.INF else _look + (goal - _look) * minf(1, dt * 4)
	var at := Vector3(_look.x, 0, _look.y)
	camera.look_at_from_position(at + Vector3(0, sin(Lens.EYE), cos(Lens.EYE)) * _look.z, at)
	# (Its picture is cut out of a larger one: a frustum whose middle is off to a side.)
	_shift = Vector2(right / 2, _look.w)
	var high := 2 * NEAR * half
	camera.set_frustum(high, Vector2(_shift.x, -_shift.y) * high / size.y, NEAR, 80)


# ---------- people ----------
func _person(m: Dictionary, dt: float) -> void:
	var id := Fray.id(m)
	var c: Variant = m.get("c")
	var wears := Dress.key(c) if c else ""
	if _people.has(id) and _people[id].wears != wears:  # (they have put on something else)
		_people[id].figure.queue_free()
		_people.erase(id)
	if not _people.has(id):
		var f := Figure.new()
		add_child(f)
		Paint.night = true
		f.setup(c if c else {name = "Visitor", role = "tank"}, _rigs)
		var circle := _ring(0.26, 0.33, 24)
		Paint.night = false
		circle.reparent(f)
		circle.position = Vector3(0, 0.02, 0)
		_people[id] = {figure = f, at = Vector2(m.x, m.y), yaw = 0.0, ring = circle, seen = true, wears = wears}
	var had: Dictionary = _people[id]
	var f: Figure = had.figure
	had.seen = true
	var at := Vector2(m.x, m.y)
	var gone: Vector2 = at - had.at
	had.at = at
	var sel: Variant = room.get("sel")
	var other: Variant = sel.get("m") if sel else null
	var you: Variant = room.get("you")
	var chosen := other != null and is_same(other, m)
	var mine := Fray.yes(m.get("mine"))
	if gone.length() > 0.01:
		had.yaw = atan2(gone.x, gone.y)
	elif chosen and you:
		had.yaw = atan2(you.x - m.x, you.y - m.y)
	elif mine and other:
		had.yaw = atan2(other.x - m.x, other.y - m.y)
	f.face(had.yaw, dt)
	f.position = Vector3(m.x, 0, m.y) * Fray.S
	var moves := Fray.yes(m.get("mv"))
	f.pace(("run" if mine else "walk") if moves else "idle")
	f.move(dt if Fray.moves else 0.0, _pose(m, mine) if Fray.moves and not moves else "", Fray.num(room, "t"))
	var hue := Color("c9bda8")
	if mine:
		hue = Color("ffd34d")
	elif chosen:
		hue = Color.WHITE
	elif c:
		hue = Color.hex(Figure.ROLES[c.role] << 8 | 255)
	_ink(had.ring, hue, 0.95 if mine or chosen else 0.45)


# What they are busy with.
static func _pose(m: Dictionary, mine: bool) -> String:
	if m.get("pose"):
		return m.pose
	var here := String(m.get("atFurniture", "")).to_lower()
	if here and not mine:
		match m.get("r"):
			"rest":
				if here.contains("cot") or here.contains("bed") or here.contains("couch"):
					return "Sleep"
				return "Eat" if here.contains("table") else "Sit"
			"job", "cook":
				return "Work"
	return "Talk" if m.get("say") else ""


# ---------- over the picture ----------
## Where a spot of the room, h up, is on the screen.
func screen(x: float, h: float, y: float) -> Vector2:
	return camera.unproject_position(Vector3(x * Fray.S, h, y * Fray.S))


static func _usable(q: Dictionary) -> bool:
	for k: String in ["say", "act", "rest", "job", "cook", "decor"]:
		if Fray.yes(q.get(k)):
			return true
	return false


func _sign_at(x: Pen, sign: Variant, at: Vector2, px: float) -> void:
	var pic := Furniture.icon(sign)
	if pic:
		var s := px * 48 / 36
		x.picture(pic, at.x - s / 2, at.y - s / 2, s, s)


func _draw_face() -> void:
	if room.is_empty():
		return
	var x := _pen
	x.paint_on(_face)
	var sel: Variant = room.get("sel")
	for q: Dictionary in room.room.props:
		if not _usable(q):
			continue
		var on: bool = sel != null and is_same(sel.get("q"), q)
		x.alpha = 1.0 if on else 0.7
		_sign_at(x, q.e if q.get("e") else q.get("icon"), screen(q.x + q.w / 2, 0.95, q.y + q.h / 2), 20 if on else 13)
	x.alpha = 1
	shown.clear()
	for m: Dictionary in room.men:
		var head := screen(m.x, 1.2, m.y)
		# (Names at a busy table stand over one another.)
		var label := head.y - 6
		while shown.any(func(o: Dictionary) -> bool: return absf(o.head.x - head.x) < 54 and absf(o.label - label) < 14):
			label -= 14
		shown.append({m = m, head = head, foot = screen(m.x, 0, m.y), label = label})
		x.words(m.c.name if m.get("c") else "You", head.x, label, _font, 11, Color("ffd34d") if Fray.yes(m.get("mine")) else Color.WHITE, 3, Color(0, 0, 0, 0.65))
		if m.get("say"):
			_sign_at(x, m.say.s, head + Vector2(18, -20), 18)
	if near:
		NearMark.draw(x, near, screen, _font, time)
	var tap: Variant = room.get("tap")
	if tap and tap.t > 0:
		var c := screen(tap.x, 0, tap.y)
		var r: float = maxf(6, c.distance_to(screen(tap.x + 0.4 / Fray.S, 0, tap.y))) * (1.1 - tap.t)
		x.line = Color(1, 0.827, 0.302, minf(1, tap.t * 2))
		x.wide = 2
		x.begin()
		x.oval(c.x, c.y, r, r * 0.6)
		x.stroke()
	x.flush()


## The spot of the room under a finger: a person, else a piece of furniture, else the floor. Nothing: Vector2.INF.
func pick(finger: Vector2) -> Vector2:
	var build := Fray.yes(room.get("build"))
	if not build:
		var best := {}
		var how := 24.0
		for s in shown:
			var d := Geometry2D.get_closest_point_to_segment(finger, s.foot, s.head).distance_to(finger)
			if d < how and not is_same(s.m, room.get("you")):
				best = s.m
				how = d
		if best:
			return Vector2(best.x, best.y)
	# (The camera's picture is moved aside (_shift), which Godot's rays know nothing of: the finger moves as far.)
	var from := camera.project_ray_origin(finger + _shift)
	var way := camera.project_ray_normal(finger + _shift)
	var found := Vector2.INF
	var close := INF
	for b in _boxes:
		var q: Dictionary = b[1]
		if (build and (not q.get("decor") or room.get("pick"))) or not _usable(q):
			continue
		var hit: Variant = (b[0] as AABB).intersects_ray(from, way)
		if hit != null and from.distance_to(hit) < close:
			close = from.distance_to(hit)
			found = Vector2(q.x + q.w / 2, q.y + q.h / 2)
	if found != Vector2.INF:
		return found
	var floor_at: Variant = Plane(Vector3.UP, 0).intersects_ray(from, way)
	return Vector2(floor_at.x, floor_at.z) / Fray.S if floor_at != null else Vector2.INF
