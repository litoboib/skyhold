## The walkable ground (js/delvewalk.js): which cells are floor, whether the way between two spots is clear, the
## nearest floor to a spot, and walking round corners.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const DCELL := 30.0  # (the road's cells are smaller: F.R.cell)
const DIRS8: Array[Vector2i] = [
	Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1),
	Vector2i(1, 1), Vector2i(1, -1), Vector2i(-1, 1), Vector2i(-1, -1),
]


static func d_cell(x: float, y: float) -> int:
	var R := F.R
	var c := floori(x / R.cell)
	var r := floori(y / R.cell)
	return -1 if c < 0 or r < 0 or c >= R.cols or r >= R.rows else r * R.cols + c


## Champions walk through closed doors (they open them on the way); monsters cannot.
static func d_open(i: int, hero: bool) -> bool:
	var R := F.R
	if i < 0 or not R.grid[i]:
		return false
	var d := R.dcell[i]
	return d < 0 or hero or R.map.doors[d].open


static func d_walk(x: float, y: float, hero := false) -> bool:
	return not F.R.walled or d_open(d_cell(x, y), hero)


## A clear line of sight (and of fire) from a to b. Closed doors block it.
static func d_clear(a: Variant, b: Variant, short := 0.0) -> bool:
	var R := F.R
	if not R.walled:
		return true
	return clear_line(a.x, a.y, b.x, b.y, short)


## The same from (ax, ay) to (bx, by), on ground with walls.
static func clear_line(ax: float, ay: float, bx: float, by: float, short: float) -> bool:
	var R := F.R
	var cell := R.cell
	var cols := R.cols
	var rows := R.rows
	# With no wall or closed door anywhere in the box between them there is none on the way.
	var c0 := floori(minf(ax, bx) / cell)
	var c1 := floori(maxf(ax, bx) / cell) + 1
	var r0 := floori(minf(ay, by) / cell)
	var r1 := floori(maxf(ay, by) / cell) + 1
	if c0 >= 0 and r0 >= 0 and c1 <= cols and r1 <= rows:
		var shut := R.shut
		var top := r0 * (cols + 1)
		var low := r1 * (cols + 1)
		if shut[low + c1] - shut[low + c0] - shut[top + c1] + shut[top + c0] == 0:
			return true
	var dx := bx - ax
	var dy := by - ay
	var d := sqrt(dx * dx + dy * dy)
	var n := floori((d - short) / 12.0)
	var stop := R.stop
	# (Between two spots of the ground there is no way past its edge.)
	if c0 >= 0 and r0 >= 0 and c1 <= cols and r1 <= rows:
		for i in range(1, n + 1):
			var t := (i * 12.0) / d
			if stop[floori((ay + dy * t) / cell) * cols + floori((ax + dx * t) / cell)]:
				return false
		return true
	for i in range(1, n + 1):
		var t := (i * 12.0) / d
		var c := floori((ax + dx * t) / cell)
		var r := floori((ay + dy * t) / cell)
		if c < 0 or r < 0 or c >= cols or r >= rows or stop[r * cols + c]:
			return false
	return true


## The middle of the walkable cell nearest to (x, y), as a spot, or null.
static func d_snap(x: float, y: float, hero := true) -> Variant:
	var R := F.R
	var cell := R.cell
	# (The open town: a spot past its edge is the edge straight across from it.)
	if not R.halls:
		x = clampf(x, 20, R.w - 20)
		y = clampf(y, 20, R.h - 20)
	if not R.walled:
		return {x = x, y = y}
	var c0 := floori(x / cell)
	var r0 := floori(y / cell)
	for rad in 5:
		for dr in range(-rad, rad + 1):
			for dc in range(-rad, rad + 1):
				if maxi(absi(dr), absi(dc)) != rad:
					continue
				var c := c0 + dc
				var r := r0 + dr
				if c >= 0 and r >= 0 and c < R.cols and r < R.rows and d_open(r * R.cols + c, hero):
					return {x = (c + 0.5) * cell, y = (r + 0.5) * cell} if rad else {x = x, y = y}
	return null


## Shortest way through the grid (no cutting corners), as cell centres, or null.
static func d_path(o: F.Body, tx: float, ty: float) -> Variant:
	var R := F.R
	var cell := R.cell
	var C := R.cols
	var rows := R.rows
	var hero := not o.c.is_empty()
	var s := d_cell(o.x, o.y)
	var end: Variant = d_snap(tx, ty, hero)
	var e := d_cell(end.x, end.y) if end else -1
	if s < 0 or e < 0:
		return null
	# (Which cells are open to this walker, looked up once: a border of closed ones would need another size.)
	var free := R.grid
	if not hero:
		free = free.duplicate()
		for d: Dictionary in R.map.doors:
			if not d.open:
				for shut: int in d.cells:
					free[shut] = 0
	var prev := PackedInt32Array()
	prev.resize(free.size())
	prev.fill(-1)
	var q := PackedInt32Array([s])
	prev[s] = s
	var h := 0
	while h < q.size() and prev[e] < 0:
		var i := q[h]
		h += 1
		var c := i % C
		var r := (i - c) / C
		for dir: Vector2i in DIRS8:
			var nc := c + dir.x
			var nr := r + dir.y
			if nc < 0 or nr < 0 or nc >= C or nr >= rows:
				continue
			var j := nr * C + nc
			if prev[j] >= 0 or not free[j]:
				continue
			if dir.x and dir.y and (not free[r * C + nc] or not free[nr * C + c]):
				continue
			prev[j] = i
			q.append(j)
	if prev[e] < 0:
		return null
	var pts := [{x = end.x, y = end.y}]
	var i := prev[e]
	while i != s:
		pts.append({x = ((i % C) + 0.5) * cell, y = ((i / C) + 0.5) * cell})
		i = prev[i]
	pts.reverse()
	return pts


## One step, sliding along walls. Who was pushed into a wall may always step, so they can walk back out.
static func _step(o: F.Body, nx: float, ny: float) -> void:
	var hero := not o.c.is_empty()
	if d_walk(nx, ny, hero) or not d_walk(o.x, o.y, hero):
		o.x = nx
		o.y = ny
	elif d_walk(nx, o.y, hero):
		o.x = nx
	elif d_walk(o.x, ny, hero):
		o.y = ny


## raid_move_to on ground with walls: straight when the way is clear, else along a path. True once there.
static func d_move_to(o: F.Body, tx: float, ty: float, spd: float, dt: float) -> bool:
	var R := F.R
	if not R.halls:
		tx = clampf(tx, 20, R.w - 20)
		ty = clampf(ty, 20, R.h - 20)
	var goal := {x = tx, y = ty}
	var straight := true
	if not d_clear(o, goal):
		var p: Variant = o.pth
		if not p or Num.hyp(p.tx - tx, p.ty - ty) > 30 or R.t - p.t > 1.5 or not p.pts:
			p = {tx = tx, ty = ty, t = R.t, pts = d_path(o, tx, ty)}
			o.pth = p
		if p.pts == null:
			return false
		var pts: Array = p.pts
		while pts.size() > 1 and (F.rdist(o, pts[0]) < 6 or d_clear(o, pts[1])):
			pts.pop_front()
		goal = pts[0]
		straight = false
	else:
		o.pth = null
	var dx: float = goal.x - o.x
	var dy: float = goal.y - o.y
	var d := Num.hyp(dx, dy)
	if straight and d < 2:
		return true
	if d < 0.01:
		return false
	var s := minf(d, spd * dt)
	_step(o, o.x + (dx / d) * s, o.y + (dy / d) * s)
	o.face = Num.at2(dy, dx)
	return false
