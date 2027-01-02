## The Hellbinder's pact, a Mage's path (js/chains.js): Chain Pact binds a monster and those near it, a plain shot at one
## of them echoes on all the others (Fine Print), and Foreclose snaps the chains. An echo never echoes, and chains hold
## nobody in place.
##
## On a champion: chains {left, on, echoes}: for how long, the monsters bound, and how many shots have echoed during this
## pact.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Tables := preload("res://rules/core/tables.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Aim := preload("res://rules/battle/aim.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const Crumble := preload("res://rules/battle/crumble.gd")
const FIRE := "#ff7a3c"


static func _mastery(u: F.Body, id: String) -> Variant:
	var M: Variant = GuardPath.mastery_of(u.c)
	return M if M and M.id == id else null


## The living monsters champion u has in chains.
static func bound(u: F.Body) -> Array:
	return u.chains.on.filter(func(g: F.Body) -> bool: return not g.dead) if u.chains else []


## Champion u binds monster g and those nearest to it; a pact they had before is over. B: {most, r, secs}.
static func bind(u: F.Body, g: F.Body, B: Dictionary) -> void:
	var others: Array = Kit.by_key(
		Aim.in_area(g, B.r).filter(func(o: F.Body) -> bool: return o != g and o.aggro),
		func(o: F.Body) -> float: return F.rdist(o, g)
	).slice(0, int(B.most) - 1)
	var M: Variant = _mastery(u, "hellbinder_blood_ink")
	var secs: float = M.secs if M else B.secs
	u.chains = {left = secs, on = ([g] + others).filter(func(o: F.Body) -> bool: return not o.dead), echoes = 0.0}
	for o: F.Body in others:
		F.R.fx.append({k = "bolt", x = g.x, y = g.y, x2 = o.x, y2 = o.y, t = 0.3, col = FIRE})


## Champion u's plain shot has landed on monster g (and may have slain it).
static func echo(u: F.Body, g: F.Body) -> void:
	var W: Variant = GuardPath.path_of(u.c)
	var P: Variant = W.passive if W else null
	if not P or P.type != "echo" or not u.chains or not u.chains.on.has(g):
		return
	var others := bound(u).filter(func(o: F.Body) -> bool: return o != g)
	# (One left alone answers for itself.)
	var on: Array = others if others or g.dead else [g]
	var M: Variant = _mastery(u, "hellbinder_blood_ink")
	var more: float = 0.0 if others else (M.pow if M else 0.0)
	if not on:
		return
	u.chains.echoes += 1
	var PathSpells: GDScript = load("res://rules/battle/pathspells.gd")
	for o: F.Body in on:
		if o != g:
			F.R.fx.append({k = "bolt", x = g.x, y = g.y, x2 = o.x, y2 = o.y, t = 0.2, col = FIRE})
		RaidHits.raid_hurt_gob(o, PathSpells.spell_dmg(u, o, P.pow[GuardPath.path_rank(u.c) - 1] + more), u, "")


## Whether champion u by themselves would snap the chains now: three echoes had, or nearly over.
static func ripe(u: F.Body) -> bool:
	return u.chains != null and (u.chains.echoes >= 3 or u.chains.left < 1)


## What Foreclose does more for the echoes of this pact.
static func seals_broken(u: F.Body) -> float:
	var M: Variant = _mastery(u, "hellbinder_broken_seals")
	return M.pow * minf(M.most, u.chains.echoes if u.chains else 0.0) if M else 0.0


## Once in every step of a battle: chains fall from the slain and from whoever is out of reach or sight.
static func chain_step(u: F.Body, dt: float) -> void:
	var C: Variant = u.chains
	if not C:
		return
	var R := F.R
	C.left -= dt
	C.on = C.on.filter(
		func(g: F.Body) -> bool:
			return (
				not g.dead and g.aggro and R.gobs.has(g)
				and F.rdist(g, u) <= Tables.RAID.shootRange + RaidFight.wider(g) and DelveWalk.d_clear(u, g)
			)
	)
	if C.left <= 1e-6 or not C.on:
		u.chains = null
		return
	if Crumble.glimmer(dt):
		for g: F.Body in C.on:
			R.fx.append({k = "ring", x = g.x, y = g.y, r = 16.0, t = 0.5, col = FIRE})
