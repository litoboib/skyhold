## The Storm Thief's False Name, a Mage's path (js/stormname.js): a name lights up on one monster, lightning strikes it,
## and the name jumps to another, by chance, those not struck yet first; where there is only one, it takes them all. The
## first bolt a monster takes of each casting throws a spark at one beside it (First Contact); a spark goes no further.
##
## On a champion: lit {g, left, at, pow, every, hit}: who bears the name, bolts to come, when the next strikes, and who
## each bolt of this casting struck.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Aim := preload("res://rules/battle/aim.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const Crumble := preload("res://rules/battle/crumble.gd")
const STORM := "#8fe3ff"


static func _mastery(u: F.Body, id: String) -> Variant:
	var M: Variant = GuardPath.mastery_of(u.c)
	return M if M and M.id == id else null


static func _flash(a: Variant, b: Variant) -> void:
	F.R.fx.append({k = "bolt", x = a.x, y = a.y, x2 = b.x, y2 = b.y, t = 0.25, col = STORM})


## The monster that bears the name champion u wrote, or null.
static func named(u: F.Body) -> F.Body:
	return null if not u.lit or u.lit.g.dead else u.lit.g


## Champion u's name lights up on monster g. N: {bolts, pow, every}.
static func name_it(u: F.Body, g: F.Body, N: Dictionary) -> void:
	u.lit = {g = g, left = N.bolts, at = F.R.t + N.every, pow = N.pow, every = N.every, hit = []}


# Where the name goes next: one not struck yet, else anyone but the last, else the last again.
static func _seek(u: F.Body) -> F.Body:
	var L: Dictionary = u.lit
	var may := RaidFight.raid_aggro().filter(
		func(g: F.Body) -> bool:
			return F.rdist(g, u) <= Tables.RAID.shootRange + RaidFight.wider(g) and DelveWalk.d_clear(u, g)
	)
	var others := may.filter(func(g: F.Body) -> bool: return g != L.g)
	var fresh := others.filter(func(g: F.Body) -> bool: return not L.hit.has(g))
	var list: Array = fresh if fresh else others if others else may
	# (The die is thrown even for nobody, as there.)
	var i := int(floorf(Dice.rand() * list.size()))
	return list[i] if i < list.size() else null


static func _spark(u: F.Body, g: F.Body) -> void:
	var W: Variant = GuardPath.path_of(u.c)
	var P: Variant = W.passive if W else null
	if not P or P.type != "spark":
		return
	var PathSpells: GDScript = load("res://rules/battle/pathspells.gd")
	var pow: float = P.pow[GuardPath.path_rank(u.c) - 1]
	var M: Variant = _mastery(u, "storm_thief_open_circuit")
	var near: Array = Kit.by_key(
		Aim.in_area(g, P.r).filter(func(o: F.Body) -> bool: return o != g and o.aggro),
		func(o: F.Body) -> float: return F.rdist(o, g)
	).slice(0, 2 if M else 1)
	for i in near.size():
		var o: F.Body = near[i]
		_flash(g, o)
		RaidHits.raid_hurt_gob(o, PathSpells.spell_dmg(u, o, pow * ((M.pow if M else 0.0) if i else 1.0)), u, "")


static func _gone(g: Variant) -> bool:
	return g == null or g.dead or not g.aggro or not F.R.gobs.has(g)


## Once in every step of a battle.
static func name_step(u: F.Body, dt: float) -> void:
	var L: Variant = u.lit
	if not L:
		return
	var R := F.R
	if R.t + 1e-6 < L.at:
		if Crumble.glimmer(dt) and not _gone(L.g):
			R.fx.append({k = "ring", x = L.g.x, y = L.g.y, r = 18.0, t = 0.5, col = STORM})
		return
	if _gone(L.g):
		L.g = _seek(u)
	if not L.g:
		u.lit = null
		return
	L.at += L.every
	L.left -= 1
	var g: F.Body = L.g
	var M: Variant = _mastery(u, "storm_thief_stolen_thunder")
	# (Only the last of four that all struck the same one.)
	var more: float = 0.0
	if M and L.hit.size() == M.bolts and L.hit.all(func(o: F.Body) -> bool: return o == g):
		more = M.pow
	_flash(u, g)
	var PathSpells: GDScript = load("res://rules/battle/pathspells.gd")
	if PathSpells.spell_hit(u, g, L.pow + more):
		var first: bool = not L.hit.has(g)
		L.hit.append(g)
		if first:
			_spark(u, g)
	L.g = _seek(u) if L.left else null
	if not L.g:
		u.lit = null
