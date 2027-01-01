extends RefCounted
## What blocks walking in Stonebridge (js/stonebridgeblock.js, js/stonebridgebuilt.js): the solid squares of what is
## drawn, the empty lots' stakes and what the player has built, and whether a champion can stand at a point or step
## to the next. Call standing(plots) whenever what is built changes. The fixed grid is worked out on first use
## (warm() does it at a moment of the caller's choosing).

const D = preload("data.gd")
const Ground = preload("stonebridgeground.gd")
const J = preload("js.gd")
const Places = preload("townplaces.gd")
const SB = preload("stonebridge.gd")
const Trim = preload("stonebridgetrim.gd")

const LOT_MARGIN := 1.4  # how much narrower and shallower than its lot a building on it is
const BESIDE := 0.5  # (a square and a bit: the grid is one square wider than what stands there)
static var _solids: Dictionary = D.SOLIDS
static var _size := int(_solids.size)
static var _cell: float = _solids.cell

## Which building lots are empty, by plot: those have a stake at each corner to walk round.
static var staked: Array = D.PLACES.lots.map(func(_l: Variant) -> bool: return true)
## What stands on the building lots, and the portal: boxes {x, z, turn, hw, hd} (their middle, turn, and half their
## width and depth), a body's room included.
static var built: Array = []

static var _grid := PackedByteArray()  # 0 nothing, 1 something solid, 2 + plot a lot's stake
# What is known of each square of the grid, to be quick (most of the town is open and flat): 0 not asked yet, 1 it is
# open all over and lies at height 0, 2 the same on the terrace, 3 every point of it must be looked at.
static var _known := PackedByteArray()


## Fills `built` and `staked` from the save's plots.
static func standing(plots: Array) -> void:
	var spots := Places.place_spots(plots)
	built = []
	for i in plots.size():
		var spot: Dictionary = spots.get(str(i), {})
		if not spot.has("lot"):
			continue
		var l: Array = spot.lot
		staked[i] = plots[i] == null
		# A plot whose building stands in its own Stonebridge building leaves its lot bare.
		if plots[i] != null and not spot.has("m"):
			_put_up(l[0], l[1], l[2], (l[3] - LOT_MARGIN) / 2 + 0.35, (l[4] - LOT_MARGIN) / 2 + 0.35)
	var gate: Array = spots.portal.at
	_put_up(gate[0], gate[1], atan2(-gate[0], -gate[1]) + Places.PORTAL.turn, 1.9, 0.9)
	_forget()
	_known.fill(0)


static func _put_up(x: float, z: float, turn: float, hw: float, hd: float) -> void:
	built.append({
		"x": x, "z": z, "turn": turn, "hw": hw, "hd": hd, "c": cos(turn), "s": sin(turn), "far": hw * hw + hd * hd + 0.01,
	})


## The one of those a point is in, or null.
static func built_at(x: float, z: float) -> Variant:
	for b: Dictionary in built:
		var dx: float = x - b.x
		var dz: float = z - b.z
		if dx * dx + dz * dz <= b.far and absf(dx * b.c - dz * b.s) < b.hw and absf(dx * b.s + dz * b.c) < b.hd:
			return b
	return null


# ---------- the fixed grid ----------

static func warm() -> void:
	if _grid.is_empty():
		_grid = _drawn_solids()
		_with_frontage(_grid)
		_known.resize(_grid.size())


## The solid squares of only what the game draws, so nobody bumps into what they cannot see: those in or right
## beside a model it places, and 2 + plot at a lot's corner stakes.
static func _drawn_solids() -> PackedByteArray:
	var all := solid_grid()
	var grid := PackedByteArray()
	grid.resize(all.size())
	for p: Array in D.PLACES.placed:
		_mark(all, grid, Places.outline(p[0], p.slice(1)).corners, 1)
	for plot in D.PLACES.lots.size():
		var l: Array = D.PLACES.lots[plot]
		var c := cos(l[2])
		var s := sin(l[2])
		var o := 0.06  # (half a stake)
		for a: Array in [[-1, -1], [1, -1], [-1, 1], [1, 1]]:
			var u: float = a[0] * l[3] / 2
			var v: float = a[1] * l[4] / 2
			var x: float = l[0] + u * c + v * s
			var z: float = l[1] - u * s + v * c
			_mark(all, grid, [[x - o, z - o], [x + o, z - o], [x + o, z + o], [x - o, z + o]], 2 + plot)
	return grid


## SOLIDS (js/stonebridgesolids.js) unpacked: one byte a square, 1 where solid. A row is a list of run lengths that
## alternate open, solid, open...; a run is one sign, its place in the letters, when it is short, and two when longer
## (scripts/packgrid.js says how).
static func solid_grid() -> PackedByteArray:
	var letters: String = _solids.letters
	var short := int(_solids.short)
	var place := {}
	for i in letters.length():
		place[letters.unicode_at(i)] = i
	var grid := PackedByteArray()
	grid.resize(_size * _size)
	var r := 0
	for line: String in _solids.lines:
		for row: String in line.split(" "):
			var k := r * _size
			var on := false
			var i := 0
			while i < row.length():
				var n: int = place[row.unicode_at(i)]
				if n >= short:
					i += 1
					n = (n - short) * letters.length() + place[row.unicode_at(i)]
				if on:
					for j in range(k, k + n):
						grid[j] = 1
				k += n
				on = not on
				i += 1
			r += 1
	return grid


static func _square(v: float) -> int:
	return int(floorf((v + SB.WALL) / _cell))


static func _mark(all: PackedByteArray, grid: PackedByteArray, corners: Array, what: int) -> void:
	var a: Array = corners[0]
	var bx: float = corners[1][0] - a[0]
	var bz: float = corners[1][1] - a[1]
	var dx: float = corners[3][0] - a[0]
	var dz: float = corners[3][1] - a[1]
	var w := sqrt(bx * bx + bz * bz)
	var d := sqrt(dx * dx + dz * dz)
	var xs := corners.map(func(c: Array) -> float: return c[0])
	var zs := corners.map(func(c: Array) -> float: return c[1])
	for j in range(_square(zs.min() - BESIDE), _square(zs.max() + BESIDE) + 1):
		for i in range(_square(xs.min() - BESIDE), _square(xs.max() + BESIDE) + 1):
			var k := j * _size + i
			if k < 0 or k >= all.size() or not all[k] or grid[k] == 1:
				continue
			var x: float = (i + 0.5) * _cell - SB.WALL - a[0]
			var z: float = (j + 0.5) * _cell - SB.WALL - a[1]
			var along := (x * bx + z * bz) / w
			var deep := (x * dx + z * dz) / d
			if along > -BESIDE and along < w + BESIDE and deep > -BESIDE and deep < d + BESIDE:
				grid[k] = what


## The houses and carts drawn in addition to the baked town, and the small things of stonebridgetrim.gd.
static func _with_frontage(grid: PackedByteArray) -> void:
	for r: Array in SB.ROWS + SB.CARTS:
		var c := cos(r[2])
		var s := sin(r[2])
		var hw: float = 0.321 * r[3] if r.size() > 3 else 0.85
		var hd: float = 0.401 * r[3] if r.size() > 3 else 1.55
		var a := _square(r[0])
		var b := _square(r[1])
		for j in range(b - 12, b + 13):
			for i in range(a - 12, a + 13):
				var dx: float = (i + 0.5) * _cell - SB.WALL - r[0]
				var dz: float = (j + 0.5) * _cell - SB.WALL - r[1]
				if absf(dx * c - dz * s) < hw + 0.28 and absf(dx * s + dz * c) < hd + 0.28:
					grid[j * _size + i] = 1
	Trim.stamp_trim(grid, _size, _cell)


## What the fixed grid holds at a point: 0 nothing, 1 something solid, 2 + plot a lot's stake.
static func solid_at(x: float, z: float) -> int:
	if _grid.is_empty():
		warm()
	return _grid[int((z + SB.WALL) / _cell) * _size + int((x + SB.WALL) / _cell)]


# ---------- standing and stepping ----------

## Out of bounds or in something that never moves: the edge, the canal, the fixed grid.
static func _fixed(x: float, z: float) -> bool:
	if Ground.edge_left(x, z) <= 0:
		return true
	var out: float = SB.QUAY.canal[0] - 1
	if x * x + z * z > out * out and Ground.in_water(x, z):
		return true
	var what := solid_at(x, z)
	return what == 1 or (what > 1 and staked[what - 2])


## Whether a champion cannot stand at a point: beyond the edge of what the game draws, in the canal, or where
## something solid is.
static func blocked(x: float, z: float) -> bool:
	return _fixed(x, z) or built_at(x, z) != null


## Whether a champion can step from one point to the next (a stride at most): not over the edge, into the canal or
## into anything solid, and off a level's edge only by its stairs. Someone standing where a building has just been
## put up can walk about in it, and so out of it.
static func can_step(x0: float, z0: float, x1: float, z1: float) -> bool:
	if Ground.edge_left(x0, z0) <= 0 or _fixed(x1, z1):
		return false
	var b: Variant = built_at(x1, z1)
	return (
		(b == null or is_same(b, built_at(x0, z0)))
		and absf(Ground.height_at(x1, z1) - Ground.height_at(x0, z0)) <= SB.STRIDE
	)


## Whether a champion can walk straight from one point to another, short step by short step.
static func clear(x0: float, z0: float, x1: float, z1: float, every := 0.1) -> bool:
	if Ground.edge_left(x0, z0) <= 0:
		return false
	if _grid.is_empty():
		warm()
	var dx := x1 - x0
	var dz := z1 - z0
	var n := maxi(1, ceili(J.hypot(dx, dz) / every))
	var was: Variant = built_at(x0, z0)
	var y := Ground.height_at(x0, z0)
	for i in range(1, n + 1):
		var x := x0 + dx * i / n
		var z := z0 + dz * i / n
		var k := int((z + SB.WALL) / _cell) * _size + int((x + SB.WALL) / _cell)
		if k >= 0 and k < _known.size():
			var known := _known[k]
			if not known:
				known = _learn(k)
			if known < 3:
				var flat: float = SB.TERRACE.height if known == 2 else 0.0
				if absf(flat - y) > SB.STRIDE:
					return false
				was = null
				y = flat
				continue
		if _fixed(x, z):
			return false
		var b: Variant = built_at(x, z)
		if b != null and not is_same(b, was):
			return false
		var next := Ground.height_at(x, z)
		if absf(next - y) > SB.STRIDE:
			return false
		was = b
		y = next
	return true


# What there is to know of a square (see _known): sure of it only when nothing is anywhere near.
static func _learn(k: int) -> int:
	var x := (k % _size + 0.5) * _cell - SB.WALL
	var z := (k / _size + 0.5) * _cell - SB.WALL
	var half := _cell * 0.75  # (a little more than from its middle to a corner)
	var known := 3
	if not _grid[k] and Ground.edge_left(x, z) > half and not _built_near(x, z, half):
		var level := Ground.flat_round(x, z, half)
		if level >= 0:
			known = 2 if level > 0 else 1
	_known[k] = known
	return known


static func _built_near(x: float, z: float, room: float) -> bool:
	return built.any(func(b: Dictionary) -> bool:
		var dx: float = x - b.x
		var dz: float = z - b.z
		return absf(dx * b.c - dz * b.s) < b.hw + room and absf(dx * b.s + dz * b.c) < b.hd + room)


# ---------- steps between the points of a way ----------
# A way (stonebridgeroute.gd) goes from point to point of one lattice laid over the town, a half step apart: point
# (i, j) is at (i * STEP + OFF, j * STEP + OFF). Whether one can step from a point to the eight round it is worked
# out when first asked and kept until something is built or taken down.
const STEP := 0.5
const OFF := 0.375  # a quarter, and half a square of the grid
const REACH := 120
const SIDE := REACH * 2 + 1
# For each point: a bit for each way known, and eight above for those that are open.
static var _steps := PackedInt32Array()


static func _forget() -> void:
	_steps.resize(SIDE * SIDE)
	_steps.fill(0)


## Whether one can walk from (x, z) to (nx, nz); aslant: not cutting a corner past something solid.
static func step_open(x: float, z: float, nx: float, nz: float, aslant: bool) -> bool:
	return clear(x, z, nx, nz) and not (aslant and (blocked(nx, z) or blocked(x, nz)))


## The same from point (i, j) of the lattice to the one (di, dj) from it (each -1, 0 or 1).
static func lattice_open(i: int, j: int, di: int, dj: int) -> bool:
	if _steps.is_empty():
		_forget()
	var near := absi(i) <= REACH and absi(j) <= REACH
	var k := (j + REACH) * SIDE + i + REACH
	var d := (di + 1) * 3 + dj + 1
	var bit := 1 << (d - 1 if d > 4 else d)
	if near and _steps[k] & bit:
		return _steps[k] & (bit << 8) != 0
	var x := i * STEP + OFF
	var z := j * STEP + OFF
	var open := step_open(x, z, x + di * STEP, z + dj * STEP, di != 0 and dj != 0)
	if near:
		_steps[k] |= bit | (bit << 8) if open else bit
	return open
