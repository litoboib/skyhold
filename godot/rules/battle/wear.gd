## Equipment condition on a trip (js/wear.js): it belongs to the item and follows it into bags and the stash. (Mending in
## town is the town's.)
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Rel := preload("res://rules/core/relationships.gd")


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


## The trip is over: what the party wears is worn, and the notes about it go.
static func wear_party(r: F.Battle) -> void:
	for u in r.units:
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
		var old := Inventory.eq_bonus(u.c)
		for it: Dictionary in _equipped(u):
			it.durability = 100.0
			it.erase("lost")
		var next := Inventory.eq_bonus(u.c)
		var bond := Rel.bond_mul(u.c, party)
		# Repairing armour can raise the health ceiling, never heal a wound.
		u.max += Num.jsround((next.hp - old.hp) * bond)
		u.atk += (next.atk - old.atk) * bond
		u.def += next.def - old.def
	r.mist.lastRepairAt = r.t
	return true
