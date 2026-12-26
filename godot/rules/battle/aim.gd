## Aiming an area skill at a spot (js/aim.js). A skill's button can be held and slid when the skill's own row says so
## (aim: true, ground, one, line or way). The code that carries the skill out asks aimed_at(u) for the spot; null for a
## quick tap, and for one who casts by themselves: then the skill finds its own target as ever.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Text := preload("res://rules/core/text.gd")
const Delve := preload("res://rules/battle/delve.gd")
const RaidOrders := preload("res://rules/battle/raidorders.gd")


## What a skill's row adds to the ring its button shows: `spot`, that it can be aimed.
static func aim_ring(row: Dictionary) -> Dictionary:
	var aim: Variant = row.get("aim")
	if aim and (row.get("range") or row.get("r") or ["one", "line", "way"].has(aim)):
		return {spot = aim}
	return {}


## The spot off (x, y) from champion u, never further away than r.
static func aim_spot(u: F.Body, off: Dictionary, r: float) -> Dictionary:
	var d := Num.hyp(off.x, off.y)
	var k := r / d if d > r else 1.0
	return {x = u.x + off.x * k, y = u.y + off.y * k}


## The monsters an area of r round spot p would hit. (Sleeping ones too, if they can be seen.)
static func in_area(p: Variant, r: float) -> Array:
	var R := F.R
	return R.gobs.filter(
		func(g: F.Body) -> bool:
			return not g.dead and F.rdist(g, p) < r and R.t >= g.spawnAt and Delve.delve_shown(g)
	)


## The spot the player aims champion u's skill at while it is cast, or null.
static func aimed_at(u: F.Body) -> Variant:
	return u.aimAt


## Casts u's ability id at spot p (no further than it reaches). Gives '' or why it could not be.
static func cast_at(u: F.Body, id: String, p: Dictionary) -> String:
	var a: Variant = F.first(RaidOrders.raid_abilities(u), func(x: Dictionary) -> bool: return x.id == id)
	var ring: Variant = a.get("ring") if a else null
	if not ring or not ring.get("spot"):
		return RaidOrders.raid_cast(u, id)
	var no: Variant = RaidOrders.raid_cant_cast(u, a)
	if no != "":
		return no if no else ""
	u.aimAt = aim_spot(u, {x = p.x - u.x, y = p.y - u.y}, ring.r if ring.r else Tables.RAID.shootRange)
	var spot: Variant = ring.spot
	if not ["ground", "way"].has(spot):
		var on: Variant = null
		if ["one", "line"].has(spot):
			on = ring.look.call(u.aimAt)
			on = on.hit if on else null
		elif ring.get("area"):
			on = in_area(u.aimAt, ring.area)
		if not on:
			u.aimAt = null
			return Text.t("raid.aim.none")
	u.face = Num.at2(u.aimAt.y - u.y, u.aimAt.x - u.x)
	var why := RaidOrders.raid_cast(u, id)
	u.aimAt = null
	return why
