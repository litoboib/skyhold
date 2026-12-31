## Grass, stones and other things on the ground of a place in the open, as its table says (zones.gd). Only to be seen:
## nobody is stopped by them, so what looks solid stands only where nobody can walk. Each kind is one crowd, drawn in one
## go; the place is cut into squares, and those in view are handed over.
class_name Scenery
extends Node3D

const SIDE := 120.0  ## a square's side, in the level's lengths
const MOVED := 0.4  ## the camera must move so far (in metres) before it is asked again which squares are in view
const FEW := 0.4  ## the share of them on Low
const SEAT := 50.0  # so far round a goblin's place no puddle begins: half a square of the road's table
const CELL := 75.0  ## how finely what stands in the way is looked up
const MEN := 1.3 / 1.8  ## how tall people stand in a battle, beside those the models were made for
const EDGE := 20.0  ## so near a side of the place a champion's middle may come (rules/battle/delvewalk.gd), and
const BODY := 10.0  ## so far they reach round it
const DOT := 16.0  ## so much ground to each dot of the picture of a meadow
const FEET := 16  ## so many who stand near bow the grass (tuft.gdshader)

const Walk := preload("res://rules/battle/delvewalk.gd")

const FLAT := 0.017  ## so high, in metres, may anything reach that lies where people walk (floor_marks.gd lies at 0.02)
## Round the blades in the picture of a clump: what is empty costs as much to draw as what is not.
const OUTLINE: Array[Vector2] = [Vector2(0.367, 1), Vector2(0.684, 1), Vector2(1.015, 0.497), Vector2(0.314, 0.107), Vector2(0.226, 0.473)]

var off := false  ## the trial's speed test leaves them out (grass and stones)
var things_off := false:  ## the same for the larger things
	set(on):
		things_off = on
		if _battle.goblins:
			_battle.goblins.bare = on
			_battle.goblins.look_again()
## What stands there of the table's `things`, for the checks: {kind, at, stands}: its middle on the map, and where its
## model stands.
var things: Array[Dictionary] = []
var planks: Array[Dictionary] = []  ## the boards over puddles: {at, stands}
var closed: Closed  ## what stands on closed ground, where the map says what is closed
var light: Dictionary  ## how the place is lit, if in a way of its own
## What was worked out for the last places, by all it goes by: it always comes out the same, and takes a phone a good part of
## a second. Numbers only: no models, nor their pictures.
static var _kept := {}
const PLACES := 3
static var _meadow := {}
var _battle: BattleView
var _m: Dictionary
var _zone: Dictionary
var _pools: Array[Vector4]
var _segments: Array[PackedVector2Array] = []
var _boxes: Array[Dictionary] = []
var _rocks: Array[Vector2] = []
var _roll: Callable
var _in_way := {}  # by [column, row] of CELL: what may not be grown over there, [kind, thing]
var _crowds: Array[Lot] = []
var _green := {}  # where the stones and the grass of this place stand, once that is worked out: by kind, and `rocks`
var _tuft: ShaderMaterial
var _looked := Vector3.INF
var _size := Vector2.ZERO


func _init(of: BattleView, zone: Dictionary) -> void:
	_battle = of
	_m = Fray.R.map
	_zone = zone
	light = zone.get("light", {})
	_pools = pools(_m, zone)
	var dice := RandomNumberGenerator.new()
	dice.seed = 8123  # (always the same place)
	_roll = dice.randf
	for way in ways(_m):
		for i in range(1, way.size()):
			_segments.append(PackedVector2Array([_at(way[i - 1]), _at(way[i])]))
	if _m.has("blocks"):
		closed = Closed.new(self, _m, zone.closed)
		closed.build(of.goblins)
		for b: Dictionary in _m.blocks:
			if b.kind == "campfire":
				of.goblins.fires.append({x = b.x, y = b.y, p = 1.0, camp = -1})
	var homes := GoblinProps._homes(_m.houses)
	for i: int in _m.houses.size():
		var h: Dictionary = _m.houses[i]
		_boxes.append({kind = homes[i].kind, at = _at(h), half = Vector2(h.w, h.h) / 2, rot = h.rot, far = Vector2(h.w, h.h).length() / 2})
	_note()
	var key := str("green ", [zone, _m.w, _m.h, _in_way, _boxes, _segments, _pools, Fray.list(_m, "patches"), closed.edges if closed else []].hash())
	_green = kept(key, func() -> Dictionary: return {})
	_stones()
	_grass()
	for crowd in _crowds:
		crowd.prepare()  # (now: a battle that is closed before its first picture must not leave bare ground behind for the next)
	_green.rocks = _rocks
	_green.done = true
	_planks()
	things = _things()
	_in_way.clear()
	renew_quality()
	add_to_group("quality")


static func _at(o: Dictionary) -> Vector2:
	return Vector2(o.x, o.y)


## The roads of a map: the main one, another off it if there is one (else none), and after them a footpath if there is one.
## That to the goblin town goes on past its ends.
static func ways(m: Dictionary) -> Array[Array]:
	var out: Array[Array] = [m.road, []]
	if m.has("blocks"):
		out[0] = [{x = m.entrance.x, y = m.h + 400.0}] + m.road + [{x = m.exit.x, y = -400.0}]
		out[1] = m.eastRoad
	if m.get("sideRoad"):  # (a footpath off the road: the ground paints it narrow and without stones)
		out.append(m.sideRoad)
	return out


## Where the grass of a place with a `meadow` stands thick (red: 0 to 1), and how near closed ground is (green), over the
## place and the land round it. The ground is painted by it (ground.gdshader) and the clumps stand by it.
static func meadow(m: Dictionary, zone: Dictionary) -> ImageTexture:
	if not zone.has("meadow"):
		return null
	var key := str(zone.meadow, m.blocks)
	if _meadow.get("key") != key:
		_meadow = {key = key, image = kept("meadow " + key, func() -> Image: return _grown(m, zone))}
		_meadow.picture = ImageTexture.create_from_image(_meadow.image)
	return _meadow.picture


## What `make` gives, or gave the last time for the same key.
static func kept(key: String, make: Callable) -> Variant:
	var had: Variant = _kept.get(key)
	_kept.erase(key)
	while _kept.size() >= PLACES * 3:
		_kept.erase(_kept.keys()[0])  # (the longest unused)
	_kept[key] = had if had != null else make.call()
	return _kept[key]


static func _grown(m: Dictionary, zone: Dictionary) -> Image:
	var outer: float = zone.ground.outer
	var size := Vector2i(roundi((m.w + 2 * outer) / DOT), roundi((m.h + 2 * outer) / DOT))
	# (The closed squares in a small picture; made larger, its edges are soft.)
	var small := Image.create_empty(ceili(size.x / 3.0), ceili(size.y / 3.0), false, Image.FORMAT_L8)
	for x in small.get_width():
		for y in small.get_height():
			var p := Vector2(x + 0.5, y + 0.5) * 3 * DOT - Vector2.ONE * outer
			var shut_: bool = p.x < 0 or p.y < 0 or p.x > m.w or p.y > m.h
			for b: Dictionary in m.blocks:
				shut_ = shut_ or absf(p.x - b.x) < b.w / 2 and absf(p.y - b.y) < b.h / 2
			small.set_pixel(x, y, Color.WHITE if shut_ else Color.BLACK)
	small.resize(size.x, size.y, Image.INTERPOLATE_CUBIC)
	var n := FastNoiseLite.new()
	n.seed = 77
	n.frequency = DOT / float(zone.meadow.large)
	n.fractal_octaves = 3
	var out := Image.create_empty(size.x, size.y, false, Image.FORMAT_RG8)
	for x in size.x:
		for y in size.y:
			var near := small.get_pixel(x, y).r
			var v := n.get_noise_2d(x, y * 1.25) + near * 0.16 - float(zone.meadow.bare)
			out.set_pixel(x, y, Color(smoothstep(0.0, 0.2, v), near, 0))
	return out


# The clumps of a meadow: close together in the middle of a patch, fewer and lower at its edge, none between.
func _patches(crowd: Lot, how: Dictionary, colors: Array) -> void:
	meadow(_m, _zone)
	var pic: Image = _meadow.image
	var outer: float = _zone.ground.outer
	for i: int in how.many:
		var p := Vector2(_roll.call() * _m.w, _roll.call() * _m.h)
		var thick := pic.get_pixelv(Vector2i((p + Vector2.ONE * outer) / DOT)).r
		if _roll.call() > thick * thick or not _free(p, _zone.grass.clear):
			continue
		var tone: float = 0.5 + 0.5 * sin(p.x / 130.0 + sin(p.y / 90.0) * 2)
		_clump(crowd, p, lerpf(how.size[0], how.size[1], thick), colors[int((tone * 0.6 + _roll.call() * 0.4) * 0.999 * colors.size())])


func _clump(crowd: Lot, p: Vector2, size: float, hue: Color) -> void:
	size *= 0.75 + _roll.call() * 0.5
	var wide := size * (1.15 if _roll.call() < 0.5 else -1.15)  # (or its mirror image)
	var turn := Basis(Vector3.UP, _roll.call() - 0.5) * Basis.from_scale(Vector3(wide, size, size * 1.15))
	crowd.add(Transform3D(turn, Vector3(p.x * Fray.S, 0, p.y * Fray.S)), hue)


## Where the puddles lie: [x, y, how large, a number of its own]. In the road and round the plazas, where feet and carts
## have worn hollows; but not where goblins of the road's table stand or turn round.
static func pools(m: Dictionary, zone: Dictionary) -> Array[Vector4]:
	var out: Array[Vector4] = []
	var roll := Fray.dice(5501)
	var taken: Array[Vector2] = []
	for k: Dictionary in m.camps:
		for seat: Dictionary in Fray.list(k, "seats"):
			taken.append(_at(seat))
			if seat.get("patrol"):
				taken.append(_at(seat.patrol))
	for i in 200:
		if out.size() >= zone.ground.puddles:
			break
		var a: Vector2
		var side: float = roll.call() - 0.5
		if i % 3:
			var n := 1 + int(roll.call() * (m.road.size() - 1))
			var from := _at(m.road[n - 1])
			var to := _at(m.road[n])
			a = from.lerp(to, roll.call()) + (to - from).normalized().orthogonal() * (side * 2 * zone.ground.wide * 1.3)
		else:
			a = _at(m.camps[int(roll.call() * m.camps.size())]) + Vector2.from_angle(side * TAU) * (zone.ground.plaza * (0.6 + roll.call() * 0.6))
		var r: float = 13 + roll.call() * 17
		if a.y < 60 or a.y > m.h - 60 or out.any(func(p: Vector4) -> bool: return Vector2(p.x, p.y).distance_to(a) < 150):
			continue
		if m.houses.any(func(h: Dictionary) -> bool: return _at(h).distance_to(a) < Vector2(h.w, h.h).length() / 2 + r):
			continue
		var own: float = roll.call() * 50
		if taken.any(func(s: Vector2) -> bool: return s.distance_to(a) < SEAT + r):
			continue
		out.append(Vector4(a.x, a.y, r, own))
	return out


# Notes where each thing lies that grass and stones may keep clear of. (far: more than any table asks for.)
func _note() -> void:
	const far := 30.0
	for b in _boxes:
		_lies("houses", b, b.at, Vector2.ONE * (b.far + far))
	for o: Dictionary in Fray.list(_m, "solid"):
		_lies("solid", o, _at(o), Vector2(o.w, o.h) / 2 + Vector2.ONE * far)
	for c: Dictionary in _m.camps:
		_lies("camps", c, _at(c), Vector2.ONE * (_zone.ground.plaza + far))
	for s in _segments:
		_lies("road", s, (s[0] + s[1]) / 2, (s[0] - s[1]).abs() / 2 + Vector2.ONE * (_zone.ground.wide + far))
	for w in _pools:
		_lies("puddles", w, Vector2(w.x, w.y), Vector2.ONE * w.z)
	for f: Dictionary in _battle.goblins.fires if _battle.goblins else Fray.list(_m, "fires"):
		_lies("fires", f, _at(f), Vector2.ONE * far)
	for c: Dictionary in Fray.list(_m, "chests"):
		_lies("chests", c, _at(c), Vector2.ONE * far)


func _lies(kind: String, what: Variant, at: Vector2, half: Vector2) -> void:
	var from := ((at - half) / CELL).floor()
	var to := ((at + half) / CELL).floor()
	for x in range(int(from.x), int(to.x) + 1):
		for y in range(int(from.y), int(to.y) + 1):
			(_in_way.get_or_add(Vector2i(x, y), []) as Array).append([kind, what])


# Whether a clump or a stone may stand at p. clear: how far to keep from what.
func _free(p: Vector2, clear: Dictionary) -> bool:
	if p.y < 0 or p.y > _m.h or p.x < -40 or p.x > _m.w + 40:
		return false
	for n: Array in _in_way.get(Vector2i((p / CELL).floor()), []):
		var o: Variant = n[1]
		var keep: float = clear[n[0]]
		match n[0]:
			"houses":
				var q := (p - (o.at as Vector2)).rotated(-o.rot).abs() - (o.half as Vector2)
				if maxf(q.x, q.y) < keep:
					return false
			"solid":
				if absf(p.x - o.x) < o.w / 2 + keep and absf(p.y - o.y) < o.h / 2 + keep:
					return false
			"road":
				if p.distance_to(Geometry2D.get_closest_point_to_segment(p, o[0], o[1])) < keep:
					return false
			"puddles":
				if ((p - Vector2(o.x, o.y)) / Vector2(1, 0.62)).length() < o.z * keep:
					return false
			_:
				if Vector2(p.x - o.x, p.y - o.y).length() < keep:
					return false
	return true


func _stones() -> void:
	var how: Dictionary = _zone.stones
	var part: Array = Models.parts(how.large.model)[0]
	var hue := Shapes.hue(Color(how.large.color).to_rgba32() >> 8)
	var paint := Paint.make({picture = part[2], fogged = true, open = true, tint = Vector4(hue.r, hue.g, hue.b, 1)})
	var large := Lot.new(self, part[0], paint)
	var clear: Dictionary = how.clear.merged({road = 45.0, camps = 104.0}, true)
	var pebble := Shapes.new()
	pebble.flat = true
	pebble.add(Shapes.ball(1, 5, 3), Color.WHITE)
	var small := Lot.new(self, pebble.mesh(), Paint.make({corners = true, fogged = true, open = true}))
	_crowds.append_array([large, small])
	large.keep(_green, "large")
	small.keep(_green, "small")
	if _green.get("done"):
		_rocks = _green.rocks
		return
	for i in how.large.many * 4:
		if _rocks.size() >= how.large.many:
			break
		var p: Vector2
		if i % 3:
			if closed:
				var e: Array = closed.edges[int(_roll.call() * closed.edges.size())]
				p = (e[0] as Vector2).lerp(e[1], _roll.call()) - e[2] * (4 + _roll.call() * 14)
			else:
				var b := _boxes[int(_roll.call() * _boxes.size())]
				var line := _round(b.half, _roll.call(), 8 + _roll.call() * 8)
				p = b.at + (line as Vector2).rotated(b.rot)
		else:
			p = Vector2(-18 + _roll.call() * 32, _roll.call() * _m.h)
			if _roll.call() < 0.5:
				p.x = _m.w - p.x
		if not _free(p, clear):
			continue
		_rocks.append(p)
		var size := lerpf(how.large.size[0], how.large.size[1], _roll.call())
		var turn := Basis.from_euler(Vector3(_roll.call(), _roll.call() * TAU, _roll.call())) * Basis.from_scale(Vector3.ONE * size)
		large.add(Transform3D(turn, Vector3(p.x * Fray.S, size * 0.25, p.y * Fray.S)) * (part[1] as Transform3D), Color.WHITE)
	for i in how.small.many:
		# (Most lie by the road, the rest anywhere.)
		var p := Vector2(_roll.call() * _m.w, _roll.call() * _m.h)
		if i % 5 < 3:
			var s := _segments[int(_roll.call() * _segments.size())]
			p = s[0].lerp(s[1], _roll.call()) + (s[1] - s[0]).normalized().orthogonal() * ((_roll.call() + _roll.call() - 1) * 75)
		if not _free(p, how.clear):
			continue
		var c: String = how.small.colors[int(_roll.call() * how.small.colors.size())]
		var size := lerpf(how.small.size[0], how.small.size[1], _roll.call())
		var turn := Basis(Vector3.UP, _roll.call() * TAU) * Basis.from_scale(Vector3(size * 1.3, size * 0.7, size))
		small.add(Transform3D(turn, Vector3(p.x * Fray.S, size * 0.2, p.y * Fray.S)), Color(c).srgb_to_linear())


# Rough boards laid over some of the puddles, the way the road runs there. (Sunk in, so that what is marked on the
# floor lies over them: rings, and warnings of blows.)
func _planks() -> void:
	var places: Array[Transform3D] = []
	var part: Array = Models.parts(Models.at("puddle-planks"))[0] if _zone.has("planks") else []
	var up: float = FLAT - (part[1] * (part[0] as Mesh).get_aabb()).end.y if part else 0.0
	for i: int in _zone.get("planks", []):
		var p := Vector2(_pools[i].x, _pools[i].y)
		var near := _segments[0]
		for s in _segments:
			if p.distance_to(Geometry2D.get_closest_point_to_segment(p, s[0], s[1])) < p.distance_to(Geometry2D.get_closest_point_to_segment(p, near[0], near[1])):
				near = s
		var stand := Basis(Vector3.UP, -(near[1] - near[0]).angle() + 0.12 * sin(i * 2.0))
		places.append(Transform3D(stand, Vector3(p.x * Fray.S, up, p.y * Fray.S)) * (part[1] as Transform3D))
		planks.append({at = p, stands = places[-1]})
	if places:
		_battle.goblins.more(part[0], places, Paint.make({picture = part[2], fogged = true, tint = Vector4(0.8, 0.78, 0.76, 1)}), false)


# The larger things, each kind drawn in one go with the goblins' own (goblin_props.gd).
func _things() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	var how: Dictionary = _zone.get("things", {})
	if not how or not _battle.goblins:
		return out
	var dice := RandomNumberGenerator.new()
	dice.seed = 4177
	_roll = dice.randf
	for kind: Dictionary in how.kinds:
		var part: Array = Models.parts("shared/props/%s.glb" % kind.model)[0]
		var box: AABB = part[1] * (part[0] as Mesh).get_aabb()
		var places: Array[Transform3D] = []
		for row: Dictionary in kind.rows:
			var lines := _lines(row.along)
			var left: int = row.many
			for i in left * 60:
				if left == 0:
					break
				var line: Array = lines[int(_roll.call() * lines.size())]
				var along: float = _roll.call()
				var far := lerpf(row.from, row.to, _roll.call())
				var p: Vector2 = line[1].call(along, far)
				# (A wall runs along what it stands by, or it has long fallen out of line.)
				var way: Vector2 = line[1].call(minf(along + 0.01, 1), far) - line[1].call(maxf(along - 0.01, 0), far)
				var turn: float = -way.angle() + (_roll.call() - 0.5) if kind.model == "broken-wall" else _roll.call() * TAU
				var size := MEN * lerpf(how.size[0], how.size[1], _roll.call()) * float(kind.get("high", box.size.y)) / box.size.y
				var half := Vector2(box.size.x, box.size.z) / 2 * size / Fray.S * float(kind.get("foot", 1.0))
				if p.y < _m.h * row.get("north", [0, 1])[0] or p.y > _m.h * row.get("north", [0, 1])[1]:
					continue
				if not _free(p, how.clear) or out.any(func(o: Dictionary) -> bool: return p.distance_to(o.at) < how.apart):
					continue
				if not kind.get("soft") and not shut(p, half, turn):
					continue
				left -= 1
				var stand := Basis(Vector3.UP, turn) * Basis.from_scale(Vector3.ONE * size)
				places.append(Transform3D(stand, Vector3(p.x * Fray.S, -kind.sink * MEN, p.y * Fray.S)) * (part[1] as Transform3D))
				out.append({kind = kind.model, at = p, stands = places[-1]})
		if places:
			var hue := Color(kind.get("color", "#ffffff")).srgb_to_linear() * float(kind.get("light", 1))
			var paint := {picture = part[2], fogged = true, hole = kind.get("tall", false), tint = Vector4(hue.r, hue.g, hue.b, 1)}
			_battle.goblins.more(part[0], places, Paint.make(paint), kind.get("tall", false))
	return out


## Whether all the ground under a thing of this size is closed: nobody can stand there.
func shut(at: Vector2, half: Vector2, turn: float) -> bool:
	for u: float in [-1.0, -0.5, 0.0, 0.5, 1.0]:
		for v: float in [-1.0, 0.0, 1.0]:
			var p := at + (Vector2(u, v) * half).rotated(-turn)
			var past := EDGE - BODY
			if p.x > past and p.x < _m.w - past and Walk.d_walk(p.x, p.y):
				return false
	return true


# The spot a share of the way round a box, so far out from it.
static func _round(half: Vector2, share: float, out: float) -> Vector2:
	var way := share * 4 * (half.x + half.y)
	if way < 4 * half.x:
		return Vector2(fmod(way, 2 * half.x) - half.x, (half.y + out) * (1 if way < 2 * half.x else -1))
	way -= 4 * half.x
	return Vector2((half.x + out) * (1 if way < 2 * half.y else -1), fmod(way, 2 * half.y) - half.y)


func _grass() -> void:
	var how: Dictionary = _zone.grass
	var part: Array = Models.parts(Zones.GRASS).filter(func(p: Array) -> bool: return (p[4] as String).contains("grass"))[0]
	_tuft = ShaderMaterial.new()
	_tuft.shader = Paint.file("res://scenes/scenery/tuft.gdshader")
	_tuft.set_shader_parameter("picture", part[2])
	_tuft.set_shader_parameter("dry", how.get("dry", 0.0))
	_tuft.render_priority = 1  # (over the ground, under all that is drawn on it)
	var crowd := Lot.new(self, _cut_down(part[0]), _tuft)
	_crowds.append(crowd)
	crowd.keep(_green, "grass")
	if _green.get("done"):
		return
	for row: Dictionary in how.rows:
		var colors: Array = row.get("colors", how.colors).map(func(c: String) -> Color: return Color(c).srgb_to_linear() * row.get("light", 1.0))
		for line: Array in _lines(row.along):
			# line: how long it is, and where a spot lies that is so far along it and so far off it.
			var stretch: float = _roll.call() * 100
			for i in roundi(line[0] / 40.0 * row.many):
				var along: float = _roll.call()
				var k := sqrt(_roll.call()) if row.along == "patches" else pow(_roll.call(), 1.6)
				if Fray.scatter(floorf(along * line[0] / 45.0) + stretch) < row.bare:
					continue
				var p: Vector2 = line[1].call(along, lerpf(row.from, row.to, k))
				if not _free(p, how.clear):
					continue
				_clump(crowd, p, lerpf(row.size[0], row.size[1], k), colors[int(_roll.call() * colors.size())])
	if _zone.has("meadow"):
		_patches(crowd, _zone.meadow, how.colors.map(func(c: String) -> Color: return Color(c).srgb_to_linear()))


func _lines(along: String) -> Array[Array]:
	var out: Array[Array] = []
	match along:
		"houses", "ruins":  # (ruins: the burnt houses alone, without the goblins' tents, yards and goods)
			for b in _boxes:
				if along == "ruins" and b.kind != "ruin":
					continue
				out.append([4 * (b.half.x + b.half.y), func(a: float, far: float) -> Vector2: return b.at + _round(b.half, a, far).rotated(b.rot)])
		"blocks":  # (where closed ground meets open; below 0: on the closed side)
			for e: Array in closed.edges:
				out.append([Closed.SQUARE, func(a: float, far: float) -> Vector2: return (e[0] as Vector2).lerp(e[1], a) + e[2] * far])
		"open":  # (anywhere)
			out.append([_m.w * _m.h / 60.0, func(_a: float, _far: float) -> Vector2: return Vector2(_roll.call() * _m.w, _roll.call() * _m.h)])
		"rows":  # (the stubble of a reaped field)
			for q: Dictionary in _zone.plots:
				if not q.straw:
					continue
				var n := int(q.at[2] / q.apart)
				for i in n:
					out.append([q.at[3], func(a: float, _far: float) -> Vector2:
						var y: float = a * q.at[3]
						return Vector2(q.at[0] + fposmod(i * q.apart - y * q.lean, n * q.apart), q.at[1] + y)])
		"sides":
			out.append([_m.h, func(a: float, far: float) -> Vector2: return Vector2(far, a * _m.h)])
			out.append([_m.h, func(a: float, far: float) -> Vector2: return Vector2(_m.w - far, a * _m.h)])
		"walls":  # (the town's wall at the south end, and the hall)
			out.append([_m.w, func(a: float, far: float) -> Vector2: return Vector2(a * _m.w, _m.h - 2 - far)])
			for o: Dictionary in Fray.list(_m, "solid"):
				if o.what == "hall":
					var half := Vector2(o.w, o.h) / 2
					out.append([4 * (half.x + half.y), func(a: float, far: float) -> Vector2: return _at(o) + _round(half, a, far + 5)])
		"road":
			for s in _segments:
				var side := (s[1] - s[0]).normalized().orthogonal()
				for sign_: float in [-1.0, 1.0]:
					out.append([s[0].distance_to(s[1]), func(a: float, far: float) -> Vector2: return s[0].lerp(s[1], a) + side * sign_ * (_zone.ground.wide + far)])
		"camps":
			for c: Dictionary in _m.camps:
				out.append([TAU * _zone.ground.plaza, func(a: float, far: float) -> Vector2: return _at(c) + Vector2.from_angle(a * TAU) * (_zone.ground.plaza + far)])
		"stones":
			for p in _rocks:
				out.append([22.0, func(a: float, far: float) -> Vector2: return p + Vector2.from_angle(a * TAU) * (4 + far)])
		"patches":  # (loose tufts in the open)
			for q: Dictionary in _m.patches:
				if q.d >= 0.5:
					out.append([q.r, func(a: float, far: float) -> Vector2: return _at(q) + Vector2.from_angle(a * TAU) * q.r * far * Vector2(1, 0.7)])
	return out


# The town's clump, cut down for a camera that always looks the same way: two of its cards in place of three, both turned
# to it, and of each only where the blades are.
static func _cut_down(mesh: Mesh) -> ArrayMesh:
	var a := mesh.surface_get_arrays(0)
	var spots: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
	var uvs: PackedVector2Array = a[Mesh.ARRAY_TEX_UV]
	var corner := {}  # its first card: where each corner of the picture is
	for i in 4:
		corner[Vector2i(uvs[i].round())] = spots[i]
	var out := SurfaceTool.new()
	out.begin(Mesh.PRIMITIVE_TRIANGLES)
	for turn: float in [PI - 0.5, 0.5]:
		var card: Array[Array] = []
		for uv: Vector2 in OUTLINE:
			var low: Vector3 = corner[Vector2i(0, 1)].lerp(corner[Vector2i(1, 1)], uv.x)
			var high: Vector3 = corner[Vector2i(0, 0)].lerp(corner[Vector2i(1, 0)], uv.x)
			card.append([uv, high.lerp(low, uv.y).rotated(Vector3.UP, turn)])
		for i in OUTLINE.size() - 2:
			for k: int in [0, i + 1, i + 2]:
				out.set_uv(card[k][0])
				out.add_vertex(card[k][1])
	out.index()
	return out.commit()


## The level of the pictures has changed: on Low there is less of it, and it stands still.
func renew_quality() -> void:
	for c in _crowds:
		c.share = FEW if Quality.sparse() else 1.0
	_looked = Vector3.INF
	if _battle.goblins:
		_battle.goblins.look_again()


func step() -> void:
	visible = not off
	if off:
		return
	var size := get_viewport().get_visible_rect().size
	if size != _size or _looked == Vector3.INF or _looked.distance_squared_to(_battle.look) > MOVED * MOVED:
		_size = size
		_looked = _battle.look
		for c in _crowds:
			c.step(_battle.planes)
	_tuft.set_shader_parameter("bend", _zone.grass.bend if Fray.moves and not Quality.sparse() else 0.0)
	var feet: Array[Vector4] = []
	for o: Dictionary in Fray.R.units + Fray.up:
		if o.dead or feet.size() == FEET:
			continue
		var at := Vector3(o.x, 0, o.y) * Fray.S
		if _battle.sees(at, 1.0):
			feet.append(Vector4(at.x, 0, at.z, 0.7))
	_tuft.set_shader_parameter("many", feet.size())
	feet.resize(FEET)
	_tuft.set_shader_parameter("feet", feet)


# Many of one thing, in squares.
class Lot:
	const STRIDE := 16
	var share := 1.0
	var _all := MultiMesh.new()
	var _node := MultiMeshInstance3D.new()
	var _squares := {}  # by [row, column]: what stands there
	var _ready: Array[Dictionary] = []
	var _was := PackedInt32Array([-1])

	func _init(host: Node, mesh: Mesh, paint: Material) -> void:
		_all.transform_format = MultiMesh.TRANSFORM_3D
		_all.use_colors = true
		_all.mesh = mesh
		_all.custom_aabb = AABB(Vector3.ONE * -300, Vector3.ONE * 600)
		_node.multimesh = _all
		_node.material_override = paint
		_node.layers = Paint.MAIN
		host.add_child(_node)

	# What stands in each square is written down there for the next time, or read from it.
	func keep(where: Dictionary, called: String) -> void:
		if not where.has(called):
			where[called] = _ready
		_ready = where[called]

	func add(at: Transform3D, hue: Color) -> void:
		var key := Vector2i((at.origin / (SIDE * Fray.S)).floor().x, floori(at.origin.z / (SIDE * Fray.S)))
		(_squares.get_or_add(key, []) as Array).append([at, hue])

	# In the order they are drawn: from the north, so that those in front lie over those behind.
	func prepare() -> void:
		var keys := _squares.keys()
		keys.sort_custom(func(a: Vector2i, b: Vector2i) -> bool: return a.y < b.y or a.y == b.y and a.x < b.x)
		for key: Vector2i in keys:
			var things: Array = _squares[key]
			var mid := (Vector3(key.x, 0, key.y) + Vector3(0.5, 0, 0.5)) * SIDE * Fray.S
			_ready.append({at = mid, full = _written(things), few = _written(things.slice(0, ceili(things.size() * FEW)))})
		_squares.clear()

	func _written(things: Array) -> PackedFloat32Array:
		things = things.duplicate()
		things.sort_custom(func(a: Array, b: Array) -> bool: return a[0].origin.z < b[0].origin.z)
		var out := PackedFloat32Array()
		for t: Array in things:
			var b: Basis = t[0].basis
			var o: Vector3 = t[0].origin
			var c: Color = t[1]
			out.append_array([b.x.x, b.y.x, b.z.x, o.x, b.x.y, b.y.y, b.z.y, o.y, b.x.z, b.y.z, b.z.z, o.z, c.r, c.g, c.b, 1])
		return out

	func step(planes: Array[Plane]) -> void:
		var now := PackedInt32Array([int(share * 8)])
		for i in _ready.size():
			var at: Vector3 = _ready[i].at
			var seen := true
			for p in planes:
				if p.distance_to(at) > SIDE * Fray.S * 0.71 + 0.75:
					seen = false
					break
			if seen:
				now.append(i)
		if now == _was:
			return
		_was = now
		var out := PackedFloat32Array()
		for n in range(1, now.size()):
			out.append_array(_ready[now[n]].full if share == 1.0 else _ready[now[n]].few)
		_node.visible = not out.is_empty()
		if out:
			_all.instance_count = out.size() / STRIDE
			_all.buffer = out
