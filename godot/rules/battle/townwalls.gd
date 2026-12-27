## The goblin town's ruined houses are solid (js/townwalls.js): nobody walks through one, and no arrow or spell flies
## through. The town gets the same grid of open and closed cells a dungeon's halls have, with every cell whose middle lies
## in a house closed. So are the town hall and the warchief's throne, banners and drums before it.
extends RefCounted

const Num := preload("res://rules/core/num.gd")
const DCELL := 30.0
const HALL := [
	["hall", 0, -175, 260, 110],
	["throne", 0, -118, 92, 72],
	["banner", -105, -128, 102, 36],
	["banner", 105, -128, 102, 36],
	["drum", -75, -86, 40, 40],
	["drum", 75, -86, 40, 40],
]
const ROAD := 50.0  # how far from the middle of the road a house's nearest corner keeps


## Whether the spot (x, y) lies in house h (a rectangle round its middle, turned by h.rot).
static func in_house(h: Dictionary, x: float, y: float) -> bool:
	var dx: float = x - h.x
	var dy: float = y - h.y
	var c := Num.cs(h.get("rot", 0.0))
	var s := Num.sn(h.get("rot", 0.0))
	return absf(dx * c + dy * s) <= h.w / 2 and absf(dy * c - dx * s) <= h.h / 2


## The town hall north of camp k (the last), and what stands before it, each with the ground it takes
## (scenes/battle/goblin_props.gd draws them there).
static func town_hall(k: Dictionary) -> Array:
	return HALL.map(func(o: Array) -> Dictionary:
		return {what = o[0], x = k.x + o[1], y = k.y + o[2], w = float(o[3]), h = float(o[4])})


## How far spot p is from the stretch a to b, and to which side of it (x) p lies.
static func _off(p: Dictionary, a: Dictionary, b: Dictionary) -> Dictionary:
	var vx: float = b.x - a.x
	var vy: float = b.y - a.y
	var long := vx * vx + vy * vy
	var k := clampf(((p.x - a.x) * vx + (p.y - a.y) * vy) / (long if long else 1.0), 0, 1)
	var dx: float = p.x - (a.x + vx * k)
	var dy: float = p.y - (a.y + vy * k)
	var d := Num.hyp(dx, dy)
	# (Standing on the road itself: aside, to the right of its way.)
	return {d = d, x = dx / d if d > 0.01 else -vy / Num.hyp(vx, vy)}


## Moves the houses that stand on the road aside, with their fires, rubble and hoard: the road from camp to camp stays
## free.
static func clear_road(map: Dictionary) -> Dictionary:
	for h: Dictionary in map.houses:
		for i in range(1, map.road.size()):
			var o := _off(h, map.road[i - 1], map.road[i])
			var need: float = Num.hyp(h.w, h.h) / 2 + ROAD - o.d
			if need <= 0:
				continue
			# Sideways only, and never off the map: north and south is where the next camp is.
			var to := maxf(60, minf(map.w - 60, h.x + (-1.0 if o.x < 0 else 1.0) * need))
			for p: Dictionary in map.fires + map.rubble + map.chests:
				if absf(p.x - h.x) <= h.w * 0.8 + 1 and absf(p.y - h.y) <= h.h * 0.8 + 17:
					p.x += to - h.x
			h.x = to
	return map


## Gives the open town `map` its walls: the grid, with the cells of its houses and its hall closed. The camps, the chests and the road stay
## open whatever stands there.
static func town_walls(map: Dictionary) -> Dictionary:
	clear_road(map)
	var cols := ceili(map.w / DCELL)
	var rows := ceili(map.h / DCELL)
	var solid := town_hall(map.camps[-1])
	var shut: Array = map.houses + solid
	var grid := PackedByteArray()
	grid.resize(cols * rows)
	grid.fill(1)
	for r in rows:
		for c in cols:
			for h: Dictionary in shut:
				if in_house(h, (c + 0.5) * DCELL, (r + 0.5) * DCELL):
					grid[r * cols + c] = 0
					break
	for p: Dictionary in map.camps + map.chests + map.road:
		var i := floori(p.y / DCELL) * cols + floori(p.x / DCELL)
		if i >= 0 and i < grid.size():
			grid[i] = 1
	var dcell := PackedInt32Array()
	dcell.resize(cols * rows)
	dcell.fill(-1)
	map.merge({cols = cols, rows = rows, grid = grid, solid = solid, doors = [], dcell = dcell}, true)
	return map


## The same land with nothing standing on it to walk round (the Mist).
static func no_walls(map: Dictionary) -> Dictionary:
	for k: String in ["cols", "rows", "grid", "solid", "doors", "dcell"]:
		map.erase(k)
	return map


## Whether the cell of the grid under (x, y) is open.
static func open_at(map: Dictionary, x: float, y: float) -> bool:
	var i: int = floori(y / DCELL) * map.cols + floori(x / DCELL)
	return i >= 0 and i < map.grid.size() and map.grid[i] != 0


## Where one of a pack stands: r from its pack's spot P towards a, or nearer to the spot if a wall or a house is there
## (the spot itself is always open).
static func seat_at(map: Dictionary, P: Dictionary, a: float, r: float) -> Dictionary:
	var d := r
	while d > 1:
		var x: float = P.x + Num.cs(a) * d
		var y: float = P.y + Num.sn(a) * d
		if not map.has("grid") or open_at(map, x, y):
			return {x = x, y = y}
		d -= 6
	return {x = P.x, y = P.y}
