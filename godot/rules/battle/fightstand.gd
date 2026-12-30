## Where a champion stands and how they move in a fight, when nobody has given them an order (js/fightstand.js). Those who
## fight hand to hand take a place of their own round their monster. Those who shoot, cast or heal keep the spot they
## have until there is a reason to leave it, and give ground when a monster comes close: away from all that are near, not
## into a wall, and until they are safely clear. Everybody takes a moment, always the same for the same champion, to
## notice that a fight has begun. Numbers: RAID.stand.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const Manner := preload("res://rules/battle/manner.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const EDGE := 20.0  # the town's edge is as good as a wall: a walker stops this short of it
static var K: Dictionary = Tables.RAID.stand
static var MOST: float = Tables.DELVE.leash - K.leash


static func _free(from: Variant, p: Dictionary) -> bool:
	var R := F.R
	return (
		p.x >= EDGE and p.y >= EDGE and p.x <= R.w - EDGE and p.y <= R.h - EDGE
		and DelveWalk.d_walk(p.x, p.y, true) and DelveWalk.d_clear(from, p)
	)


## The spot a champion holds (u.tether), for one who holds their ground on a level the player leads the party through;
## null for everybody else, and while they go after a shooter (hunt).
static func _tether(u: F.Body) -> Variant:
	return u.tether if F.R.ex and not F.R.auto and u.stance != "engage" and not u.hunt else null


## Spot p, or as far toward it as a leash round t allows.
static func _within(t: Variant, p: Dictionary) -> Dictionary:
	var d := F.rdist(p, t) if t else 0.0
	return {x = t.x + ((p.x - t.x) * MOST) / d, y = t.y + ((p.y - t.y) * MOST) / d} if d > MOST else p


## A step toward (x, y). One who holds their ground goes no further from their spot than their leash allows: they stop
## there, rather than being called back.
static func _go(u: F.Body, x: float, y: float, spd: float, dt: float) -> void:
	var t: Variant = _tether(u)
	var p := _within(t, {x = x, y = y})
	if t and p.x != x and F.rdist(u, p) < 3:
		return
	RaidMove.raid_move_to(u, p.x, p.y, spd, dt)


## Whether champion u has noticed the fight yet: the first moment of one, they have not.
static func _awake(u: F.Body) -> bool:
	var R := F.R
	if u == R.lead and not R.auto:
		return true  # (the player's own champion never hesitates)
	if not R.t - u.foughtAt < K.lull:
		u.notice = R.t + Manner.between(K.react, Manner.manner(u.name)[0])
	u.foughtAt = R.t
	return R.t >= u.notice


## Champion u goes for monster foe hand to hand, striking from `reach`: to their own place round it, apart from the
## others who are on it. True once they can strike.
static func close_in(u: F.Body, foe: F.Body, reach: float, alive: Array, dt: float) -> bool:
	var ready := _awake(u)
	var d := F.rdist(u, foe)
	u.fights = foe
	if not ready:
		return d <= reach
	# Their place: on the side they come from, moved round by whoever is there already (of two, the one who comes earlier
	# in the party keeps theirs).
	var a := Num.at2(u.y - foe.y, u.x - foe.x)
	var crowded := false
	var me := alive.find(u)
	for i in alive.size():
		var o: F.Body = alive[i]
		if o == u or o.fights != foe or F.rdist(o, foe) > reach + K.ring:
			continue
		if F.rdist(o, u) < K.apart:
			crowded = true
		if i > me:
			continue
		var off := Num.turned(Num.at2(o.y - foe.y, o.x - foe.x), a)
		if absf(off) < K.arc:
			a += (K.arc - absf(off)) * (-1.0 if off < 0 else 1.0)
	if d <= reach and not crowded:
		return true
	var at := {x = foe.x + Num.cs(a) * (reach - 3), y = foe.y + Num.sn(a) * (reach - 3)}
	var p: Variant = at if _free(foe, at) else foe
	if d > reach:
		_go(u, p.x, p.y, u.spd, dt)
	elif F.rdist(u, p) > 4:
		_go(u, p.x, p.y, u.spd * K.shuffle, dt)
	return d <= reach


## The way out for one who is pressed: away from every monster near, the nearer the more, and a little toward the party's
## own side (away: one long); round to either hand where a wall is in it.
static func _way_out(u: F.Body, foes: Array, away: Dictionary) -> Variant:
	var x := 0.0
	var y := 0.0
	for g: F.Body in foes:
		var d := F.rdist(u, g)
		if d >= K.sense or d < 0.01:
			continue
		var w: float = (K.sense - d) / K.sense / d
		x += (u.x - g.x) * w
		y += (u.y - g.y) * w
	# (Toward their own side only where that is not back at the monsters.)
	if x * away.x + y * away.y >= 0:
		x += away.x * K.home
		y += away.y * K.home
	var a := Num.at2(y, x)
	for turn: float in [0.0, 0.6, -0.6, 1.2, -1.2]:
		var p := {x = u.x + Num.cs(a + turn) * K.flee, y = u.y + Num.sn(a + turn) * K.flee}
		if _free(u, p):
			return p
	return null


## The way out for one whose leash, or a wall, ends the straight way: of the ways all round them that they can walk and
## that stay on their leash, the one that leaves every monster furthest off at its end, past none of them closer than
## `room`; in a corner with no such way, they push out past the monster's side. They keep to a way once taken unless
## another is clearly better, and stay where they are when none is better than standing.
static func _way_round(u: F.Body, foes: Array, t: Variant, nd: float, room: float) -> Variant:
	var best: Variant = null
	var most := nd
	for i in int(K.ways):
		var a: float = (i / K.ways) * 2 * PI
		for far: float in [K.flee, K.flee / 2]:
			var p := _within(t, {x = u.x + Num.cs(a) * far, y = u.y + Num.sn(a) * far})
			if F.rdist(u, p) < K.near or not _free(u, p):
				continue
			var mid := {x = (u.x + p.x) / 2, y = (u.y + p.y) / 2}
			if foes.any(func(g: F.Body) -> bool: return F.rdist(mid, g) < room):
				continue
			var off := INF
			for g: F.Body in foes:
				off = minf(off, F.rdist(p, g))
			if not is_nan(u.way) and absf(Num.turned(u.way, a)) < 0.01:
				off += K.same
			if off > most:
				best = p
				most = off
				u.way = a
	if best:
		return best
	return _way_round(u, foes, t, nd, 0) if room else null


## Where one who shoots, casts or heals fights from when the party's shape (home: their place in it) will not do, because
## the player walks the leader about in the fight, or did (led) and the place is now in front: behind whoever holds the
## front (the tank, else the leader), on the side away from the monsters, or nearer where a wall is in the way (the owner,
## 28 December 2026). Null when their place in the shape will do, or there is nobody to stand behind.
static func behind(u: F.Body, home: Variant, foes: Array, alive: Array) -> Variant:
	var R := F.R
	var front: F.Body = F.first(alive, func(o: F.Body) -> bool: return o != u and o.beh == "tank")
	if not front and R.lead != u:
		front = R.lead
	if not front or foes.is_empty():
		return null
	var mid := {x = 0.0, y = 0.0}
	for g: F.Body in foes:
		mid.x += g.x
		mid.y += g.y
	mid.x /= foes.size()
	mid.y /= foes.size()
	if not R.dest and not (R.lead.led and F.rdist(home, mid) < F.rdist(front, mid)):
		return null
	var a := Num.at2(front.y - mid.y, front.x - mid.x)
	var far: float = K.reach[u.beh]
	var hand := -1.0 if u.beh == "healer" else 1.0
	var aggro: float = Tables.RAID.aggroR
	var quiet := R.gobs.filter(
		func(g: F.Body) -> bool: return not g.dead and not g.aggro and F.rdist(g, front) < far + 2 * aggro
	)
	# (Straight back first, then to either hand; never where they would wake a sleeping monster.)
	for k: float in [1.0, 0.75, 0.5]:
		for turn: float in K.behind:
			var w := a + turn * hand
			var p := {x = front.x + Num.cs(w) * far * k, y = front.y + Num.sn(w) * far * k}
			if _free(front, p) and not quiet.any(func(g: F.Body) -> bool: return F.rdist(g, p) < aggro + K.clear):
				return p
	return null


## Champion u shoots, casts or heals from behind the fighters. spot: where the party's shape would have them; near: the
## nearest monster, nd away; stay: they are fine where they are. Gives back 'kite' while they give ground, else 'back'.
static func stand_back(
	u: F.Body, spot: Dictionary, near: F.Body, nd: float, foes: Array, away: Dictionary, stay: bool, dt: float
) -> String:
	var ready := _awake(u)
	var kite: float = Tables.RAID.kiteAt
	# Pressed: they give ground until they are well clear, not only one step out of reach.
	if nd < kite:
		u.pressed = true
	elif nd >= kite + K.clear:
		u.pressed = false
		u.round = false
	if u.pressed and nd < kite + K.clear:
		var t: Variant = _tether(u)
		var way: Variant = _way_out(u, foes, away)
		var straight: Variant = _within(t, way) if way else null
		# (Where their leash ends that way before it takes them any further from the monster, or a wall stands in every
		# such way: round, and so on until they are clear, not to and fro.)
		if not straight or not _free(u, straight) or F.rdist(straight, near) < nd + K.near:
			u.round = true
		var p: Variant = _way_round(u, foes, t, nd, K.pass) if u.round else straight
		# (Running from one right beside them; only stepping back from one that has not come so near. In a corner with
		# no way out they stand, and shoot from there.)
		if p:
			_go(u, p.x, p.y, u.spd * (K.run if nd < kite else 1.0), dt)
		u.moving = false
		return "kite"
	# Else they keep their spot, and walk only once the fight has moved on a good way.
	var out := F.rdist(u, spot)
	if stay or out <= K.near:
		u.moving = false
	elif ready and out > K.slack:
		u.moving = true
	if u.moving:
		# (Not through the monsters: a step that brings one of them close is not taken.)
		var from := {x = u.x, y = u.y}
		var k := minf(1, K.near / out)
		var q := {x = u.x + (spot.x - u.x) * k, y = u.y + (spot.y - u.y) * k}
		var safe: float = kite + K.clear
		if foes.any(func(g: F.Body) -> bool: return F.rdist(q, g) < safe and F.rdist(q, g) < F.rdist(u, g)):
			u.moving = false
		else:
			_go(u, spot.x, spot.y, u.spd, dt)
			# (Nor one that does so on the way round a house: they stay where they were.)
			if foes.any(func(g: F.Body) -> bool: return F.rdist(u, g) < safe and F.rdist(u, g) < F.rdist(from, g)):
				u.moving = false
				u.x = from.x
				u.y = from.y
	return "back"
