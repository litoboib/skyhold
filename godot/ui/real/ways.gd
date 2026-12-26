# Where one can walk in Stonebridge as it is built now, and the way from one spot to another
# (js/stonebridgewalk.js, stonebridgeroute.js, stonebridgebuilt.js). The fixed town comes from the grid the 3D
# town reads (scenes/town/ground.gd); what stands on the lots comes from the save. Spots are Vector2(x, z).
extends RefCounted

const Places := preload("res://rules/town/townplaces.gd")
const D := preload("res://rules/town/data.gd")

const STRIDE := 0.35  # the highest step a champion takes: a level's edge is a wall
const LOT_MARGIN := 1.4  # how much narrower and shallower than its lot a building on it is
const LITTLE := ["bench", "lamp", "market-stall", "notice-board", "tree-cypress"]  # what the stick slips round
const CARTS := [[2.45, 12.6, -2.806], [5.62, -2.6, -0.27], [17.7, 7.4, -0.4], [-16, 3, 1.926], [-10, 15, 2.724], [7.6, -14, -0.349]]
const ROWS := [  # the houses of the Inn Quarter: x, z, turn, scale (js/stonebridge.js)
	[4.78, 45.38, 0.13, 3.73], [6.49, 45.17, 0.13, 3.52], [4.64, 52.73, 3.32, 3.74], [6.36, 52.42, 3.32, 3.58], [17.9, 42.55, -1.95, 3.75], [21.8, 46.35, 2.77, 3.7],
]
# The stick's way round a small thing (js/stonebridgewalk.js SLIP).
const DEEP := 7.0
const ASIDE := 2.6
const AHEAD := 0.25

var ground: Ground
var _side: int
var _what: PackedByteArray  # 0 open, 1 solid, 2 and on: what is built on that lot (or the portal)
var _fixed: PackedByteArray
var _edge: PackedByteArray  # beside a level's edge: no way leads there
var _lots: Array[Rect2i] = []
var _grid := AStarGrid2D.new()
var _boxes := {little = [], large = []}  # [middle, turn, half width, half depth]
var _slip := {}


func _init(of: Ground) -> void:
	ground = of
	_side = ground.side
	_fixed = ground._open.duplicate()
	for i in _fixed.size():
		_fixed[i] = 1 - mini(_fixed[i], 1)
	_edge.resize(_fixed.size())
	var h := ground._heights
	for i in _fixed.size() - _side - 1:
		if absf(h[i] - h[i + 1]) > STRIDE:
			_edge[i] = 1
			_edge[i + 1] = 1
		if absf(h[i] - h[i + _side]) > STRIDE:
			_edge[i] = 1
			_edge[i + _side] = 1
	_grid.region = Rect2i(0, 0, _side, _side)
	_grid.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	_grid.default_estimate_heuristic = AStarGrid2D.HEURISTIC_OCTILE
	_grid.default_compute_heuristic = AStarGrid2D.HEURISTIC_OCTILE
	_grid.jumping_enabled = true
	_grid.update()
	# (Row by row in stretches: one call for each square takes far longer.)
	for r in _side:
		var from := -1
		for c in _side + 1:
			var shut := c < _side and (_fixed[r * _side + c] == 1 or _edge[r * _side + c] == 1)
			if shut and from < 0:
				from = c
			elif not shut and from >= 0:
				_grid.fill_solid_region(Rect2i(from, r, c - from, 1))
				from = -1
	_what = _fixed.duplicate()
	for p: Array in D.PLACES.placed:
		var o: Dictionary = Places.outline(p[0], p.slice(1))
		var a := Vector2(o.corners[0][0], o.corners[0][1])
		var b := Vector2(o.corners[1][0], o.corners[1][1])
		var d := Vector2(o.corners[3][0], o.corners[3][1])
		var small: bool = LITTLE.any(func(l: String) -> bool: return (p[0] as String).begins_with(l))
		_boxes["little" if small else "large"].append([Vector2(o.mid[0], o.mid[1]), atan2(a.y - b.y, b.x - a.x), a.distance_to(b) / 2, a.distance_to(d) / 2])
	for r: Array in ROWS:
		_boxes.large.append([Vector2(r[0], r[1]), r[2], 0.321 * r[3], 0.401 * r[3]])
	for r: Array in CARTS:
		_boxes.little.append([Vector2(r[0], r[1]), r[2], 0.85, 1.55])


func _index(x: float, z: float) -> int:
	var c := roundi((x + ground.reach) / ground.cell)
	var r := roundi((z + ground.reach) / ground.cell)
	return r * _side + c if c >= 0 and r >= 0 and c < _side and r < _side else -1


func what(p: Vector2) -> int:
	var i := _index(p.x, p.y)
	return 1 if i < 0 else _what[i]


func blocked(p: Vector2) -> bool:
	return what(p) != 0


func height(p: Vector2) -> float:
	return ground.height(p.x, p.y)


# ---------- what is built ----------

## The lots as the save has them: an empty one is staked off, a building stands on its own, and one whose
## building stands elsewhere in town is bare.
func standing(plots: Array) -> void:
	for r in _lots:
		_put(r, func(i: int, _at: Vector2) -> int: return _fixed[i])
	_lots.clear()
	var spots := Places.place_spots(plots)
	for i in plots.size():
		var spot: Dictionary = spots.get(str(i), {})
		if plots[i] == null or not spot.has("lot"):
			continue
		var l: Array = spot.lot
		var box := [Vector2(l[0], l[1]), float(l[2]), l[3] / 2.0 + 0.3, l[4] / 2.0 + 0.3]
		var house := [box[0], box[1], (l[3] - LOT_MARGIN) / 2 + 0.35, (l[4] - LOT_MARGIN) / 2 + 0.35]
		var bare: bool = spot.has("m")
		var say := func(k: int, at: Vector2) -> int:
			return i + 2 if not bare and outside(house, at) < 0 else 0 if outside(box, at) < 0 else _fixed[k]
		_put(_around(box), say)
	var gate := Vector2(spots.portal.at[0], spots.portal.at[1])
	var stone := [gate, atan2(-gate.x, -gate.y) + Places.PORTAL.turn, 1.9, 0.9]
	_put(_around(stone), func(k: int, at: Vector2) -> int: return 99 if outside(stone, at) < 0 else _fixed[k])


func _around(box: Array) -> Rect2i:
	var r := Vector2.ONE * (Vector2(box[2], box[3]).length() + ground.cell)
	var a := Vector2i(((box[0] - r + Vector2.ONE * ground.reach) / ground.cell).floor())
	var b := Vector2i(((box[0] + r + Vector2.ONE * ground.reach) / ground.cell).ceil())
	return Rect2i(a, b - a + Vector2i.ONE).intersection(Rect2i(0, 0, _side, _side))


func _put(r: Rect2i, says: Callable) -> void:
	if not _lots.has(r):
		_lots.append(r)
	for row in range(r.position.y, r.end.y):
		for c in range(r.position.x, r.end.x):
			var i := row * _side + c
			_what[i] = says.call(i, Vector2(c, row) * ground.cell - Vector2.ONE * ground.reach)
			_grid.set_point_solid(Vector2i(c, row), _what[i] != 0 or _edge[i] == 1)


## How far a point is outside a box (less than 0: in it).
static func outside(b: Array, p: Vector2) -> float:
	var d: Vector2 = p - b[0]
	var c := cos(b[1])
	var s := sin(b[1])
	return maxf(absf(d.x * c - d.y * s) - b[2], absf(d.x * s + d.y * c) - b[3])


## The nearest open ground.
func beside(p: Vector2) -> Vector2:
	for r in range(1, 40):
		for i in 16:
			var at := p + Vector2.from_angle(TAU * i / 16) * r * 0.25
			if not blocked(at):
				return at
	return p


# ---------- step by step ----------

func can_step(from: Vector2, to: Vector2) -> bool:
	var w := what(to)
	# (Someone standing where a building has just been put up can walk about in it, and so out of it.)
	return (w == 0 or (w > 1 and w == what(from))) and absf(height(to) - height(from)) <= STRIDE


## One move: straight on if it can, else sliding along whatever is in the way.
func walk(from: Vector2, by: Vector2) -> Vector2:
	var n := maxi(1, ceili(by.length() / 0.2))
	var step := by / n
	for i in n:
		if can_step(from, from + step):
			from += step
		elif step.x and can_step(from, from + Vector2(step.x, 0)):
			from.x += step.x
		elif step.y and can_step(from, from + Vector2(0, step.y)):
			from.y += step.y
		else:
			break
	return from


## Whether one can go straight from one spot to another.
func clear(from: Vector2, to: Vector2, every := 0.2) -> bool:
	var n := maxi(1, ceili(from.distance_to(to) / every))
	var was := from
	for i in range(1, n + 1):
		var now := from.lerp(to, float(i) / n)
		if not can_step(was, now):
			return false
		was = now
	return true


## One move by the stick: caught on something small (a lamp, a bench, a stall) it goes round it. The way round
## is kept until it is passed or the stick clearly turns.
func steer(at: Vector2, by: Vector2) -> Vector2:
	var pace := by.length()
	if not pace:
		_slip = {}
		return at
	var way := by / pace
	var same: float = way.dot(_slip.way) if _slip else 0.0
	if same < cos(deg_to_rad(25)):
		_slip = {}
	if not _slip.get("to"):
		var on := walk(at, by)
		if walk(at, way * AHEAD).distance_to(at) >= AHEAD * 0.5:
			_slip = {way = way, went = on - at}
			return on
		if _slip.has("none") and same > 0.998 and at.distance_to(_slip.none) < 0.1:
			return on
		var round_it := _round(at, way, _slip.get("went", Vector2.ZERO))
		if round_it.is_empty():
			_slip = {way = way, went = on - at, none = at}
			return on
		_slip = {way = way, to = round_it}
	var left := pace
	while _slip.to and left > 1e-6:
		var goal: Vector2 = _slip.to[0]
		var now := at.move_toward(goal, left)
		if not clear(at, now, 0.05):
			_slip = {}
			return at
		left -= at.distance_to(now)
		at = now
		if now == goal:
			_slip.to.pop_front()
	if _slip.to:
		return at
	_slip = {way = way, went = way}
	return walk(at, way * left)


func _small(p: Vector2) -> bool:
	if what(p) > 1 or p.length() >= ground.reach - 0.3:
		return false
	var near := func(list: Array) -> float:
		var out := INF
		for b: Array in list:
			out = minf(out, outside(b, p))
		return out
	var far: float = near.call(_boxes.large)
	for l: Array in D.PLACES.lots:  # (the stakes of an empty lot)
		if outside([Vector2(l[0], l[1]), float(l[2]), l[3] / 2.0 + 0.3, l[4] / 2.0 + 0.3], p) < 0:
			return far > 0.3
	var d: float = near.call(_boxes.little)
	return d < 0.8 and d < far


func _round(at: Vector2, way: Vector2, went: Vector2) -> Array:
	var hit := 0.05
	while hit < 0.4 and not blocked(at + way * hit):
		hit += 0.05
	if hit >= 0.4 or not _small(at + way * hit):
		return []
	var past := hit
	while past < DEEP and blocked(at + way * past):
		if not _small(at + way * past):
			return []
		past += 0.1
	past += 0.1
	var beside := Vector2(-way.y, way.x)
	var a := 0.15
	while a <= ASIDE:
		for side: float in [a, -a]:
			for part: float in [1, 0.75, 0.5, 0.25, 0.1, 0]:
				var mid := at + beside * side + way * past * part
				if (mid - at).dot(went) < -0.3 * mid.distance_to(at) * went.length():
					continue
				if blocked(mid) or not clear(at, mid, 0.05):
					continue
				for back: float in [1, 0.5, 0]:
					var end := at + beside * side * back + way * past
					if (mid - at).dot(end - mid) >= 0 and not blocked(end) and clear(mid, end, 0.05):
						return [mid, end]
		a += 0.15
	return []


# ---------- a whole way ----------

func _open_near(p: Vector2, most: int) -> Vector2i:
	var at := Vector2i(roundi((p.x + ground.reach) / ground.cell), roundi((p.y + ground.reach) / ground.cell))
	for r in most + 1:
		var best := Vector2i(-1, -1)
		var far := INF
		for dx in range(-r, r + 1):
			for dy in range(-r, r + 1):
				var c := at + Vector2i(dx, dy)
				if maxi(absi(dx), absi(dy)) == r and _grid.is_in_boundsv(c) and not _grid.is_point_solid(c):
					var spot := _spot(c)
					if spot.distance_to(p) < far and absf(height(spot) - height(p)) < 1:
						far = spot.distance_to(p)
						best = c
		if best.x >= 0:
			return best
	return Vector2i(-1, -1)


func _spot(c: Vector2i) -> Vector2:
	return Vector2(c) * ground.cell - Vector2.ONE * ground.reach


## Corners to head for in turn, the last the goal (or the nearest spot to it one can stand on); none when there
## is no way.
func route(from: Vector2, to: Vector2) -> Array[Vector2]:
	var out: Array[Vector2] = []
	var a := _open_near(from, 6)
	var b := _open_near(to, 16)
	if a.x < 0 or b.x < 0:
		return out
	var ids := _grid.get_id_path(a, b)
	if ids.is_empty():
		return out
	var pts: Array[Vector2] = []
	for i in ids.size():
		if i == 0 or i == ids.size() - 1 or Vector2(ids[i] - ids[i - 1]).normalized().distance_to(Vector2(ids[i + 1] - ids[i]).normalized()) > 0.01:
			pts.append(_spot(ids[i]))
	if not blocked(to) and absf(height(to) - height(pts[-1])) <= STRIDE:
		pts[-1] = to
	# Only the corners: skip every point that can be walked to straight from the last kept.
	var at := from
	for i in pts.size():
		if i < pts.size() - 1 and clear(at, pts[i + 1], 0.05):
			continue
		if pts[i].distance_to(at) > 0.01:
			out.append(pts[i])
			at = pts[i]
	return out
