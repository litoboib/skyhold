extends RefCounted
## Walking in Stonebridge step by step (js/stonebridgewalk.js): straight on, sliding along what is in the way, and by
## the stick slipping round small things (lamps, benches, stalls). A whole way: stonebridgeroute.gd. Points are
## [x, z] as plain numbers.

const Block = preload("stonebridgeblock.gd")
const D = preload("data.gd")
const Ground = preload("stonebridgeground.gd")
const J = preload("js.gd")
const Places = preload("townplaces.gd")
const SB = preload("stonebridge.gd")

const SLIP := {
	"deep": 7.0,  # the furthest on it is looked for whether the way is open again
	"aside": 2.6,  # the furthest step aside to get round it
	"ahead": 0.25,  # how far ahead it looks: the same at any frame rate, and room to turn aside
	"held": 0.5,  # slowed to less than this part of the pace counts as caught
}
static var TURN := cos(25 * PI / 180)  # the stick turned further than this: choose again
## The models one slips round. Every other one (houses, walls, stairs, the fountain) stops walkers.
const LITTLE := ["market-stall", "notice-board", "tree-cypress"]  # (and Places.SMALL)

# Everything the game draws in town, seen from above: [x, z, half width, half depth, cos and sin of its turn].
static var _little: Array = []
static var _large: Array = []


## One step of walking from (x, z) by (dx, dz): straight on if it can, else sliding along whatever is in the way,
## else standing still. Returns where the champion ends and the height they stand at: [x, z, y].
static func walk(x: float, z: float, dx: float, dz: float) -> Array:
	var n := maxi(1, ceili(J.hypot(dx, dz) / 0.25))
	var sx := dx / n
	var sz := dz / n
	for i in n:
		if Block.can_step(x, z, x + sx, z + sz):
			x += sx
			z += sz
		elif sx and Block.can_step(x, z, x + sx, z):
			x += sx
		elif sz and Block.can_step(x, z, x, z + sz):
			z += sz
		else:
			break
	return [x, z, Ground.height_at(x, z)]


# ---------- slipping round small things ----------

static func _things() -> void:
	if _large:
		return
	for p: Array in D.PLACES.placed:
		if Places.hung(p[0]):
			continue
		var o := Places.outline(p[0], p.slice(1))
		var a: Array = o.corners[0]
		var b: Array = o.corners[1]
		var d: Array = o.corners[3]
		var small: bool = p[0] in Places.SMALL or LITTLE.any(func(l: String) -> bool: return p[0].begins_with(l))
		_box(
			_little if small else _large, o.mid[0], o.mid[1], atan2(a[1] - b[1], b[0] - a[0]),
			J.hypot(b[0] - a[0], b[1] - a[1]) / 2, J.hypot(d[0] - a[0], d[1] - a[1]) / 2)
	for r: Array in SB.ROWS:
		_box(_large, r[0], r[1], r[2], 0.321 * r[3], 0.401 * r[3])
	for r: Array in SB.CARTS:
		_box(_little, r[0], r[1], r[2], 0.85, 1.55)


static func _box(list: Array, x: float, z: float, turn: float, hw: float, hd: float) -> void:
	list.append([x, z, hw, hd, cos(turn), sin(turn)])


## How far a point is outside the nearest of these boxes (0 or less: in it).
static func _near(list: Array, x: float, z: float) -> float:
	var out := INF
	for b: Array in list:
		var dx: float = x - b[0]
		var dz: float = z - b[1]
		out = minf(out, maxf(absf(dx * b[4] - dz * b[5]) - b[2], absf(dx * b[5] + dz * b[4]) - b[3]))
	return out


## Whether what blocks a point is a small thing: nearer to one than to anything large.
static func small_at(x: float, z: float) -> bool:
	if Block.built_at(x, z) != null or Ground.edge_left(x, z) <= 0 or Ground.in_water(x, z):
		return false
	_things()
	var far := _near(_large, x, z)
	# (the stakes of an empty lot are in the grid only)
	if Block.solid_at(x, z) > 1:
		return far > 0.3
	var d := _near(_little, x, z)
	return d < 0.8 and d < far


# Whether the way from one point to another is clear, looked at as finely as the slowest walk.
static func _straight(x0: float, z0: float, x1: float, z1: float) -> bool:
	return Block.clear(x0, z0, x1, z1, 0.04)


# The shortest way round the small thing just ahead (ux, uz: the way the stick points): aside, then on past it.
# {} if what is ahead is not small, or there is no room beside it.
static func _slip_round(x: float, z: float, ux: float, uz: float, went: Array) -> Dictionary:
	var hit := 0.05
	while hit < 0.4 and not Block.blocked(x + ux * hit, z + uz * hit):
		hit += 0.05
	if hit >= 0.4 or not small_at(x + ux * hit, z + uz * hit):
		return {}
	# How far on the way ahead is open again. (A small thing against a building stops one, as the building
	# behind it would.)
	var past := hit
	while past < SLIP.deep and Block.blocked(x + ux * past, z + uz * past):
		if not small_at(x + ux * past, z + uz * past):
			return {}
		past += 0.1
	past += 0.1
	var a := 0.15
	while a <= SLIP.aside:
		for side: float in [a, -a]:
			# Slantwise if there is room, else straight aside first; then on past it, or back in behind.
			for part: float in [1.0, 0.75, 0.5, 0.25, 0.1, 0.0]:
				var mx := x - uz * side + ux * (past * part)
				var mz := z + ux * side + uz * (past * part)
				var dx := mx - x
				var dz := mz - z
				if dx * went[0] + dz * went[1] < -0.3 * J.hypot(dx, dz) * J.hypot(went[0], went[1]):
					continue
				if Block.blocked(mx, mz) or not _straight(x, z, mx, mz):
					continue
				for back: float in [1.0, 0.5, 0.0]:
					var ex := x - uz * (side * back) + ux * past
					var ez := z + ux * (side * back) + uz * past
					# (never out and sharply back in again)
					if dx * (ex - mx) + dz * (ez - mz) < 0:
						continue
					if not Block.blocked(ex, ez) and _straight(mx, mz, ex, ez):
						return {"to": [[mx, mz], [ex, ez]], "ux": ux, "uz": uz}
		a += 0.15
	return {}


## One step of walking by the stick: as walk(), but caught on something small it goes round it. The way round is
## chosen once and kept until it is passed or the stick clearly turns. slip: {} at first, then what the last step
## gave. Returns {x, z, slip}.
static func steer(x: float, z: float, dx: float, dz: float, slip: Dictionary) -> Dictionary:
	var pace := J.hypot(dx, dz)
	if not pace:
		return {"x": x, "z": z, "slip": {}}
	var ux := dx / pace
	var uz := dz / pace
	var same: float = ux * slip.ux + uz * slip.uz if slip else 0.0
	if same < TURN:
		slip = {}
	if not slip.get("to"):
		var p := walk(x, z, dx, dz)
		var q := walk(x, z, ux * SLIP.ahead, uz * SLIP.ahead)
		var went := [p[0] - x, p[1] - z]
		var on := {"to": [], "ux": ux, "uz": uz, "went": went}
		if J.hypot(q[0] - x, q[1] - z) >= SLIP.ahead * SLIP.held:
			return {"x": p[0], "z": p[1], "slip": on}
		# (none: still there, pushing the same way within a few degrees)
		if slip.has("none") and same > 0.998 and J.hypot(x - slip.none[0], z - slip.none[1]) < 0.1:
			return {"x": p[0], "z": p[1], "slip": slip}
		slip = _slip_round(x, z, ux, uz, slip.get("went", [0.0, 0.0]))
		if not slip:
			on.none = [x, z]
			return {"x": p[0], "z": p[1], "slip": on}
	var to: Array = slip.to.duplicate()
	var left := pace
	while to and left > 1e-6:
		var d := J.hypot(to[0][0] - x, to[0][1] - z)
		var k := left / d if d > left else 1.0
		var nx: float = x + (to[0][0] - x) * k
		var nz: float = z + (to[0][1] - z) * k
		# Something came in the way (a building just put up): think again on the next step.
		if not _straight(x, z, nx, nz):
			return {"x": x, "z": z, "slip": {}}
		x = nx
		z = nz
		left -= d * k
		if k == 1:
			to.pop_front()
	if to:
		slip = slip.duplicate()
		slip.to = to
		return {"x": x, "z": z, "slip": slip}
	var p := walk(x, z, ux * left, uz * left)
	return {"x": p[0], "z": p[1], "slip": {"to": [], "ux": ux, "uz": uz, "went": [ux, uz]}}
