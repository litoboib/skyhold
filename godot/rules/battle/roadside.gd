## The side paths of the goblin road (js/roadside.js; docs/proposals/FIRST_ZONE.md, step 1): the bank path in the Old
## Furrow Fields and the Briar Walk in Briarhook Wood, their two named monsters and five small events. Where each stands
## is in the road's table (`side`), every number in ROAD_NAMED and ROAD_SIDE there. All of it is built from what goblins
## could do before: the kobold's snare, the shaman's chant, the warchief's horn, a sleeping band.
##   Sackfingers        a kobold thief: hurt, he runs to his friends, and they are up when he gets there;
##   Mother Bramble     a shaman whose chant's fury lasts longer;
##   the scarecrow      one of them is a goblin: strike it first, or it has the first blow, a hard one;
##   the lookout        blows his horn unless he is felled or his horn is broken, and a band on the road is on its guard;
##   the warning line   whoever crosses it finds the band beyond on its guard, as it is today; who goes round does not;
##   the thorn arch     holds whoever walks under it, and goblins drop from the trees.
## (The tipped harvest cart is a find with a band at it, as the looted farm is.)
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Combat := preload("res://rules/battle/combat.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const FAR := 1e9  # (a time that never comes, and that a save can hold)
const SIDE := 1000  # (a bend of the side path is counted from here: road.gd's next_bend)


static func named() -> Dictionary:
	return Tables.of("roadtable").ROAD_NAMED


static func side() -> Dictionary:
	return Tables.of("roadtable").ROAD_SIDE


## What monster g is called: its own name if it has one, else its kind's.
static func gob_name(g: F.Body) -> String:
	return Text.t("field.road.named." + g.named) if g.named else Combat.kind_of(g).get("n", "")


## How many times its kind's size monster g is drawn.
static func gob_size(g: F.Body) -> float:
	return named()[g.named].size if g.named else 1.0


## How many times as long the fury of monster g's chant lasts.
static func chant_lasts(g: F.Body) -> float:
	return named()[g.named].get("chant", 1.0) if g.named else 1.0


## How far monster g notices the party from, RAID.aggroR for most.
static func notices_from(g: F.Body) -> float:
	var far: float = Tables.RAID.aggroR
	return far * side().ready if g.ready else far * side().horn.sight if g.role == "lookout" else far


## Whether battle r is a road area with a side path.
static func on(r: F.Battle) -> bool:
	return r.road != null and r.map.has("zone")


## The furthest any monster notices the party from.
static func furthest() -> float:
	return Tables.RAID.aggroR * maxf(1.0, maxf(side().ready, side().horn.sight))


## Whether monster g stands where it is until something of its own wakes it (never by seeing the party).
static func stands_still(g: F.Body) -> bool:
	return g.role == "scarecrow" and not g.sprung


## Monster g has just noticed the party: off its guard, it needs a moment.
static func caught_out(g: F.Body) -> void:
	if not g.unready:
		return
	g.unready = false
	g.daze = maxf(g.daze, side().unready)


static func _band(i: float) -> Array:
	return F.R.gobs.filter(func(g: F.Body) -> bool: return g.camp == i and not g.dead)


## A road area has just begun: the side path's monsters are made what they are.
static func side_start() -> void:
	var R := F.R
	var z: Variant = R.map.get("zone")
	if z == null:
		return
	R.side = {}
	for g in R.gobs:
		if g.named:
			var N: Dictionary = named()[g.named]
			g.max = g.max * N.hp
			g.hp = g.max
			g.atk *= N.atk
		if g.role == "drop":
			g.spawnAt = FAR
	if z.has("line"):
		for g: F.Body in _band(z.line.readies):
			g.unready = true


# A fight has begun that the party walked into: the march stops, as for any ambush (delve.gd), and this is said in place
# of that word.
static func _ambushed(text: String) -> void:
	var R := F.R
	if R.dest and not R.auto:
		R.dest = null
		R.lead.home = null
	R.fightWas = true
	RaidFight.raid_toast(text)


## Once in every step of a road area: the events that are no monster's own turn.
static func side_step() -> void:
	var R := F.R
	var z: Variant = R.map.get("zone")
	if z == null:
		return
	# (A walk opened again from the save has it only if something has happened: an empty table is not written.)
	if R.side == null:
		R.side = {}
	var s: Dictionary = R.side
	var alive := RaidFight.raid_alive()
	for g in R.gobs:
		if g.role == "scarecrow" and not g.sprung and not g.dead and R.t >= g.spawnAt:
			_scarecrow(g, alive)
	if z.has("line") and not s.get("line"):
		if alive.any(func(u: F.Body) -> bool: return z.line.zones.any(func(q: Dictionary) -> bool: return _within(u, q))):
			s.line = true
			for g: F.Body in _band(z.line.readies):
				g.unready = false
			RaidFight.raid_toast(Text.t("field.road.line"))
	if z.has("arch") and not s.get("arch"):
		var A: Dictionary = side().arch
		# (The first to step under it. As with a kobold's snare, nobody is caught in the middle of a dash.)
		var u: F.Body = F.first(alive, func(o: F.Body) -> bool: return not o.dash and _within(o, z.arch))
		if u:
			s.arch = true
			hold(u, {x = u.x, y = u.y, r = A.r}, A.hold)
			var drops := R.gobs.filter(func(g: F.Body) -> bool: return g.camp == z.arch.drops and g.role == "drop" and not g.dead)
			for g: F.Body in drops:
				g.spawnAt = R.t
			if drops:
				RaidMove.raid_wake(drops[0])
			_ambushed(Text.t("field.road.arch"))


static func _within(u: F.Body, q: Dictionary) -> bool:
	return u.x >= q.x0 and u.x < q.x1 and u.y >= q.y0 and u.y < q.y1


## A snare at s shuts on champion u, for so many seconds. (The kobold's, and the thorn arch.)
static func hold(u: F.Body, s: Dictionary, secs: float) -> void:
	var R := F.R
	u.held = R.t + secs
	u.calm = 0.0
	u.tag = Text.t("raid.held.tag")
	u.tagT = secs
	R.fx.append({k = "ring", x = s.x, y = s.y, r = s.r, t = 0.4, col = "#ffb060"})
	if not R.auto:
		Hooks.emit("sound", "snap")


# The goblin among the scarecrows. Struck, or told of, it is a goblin like any other.
static func _scarecrow(g: F.Body, alive: Array) -> void:
	var R := F.R
	if g.aggro:
		g.sprung = true
		return
	var u: F.Body = null
	for o: F.Body in alive:
		if u == null or F.rdist(o, g) < F.rdist(u, g):
			u = o
	if u == null or F.rdist(u, g) >= side().scarecrow.near:
		return
	g.sprung = true
	var spotted := g.hp < g.max or alive.any(
		func(o: F.Body) -> bool: return o.order != null and o.order.get("k") == "attack" and o.order.get("g") == g
	)
	RaidMove.raid_wake(g)
	if spotted:
		return
	RaidHits.raid_hurt_unit(u, Kit.monster_blow(g, side().scarecrow.blow), g)
	g.cd = g.mcd if g.mcd else R.mcd
	_ambushed(Text.t("field.road.scarecrow"))
	if not R.auto:
		Hooks.emit("sound", "warn")


## Monster g's turn when it is up to something of the side path's; false: it fights as its kind does.
static func side_trick(g: F.Body, dt: float, dazed: bool) -> bool:
	var R := F.R
	var z: Variant = R.map.get("zone")
	if z == null:
		return false
	if R.side == null:
		R.side = {}
	if g.role == "lookout":
		return _lookout(g, z, dazed)
	if z.has("flee") and g.named == z.flee.named:
		return _flees(g, z, dt, dazed)
	return false


# The lookout: his horn first. Broken (break_cast in raidcasts.gd) or blown, he fights as an archer does.
static func _lookout(g: F.Body, z: Dictionary, dazed: bool) -> bool:
	var R := F.R
	if g.cast != null and g.cast.get("horn"):
		if dazed:
			g.cast = null
			return false
		if R.t < g.cast.end:
			return true
		g.cast = null
		R.side.horn = true
		R.fx.append({k = "ring", x = g.x, y = g.y, r = 120.0, t = 0.6, col = "#ff5a4a"})
		if not R.auto:
			Hooks.emit("sound", "warn")
		var called := _band(z.horn.readies).filter(func(o: F.Body) -> bool: return not o.aggro)
		for o: F.Body in called:
			o.ready = true
		if called:
			RaidFight.raid_toast(Text.t("field.road." + R.map.get("words", {}).get("horn", "horn")))
		return true
	if g.horned or dazed or not _band(z.horn.readies).any(func(o: F.Body) -> bool: return not o.aggro):
		return false
	g.horned = true
	g.cast = {from = R.t, end = R.t + side().horn.time, horn = true}
	if not R.auto:
		Hooks.emit("sound", "chant")
	var bash := R.units.any(func(u: F.Body) -> bool: return not u.dead and RaidCasts.bashes(u))
	RaidCasts.teach("raid.teach.lookout" if bash else "raid.teach.lookoutKill")
	return true


# Sackfingers: hurt, he runs to his friends while any of them is still asleep to it.
static func _flees(g: F.Body, z: Dictionary, dt: float, dazed: bool) -> bool:
	var C: Dictionary = side().flee
	var friends := _band(z.flee.to).filter(func(o: F.Body) -> bool: return not o.aggro)
	if not g.flee:
		if g.fled or dazed or g.lay != null or g.hp >= g.max * C.below or not friends:
			return false
		g.flee = true
		g.fled = true
		RaidFight.raid_toast(Text.t("field.road.flees", {name = gob_name(g)}))
	if not friends:
		g.flee = false
		return false
	if dazed:
		return true
	var to: F.Body = friends[0]
	for o: F.Body in friends:
		if F.rdist(o, g) < F.rdist(to, g):
			to = o
	if F.rdist(g, to) < C.reach:
		g.flee = false
		RaidMove.raid_wake(to)
		RaidFight.raid_toast(Text.t("field.road.fled", {name = gob_name(g)}))
		return false
	RaidMove.raid_move_to(g, to.x, to.y, g.spd * C.haste, dt)
	return true


# How far champion at is from stretch j of this line.
static func _off(at: F.Body, line: Array, j: int) -> float:
	var p: Dictionary = line[j - 1]
	var dx: float = line[j].x - p.x
	var dy: float = line[j].y - p.y
	var k := clampf(((at.x - p.x) * dx + (at.y - p.y) * dy) / (dx * dx + dy * dy), 0, 1)
	return Num.hyp(at.x - p.x - dx * k, at.y - p.y - dy * k)


## The bends toward the way out by the side path, for road.gd's next_bend: up the road to where it leaves, along it bend by
## bend (it need not run north all the way), then up the road again. Whoever is on it already goes on from the nearest bend.
## Nothing: it is behind them, and they go on by the road.
static func side_walk(m: Dictionary, at: F.Body) -> Array:
	var alt: Array = m.sideRoad
	var road: Array = m.road
	var leaves := _bend_at(m.eastRoad, alt[0]) if m.get("eastRoad") else -1
	if leaves > 0:
		return _spur_walk(m, at, leaves)
	var north := Num.steady(range(road.size()), func(a: int, b: int) -> bool: return road[a].y > road[b].y)
	var before := north.filter(func(j: int) -> bool: return road[j].y > alt[0].y + 2 and road[j].y < at.y - 2)
	var after := north.filter(func(j: int) -> bool: return road[j].y < alt[-1].y - 2 and road[j].y < at.y - 2)
	var from := 0
	if not before and at.y <= alt[0].y + 2:
		# (Past the fork: on the side path if that is no further off than the road, and then on to the end of the stretch
		# they are on. Else it is behind them.)
		var best := INF
		for j in range(1, alt.size()):
			if _off(at, alt, j) < best:
				best = _off(at, alt, j)
				from = j
		if F.rdist(at, alt[from]) < 60:
			from += 1
		var main := INF
		for j in range(1, road.size()):
			if road[j].y < alt[0].y - 2:
				main = minf(main, _off(at, road, j))
		if main < best - 20:
			return []
	var steps := before
	for j in range(from, alt.size()):
		steps.append(SIDE + j)
	steps += after
	steps.append(-2)
	return steps


static func _bend_at(line: Array, p: Dictionary) -> int:
	for j in line.size():
		if line[j].x == p.x and line[j].y == p.y:
			return j
	return -1


## A side path that leaves the second road and ends blind, as the dig end of Greywatch Rise does: by the road to the fork,
## by the second road to where the path leaves it, along it to its end; then back and on to the way out. Whoever is on
## the way already goes on from the bend ahead of them.
static func _spur_walk(m: Dictionary, at: F.Body, leaves: int) -> Array:
	var alt: Array = m.sideRoad
	var road: Array = m.road
	var east: Array = m.eastRoad
	var fork := _bend_at(road, east[0])
	var joins := _bend_at(road, east[-1])
	# Each bend of the way there, by its number for next_bend.
	var there := []
	for j in fork + 1:
		there.append(j)
	for j in range(1, leaves + 1):
		there.append(road.size() + j)
	for j in range(1, alt.size()):
		there.append(SIDE + j)
	var spot := func(n: int) -> Dictionary:
		return alt[n - SIDE] if n >= SIDE else road[n] if n < road.size() else east[n - road.size()]
	var from := 0
	var best := INF
	for j in range(1, there.size()):
		var off := _off(at, [spot.call(there[j - 1]), spot.call(there[j])], 1)
		if off < best:
			best = off
			from = j
	if F.rdist(at, spot.call(there[from])) < 60:
		from += 1
	var steps := there.slice(from)
	for j in range(leaves + 1, east.size()):
		steps.append(road.size() + j)
	for j in range(joins + 1, road.size()):
		steps.append(j)
	steps.append(-2)
	return steps
