extends RefCounted
## Stonebridge's ground (js/stonebridgeground.js): how much of it the game draws, how high it lies at any point,
## the stairs between its levels, and where the canal is.

const SB = preload("stonebridge.gd")

## The ground the game draws: circles [x, z, radius]. A part of town that opens later adds its own.
const DRAWN := [[0.0, 0.0, 58.0]]
const RIM := 1.0  # walkers stop this far inside the rim: room for a body and its ring
const LANDING := 0.5  # behind a stair's top step, a landing this deep joins it to the level above

## Every stair the game has, on the lower ground: from its top edge's middle (x, z) it heads downhill (dx, dz)
## for len, width wide, from height top to bottom. (The College's gate stair is not drawn yet: not here either.)
static var STAIRS: Array = [
	_stair("Grand Stair", SB.at(0, SB.TERRACE.edge - 0.25), SB.facing(0), 5.4),
	_stair("Church Stair", SB.at(42, SB.TERRACE.edge - 0.25), SB.facing(42), 3.6),
	_stair(
		"Ring Road West Steps",
		SB.at(SB.TERRACE.from, SB.RING), SB.facing(SB.TERRACE.from) - PI / 2, SB.STREET + 1.4, SB.TERRACE.height, 0, 0.7),
	_stair(
		"Ring Road East Steps",
		SB.at(SB.TERRACE.to, SB.RING), SB.facing(SB.TERRACE.to) + PI / 2, SB.STREET + 1.4, SB.TERRACE.height, 0, 0.7),
	_stair("Quay Steps", SB.at(88, SB.QUAY.edge), SB.inward(88), SB.STREET + 0.4, 0, SB.QUAY.height),
]


static func _stair(
	name: String, top_at: Array, dir: float, width: float, top: float = SB.TERRACE.height, bottom := 0.0,
	run: float = SB.TERRACE.run
) -> Dictionary:
	var n := floorf(absf(top - bottom) / SB.TERRACE.rise + 0.5)
	var length := n * run
	return {
		"name": name, "x": top_at[0], "z": top_at[1], "dx": -sin(dir), "dz": -cos(dir), "width": width, "len": length,
		"top": top, "bottom": bottom, "rise": absf(top - bottom) / n,
		# (no point of it is further from its top than this)
		"far": pow(length + LANDING, 2) + pow(width / 2, 2) + 0.01,
	}


## How far a point is inside the edge of what can be walked (below 0: beyond it).
static func edge_left(x: float, z: float) -> float:
	var left := -INF
	for d: Array in DRAWN:
		left = maxf(left, d[2] - RIM - sqrt((x - d[0]) * (x - d[0]) + (z - d[1]) * (z - d[1])))
	return left


## Whether a bearing lies on a level's arc (arcs may cross north).
static func in_arc(l: Dictionary, deg: float) -> bool:
	if l.from > l.to:
		return deg >= l.from or deg <= l.to
	return deg >= l.from and deg <= l.to


static func in_level(l: Dictionary, x: float, z: float) -> bool:
	var r := x * x + z * z
	# (Its distance first: working out a bearing takes longer.)
	return r > l.edge * l.edge and r < l.out * l.out and in_arc(l, SB.bearing(x, z))


## The height of the ground (not counting stairs) at a point.
static func ground_y(x: float, z: float) -> float:
	for l: Dictionary in SB.LEVELS:
		if in_level(l, x, z):
			return l.height
	return 0.0


## The stair a point stands on, with how far down it is (0 at the top, 1 at the foot); {} for none.
static func stair_at(x: float, z: float) -> Dictionary:
	for s: Dictionary in STAIRS:
		var px: float = x - s.x
		var pz: float = z - s.z
		if px * px + pz * pz > s.far:
			continue
		var along: float = px * s.dx + pz * s.dz
		var across: float = px * -s.dz + pz * s.dx
		if along >= -LANDING and along <= s.len and absf(across) <= s.width / 2:
			return {"stair": s, "down": maxf(0, along) / s.len}
	return {}


## The height a champion stands at: on a stair, partway down it; elsewhere, the ground's.
static func height_at(x: float, z: float) -> float:
	var on := stair_at(x, z)
	if on:
		return on.stair.top + (on.stair.bottom - on.stair.top) * on.down
	return ground_y(x, z)


## The height of the ground all round a point, as far as `room`, if it is the same everywhere there; else (by a stair, a
## level's edge or the canal) -1.
static func flat_round(x: float, z: float, room: float) -> float:
	var r := sqrt(x * x + z * z)
	if r > SB.QUAY.canal[0] - 1 - room:
		return -1
	for s: Dictionary in STAIRS:
		if pow(x - s.x, 2) + pow(z - s.z, 2) < pow(sqrt(s.far) + room, 2):
			return -1
	var out := 0.0
	for l: Dictionary in SB.LEVELS:
		if r < l.edge - room or r > l.out + room:
			continue
		if r < l.edge + room or r > l.out - room:
			return -1
		var deg := SB.bearing(x, z)
		for side: float in [l.from, l.to]:
			# (how far from the line along its side)
			var off := absf(fposmod(deg - side + 180, 360) - 180)
			if off < 90 and r * sin(off * PI / 180) < room:
				return -1
		if in_arc(l, deg):
			out = l.height
			break
	return out


## Whether a point is inside the town wall (the mist lies outside).
static func in_town(x: float, z: float) -> bool:
	return sqrt(x * x + z * z) < SB.WALL - 1


## Whether a point is in the canal (the River Gate street crosses it on its bridge).
static func in_water(x: float, z: float) -> bool:
	var r := sqrt(x * x + z * z)
	var deg := SB.bearing(x, z)
	return (
		in_arc(SB.QUAY, deg)
		and r > SB.QUAY.canal[0]
		and r < SB.QUAY.canal[1]
		and absf(r * sin((deg - 88) * PI / 180)) > SB.STREET / 2 + 0.4
	)
