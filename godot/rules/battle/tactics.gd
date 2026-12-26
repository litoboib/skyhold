## The party's shape and whom it goes for first (js/tactics.js). Side: to the right; depth: to the back.
extends RefCounted

const Num := preload("res://rules/core/num.gd")
const FORMATIONS := ["ranks", "wedge", "arc"]
const PRIORITIES := ["assist", "finish", "guard"]
const RANK := {tank = 0, melee = 1, ranged = 2, healer = 3}


static func party_plan(s: Dictionary) -> Dictionary:
	var f: Variant = s.get("formation")
	var p: Variant = s.get("priority")
	return {
		formation = f if FORMATIONS.has(f) else FORMATIONS[0], priority = p if PRIORITIES.has(p) else PRIORITIES[0]
	}


static func raid_beh(c: Dictionary) -> String:
	if c.role == "tank" or c.role == "healer":
		return c.role
	if c.role == "damage" and (c.get("cls") == "Brawler" or c.get("cls") == "Assassin"):
		return "melee"
	return "ranged"


## A place {side, depth} for each of the party, in the party's own order.
static func formation_slots(party: Array, shape: String) -> Array:
	var order := range(party.size())
	order = Num.steady(order, func(a: int, b: int) -> bool: return RANK[raid_beh(party[a])] < RANK[raid_beh(party[b])])
	var slots := party.map(func(_c: Dictionary) -> Dictionary: return {side = 0.0, depth = 0.0})
	var count := order.size()
	if count < 2:
		return slots
	if shape == "ranks":
		var front := count >> 1
		for i in count:
			var rear := i >= front
			var size := count - front if rear else front
			var col := i - front if rear else i
			# Shelter the last support in the middle of a three-person row.
			if size == 3:
				col = [0, 2, 1][col]
			slots[order[i]] = {side = (col - (size - 1) / 2.0) * 44.0, depth = 56.0 if rear else 0.0}
	else:
		# Point followed by pairs. Keep a lone trailing member on the centre line.
		for i in range(1, count):
			var row := (i + 1) >> 1
			var one_side := 0 if i == count - 1 and i % 2 else -1 if i % 2 else 1
			var depth := row * (16.0 if shape == "arc" else 32.0)
			slots[order[i]] = {
				side = one_side * row * (46.0 if shape == "arc" else 30.0),
				depth = depth if one_side else maxf(32, depth),
			}
	return slots
