extends RefCounted
## The condition of gear (js/wear.js): it belongs to the item and follows it into bags and the
## stash. (Mending on a trip, repairField, is the battle side's.)

const D = preload("data.gd")
const J = preload("js.gd")
const St = preload("state.gd")
const Inv = preload("res://rules/core/inventory.gd")
const Money = preload("money.gd")


static func _gear(items: Array) -> Array:
	return items.filter(func(it): return it != null and not Inv.is_con(it))


# A piece wears for the time it was worn on a trip, since the last mending if that is later: at most
# 20 points, however often it goes on and off.
static func _wear_item(r: Dictionary, it: Dictionary) -> void:
	var from: float = maxf(r.mist.get("lastRepairAt", 0.0), it.get("on", 0.0))
	var elapsed := maxf(0, minf(r.t, r.mist.get("duration", r.t)) - from)
	var loss := minf(20 - it.get("lost", 0.0), J.up(elapsed / 10.0))
	if loss <= 0:
		return
	it.durability = (maxf(0, Inv.durability(it) - loss))
	it.lost = it.get("lost", 0.0) + loss


## A piece is put on out there: it notes when.
static func wear_on(r: Dictionary, it: Dictionary) -> void:
	it.on = r.t


## A piece is taken off: what it has lost is counted.
static func wear_off(r: Dictionary, it: Dictionary) -> void:
	_wear_item(r, it)
	it.erase("on")


## The trip is over: what the party wears is worn, and the notes about it go.
static func wear_party(r: Dictionary) -> void:
	for u in r.units:
		for it in _gear(u.c.get("eq", {}).values()):
			_wear_item(r, it)
	var all: Array = r.mist.get("gear", []).duplicate()
	for u in r.units:
		all += u.c.get("eq", {}).values() + u.c.get("inv", [])
	for it in all:
		if it != null:
			it.erase("on")
			it.erase("lost")


static func repair_cost(items: Array) -> float:
	var n := 0.0
	for it in _gear(items):
		n += 100 - Inv.durability(it)
	return D.COST.repair * J.up(n / 25.0)


static func town_repair(items: Array) -> bool:
	var cost := repair_cost(items)
	if St.busy or cost == 0 or not Money.town_pay(cost):
		return false
	for it in _gear(items):
		it.durability = 100.0
	return true
