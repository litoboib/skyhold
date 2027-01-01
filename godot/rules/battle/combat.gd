## Monsters by level and kind, elements, and what a battle leaves behind (js/combat.js).
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Mode := preload("res://rules/battle/mode.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Text := preload("res://rules/core/text.gd")
const Units := preload("res://rules/core/units.gd")


## The monsters of dungeon level L: {bn, name, count, hp, atk}.
static func mon(L: float) -> Dictionary:
	var g := Num.power(1.1, L - 1)
	var bn := int(L) % 5 == 0
	return {
		bn = bn, name = _depth_at(L).fam, count = 30 + 2 * (L - 1) + (10 if bn else 0),
		hp = Num.jsround(18 * g * (1.7 if bn else 1.0)), atk = 3.2 * g * (1.45 if bn else 1.0),
	}


## The depth band (DEPTHS) dungeon level L lies in, and the family holding it.
static func _depth_at(L: float) -> Dictionary:
	var got: Dictionary = Tables.DEPTHS[0]
	for d: Dictionary in Tables.DEPTHS:
		if L >= d["from"]:
			got = d
	return got


static func fam_of(name: String) -> Dictionary:
	return Tables.FAMILY.get(name, Tables.FAMILY.Goblins)


## One monster's kind (MONSTER), or {}.
static func kind_of(g: F.Body) -> Dictionary:
	return Tables.MONSTER.get(g.k, {}) if g else {}


## A monster kind's agility (its own, else its family's): points of ranged accuracy it dodges.
static func agi_of(kind: String, fam: String) -> float:
	return Tables.MONSTER.get(kind, {}).get("agi", fam_of(fam).agi)


## A champion's accuracy, in percent.
static func acc_of(c: Dictionary) -> float:
	return Tables.RAID.acc + (Tables.RAID.accArcher if c.get("cls") == "Archer" else 0.0)


## The chance, in percent, that a shot with accuracy acc hits a monster with agility agi.
static func hit_chance(acc: float, agi: float) -> float:
	return maxf(Tables.RAID.hitMin, acc - agi)


## What of a monster's blow gets past a champion's armor: all but the armor, and at least its RAID.through share; never
## under 1. (through: NAN for the table's.)
static func past_armor(blow: float, armor: float, through := NAN) -> float:
	return maxf(maxf(1.0, blow * (Tables.RAID.through if is_nan(through) else through)), blow - armor)


## Picks a kind from a family's roster, by weight.
static func roll_kind(fam: Dictionary) -> String:
	var tot := 0.0
	for r: Array in fam.roster:
		tot += r[1]
	var x := Dice.rand() * tot
	for r: Array in fam.roster:
		x -= r[1]
		if x < 0:
			return r[0]
	return fam.roster[0][0]


static func seen_l(L: float) -> bool:
	return State.S.get("seen", {}).has(_key(L))


static func _key(L: float) -> String:
	return str(int(L))


static func el_mul(el: String, family: String) -> float:
	var fam := fam_of(family)
	return 1.5 if fam.get("weak") == el else 0.6 if fam.get("resist") == el else 1.0


static func el_info(el: String) -> Dictionary:
	var of := func(what: String) -> Array:
		return Tables.FAMILY.keys().filter(func(m: String) -> bool: return Tables.FAMILY[m].get(what) == el)
	return {good = of.call("weak"), bad = of.call("resist")}


static func relic_of(L: float) -> Array:
	return _depth_at(L).relic


static func relic_amt(L: float) -> float:
	return 2.0 if int(L) % 10 == 0 else 1.0


static func claim_relic(L: float) -> String:
	var S := State.S
	var relics: Dictionary = State.have(S, "relics", {})
	var done: Array = State.have(S, "firstDone", [])
	if done.has(L):
		return ""
	done.append(L)
	var r := relic_of(L)
	relics[r[0]] = relics.get(r[0], 0.0) + relic_amt(L)
	return Text.t("raid.firstClear", {relic = r[1] + " " + r[2], n = relic_amt(L)})


## Highest dungeon level the party can enter: one past what its least-climbed member has cleared.
static func party_cap() -> float:
	var top: float = maxf(1.0, State.S.get("unlocked", 1.0))
	var least := INF
	for c: Dictionary in State.S.champs:
		least = minf(least, Units.floor_of(c))
	return minf(top, least + 1)


## After a victory on level L, survivors for whom L was their next level climb to it. team: {name, hp}.
static func climb_floor(team: Array, L: float) -> String:
	var up := []
	# (Those who stood, and in a Normal town those who fell as well.)
	var all: bool = Mode.NORMAL.credit and Mode.is_normal()
	for one: Dictionary in team:
		if not all and one.hp <= 0:
			continue
		for c: Dictionary in State.all_c():
			if c.name == one.name:
				var lv: Variant = c.get("lv")
				if Units.floor_of(c) == L - 1 and (lv if lv else 1.0) < Units.C.MAX_LV:
					Units.set_floor(c, L)
					up.append(Text.t("raid.reached", {name = c.name, lv = c.lv}))
				break
	return "⬆️ " + Text.joined(up) + "." if up else ""
