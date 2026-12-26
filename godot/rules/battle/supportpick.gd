## Whom a healer's, an enhancer's, a sabotager's or a tank's own skill would take right now (js/supportpick.js), as
## classpick.gd is for the fighters. The screen asks this while the player holds the skill's button (look on its ring);
## idle says there is nothing for it to do, and its button rests.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Tables := preload("res://rules/core/tables.gd")
const Text := preload("res://rules/core/text.gd")
const Aim := preload("res://rules/battle/aim.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHeals := preload("res://rules/battle/raidheals.gd")
const SupportSkills := preload("res://rules/battle/supportskills.gd")


## The friends within r of spot o, the most hurt first.
static func friends_near(o: Variant, r: float) -> Array:
	return RaidHeals.neediest(RaidFight.raid_alive().filter(func(a: F.Body) -> bool: return F.rdist(a, o) < r))


## Who healer u's spell k (a row of HEAL_SKILLS) would go to: {at, g, hit}, or null.
static func heal_takes(u: F.Body, k: Dictionary) -> Variant:
	if k.type == "group":
		return {at = u, hit = friends_near(u, k.range)}
	var near := friends_near(u, RaidHeals.heal_reach(k))
	var g: Variant = null
	if k.type == "cleanse":
		g = F.first(near, ClassSkills.ailing)
	elif near:
		g = near[0]
	return {at = g, g = g, hit = [g]} if g else null


## The ring a heal's button shows. (Nothing to cleanse: its button rests.)
static func heal_ring(u: F.Body, k: Dictionary) -> Dictionary:
	return {
		r = RaidHeals.heal_reach(k), col = "#7dffa8", heal = 1,
		look = func(_at: Variant = null) -> Variant: return heal_takes(u, k),
		idle = func() -> bool: return k.type == "cleanse" and not heal_takes(u, k),
	}


## Whom skill k (a name in SUPPORT_USE) of enhancer or sabotager u would work on, used now.
static func support_takes(u: F.Body, k: String) -> Variant:
	var foes := RaidFight.raid_aggro()
	var use: Dictionary = Tables.SUPPORT_USE[k]
	var r: float = use.get("r", 0.0)
	if not foes:
		return null
	if k == Tables.BANNER:
		var at := SupportSkills.banner_spot(u)
		return {at = at, hit = RaidFight.raid_alive().filter(func(o: F.Body) -> bool: return F.rdist(o, at) <= r)}
	if k == "Snare":
		var at: Variant = SupportSkills.snare_spot(u, foes)
		if not at:
			return null
		# (The first of them, as the snare takes them.)
		var caught := F.R.gobs.filter(
			func(g: F.Body) -> bool: return not g.dead and g.aggro and not g.snared > 0 and F.rdist(g, at) <= r
		)
		return {at = at, hit = caught.slice(0, int(use.most))}
	return {at = u, hit = RaidFight.raid_alive() if u.c.role == "enhancer" else foes}


## The ring a support skill's button shows. With no monster awake none of them can be used.
static func support_ring(u: F.Body, k: String) -> Dictionary:
	var use: Dictionary = Tables.SUPPORT_USE[k]
	var ring := {r = 0.0}
	if k == "Snare":
		ring = {r = Tables.RAID.shootRange, area = use.r}
		ring.merge(Aim.aim_ring(use))
	elif k == Tables.BANNER:
		ring = {r = use.r, at = SupportSkills.banner_spot(u)}
	ring.col = "#ffd34d" if u.c.role == "enhancer" else "#c79bff"
	ring.look = func(_at: Variant = null) -> Variant: return support_takes(u, k)
	ring.idle = func() -> bool: return not support_takes(u, k)
	return ring


## Why a support skill (button id) could not be used with no monster awake ('' for any other).
static func rest_why(id: String) -> String:
	return Text.t("skill.no.fight") if id[0] == "s" and not RaidFight.raid_aggro() else ""


## Whether tank u has health to win back.
static func winded(u: F.Body) -> bool:
	return u.hp < u.max


## The ring Second Wind's button shows: it is the tank's own, and rests while they are unhurt.
static func wind_ring(u: F.Body) -> Dictionary:
	return {
		r = 0.0, col = "#7dffa8", heal = 1,
		look = func(_at: Variant = null) -> Variant: return {at = u, hit = [u]} if winded(u) else null,
		idle = func() -> bool: return not winded(u),
	}
