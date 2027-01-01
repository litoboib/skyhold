## The condition of gear (js/wear.js): it belongs to the item and follows it into bags and the stash. It wears on a trip,
## and is mended out there or in town.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Units := preload("res://rules/core/units.gd")
const Rel := preload("res://rules/core/relationships.gd")
const State := preload("res://rules/core/state.gd")
const Tables := preload("res://rules/core/tables.gd")
const Link := preload("res://rules/battle/townlink.gd")


static func _equipped(u: F.Body) -> Array:
	return (u.c.eq.values() if u.c.get("eq") else []).filter(
		func(it: Variant) -> bool: return it != null and not Inventory.is_con(it)
	)


## A piece wears for the time it was worn on a trip, since the last mending if that is later: at most 20 points, however
## often it goes on and off. A piece put on out there notes when (on), one taken off what it has lost (lost), until the
## party is home.
static func _wear_item(r: F.Battle, it: Dictionary) -> void:
	var from := maxf(r.mist.get("lastRepairAt", 0.0), it.get("on", 0.0))
	var elapsed := maxf(0, minf(r.t, r.mist.duration) - from)
	var loss := minf(20 - it.get("lost", 0.0), ceilf(elapsed / 10))
	if loss <= 0:
		return
	it.durability = maxf(0, Inventory.durability(it) - loss)
	it.lost = it.get("lost", 0.0) + loss


static func wear_on(r: F.Battle, it: Dictionary) -> void:
	it.on = r.t


static func wear_off(r: F.Battle, it: Dictionary) -> void:
	_wear_item(r, it)
	it.erase("on")


## Champion u is carried home from the trip, alive (a Normal town, hurt.gd): what they wear is worn until now, and
## nothing they put on at home wears with it.
static func wear_home(r: F.Battle, u: F.Body) -> void:
	for it: Dictionary in _equipped(u):
		wear_off(r, it)
	for it: Dictionary in _equipped(u):
		it.erase("lost")
	u.wentHome = true


## The trip is over: what the party wears is worn, and the notes about it go.
static func wear_party(r: F.Battle) -> void:
	for u in r.units:
		if u.wentHome:
			continue
		for it: Dictionary in _equipped(u):
			_wear_item(r, it)
	var all: Array = r.mist.get("gear", []).duplicate()
	for u in r.units:
		all += u.c.eq.values() if u.c.get("eq") else []
		all += u.c.inv if u.c.get("inv") else []
	for it: Variant in all:
		if it:
			it.erase("on")
			it.erase("lost")


static func has_wear(r: F.Battle) -> bool:
	return r.units.any(
		func(u: F.Body) -> bool:
			return not u.dead and _equipped(u).any(
				func(it: Dictionary) -> bool: return Inventory.durability(it) < 100
			)
	)


static func repair_field(r: F.Battle) -> bool:
	if not has_wear(r):
		return false
	var party := r.units.map(func(u: F.Body) -> Dictionary: return u.c)
	for u in r.units:
		if u.dead:
			continue
		var old := Units.stats(u.c)
		for it: Dictionary in _equipped(u):
			it.durability = 100.0
			it.erase("lost")
		var next := Units.stats(u.c)
		var bond := Rel.bond_mul(u.c, party)
		# Repairing armour can raise the health ceiling, never heal a wound.
		u.max += Num.jsround((next.hp - old.hp) * bond)
		u.atk += (next.atk - old.atk) * bond
		u.def += next.def - old.def
	r.mist.lastRepairAt = r.t
	return true


# ---------- in town ----------
static func _gear(items: Array) -> Array:
	return items.filter(func(it: Variant) -> bool: return it != null and not Inventory.is_con(it))


static func repair_cost(items: Array) -> float:
	var n := 0.0
	for it: Dictionary in _gear(items):
		n += 100 - Inventory.durability(it)
	return Tables.of("economy").COST.repair * ceilf(n / 25)


static func town_repair(items: Array) -> bool:
	var cost := repair_cost(items)
	if State.RUN.busy or not cost or not Link.town_pay.call(cost):
		return false
	for it: Dictionary in _gear(items):
		it.durability = 100.0
	return true
