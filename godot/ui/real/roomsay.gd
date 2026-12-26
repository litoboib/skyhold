# What the furniture of a building's room tells a champion who walks up to it (js/roomsay.js): one sentence with the
# town's own numbers of that moment.
extends RefCounted

const D := preload("res://rules/town/data.gd")
const J := preload("res://rules/town/js.gd")
const St := preload("res://rules/town/state.gd")
const Defenses := preload("res://rules/town/defenses.gd")
const Guards := preload("res://rules/battle/defenses.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Potions := preload("res://rules/town/potions.gd")
const Wander := preload("res://rules/town/wander.gd")
const Wild := preload("res://rules/town/wildgate.gd")
const Text := preload("res://rules/core/text.gd")
const Tables := preload("res://rules/core/tables.gd")


static func _pct(share: float) -> int:
	return int(J.rounded(100 * share))


static func _have(what: String) -> int:
	return floori(St.S.res.get(what, 0.0))


# Some names, or the key of the sentence for nobody.
static func _who(list: Array, none: String) -> Variant:
	return {names = ", ".join(list.map(func(c: Dictionary) -> String: return c.name))} if list else none


# What a building does for each of its levels, and does now.
static func _does(k: String) -> Dictionary:
	return {each = _pct(D.WORKS[k]), now = _pct(D.WORKS[k] * St.S.b.get(k, 0.0))}


# The numbers for a sentence that has some; words: that sentence instead. p: the plot whose room it is, if it is one.
static func _facts(say: String, p: Variant) -> Variant:
	var S: Dictionary = St.S
	var made: int = floori(p.get("made", 0.0)) if p else 0
	var guards: Array = S.get("def", {}).get("guards", [])
	match say:
		"room.forge.anvil": return _does("forge")
		"room.barracks.dummy": return _does("barracks")
		"room.barracks.armor":
			return _who(S.champs.filter(func(c: Dictionary) -> bool: return not Wild.is_out(c.name)), "room.barracks.armor.none")
		"room.workshop.bench": return _does("workshop")
		"room.workshop.tinker": return {wood = _have("wood"), stone = _have("stone")}
		"room.farm.hay": return {n = _have("food")}
		"room.farm.stall", "room.quarry.crates", "room.smithy.fire": return {n = made}
		"room.garden.shelf": return {minor = Tables.POTION.potionS.cost.herbs, large = Tables.POTION.potionL.cost.herbs}
		"room.garden.bench": return {n = _have("herbs")}
		"room.quarry.bin": return {n = _have("ore"), ore = D.WORKS.gear.ore}
		"room.quarry.bench": return {n = D.JOB.quarry.steady}
		"room.smithy.bin": return D.WORKS.gear
		"room.apoth.shelf": return {n = Potions.potions_all()}
		"room.apoth.desk": return Tables.POTION.potionS.cost
		"room.watch.bows": return {each = D.WORKS.towerPosts, n = Defenses.g_slots()}
		"room.watch.brazier": return {n = _pct(1 - Guards.dmul())}
		"room.memorial.bench":
			return _who(St.all_c().filter(func(c: Dictionary) -> bool: return c.get("grief") != null), "room.memorial.bench.none")
		"room.tower.circle": return {n = _pct(D.TOWER.spellPow)}
		"room.lodge.fire": return _who(Wander.at_spot("lodge"), "room.lodge.fire.none")
		"room.lodge.couch":
			var rooms: Array = S.get("lodge", {}).get("rooms", [])
			return {n = rooms.filter(func(r: Variant) -> bool: return true if r else false).size(), max = rooms.size()}
		"room.lodge.rooms": return {n = Lodge.INN.night}
		"room.guard.armor": return {n = guards.size(), max = Defenses.g_slots()}
		"room.guard.rack": return {n = _pct(D.BREAK.guard)}
		"room.guard.table":
			return {left = Defenses.left(), level = S.unlocked} if S.get("clearedAt") else "room.guard.table.none" as Variant
	return {}


## What piece q in room key says, or "" (then it has a button instead).
static func says(q: Dictionary, key: String) -> String:
	var facts: Variant
	if q.has("decor"):
		# (Wishes not chosen yet are left alone: choosing them throws the dice.)
		var wants := func(c: Dictionary) -> bool:
			return c.get("wish") and Lodge.wishes(c).any(func(w: Dictionary) -> bool: return str(w.k) == key and w.f == q.decor.f)
		facts = _who(St.all_c().filter(wants), "room.own.none")
	elif q.get("say"):
		facts = _facts(q.say, St.S.plots[int(key)] if key.is_valid_int() else null)
	else:
		return ""
	if facts is String:
		return Text.t(facts)
	var with := {}
	for k: String in facts:
		with[k] = facts[k] if facts[k] is String else J.num(facts[k])
	return Text.t("room.own" if q.has("decor") else q.say, with)
