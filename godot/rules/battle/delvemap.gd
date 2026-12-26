## Building a level of halls (js/delvemap.js): rooms on a grid of spaces, corridors and doors between them, and what
## stands in the rooms. The main way winds up from the entrance hall to the deepest chamber; side branches of one or two
## rooms split off it and end in dead ends, each with a chest at the end, often guarded. Every edge sits on the walkable
## grid (DCELL), so the walkable cells match the drawn floor exactly.
extends RefCounted

const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Text := preload("res://rules/core/text.gd")
const DCELL := 30.0


static func delve_map(L: float, count: float) -> Dictionary:
	var DELVE := Tables.DELVE
	var dice := Dice.Seeded.new(1000 + int(L))
	var per := maxf(4, Num.jsround(Tables.DUNGEON.perRoom + Tables.DUNGEON.perRoomGrow * (L - 1)))
	var n := int(maxf(2, Num.jsround(count / per)))
	var plan := _plan(n, dice)
	var mains := range(plan.size()).filter(func(i: int) -> bool: return plan[i].kind == "main")
	# 2. Rooms, in level units. Only the spaces used count, with a margin all round.
	const M := 60.0
	var SX: float = DELVE.slot[0]
	var SY: float = DELVE.slot[1]
	var c0 := 999
	var c1 := 0
	var r0 := 999
	for p: Dictionary in plan:
		c0 = mini(c0, p.c)
		c1 = maxi(c1, p.c)
		r0 = mini(r0, p.r)
	var W := (c1 - c0 + 1) * SX + 2 * M
	var size := {entry = DELVE.entry, main = DELVE.room, side = DELVE.sideRoom}
	var box := []
	var H := 0.0
	for p: Dictionary in plan:
		var w: float = size[p.kind][0]
		var h: float = size[p.kind][1]
		var cx: float = M + (p.c - c0) * SX + SX / 2
		var cy: float = M + (p.r - r0) * SY + SY / 2
		box.append({x = cx - w / 2, y = cy - h / 2, w = w, h = h, cx = cx, cy = cy})
		# The level ends a cell below its lowest room (the camera's view stops there too).
		H = maxf(H, cy - h / 2 + h + 30)
	# 3. A corridor and a door from each room to the one it leads on to.
	var halls := []
	var doors := []
	var rooms := []
	for i in plan.size():
		var b: Dictionary = box[i]
		var room := {x = b.x, y = b.y, w = b.w, h = b.h}
		if plan[i].kind != "main":
			room[plan[i].kind] = true
		rooms.append(room)
		if plan[i].from >= 0:
			_link(box[plan[i].from], b, halls, doors)
			room.door = doors.size() - 1  # the door into it
	# 4. What is in the rooms: monsters on the main way, torches, pillars, chests.
	var en: Dictionary = box[0]
	var fires := [
		{x = en.x + 50, y = en.y - 2, camp = -1, p = 1.0}, {x = en.x + en.w - 50, y = en.y - 2, camp = -1, p = 4.0}
	]
	var camps := []
	var pillars := []
	var chests := []
	var left := count
	for i in mains.size():
		var b: Dictionary = box[mains[i]]
		var k := Num.jsround(left / (n - i))
		left -= k
		rooms[mains[i]].camp = i
		camps.append({
			name = Text.t("raid.deepest") if i == n - 1 else Text.t("raid.chamber", {n = i + 1}), x = b.cx, y = b.cy,
			n = k, i = i, freed = false, cheer = 0.0,
		})
		# Pillars stand near the corners: cover, and narrow ways round.
		for s: Array in [[-1, -1], [1, -1], [-1, 1], [1, 1]]:
			pillars.append({
				x = b.cx + s[0] * (b.w / 2 - 60), y = b.cy + s[1] * (b.h / 2 - 60), r = 11 + dice.roll() * 3
			})
		fires.append({x = b.x + 60, y = b.y - 2, camp = -1, p = dice.roll() * 6})
		fires.append({x = b.x + b.w - 60, y = b.y - 2, camp = -1, p = dice.roll() * 6})
		if i == n - 1:
			chests.append({x = b.cx, y = b.y + 40, open = false})
	# Side rooms: a torch each; the last room of each branch holds a chest, often guarded.
	for i in plan.size():
		if plan[i].kind != "side":
			continue
		var b: Dictionary = box[i]
		fires.append({x = b.cx, y = b.y - 2, camp = -1, p = dice.roll() * 6})
		if plan.any(func(q: Dictionary) -> bool: return q.from == i):
			continue
		chests.append({x = b.cx + 40, y = b.cy, open = false})
		if dice.roll() < DELVE.sideGuard:
			camps.append({
				name = Text.t("raid.side"), x = b.cx, y = b.cy, n = DELVE.sideMon, i = camps.size(), side = true,
				freed = false, cheer = 0.0,
			})
	var deco := _deco(rooms, dice)
	# Bones, broken stone and worn flags for the eye.
	var stones := []
	var rubble := []
	for r: Dictionary in rooms + halls:
		for j in int(Num.jsround((r.w * r.h) / 9000)):
			stones.append({
				x = r.x + dice.roll() * r.w, y = r.y + dice.roll() * r.h, s = 8 + dice.roll() * 16, d = dice.roll()
			})
			if dice.roll() < 0.5:
				rubble.append({
					x = r.x + 8 + dice.roll() * (r.w - 16), y = r.y + 8 + dice.roll() * (r.h - 16),
					s = 2 + dice.roll() * 4,
				})
	# No torch where a corridor meets the wall.
	var lit := fires.filter(
		func(f: Dictionary) -> bool:
			return not halls.any(
				func(h: Dictionary) -> bool:
					return f.x > h.x - 10 and f.x < h.x + h.w + 10 and f.y > h.y - 24 and f.y < h.y + h.h
			)
	)
	var cols := ceili(W / DCELL)
	var rows := ceili(H / DCELL)
	var grid := PackedByteArray()
	grid.resize(cols * rows)
	var dcell := PackedInt32Array()
	dcell.resize(cols * rows)
	dcell.fill(-1)
	var cell := func(x: float, y: float) -> int: return floori(y / DCELL) * cols + floori(x / DCELL)
	for r: Dictionary in rooms + halls:
		var y: float = r.y
		while y < r.y + r.h:
			var x: float = r.x
			while x < r.x + r.w:
				grid[cell.call(x, y)] = 1
				x += DCELL
			y += DCELL
	for p: Dictionary in pillars:
		grid[cell.call(p.x, p.y)] = 0
	for i in doors.size():
		var d: Dictionary = doors[i]
		for by: float in [-15.0, 15.0]:
			var c: int = cell.call(d.x, d.y + by) if d.vert else cell.call(d.x + by, d.y)
			dcell[c] = i
			d.cells.append(c)
	return {
		w = W, h = H, theme = "dungeon", camps = camps, road = [], rooms = rooms, halls = halls, doors = doors,
		chests = chests, pillars = pillars, houses = [], fires = lit, rubble = rubble, stones = stones, deco = deco,
		patches = [], grid = grid, dcell = dcell, cols = cols, rows = rows, start = {x = en.cx, y = en.cy + 30},
	}


## 1. The plan, in spaces: the main way, then the side branches. A space is taken once.
static func _plan(n: int, dice: Dice.Seeded) -> Array:
	var DELVE := Tables.DELVE
	var COLS := int(DELVE.cols)
	var ROWS := n + 1
	var plan := []
	var taken := {}
	var free := func(way: Array) -> bool:
		return way[0] >= 0 and way[0] < COLS and way[1] >= 0 and way[1] < ROWS and not taken.has(way)
	var put := func(c: int, r: int, kind: String, from: int) -> int:
		taken[[c, r]] = true
		plan.append({c = c, r = r, kind = kind, from = from})
		return plan.size() - 1
	var at: int = put.call(floori(dice.roll() * COLS), ROWS - 1, "entry", -1)
	var side := 0
	for i in n:
		var c: int = plan[at].c
		var r: int = plan[at].r
		var ways := [[c - 1, r], [c + 1, r]].filter(free)
		# Up, unless a turn comes up (never more than DELVE.turns in a row). Up is always free: the way never goes down, and
		# there are as many rows as rooms.
		var turn: bool = ways.size() > 0 and side < DELVE.turns and dice.roll() < DELVE.turn
		var to: Array = ways[floori(dice.roll() * ways.size())] if turn else [c, r - 1]
		side = side + 1 if turn else 0
		at = put.call(to[0], to[1], "main", at)
	for i in range(1, n):  # (the rooms of the main way but the last)
		if dice.roll() >= DELVE.side:
			continue
		var from := i
		var d := 0
		while d < (2 if dice.roll() < DELVE.deep else 1):
			var c: int = plan[from].c
			var r: int = plan[from].r
			var ways := [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]].filter(free)
			if not ways:
				break
			var to: Array = ways[floori(dice.roll() * ways.size())]
			from = put.call(to[0], to[1], "side", from)
			d += 1
	return plan


static func _link(A: Dictionary, B: Dictionary, halls: Array, doors: Array) -> void:
	if A.cx == B.cx:
		# Up or down: the door sits in the corridor just outside the room it opens into.
		var up: bool = B.cy < A.cy
		var y0: float = B.y + B.h if up else A.y + A.h
		var y1: float = A.y if up else B.y
		halls.append({x = A.cx - 30, y = y0, w = 60.0, h = y1 - y0})
		doors.append({
			open = false, cells = [], x = A.cx, y = B.y + B.h + 15 if up else B.y - 15, vert = false
		})
	else:
		var right: bool = B.cx > A.cx
		var x0: float = A.x + A.w if right else B.x + B.w
		var x1: float = B.x if right else A.x
		halls.append({x = x0, y = A.cy - 30, w = x1 - x0, h = 60.0})
		doors.append({
			open = false, cells = [], x = B.x - 15 if right else B.x + B.w + 15, y = A.cy, vert = true
		})


## Cracks, moss, puddles and old bones on the dungeon floors (made with the layout).
static func _deco(rooms: Array, dice: Dice.Seeded) -> Array:
	var out := []
	for r: Dictionary in rooms:
		for i in int(Num.jsround((r.w * r.h) / 14000)) + 1:
			var x: float = r.x + 12 + dice.roll() * (r.w - 24)
			var y: float = r.y + 16 + dice.roll() * (r.h - 28)
			var k := dice.roll()
			if k < 0.4:
				var pts := [[x, y]]
				var a := dice.roll() * 7
				var j := 0
				while j < 3 + floori(dice.roll() * 3):
					a += (dice.roll() - 0.5) * 1.4
					var last: Array = pts[-1]
					var px: float = last[0] + Num.cs(a) * (6 + dice.roll() * 9)
					pts.append([px, last[1] + Num.sn(a) * (6 + dice.roll() * 9)])
					j += 1
				out.append({k = "crack", x = x, y = y, pts = pts})
			elif k < 0.65:
				out.append({k = "moss", x = x, y = y, r = 6 + dice.roll() * 10})
			elif k < 0.82:
				out.append({k = "puddle", x = x, y = y, r = 7 + dice.roll() * 9})
			else:
				out.append({k = "bones", x = x, y = y, a = dice.roll() * 7})
	return out
