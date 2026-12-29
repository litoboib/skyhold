## What stands on the closed ground of a place whose map says what is closed (`blocks`: the road to the goblin town), and
## on the land beyond its sides: hedges, fences, trees, ruins, as the table says (zones.gd, `closed`). Whoever sees the
## place must see where nobody can walk: so every closed square is covered, and nothing here stands on open ground. And
## nothing hides open ground: what is tall stands only as near the open ground behind it (north of it) as its height allows.
class_name Closed

const SQUARE := 100.0  ## the squares the maps are drawn in
const BEYOND := 3  ## so many squares of land round the place are dressed too
const DEEPEST := 4  ## closed ground so many squares from any open ground is never in view
const HIDES := 1.0  ## so tall may anything be, in metres, wherever it stands
const NORTH := 8  ## so many steps of a quarter square north it is asked how far the open ground is

## How many of the bushes stand that grow only for the look of it, in hedges, groups and round trees: 1 is all. Should the
## road be slow on a phone, this is the number to lower (0.4): bushes cost the most of all that stands here. What closed
## ground needs so as to look closed stands all the same.
static var lush := 1.0

var out: Array[Dictionary] = []  ## what stands there: {kind, at, stands, wide, tall, on}
var squares := {}  ## the closed ones, by [column, row]: their kind
var edges: Array[Array] = []  ## where closed ground meets open: [from, to, the way out]
var _s: Scenery
var _m: Dictionary
var _how: Dictionary
var _roll: Callable
var _boxes := {}  # by model: how large it is made
var _near := {}  # by square: what stands there
var _lots := {}  # by model: [mesh, where it is in it, places, colours, picture, whether it throws a shadow, whether it is made of leaves]


func _init(of: Scenery, m: Dictionary, how: Dictionary) -> void:
	_s = of
	_m = m
	_how = how
	var dice := RandomNumberGenerator.new()
	dice.seed = 6151
	_roll = dice.randf
	for b: Dictionary in m.blocks:
		for c in range(floori((b.x - b.w / 2) / SQUARE), ceili((b.x + b.w / 2) / SQUARE)):
			for r in range(floori((b.y - b.h / 2) / SQUARE), ceili((b.y + b.h / 2) / SQUARE)):
				squares[Vector2i(c, r)] = b.kind
	var size := Vector2i(ceili(m.w / SQUARE), ceili(m.h / SQUARE))
	for c in range(-BEYOND, size.x + BEYOND):
		for r in range(-BEYOND, size.y + 1):
			if c < 0 or r < 0 or c >= size.x or r >= size.y:
				squares[Vector2i(c, r)] = "beyond"
	for at: Vector2i in squares:
		for way: Vector2i in [Vector2i.UP, Vector2i.DOWN, Vector2i.LEFT, Vector2i.RIGHT]:
			var to := at + way
			if squares.has(to) or not Rect2i(Vector2i.ZERO, size).has_point(to):
				continue
			var mid := (Vector2(at) + Vector2.ONE / 2 + Vector2(way) / 2) * SQUARE
			var side := Vector2(way).orthogonal() * SQUARE / 2
			edges.append([mid - side, mid + side, Vector2(way)])
	for b: Dictionary in m.blocks:
		_whole(b, _how.get(b.kind, {}))
	var order := squares.keys()
	order.sort_custom(func(a: Vector2i, b: Vector2i) -> bool: return a.y < b.y or a.y == b.y and a.x < b.x)
	# First the trees, then the hedges, then all that is low, each from the north.
	for at: Vector2i in order:
		_square(at, _how.get(squares[at], {}), true)
	for e in edges:
		_hedge(e, _how.get(squares[Vector2i((((e[0] + e[1]) / 2 - e[2] * 5) / SQUARE).floor())], {}).get("hedge", {}))
	for at: Vector2i in order:
		_square(at, _how.get(squares[at], {}), false)


## Whether the ground at p is open: somebody can walk there, or it is the road going on beyond the place.
func open(p: Vector2) -> bool:
	if not squares.has(Vector2i((p / SQUARE).floor())):
		return p.x >= 0 and p.y >= 0 and p.x < _m.w and p.y < _m.h
	return _on_the_way(p)


# (The road runs on past the way in and the way out.)
func _on_the_way(p: Vector2) -> bool:
	return p.y < 0 and absf(p.x - _m.exit.x) < _m.width / 2 or p.y >= _m.h and absf(p.x - _m.entrance.x) < _m.width / 2


## How tall something so wide at p may be, in metres, before it hides open ground behind it.
func room(p: Vector2, wide: float) -> float:
	for i in NORTH:
		var y := p.y - (i + 1) * SQUARE / 4
		for x: float in [-wide, 0.0, wide]:
			if open(Vector2(p.x + x, y)):
				return HIDES + i * SQUARE / 4 * Fray.S
	return INF


# Bushes grown together along a side of the closed ground, then a gap, and so on.
func _hedge(e: Array, how: Dictionary) -> void:
	if not how:
		return
	for i in 5:
		if lush < 1 and _roll.call() > lush:
			continue
		var p: Vector2 = (e[0] as Vector2).lerp(e[1], (i + _roll.call()) / 5)
		if absf(sin(p.x / 97.0 + sin(p.y / 61.0) * 1.3) * cos(p.y / 113.0 + p.x / 240.0)) > how.gaps:
			_try(_one(how.kinds), p - e[2] * (16 + _roll.call() * 34), 0.4)


func _one(kinds: Array) -> Dictionary:
	return kinds[int(_roll.call() * kinds.size())]


# How far it is to open ground, in squares.
func _deep(at: Vector2i) -> int:
	for far in range(1, DEEPEST + 1):
		for x in range(-far, far + 1):
			for y in range(-far, far + 1):
				if maxi(absi(x), absi(y)) == far and open((Vector2(at + Vector2i(x, y)) + Vector2.ONE / 2) * SQUARE):
					return far
	return DEEPEST + 1


# What stands there once: the farm's shed, a cart, a tent; and what runs along its sides: fences and walls.
func _whole(b: Dictionary, how: Dictionary) -> void:
	var half := Vector2(b.w, b.h) / 2
	for w: Dictionary in how.get("once", []):
		var box := _box(w.model)
		var at: Vector2 = Vector2(b.x, b.y) + (half - Vector2.ONE * float(w.get("inset", 0))) * Vector2(w.at[0], w.at[1])
		_put(w, at, w.long / maxf(box.size.x, box.size.z) * Fray.S, w.get("turn", 0.0))
	if not how.get("rim"):
		return
	var rim: Dictionary = how.rim
	var long := _box(rim.model).size.x
	for side in 4:
		var flat := side < 2  # (along the north and the south side, then the west and the east one)
		var length: float = b.w if flat else b.h
		if rim.get("sides") and length < maxf(b.w, b.h):
			continue
		var n := maxi(1, roundi((length - 2 * rim.inset) / rim.long))
		var piece: float = (length - 2 * rim.inset) / n
		for i in n:
			var along: float = -length / 2 + rim.inset + (i + 0.5) * piece
			var off: float = (half.y if flat else half.x) - rim.inset
			var at := Vector2(b.x, b.y) + (Vector2(along, off * (side * 2 - 1)) if flat else Vector2(off * (side * 2 - 5), along))
			var size := piece / long * Fray.S
			_put(rim, at, size, (0.0 if flat else PI / 2) + (PI if _roll.call() < 0.5 else 0.0) + (_roll.call() - 0.5) * rim.get("askew", 0.0), piece / 2)


func _square(at: Vector2i, how: Dictionary, trees: bool) -> void:
	var deep := _deep(at)
	if deep > DEEPEST:
		return
	var mid := (Vector2(at) + Vector2.ONE / 2) * SQUARE
	for kind: Dictionary in how.get("fill", []):
		if trees != ("tree" in kind.model) or deep > kind.get("deep", 1) or kind.has("north") and mid.y > _m.h * kind.north:
			continue
		for i in floori(kind.many + _roll.call()):
			for go in 6:
				if _try(kind, mid + Vector2(_roll.call() - 0.5, _roll.call() - 0.5) * SQUARE):
					_beside(kind, how)
					break
	# Whatever is still bare is closed with something low; further in, one will do.
	if trees or not how.get("low"):
		return
	for i: int in range(9) if deep == 1 else [4]:
		var p := mid + Vector2(i % 3 - 1, i / 3 - 1) * SQUARE / 3
		if not _on_the_way(p) and not covered(p, 26.0 if deep == 1 else SQUARE / 2):
			var low: Dictionary = how.low[int(_roll.call() * how.low.size())]
			for go in 5:
				if _try(low, p + Vector2(_roll.call() - 0.5, _roll.call() - 0.5) * go * 9, 0.4):
					break


# What grows with the thing just put there: more of its kind close about it, or bushes round a tree's foot.
func _beside(kind: Dictionary, how: Dictionary) -> void:
	var first := out[-1]
	if kind.has("clump"):
		for i in roundi((lerpf(kind.clump[0], kind.clump[1], _roll.call()) - 1) * lush):
			_try(kind, first.at + Vector2.from_angle(_roll.call() * TAU) * first.foot * lerpf(0.8, 1.7, _roll.call()), 0.4)
	if kind.get("skirt") and how.get("hedge"):
		var from: float = _roll.call() * TAU
		for i in roundi(_roll.call() * kind.skirt * lush):
			_try(_one(how.hedge.kinds), first.at + Vector2.from_angle(from + i * 0.8) * first.foot * lerpf(0.5, 0.8, _roll.call()), 0.2)


## Whether something stands on this spot, or close by.
func covered(p: Vector2, near := 26.0) -> bool:
	for o in _around(p):
		if p.distance_to(o.at) < o.wide + near:
			return true
	return false


func _around(p: Vector2) -> Array[Dictionary]:
	var here := Vector2i((p / SQUARE).floor())
	var list: Array[Dictionary] = []
	for x in range(-1, 2):
		for y in range(-1, 2):
			list.append_array(_near.get(here + Vector2i(x, y), []))
	return list


func _box(model: String) -> AABB:
	if not _boxes.has(model):
		var part: Array = Models.parts(Models.at(model))[0]
		_boxes[model] = (part[1] as Transform3D) * (part[0] as Mesh).get_aabb()
	return _boxes[model]


# One of a kind at p, if it has room there. apart: how much of both their widths lies between it and the next.
func _try(kind: Dictionary, p: Vector2, apart := 0.8) -> bool:
	var box := _box(kind.model)
	var tall: float = lerpf(kind.high[0], kind.high[1], _roll.call())
	var flat: float = lerpf(kind.flat[0], kind.flat[1], _roll.call()) if kind.has("flat") else 1.0
	var across := maxf(box.size.x, box.size.z) / 2 / box.size.y / flat / Fray.S  # (for each metre of its height)
	var most := room(p, across * tall * kind.get("foot", 0.8))
	if tall > most:
		tall = most
		if tall < kind.high[0]:
			return false
	if open(p):
		return false
	# (Too wide for the spot, it is a smaller one.)
	var foot: float = across * tall * kind.get("foot", 0.8)
	while range(8).any(func(i: int) -> bool: return open(p + Vector2.from_angle(i * PI / 4) * foot)):
		tall *= 0.88
		foot *= 0.88
		if tall < kind.high[0]:
			return false
	for o in _around(p):
		if p.distance_to(o.at) < (foot + o.foot) * apart:
			return false
	_put(kind, p, tall / box.size.y / flat, _roll.call() * TAU, foot, flat)
	return true


func _put(kind: Dictionary, p: Vector2, size: float, turn: float, foot := -1.0, flat := 1.0) -> void:
	var box := _box(kind.model)
	if foot < 0:
		foot = maxf(box.size.x, box.size.z) / 2 * size / Fray.S * kind.get("foot", 0.8)
	if not _lots.has(kind.model):
		var part: Array = Models.parts(Models.at(kind.model))[0]
		_lots[kind.model] = [part[0], part[1], [] as Array[Transform3D], [] as Array[Color], part[2], false, kind.get("leafy", false)]
	var lot: Array = _lots[kind.model]
	var colors: Array = kind.get("colors", ["#ffffff"])
	var hue := Color(colors[int(_roll.call() * colors.size())]).srgb_to_linear() * float(kind.get("light", 1.0))
	var up := size * minf(1.0, room(p, foot * 0.5) / (box.size.y * size)) if kind.has("long") else size * flat
	var stand := Basis(Vector3.UP, turn) * Basis.from_scale(Vector3(size, up, size * (lerpf(0.72, 1.0, _roll.call()) if flat < 1 else 1.0)))
	var at := Transform3D(stand, Vector3(p.x * Fray.S, -box.position.y * up - kind.get("sink", 0.0) * size, p.y * Fray.S))
	at = at.translated_local(Vector3(-box.get_center().x, 0, -box.get_center().z))  # (its middle on the spot)
	lot[2].append(at * (lot[1] as Transform3D))
	lot[3].append(Color(hue.r, hue.g, hue.b))
	lot[5] = lot[5] or kind.get("casts", false)
	var one := {kind = kind.model, at = p, stands = lot[2][-1], foot = foot, tall = box.size.y * up}
	one.wide = maxf(box.size.x, box.size.z) / 2 * size / Fray.S * 0.8
	out.append(one)
	(_near.get_or_add(Vector2i((p / SQUARE).floor()), []) as Array).append(one)


## Hands it all to whoever draws it (goblin_props.gd): one crowd for each model, all in one kind of paint.
func build(to: GoblinProps) -> void:
	for lot: Array in _lots.values():
		var paint := {picture = lot[4], corners = true, fogged = true, hole = true}
		if lot[6]:  # (made of leaves: assets/bake/light.mjs)
			paint.merge({cut = 0.4, open = true})  # (no shadow is looked up for each leaf: there are many, one over another)
		to.crowd(lot[0], lot[2], lot[3], Paint.make(paint), lot[5])
