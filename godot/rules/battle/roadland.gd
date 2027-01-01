## The land of the road to the goblin town (js/roadland.js), out of the designer's tables (js/roadtable.js): what blocks the
## way, the roads, the circle, the camps and the finds. Squares are 100 steps wide, named like I29. What is only to be
## seen (patches, dressing) has dice of its own and never moves a wall.
extends RefCounted

const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Text := preload("res://rules/core/text.gd")
const DCELL := 30.0
const W := 2000.0
const H := 3000.0


## Area i of the road for this trip's seed; layout: one of ROAD_LAYOUTS by name, or "" for the area's own.
static func road_land(from: int, i: int, layout := "") -> Dictionary:
	var T := Tables.of("roadtable")
	var tab: Dictionary = T.ROAD_LAYOUTS[layout if layout else T.ROADS.goblins.areas[i]]
	return Dice.with_dice(from + i, func() -> Dictionary: return _designed(tab) if tab.has("roads") else _rows(tab))


static func _foes(kinds: Array) -> Array:
	for k: String in kinds:
		if not Tables.MONSTER.has(k):
			push_error("road.pack:" + k)
	return kinds


## What every land of the road has, whichever way its table is written.
static func _land(cols: int, rows: int, grid: PackedByteArray, more: Dictionary) -> Dictionary:
	var dcell := PackedInt32Array()
	dcell.resize(cols * rows)
	dcell.fill(-1)
	var map := {
		theme = "road", w = W, h = H, cols = cols, rows = rows, grid = grid, dcell = dcell, doors = [], houses = [], fires = [],
		rubble = [],
	}
	map.merge(more)
	return map


static func _patches(n: int) -> Array:
	var got := []
	for j in n:
		got.append({x = Dice.rand() * W, y = Dice.rand() * H, r = 25 + Dice.rand() * 74, d = Dice.rand()})
	return got


## The first trial strip, a letter for every square. (Only for a walk that was begun on it.)
static func _rows(tab: Dictionary) -> Dictionary:
	var lines: Array = tab.rows
	if lines.size() != 30 or lines.any(func(row: String) -> bool: return row.length() != 20):
		push_error("road.grid")
	var cols := ceili(W / DCELL)
	var rows := ceili(H / DCELL)
	var grid := PackedByteArray()
	grid.resize(cols * rows)
	for n in grid.size():
		var y := floori((n / cols + 0.5) * DCELL / 100)
		var x := floori((n % cols + 0.5) * DCELL / 100)
		grid[n] = int(y < 30 and x < 20 and lines[y][x] != "#")
	var dots := {}
	var camps := []
	var chests := []
	var tiles := []
	var walls := []
	for y in 30:
		for x in 20:
			var k: String = lines[y][x]
			var p := {x = x * 100.0 + 50, y = y * 100.0 + 50}
			if k == "#":
				walls.append(p)
				continue
			if k == ".":
				continue
			tiles.append(p)
			if k == "+":
				continue
			if k == "$":
				p = p.duplicate()
				p.open = false
				chests.append(p)
			elif k in ["E", "X", "O"] and not dots.has(k):
				dots[k] = p
			else:
				var foes := _foes(tab.packs[k])
				camps.append({
					x = p.x, y = p.y, i = camps.size(), foes = foes, n = float(foes.size()),
					name = Text.t("field.road.scout"), freed = false, cheer = 0.0,
				})
	return _land(cols, rows, grid, {
		start = dots.E, entrance = dots.E, exit = dots.X, circle = dots.O, camps = camps, tiles = tiles, walls = walls,
		road = [], patches = _patches(200), chests = chests,
	})


## The middle of a square: I29 is {x = 850, y = 2850}.
static func square(k: String) -> Dictionary:
	var x := k.unicode_at(0) - 65
	var y := k.substr(1).to_int()
	if x < 0 or x > 19 or y < 1 or y > 30:
		push_error("road.square:" + k)
	return {x = x * 100.0 + 50, y = y * 100.0 - 50}


## The rectangle from one square to another, both in it, by its middle.
static func _box(a: String, b: String) -> Dictionary:
	var l := square(a)
	var r := square(b)
	return {x = (l.x + r.x) / 2, y = (l.y + r.y) / 2, w = r.x - l.x + 100, h = r.y - l.y + 100}


static func _designed(tab: Dictionary) -> Dictionary:
	# Four walking cells a square keep every clearing's edge exact.
	var cell := 25.0
	var cols := int(W / cell)
	var rows := int(H / cell)
	var blocks := []
	for b: Array in tab.blocks:
		var box := _box(b[1], b[2])
		box.kind = b[0]
		blocks.append(box)
	var grid := PackedByteArray()
	grid.resize(cols * rows)
	grid.fill(1)
	for b: Dictionary in blocks:
		for r in range(int((b.y - b.h / 2) / cell), int((b.y + b.h / 2) / cell)):
			for c in range(int((b.x - b.w / 2) / cell), int((b.x + b.w / 2) / cell)):
				grid[r * cols + c] = 0
	var roads: Array = tab.roads.map(func(line: String) -> Array: return Array(line.split(" ")).map(square))
	# The side path's own bands come after the road's (js/roadtable.js, `side`).
	var side: Variant = tab.get("side")
	var own: int = tab.groups.size()
	var camps := []
	for group: Array in tab.groups + (side.groups if side else []):
		var i := camps.size()
		var seats := []
		for o: Array in group:
			var seat := square(o[1])
			if o.size() > 2:
				if o[2] is Dictionary:
					seat.merge(o[2])
				elif o[2] == "sleep":
					seat.denSleeper = true
				else:
					seat.patrol = square(o[2])
			seats.append(seat)
		var name := "scout"
		if i >= own:
			name = "band." + side.names[i - own]
		elif tab.has("names"):
			name = tab.names[i]
		elif tab.get("fork") and i == 2:
			name = "den"
		elif not tab.get("fork") and i == 3:
			name = "looters"
		var camp := {
			x = seats[0].x, y = seats[0].y, i = i, seats = seats,
			foes = _foes(group.map(func(o: Array) -> String: return o[0])), n = float(group.size()),
			name = Text.t("field.road." + name), freed = false, cheer = 0.0,
		}
		if i >= own:
			camp.side = true
		camps.append(camp)
	var chests := []
	for f: Array in tab.finds + (side.finds if side else []):
		var c := square(f[1])
		c.merge({find = f[0], guard = int(f[2]), bag = f[0] in ["purse", "stolenPouch", "travelSupplies"], open = false})
		chests.append(c)
	var start := square(tab.entrance)
	var more := {}
	var side_road := []
	if side:
		side_road = Array(side.road.split(" ")).map(square)
		more = {sideRoad = side_road, sideWidth = side.width, zone = _zone(side)}
	more.merge({
		walkCell = cell, start = start, entrance = start, exit = square(tab.exit), circle = square(tab.circle), camps = camps,
		chests = chests, blocks = blocks, road = roads[0], eastRoad = roads[1], width = tab.width,
		fork = tab.get("fork", false), daylight = tab.get("daylight", false), finalCircle = tab.get("finalCircle", false),
		models = tab.get("models", {}), clearings = tab.get("clearings", []).map(func(c: Array) -> Dictionary: return _box(c[0], c[1])),
		dressing = _dress(tab, blocks, roads, side_road) if tab.has("decor") else [], tiles = [], walls = [], patches = _patches(320),
	})
	# (What the area calls its own ways and horn, where it has words of its own: js/roadtable.js, `words`.)
	if tab.has("words"):
		more.words = tab.words
	return _land(cols, rows, grid, more)


## Where the side path's small events are (roadside.gd).
static func _zone(side: Dictionary) -> Dictionary:
	var zone := {name = side.name}
	for k: String in ["flee", "horn"]:
		if side.has(k):
			zone[k] = side[k]
	if side.has("arch"):
		zone.arch = _ground(side.arch.zone)
		zone.arch.drops = side.arch.drops
	if side.has("line"):
		zone.line = {readies = side.line.readies, zones = side.line.zones.map(_ground)}
	return zone


## The ground of squares of[0] to of[1], both in it.
static func _ground(of: Array) -> Dictionary:
	var p := square(of[0])
	var q := square(of[1])
	return {x0 = p.x - 50, y0 = p.y - 50, x1 = q.x + 50, y1 = q.y + 50}


## Whether a thing this large stands clear of everything reserved and of both roads.
static func _free(x: float, y: float, radius: float, reserved: Array, roads: Array, width: float) -> bool:
	for b: Dictionary in reserved:
		if Num.hyp(maxf(0, absf(x - b.x) - b.w / 2), maxf(0, absf(y - b.y) - b.h / 2)) < radius:
			return false
	return _off(x, y, radius, roads, width)


## Whether a thing this large stands clear of these roads, each so wide.
static func _off(x: float, y: float, radius: float, roads: Array, width: float) -> bool:
	for line: Array in roads:
		for i in range(1, line.size()):
			var p: Dictionary = line[i - 1]
			var dx: float = line[i].x - p.x
			var dy: float = line[i].y - p.y
			var t := clampf(((x - p.x) * dx + (y - p.y) * dy) / (dx * dx + dy * dy), 0, 1)
			if Num.hyp(x - p.x - dx * t, y - p.y - dy * t) < width / 2 + radius + 5:
				return false
	return true


## Scenery, apart from what blocks the way: each thing keeps its whole circle clear of the blocks, the clearings, the roads
## and one another. A fixed seed of its own: it never throws the battle's dice.
static func _dress(tab: Dictionary, blocks: Array, roads: Array, side_road: Array) -> Array:
	var dice := Dice.Seeded.new(310)
	var out := []
	var reserved: Array = blocks + tab.clearings.map(func(c: Array) -> Dictionary: return _box(c[0], c[1]))
	var place := func(kind: String, x: float, y: float, w: float, h: float) -> void:
		if _free(x, y, Num.hyp(w, h) / 2, reserved, roads, tab.width):
			var prop := {kind = kind, x = x, y = y, w = w, h = h}
			reserved.append(prop)
			# (What would stand on the side path is left out, and keeps its room: everything else stands where it did.)
			if not side_road or _off(x, y, Num.hyp(w, h) / 2, [side_road], tab.side.width):
				out.append(prop)
	for d: Array in tab.decor:
		var at := square(d[1])
		place.call(d[0], at.x, at.y, d[2], d[3])
	for c: Array in tab.clusters:
		var p := square(c[1])
		var q := square(c[2])
		for i in int((q.x - p.x) / 100) + 1:
			for j in int((q.y - p.y) / 100) + 1:
				if dice.roll() > c[3]:
					continue
				var wide := 90.0 if c[0] == "trees" else 55 + dice.roll() * 25
				var x: float = p.x + i * 100 + dice.roll() * 20 - 10
				place.call(c[0], x, p.y + j * 100 + dice.roll() * 20 - 10, wide, wide)
	return out
