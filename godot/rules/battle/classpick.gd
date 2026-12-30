## Whom, or which spot, a class's own skill would take right now (js/classpick.js). The skill itself asks this as it is
## used, and so does the screen while the player holds its button: what is shown is what is struck.
## at: the spot the player aims at, or null: then the skill finds its own target. force: the player asked for it.
## Answers {at: where it lands, hit: who it takes, g: the one it is for, a: which way it flies}, or null.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Aim := preload("res://rules/battle/aim.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const SNAP := 45.0  # how near the thumb's spot a monster must stand to be the one meant


static func monsters_near(o: Variant, list: Array, r: float) -> Array:
	return list.filter(func(g: F.Body) -> bool: return not g.dead and F.rdist(g, o) < r)


static func _one(g: Variant) -> Variant:
	return {at = g, g = g, hit = [g]} if g else null


static func _nearest(at: Variant, list: Array) -> Array:
	return Num.steady(list, func(a: F.Body, b: F.Body) -> bool: return F.rdist(a, at) < F.rdist(b, at))


## The one takes() is for, or null.
static func takes_one(u: F.Body, k: Dictionary, foes: Array, at: Variant, force: bool) -> F.Body:
	var p: Variant = takes(u, k, foes, at, force)
	return p.get("g") if p else null


## Of equals, a player means the boss, then whoever is nearest.
static func _in_turn(u: F.Body, foes: Array, r: float, force: bool) -> Array:
	var near := monsters_near(u, foes, r)
	return _nearest(u, near) if force else near


## The area, on a monster within reach, with the most in it, each counting for worth(it).
static func _thickest(u: F.Body, k: Dictionary, foes: Array, at: Variant, force: bool, worth: Callable) -> Variant:
	if at:
		return {at = at, hit = Aim.in_area(at, k.range)}
	var best: F.Body = null
	var most := 0.0
	for g: F.Body in _in_turn(u, RaidMove.unblocked(u, foes), Tables.RAID.shootRange, force):
		var n := 0.0
		for o: F.Body in monsters_near(g, foes, k.range):
			n += worth.call(o) * (2.0 if force and o.boss else 1.0)
		if n > most:
			best = g
			most = n
	return {at = best, g = best, hit = monsters_near(best, foes, k.range)} if best else null


## Those near the thumb's spot, the nearest to it first.
static func _meant(u: F.Body, at: Dictionary, r: float) -> Array:
	return _nearest(at, Aim.in_area(at, SNAP)).filter(func(g: F.Body) -> bool: return F.rdist(g, u) < r + SNAP)


static func _in_sight(u: F.Body) -> Callable:
	return func(g: F.Body) -> bool: return DelveWalk.d_clear(u, g)


## What champion u's skill k would take, or null: nobody.
static func takes(u: F.Body, k: Dictionary, foes: Array, at: Variant, force: bool) -> Variant:
	var far: float = Tables.RAID.shootRange
	match k.type:
		"spin", "repel":
			return {at = u, hit = monsters_near(u, foes, k.range)}
		"rush":
			return _rush(u, k, foes, at, force)
		"finish":
			return _finish(u, k, foes, force)
		"bleed":
			var reach: float = Tables.RAID.hand if u.beh == "melee" else far
			var ok := func(g: F.Body) -> bool:
				if F.rdist(g, u) >= reach:
					return false
				return force or (
					g.hp > u.atk * 2 and not g.dots.any(func(d: Dictionary) -> bool: return d.id == k.id)
				)
			return _one(F.least(foes.filter(ok), func(g: F.Body) -> float: return -g.hp))
		"step":
			return _step(u, k, foes, at, force)
		"pin":
			return _pin(u, foes, at, force)
		"line":
			return _line(u, k, foes, at, force)
		"rain":
			# (Where the slowed and the pinned stand, more arrows of the rain find them.)
			var slow := func(o: F.Body) -> float: return 1.5 if o.slow > 0 or o.pin > 0 else 1.0
			return _thickest(u, k, foes, at, force, slow)
		"hands":
			var walks := func(o: F.Body) -> float: return 0.3 if o.rng else 1.0
			return _thickest(u, k, foes, at, force, walks)
		"blink":
			var to: Variant = _towards(u, at) if at else ClassSkills.dangerless(u, k.reach, foes)
			return {at = to, hit = []} if to else null
		"raise":
			if not ClassSkills.may_raise(u):
				return null
			var fallen := F.R.gobs.filter(
				func(g: F.Body) -> bool: return ClassSkills.corpse(g) and F.rdist(g, u) < k.reach
			)
			return _one(F.least(fallen, func(g: F.Body) -> float: return F.rdist(g, u)))
		"bones":
			var best: Variant = null
			for o: F.Body in ClassSkills.risen():
				var hit := monsters_near(o, foes, k.range)
				if hit and (not best or hit.size() > best.hit.size()):
					best = {at = o, g = o, hit = hit}
			return best
		"touch":
			if at:
				return _one(F.first(_meant(u, at, far), _in_sight(u)))
			var worth := monsters_near(u, RaidMove.unblocked(u, foes), far).filter(
				func(g: F.Body) -> bool: return not g.feeble > 0 and (force or g.boss or g.hp > u.atk * 3)
			)
			return _one(F.least(worth, func(g: F.Body) -> float: return -g.atk * (3.0 if g.boss else 1.0)))
	return null


static func _rush(u: F.Body, k: Dictionary, foes: Array, at: Variant, force: bool) -> Variant:
	if at:
		return _one(F.first(_meant(u, at, k.reach), _in_sight(u)))
	# By themselves: not into a crowd or a red circle.
	var zones := [] if force else Kit.danger_spots()
	var open := monsters_near(u, foes, k.reach).filter(
		func(g: F.Body) -> bool:
			return (
				DelveWalk.d_clear(u, g)
				and (force or (monsters_near(g, foes, 60).size() <= 3 and not Kit.spot_on(g, zones, 20)))
			)
	)
	var far := open.filter(func(g: F.Body) -> bool: return F.rdist(g, u) > 60)
	# First whoever is after a friend who should not be hit.
	for g: F.Body in far:
		if g.tgt and not g.tgt.dead and not g.tgt.clone and g.tgt.beh != "tank" and g.tgt.beh != "melee":
			return _one(g)
	return _one(RaidMove.raid_nearest_gob(u, open if force else far))


static func _finish(u: F.Body, k: Dictionary, foes: Array, force: bool) -> Variant:
	var reach := foes.filter(
		func(g: F.Body) -> bool: return not g.dead and F.rdist(g, u) < Tables.RAID.hand + RaidFight.wider(g)
	)
	# (Not wasted on one that the next blow fells anyway.)
	var ripe := reach.filter(func(g: F.Body) -> bool: return g.hp / g.max < k.below and (force or g.hp > u.atk))
	if ripe:
		return _one(F.least(ripe, func(g: F.Body) -> float: return -g.hp))
	return _one(RaidMove.raid_nearest_gob(u, reach)) if force else null


static func _step(u: F.Body, k: Dictionary, foes: Array, at: Variant, force: bool) -> Variant:
	if at:
		return _one(F.first(_meant(u, at, k.reach), _in_sight(u)))
	foes = RaidMove.unblocked(u, foes)
	if k.get("breaks"):
		var chanter := RaidCasts.casting_near(u, foes, k.reach, not force)
		if chanter:
			return _one(chanter)
	for o: F.Body in foes:
		if o.tgt and o.tgt != u and o.tgt.beh != "tank" and F.rdist(o, u) < k.reach:
			return _one(o)
	var near := foes.filter(func(o: F.Body) -> bool: return F.rdist(o, u) < k.any)
	return _one(F.least(near, func(o: F.Body) -> float: return -F.rdist(o, u)))


static func _pin(u: F.Body, foes: Array, at: Variant, force: bool) -> Variant:
	var far: float = Tables.RAID.shootRange
	# (No arrow goes through a wall.)
	if at:
		return _one(F.first(_meant(u, at, far), _in_sight(u)))
	var free := monsters_near(u, foes, far).filter(
		func(g: F.Body) -> bool: return DelveWalk.d_clear(u, g) and (force or (not g.boss and not g.pin > 0))
	)
	# A lit powder goblin bursts where it is held; else whoever runs at the ones at the back.
	for g: F.Body in free:
		if g.fuse and not g.windup:
			return _one(g)
	for g: F.Body in free:
		if not g.rng and g.tgt and g.tgt.beh != "tank" and F.rdist(g, g.tgt) > 40:
			return _one(g)
	return _one(RaidMove.raid_nearest_gob(u, free)) if force else null


static func _line(u: F.Body, k: Dictionary, foes: Array, at: Variant, force: bool) -> Variant:
	var reach := Aim.in_area(u, Tables.RAID.shootRange) if at else _in_turn(u, foes, Tables.RAID.shootRange, force)
	if at:
		return _flight(u, k, reach, Kit.angle(u, at))
	var best: Variant = null
	var most := 0
	for g: F.Body in reach:
		var p := _flight(u, k, reach, Kit.angle(u, g))
		var n := 0
		for o: F.Body in p.hit:
			n += 2 if force and o.boss else 1
		if n > most:
			best = p
			most = n
	return best


## The arrow flies as far as it reaches, or to the first wall in its way.
static func _flight(u: F.Body, k: Dictionary, reach: Array, a: float) -> Dictionary:
	var most: float = Tables.RAID.shootRange
	var c := Num.cs(a)
	var s := Num.sn(a)
	var far := 0.0
	while far < most and DelveWalk.d_walk(u.x + c * (far + 6), u.y + s * (far + 6)):
		far += 6
	far = minf(far, most)
	# (One standing right at the wall, its middle a step past the arrow's end, is still hit.)
	var hit := reach.filter(
		func(g: F.Body) -> bool: return Kit.on_strip(g, u, a, k.wide + RaidFight.wider(g), far + 12)
	)
	return {at = {x = u.x + c * far, y = u.y + s * far}, a = a, hit = hit}


## The spot `far` behind monster g, as `from` sees it; where a house stands, beside or before it.
static func land_by(g: F.Body, from: F.Body, far: float) -> Dictionary:
	var a := Kit.angle(from, g)
	for turn: float in [0.0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, PI]:
		var p := {x = g.x + Num.cs(a + turn) * far, y = g.y + Num.sn(a + turn) * far}
		if DelveWalk.d_walk(p.x, p.y, true) and DelveWalk.d_clear(g, p):
			return p
	return {x = g.x, y = g.y}


## As far towards a spot as there is open ground all the way, or null. (A short hop is no jump.)
static func _towards(u: F.Body, at: Dictionary) -> Variant:
	var d := F.rdist(u, at)
	var far := d
	while far >= 24:
		var p := {x = u.x + ((at.x - u.x) * far) / d, y = u.y + ((at.y - u.y) * far) / d}
		if Kit.on_map(p, 20) and DelveWalk.d_walk(p.x, p.y, true) and DelveWalk.d_clear(u, p):
			return p
		far -= 6
	return null
