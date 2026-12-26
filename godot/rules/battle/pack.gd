## The party's shared pack on a trip (js/pack.js): what it weighs and holds. Weights are the game's own units. Capacity is
## fixed by how many set out, so a death cannot delete existing loot.
extends RefCounted

const Num := preload("res://rules/core/num.gd")
const F := preload("res://rules/battle/fight.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Text := preload("res://rules/core/text.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Wear := preload("res://rules/battle/wear.gd")


static func item_weight(item: Variant) -> float:
	if not item:
		return 0.0
	if item.get("q"):
		return item.q
	var armor: String = Inventory.base_of(item).get("wt", "")
	if armor:
		return 3.0 if armor == "heavy" else 2.0 if armor == "medium" else 1.0
	if Tables.GEAR.get(item.k, {}).get("hands", 0.0) == 2:
		return 4.0
	return 3.0 if ["shield", "chest", "weapon1h"].has(item.k) else 1.0


## What the party gathered weighs: a wood or a stone 1 each, herbs and ore 1 for every two.
static func field_weight(m: Dictionary) -> float:
	return m.get("wood", 0.0) + m.get("stone", 0.0) + ceilf((m.get("herbs", 0.0) + m.get("ore", 0.0)) / 2)


## The strongboxes, the gear they found, and all they wear and have in their bags.
static func _things(team: Array, m: Dictionary) -> float:
	var weight: float = m.get("boxes", []).size() * Tables.of("findkinds").FINDS.box.weighs
	for c: Dictionary in team:
		var eq: Dictionary = c.get("eq", {})
		for k: String in eq:
			weight += item_weight(eq[k])
		for it: Variant in c.inv if c.get("inv") else []:
			if it:
				weight += item_weight(it)
	for it: Dictionary in m.get("gear", []):
		weight += item_weight(it)
	return weight


static func measure(team: Array, m: Dictionary) -> Dictionary:
	return _measured(team.size(), m, _things(team, m))


static func _measured(size: int, m: Dictionary, things: float) -> Dictionary:
	var weight: float = (
		m.get("rations", m.get("food", 0.0)) + m.kits * 2 + (1.0 if m.get("lantern") else 0.0) + field_weight(m) + things
	)
	var capacity := 8 + 26.0 * size + (12.0 if m.get("frame") else 0.0)
	return {
		weight = weight, capacity = capacity, heavy = weight > capacity * 0.75, free = maxf(0, capacity - weight)
	}


static func load_info(r: F.Battle) -> Dictionary:
	if r.carried >= 0:
		if Num.matched and r.carried != _things(_team(r), r.mist):
			push_error("Something in the packs changed, and nobody said so (repack)")
		return _measured(r.units.size(), r.mist, r.carried)
	var things := _things(_team(r), r.mist)
	if is_nan(r.carried):
		r.carried = things
	return _measured(r.units.size(), r.mist, things)


static func _team(r: F.Battle) -> Array:
	var team := []
	for u in r.units:
		team.append(u.c)
	return team


## Whoever changes what a champion wears or carries, or the gear or boxes of a trip, while a step of the battle runs says
## so here: it is weighed again.
static func repack(r: F.Battle) -> void:
	if r and r.carried >= 0:
		r.carried = NAN


# ---------- made in the field ----------
## What can be made: [id, wood, stone, crystals].
static func _recipes() -> Array:
	return [
		["kits", 3.0, 1.0, 0.0], ["mend", 1.0, 3.0, 0.0], ["torch", 2.0, 2.0, Tables.of("economy").COST.torch],
		["dropWood", 1.0, 0.0, 0.0], ["dropStone", 0.0, 1.0, 0.0]
	]


static func _available(r: F.Battle, id: String, w: float, s: float, c: float) -> bool:
	var m: Dictionary = r.mist
	if not r.speed or r.over or m.get("sleepUntil") or m.wood < w or m.stone < s or m.crystals < c:
		return false
	if id == "dropWood" or id == "dropStone":
		return true
	if (
		r.awake()
		or r.units.any(func(u: F.Body) -> bool: return not u.dead and u.cast != null)
	):
		return false
	return Wear.has_wear(r) if id == "mend" else id != "torch" or not m.lantern


## The most camp kits the wood and stone in the pack make (a kit weighs less than they do).
static func kits_most(r: F.Battle) -> float:
	var kit: Array = _recipes()[0]
	return maxf(0, floorf(minf(r.mist.wood / kit[1], r.mist.stone / kit[2])))


## What can be made; kits: how many camp kits at once, for their price together.
static func field_recipes(r: F.Battle, kits := 1) -> Array:
	return _recipes().map(
		func(row: Array) -> Dictionary:
			var id: String = row[0]
			var n := kits if id == "kits" else 1
			return {
				id = id, n = n, label = Text.t("field.make.kitsMany" if n > 1 else "field.make." + id, {n = n}),
				cost = Text.t("field.cost." + id, {n = row[3], wood = row[1] * n, stone = row[2] * n}),
				enabled = _available(r, id, row[1] * n, row[2] * n, row[3] * n),
			}
	)


## Makes n at once (only camp kits come in more than one): all of them, or none.
static func craft(r: F.Battle, id: String, n := 1) -> String:
	var no := Text.t("field.unavailable")
	var rows := _recipes().filter(func(a: Array) -> bool: return a[0] == id)
	if not r or not r.mist or not rows or not (n == 1 or (n > 1 and id == "kits")):
		return no
	var m: Dictionary = r.mist
	var w: float = rows[0][1] * n
	var s: float = rows[0][2] * n
	var c: float = rows[0][3] * n
	if not _available(r, id, w, s, c) or (id == "mend" and not Wear.repair_field(r)):
		return no
	m.wood -= w
	m.stone -= s
	m.crystals -= c
	if id == "kits":
		m.kits += n
	if id == "torch":
		m.lantern = true
	State.save()
	return Text.t("field.done.kitsMany" if n > 1 else "field.done." + id, {n = n})
