extends RefCounted
## What a party packs for the Mist and what the town must have for it (js/mist.js, js/pack.js). The
## trip itself is the battle side's.

const D = preload("data.gd")
const J = preload("js.gd")
const Clock = preload("clock.gd")
const Words = preload("res://rules/core/text.gd")

const HOUR := 3600 / Clock.SPEED  ## seconds of play in one game hour (150)
const TOWER_WOOD := 6


static func _within(n: Variant, low: float, high: float, other: float) -> float:
	return int(n) if J.is_whole(n) and n >= low and n <= high else other


## What a party of this size packs: options are the choices made at the portal (kits, lantern, frame,
## fed, region, far).
static func expedition_plan(size: float, options: Dictionary = {}) -> Dictionary:
	var days: float = D.TRIP.days
	var kits := _within(options.get("kits"), 0, 3, 0)
	var lantern: bool = is_same(options.get("lantern"), true)
	var frame: bool = is_same(options.get("frame"), true)
	# Days of food. A party must take at least one, and may take less than the trip needs.
	var fed := _within(options.get("fed"), 1, days, days)
	return {
		"duration": days * 24 * HOUR,
		"hour": HOUR,
		"meal": 24 * HOUR,
		"nap": D.TRIP.sleep * HOUR,
		"kits": kits,
		"lantern": lantern,
		"region": "frost" if options.get("region") == "frost" else "woods",
		"fed": fed,
		"far": options.far if D.HOWFAR.has(options.get("far", "")) else "far",
		"food": fed * size * D.TRIP.ration,
		"frame": frame,
		"timber": kits * 2 + (3 if frame else 0),
		"cost": D.COST.lantern if lantern else 0,
	}


## Why the town cannot send the party with this plan, or "".
static func shortage(s: Dictionary, p: Dictionary) -> String:
	if s.res.get("food", 0.0) < p.food:
		return Words.t("map.mist.needFood")
	if s.res.wood < p.timber:
		return Words.t("map.mist.needWood")
	if s.get("manaCrystals", 0.0) < p.cost:
		return Words.t("map.mist.needCrystals")
	var bag := preview_load(s, p)
	return Words.t("field.over") if bag.weight > bag.capacity else ""


static func can_build_tower(s: Dictionary) -> bool:
	return (
		not s.get("watchtower", false)
		and s.res.wood >= TOWER_WOOD
		and s.get("manaCrystals", 0.0) >= D.COST.watchtower)


## Whole game hours, as "5d 3h".
static func span(hours: float) -> String:
	var h := maxf(0, J.up(hours))
	if h < 24:
		return Words.t("trip.h", {"h": h})
	@warning_ignore("integer_division")
	return Words.t("trip.dh", {"d": J.down(h / 24.0), "h": fmod(h, 24)})


## What an item weighs in the pack.
static func item_weight(it: Variant) -> float:
	if it == null:
		return 0
	if it.get("q", 0.0):
		return it.q
	var armor: String = D.BASES.get(it.get("b", ""), {}).get("wt", "")
	if armor:
		return {"heavy": 3.0, "medium": 2.0}.get(armor, 1)
	if D.GEAR.get(it.k, {}).get("hands", 1.0) == 2:
		return 4
	return 3 if it.k in ["shield", "chest", "weapon1h"] else 1


## What the party would carry on setting out: { weight, capacity, heavy, free }.
static func preview_load(s: Dictionary, p: Dictionary) -> Dictionary:
	var weight: float = p.food + p.kits * 2 + (1 if p.lantern else 0)
	for c in s.champs:
		for it in c.get("eq", {}).values() + c.get("inv", []):
			weight += item_weight(it)
	var capacity: float = 8 + 26 * s.champs.size() + (12 if p.frame else 0)
	return {
		"weight": weight,
		"capacity": capacity,
		"heavy": weight > capacity * 0.75,
		"free": maxf(0, capacity - weight),
	}
