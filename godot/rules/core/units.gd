## Making a champion and their numbers (the part of js/units.js, js/relearn.js and js/lodge.js that battles and the
## town both need). A champion is a Dictionary with the names of `Champion` in types/save.d.ts.
extends RefCounted

const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Text := preload("res://rules/core/text.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")

static var C: Dictionary = Tables.of("champions")


static func vr() -> float:
	return Num.jsround((0.9 + Dice.rand() * 0.2) * 100) / 100.0


static func new_name() -> String:
	var used: Array = State.have(State.S, "used", [])
	var n: String = Dice.pick(C.SYL1) + Dice.pick(C.SYL2)
	var i := 1
	while used.has(n) and i < 500:
		n = Dice.pick(C.SYL1) + Dice.pick(C.SYL2)
		i += 1
	if used.has(n):
		n += " " + str(used.size() + 1)
	used.append(n)
	return n


static func tier_roll() -> int:
	const W := [40, 28, 18, 10, 4]
	var r := Dice.rnd(100)
	var i := 0
	while r >= W[i]:
		r -= W[i]
		i += 1
	return i


static func _star_mul(c: Dictionary) -> float:
	var b := int(c.star if c.get("born") == null else c.born)
	return C.STAR[b] + C.PROMO_SHARE * (C.STAR[int(c.star)] - C.STAR[b])


## How a champion's happiness shows and works on them: {e, n, m: times their health and attack}.
static func mood(c: Dictionary) -> Dictionary:
	var h: float = 50.0 if c.get("hap") == null else c.hap
	if h >= 80:
		return {e = "😄", n = Text.t("mood.inspired"), m = 1.1}
	if h >= 50:
		return {e = "🙂", n = Text.t("mood.content"), m = 1.0}
	if h >= 25:
		return {e = "😕", n = Text.t("mood.unhappy"), m = 0.95}
	return {e = "😞", n = Text.t("mood.miserable"), m = 0.85}


## {hp, atk, def}: what a champion is worth in a fight, gear and town included.
static func stats(c: Dictionary) -> Dictionary:
	var v: Variant = c.get("v")
	var lv: Variant = c.get("lv")
	var rs: float = 50.0 if c.get("rs") == null else c.rs
	var m: float = (
		_star_mul(c) * C.MULT[int(c.tier)] * (v if v else 1.0) * (1.0 + C.LV_BONUS * ((lv if lv else 1.0) - 1.0))
		* mood(c).m * (1.05 if rs >= 70 else 1.0)
	)
	var b: Dictionary = C.BASE[c.role]
	var k: Dictionary = C.CLS.get(c.get("cls"), {hp = 1.0, atk = 1.0, def = 0.0})
	var q := Inventory.eq_bonus(c)
	var sets := Inventory.set_bonus(c)
	var S := State.S
	var path: Variant = GuardPath.path_of(c)
	var hp: float = Num.jsround(b.hp * m * k.hp * (1.0 + Tables.WORKS.barracks * S.b.barracks) * (path.hp if path else 1.0)) + q.hp
	var atk: float = Num.jsround(b.atk * m * k.atk * (1.0 + Tables.WORKS.forge * S.b.forge)) + q.atk
	return {
		# (A set always adds at least 1. A hair off, so that 5% of 100 is not 6.)
		hp = hp + ceilf(hp * sets.hp - 1e-9),
		atk = atk + ceilf(atk * sets.atk - 1e-9),
		def = Num.jsround(b.def * m) + k.def + q.def,
	}


static func _learns(table: Array, star: float, or_else: int) -> int:
	var n := int(table[int(star)]) if int(star) < table.size() else 0
	return n if n else or_else


static func _pick_heals(c: Dictionary) -> Array:
	var ids := Dice.shuffle(Tables.HEAL_SKILLS.keys())
	var n := mini(ids.size(), _learns(Tables.HEAL_LEARN, c.star, 2))
	var out := ids.slice(0, n)
	if not out.any(func(id: String) -> bool: return ["instant", "cast"].has(Tables.HEAL_SKILLS[id].type)):
		for id: String in ids:
			if Tables.HEAL_SKILLS[id].type == "instant":
				out[n - 1] = id
				break
	return out


## Fills in what a new champion is: skills, personality, class, element, resolve, model.
static func add_cls(c: Dictionary) -> void:
	if c.role == "healer" and not c.get("heals"):
		c.heals = _pick_heals(c)
	if not c.get("pers"):
		c.pers = Dice.pick(Tables.of("life").PERS.keys())
	if c.get("soc") == null:
		var by := {Cheerful = 15, Kind = 15, Loner = -20, Shy = -20}
		c.soc = clampf(30 + Dice.rnd(41) + by.get(c.pers, 0), 5, 95)
	if c.role == "damage" and not c.get("cls"):
		c.cls = Dice.pick(C.CLASSES)
	if c.get("cls") == "Mage" and not c.get("el"):
		c.el = Dice.pick(Tables.ELS.keys())
	if c.get("rs") == null:
		c.rs = 35.0 + Dice.rnd(31) + c.star * 3
	if c.role == "damage" and c.get("dskills") == null:
		var ids := Dice.shuffle(skills_of(c.cls))
		c.dskills = ids.slice(0, mini(ids.size(), _learns(Tables.DPS_LEARN, c.star, 1)))
	if Tables.SKILLS.has(c.role) and c.get("sskills") == null:
		learn_support(c)
	if c.role == "tank" and c.get("tskills") == null:
		learn_tank(c)
	var cls: Variant = c.get("cls")
	var models: Variant = C.MODELS.get(cls if cls else "", C.MODELS.get(c.role))
	if not c.get("model") and models:
		c.model = by_name(c.name, models)


## Always the same of a list for the same name.
static func by_name(name: String, l: Array) -> Variant:
	var h := 0
	for n in Num.letters(name):
		h = (h * 31 + n) & 0xffffffff
	return l[(h >> 3) % l.size()]


## An enhancer or a sabotager learns what their stars allow, `most` more at a time.
static func learn_support(c: Dictionary, most := 99) -> void:
	if c.get("sskills") == null:
		c.sskills = [c.skill] if c.get("skill") else []
	var has: Array = c.sskills
	var more := Dice.shuffle(Tables.SKILLS[c.role].filter(func(k: String) -> bool: return not has.has(k)))
	c.erase("skill")
	has.append_array(more.slice(0, maxi(0, mini(most, int(Tables.SUPPORT_LEARN[int(c.star)]) - has.size()))))


static func learn_tank(c: Dictionary) -> void:
	var has: Array = c.tskills if c.get("tskills") else []
	c.tskills = Tables.TANK_SKILLS.keys().filter(
		func(id: String) -> bool: return has.has(id) or c.star >= Tables.TANK_SKILLS[id].star
	)


## The ids of every skill champions of class cls can learn.
static func skills_of(cls: String) -> Array:
	var style := "melee" if cls == "Brawler" or cls == "Assassin" else "ranged"
	return Tables.DPS_SKILLS.keys().filter(
		func(id: String) -> bool:
			var who: Array = Tables.DPS_SKILLS[id]["for"]
			return who.has(style) or who.has(cls)
	)


## A mage's spells in the order they learn them, each with known: whether they have it now.
static func mage_path(c: Dictionary) -> Array:
	if c.get("cls") != "Mage" or not c.get("el") or not Tables.MAGE_SPELLS.has(c.el):
		return []
	var lv: Variant = c.get("lv")
	var eff: float = (lv if lv else 1.0) + (c.star - 1.0) * Tables.MAGE_HEADSTART
	return Tables.MAGE_SPELLS[c.el].map(
		func(sp: Dictionary) -> Dictionary:
			var row := sp.duplicate()
			row.known = eff >= sp.lv
			return row
	)


## The spells of their element a mage casts now: all they know; on a path only the strongest, until the path's ultimate
## takes its place.
static func spells_of(c: Dictionary) -> Array:
	var known := mage_path(c).filter(func(sp: Dictionary) -> bool: return sp.known)
	if GuardPath.path_of(c) == null:
		return known
	return [] if GuardPath.ultimate_of(c) else known.slice(-1)


static func floor_of(c: Dictionary) -> float:
	return c.fl if c.get("fl") else 0.0


static func set_floor(c: Dictionary, f: float) -> void:
	c.fl = f
	c.lv = minf(C.MAX_LV, f + 1)


static func fearful(c: Dictionary) -> bool:
	return c.get("legend") != "emberlyn" and (50.0 if c.get("rs") == null else c.rs) < 20


## The level of a job skill: 1 to 10.
static func j_lv(c: Dictionary, k: String) -> float:
	var sk: Dictionary = c.sk if c.get("sk") else {}
	return 1.0 + minf(9, floorf(sk.get(k, 0.0) / 24.0))
