## The Briarsage's Sleeping Bud (js/buds.js; a healer's path, js/pathtables3.js). Every third hit of their plain shot plants
## a bud on a friend. It sleeps until they are wounded, then opens and heals them in `ticks` parts, one a second. One bud
## or flower to a friend, whoever planted it; both are gone with whoever falls. Once planted it needs its healer no more.
##
## On a champion: bud {u, left}; bloom {u, amt, ticks, next}: what each part heals, and how many are left.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHeals := preload("res://rules/battle/raidheals.gd")
const Crumble := preload("res://rules/battle/crumble.gd")
const LEAF := "#8fdc7a"


static func _heals() -> GDScript:
	return load("res://rules/battle/pathheals.gd")


static func _rule(u: F.Body) -> Variant:
	var path: Variant = GuardPath.path_of(u.c)
	return path.passive if path and path.passive.type == "bud" else null


static func _bare(o: F.Body) -> bool:
	return not o.bud and not o.bloom


static func _lasts(u: F.Body, P: Dictionary) -> float:
	var M: Variant = GuardPath.mastery_of(u.c)
	return M.last if M and M.get("last") != null else P.last


## Champion u plants a bud on friend o, if there is neither bud nor flower. True if it did.
static func plant(u: F.Body, o: F.Body) -> bool:
	var P: Variant = _rule(u)
	if not P or o.dead or not _bare(o):
		return false
	o.bud = {u = u, left = _lasts(u, P)}
	F.R.fx.append({k = "ring", x = o.x, y = o.y, r = 16.0, t = 0.5, col = LEAF})
	return true


## The friends champion u can reach who have neither.
static func unseeded(u: F.Body) -> Array:
	return _heals().in_reach(u).filter(_bare)


## A plain shot of champion u has landed: the third plants a bud on the friend with most monsters on them, then the most
## hurt; if everybody has one, the oldest still asleep starts anew.
static func bud_grows(u: F.Body) -> void:
	var P: Variant = _rule(u)
	if not P:
		return
	u.growth += 1
	if u.growth < P.hits:
		return
	u.growth = 0
	var H := _heals()
	var free := Kit.by_key(unseeded(u), func(a: F.Body) -> float: return -float(H.foes_on(a).size()))
	if free:
		plant(u, free[0])
		return
	var old := Kit.by_key(H.in_reach(u).filter(func(a: F.Body) -> bool: return a.bud and a.bud.u == u), func(a: F.Body) -> float: return a.bud.left)
	if old:
		old[0].bud.left = _lasts(u, P)


## Champion o lost health: a bud on them opens.
static func bud_opens(o: F.Body) -> void:
	var u: F.Body = o.bud.u if o.bud else null
	var P: Variant = _rule(u) if u else null
	if not P:
		return
	o.bud = null
	var amt: float = _heals().one_heal(u) * P.heals[GuardPath.path_rank(u.c) - 1] / P.ticks
	o.bloom = {u = u, amt = amt, ticks = P.ticks, next = F.R.t + 1}
	F.R.fx.append({k = "ring", x = o.x, y = o.y, r = 24.0, t = 0.6, col = LEAF})


## The flower on champion o ends now: what it had still to give comes at once.
static func finish(o: F.Body) -> void:
	var B: Variant = o.bloom
	if not B:
		return
	o.bloom = null
	if B.ticks:
		RaidHeals.raid_heal_unit(B.u, o, B.amt * B.ticks, true)
	var M: Variant = GuardPath.mastery_of(B.u.c)
	if M and M.get("fruit"):
		for a: F.Body in RaidFight.raid_alive():
			if a != o and F.rdist(a, o) <= M.r:
				RaidHeals.raid_heal_unit(B.u, a, _heals().one_heal(B.u) * M.fruit, true)


## How many flowers of champion u are open.
static func open_buds(u: F.Body) -> int:
	return F.R.units.filter(func(o: F.Body) -> bool: return o.bloom and o.bloom.u == u).size()


## Once in every step of a battle.
static func bud_step(dt: float) -> void:
	var R := F.R
	for o: F.Body in R.units:
		if o.dead:
			o.bud = null
			o.bloom = null
		if o.bud:
			o.bud.left -= dt
			if o.bud.left <= 1e-6:
				o.bud = null
			elif Crumble.glimmer(dt):
				R.fx.append({k = "ring", x = o.x, y = o.y, r = 12.0, t = 0.5, col = LEAF})
		var B: Variant = o.bloom
		if not B or R.t + 1e-6 < B.next:
			continue
		B.next += 1
		B.ticks -= 1
		RaidHeals.raid_heal_unit(B.u, o, B.amt, true)
		if B.ticks <= 0:
			finish(o)
