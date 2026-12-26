## Potions in a fight (js/potions.js, its last part): which one a champion drinks by themselves, and which one the
## player's button gives. (Brewing and the town's store are the town's.)
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Tables := preload("res://rules/core/tables.gd")
const Inventory := preload("res://rules/core/inventory.gd")


static func is_potion(it: Variant) -> bool:
	return it != null and Tables.POTION.has(it.k)


static func _carried(c: Dictionary) -> Array:
	return Tables.POTION.keys().filter(func(k: String) -> bool: return Inventory.bag_count(c, k) > 0)


## The bag slot of the healing potion that champion c, down to `share` of their health, drinks by themselves, or -1. The
## larger ones are kept for when it is that bad (POTION.below), unless there is nothing smaller.
static func sip_alone(c: Dictionary, share: float) -> int:
	var heals := _carried(c).filter(func(k: String) -> bool: return Tables.POTION[k].has("heal"))
	if not heals:
		return -1
	var k: String = heals[0]
	for one: String in heals:
		if Tables.POTION[one].get("below", 0.0) > share:
			k = one
	return c.inv.find_custom(func(it: Variant) -> bool: return it != null and it.k == k)


## The kind of potion the player's button drinks: the one they chose (`want`) while any is left; then the smallest that
## does the same; then the smallest of the others. '' without any.
static func potion_ready(c: Dictionary, want := "") -> String:
	var has := _carried(c)
	if want and has.has(want):
		return want
	if want:
		var heals: bool = Tables.POTION.get(want, {}).get("heal", 0.0) != 0
		for k: String in has:
			if (Tables.POTION[k].get("heal", 0.0) != 0) == heals:
				return k
	return has[0] if has else ""
