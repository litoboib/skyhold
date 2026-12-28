## Changing gear on a trip into the Mist (js/tripgear.js), with what the party carries: a champion's own bag and the gear
## found on the way (r.mist.gear), which nobody owns until the party is home. Only between fights. Each returns what to
## tell the player, or ''. Whatever they put on or take off counts in the battle at once, but it never heals: health only
## falls, when what gave it comes off.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Pack := preload("res://rules/battle/pack.gd")
const Num := preload("res://rules/core/num.gd")
const State := preload("res://rules/core/state.gd")
const Text := preload("res://rules/core/text.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Units := preload("res://rules/core/units.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Wear := preload("res://rules/battle/wear.gd")


## Whether a monster is after the party.
static func hunted(r: F.Battle) -> bool:
	return r.awake()


## The party stands still while its pack is open, so that it does not walk into a fight unseen.
static func pack_wait(r: F.Battle, open: bool) -> void:
	if not r or not r.mist or r.packing == open:
		return
	r.packing = open
	r.mist.think = 0.0  # (it notices at once)
	if open:
		r.dest = null


## Why champion u's gear must stay as it is now, or ''.
static func change_why(r: F.Battle, u: F.Body) -> String:
	if not r.mist or r.over:
		return Text.t("field.unavailable")
	if u.dead:
		return Text.t("packui.fell", {name = u.name})
	return Text.t("packui.fight") if hunted(r) or u.cast else ""


static func _lacks(list: Array, it: Dictionary) -> bool:
	return not list.any(func(o: Variant) -> bool: return is_same(o, it))


## Does the change, then brings the fighter up to date with what they now wear.
static func _refit(r: F.Battle, u: F.Body, change: Callable) -> String:
	var why := change_why(r, u)
	if why:
		return why
	Inventory.ensure_inv(u.c)
	var was := Units.stats(u.c)
	var speed: float = 1 + Inventory.rune_fx(u.c).spd
	var worn := func() -> Array: return u.c.eq.values().filter(func(it: Variant) -> bool: return it != null)
	var before: Array = worn.call()
	var said: String = change.call()
	Pack.repack(r)
	var after: Array = worn.call()
	for it: Dictionary in before:
		if _lacks(after, it):
			Wear.wear_off(r, it)
	for it: Dictionary in after:
		if _lacks(before, it):
			Wear.wear_on(r, it)
	var now := Units.stats(u.c)
	var bond := Rel.bond_mul(u.c, r.units.map(func(x: F.Body) -> Dictionary: return x.c))
	# (Each side rounded by itself: a piece taken off and put back on changes nothing.)
	u.max += Num.jsround(now.hp * bond) - Num.jsround(was.hp * bond)
	u.hp = minf(u.hp, u.max)
	u.atk += (now.atk - was.atk) * bond
	u.def += now.def - was.def
	u.rune = Inventory.rune_fx(u.c)
	u.spd *= (1 + u.rune.spd) / speed
	u.rw = Inventory.ranged_of(u.c)
	State.save()
	return said


## Bag slot i's piece goes on; what it replaces goes into the bag.
static func trip_equip(r: F.Battle, u: F.Body, i: int) -> String:
	return _refit(r, u, func() -> String: return Inventory.equip(u.c, i))


static func trip_unequip(r: F.Battle, u: F.Body, slot: String) -> String:
	return _refit(r, u, func() -> String: return Inventory.unequip(u.c, slot))


## Piece i of what was found goes into u's bag, and on at once if wear is set.
static func take_found(r: F.Battle, u: F.Body, i: int, wear := false) -> String:
	return _refit(r, u, func() -> String:
		if i < 0 or i >= r.mist.gear.size():
			return ""
		var it: Dictionary = r.mist.gear[i]
		var free: int = u.c.inv.find(null)
		if wear and Inventory.use_why(u.c, it):
			return Inventory.use_why(u.c, it)
		if free < 0:
			return Text.t("inv.full")
		u.c.inv[free] = it
		r.mist.gear.remove_at(i)
		# (One that cannot go on, a second weapon in full hands, stays in the bag.)
		return Inventory.equip(u.c, free) if wear else ""
	)


## Bag slot i's piece goes with the gear found, for anyone to take. Potions stay with their owner.
static func leave_found(r: F.Battle, u: F.Body, i: int) -> String:
	return _refit(r, u, func() -> String:
		var it: Variant = u.c.inv[i]
		if it and not Inventory.is_con(it):
			r.mist.gear.append(it)
			u.c.inv[i] = null
		return ""
	)
