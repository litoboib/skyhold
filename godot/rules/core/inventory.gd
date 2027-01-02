## Gear (js/inventory.js; its tables are js/gear.js): what drops, what it adds, who can use it, bags and the stash.
## An item is a Dictionary {k, p, n, b, g, r, q, ...}, an empty place in a bag is null.
extends RefCounted

const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Text := preload("res://rules/core/text.gd")
const STATN := {atk = "attack", hp = "health", def = "defense"}

static var G: Dictionary = Tables.of("gear")


## A key of a table by the weights in its field f; ok(row) says which rows count.
static func pick_w(tab: Dictionary, f: String, ok := Callable()) -> String:
	var ks := []
	var tot := 0.0
	for k: String in tab:
		if tab[k].get(f, 0.0) > 0 and (not ok.is_valid() or ok.call(tab[k])):
			ks.append(k)
			tot += tab[k][f]
	var r := Dice.rand() * tot
	for k: String in ks:
		r -= tab[k][f]
		if r < 0:
			return k
	return ks[-1]


## The item types a gear kind drops as, as a table for pick_w. (Not those only one monster has.)
static func bases_of(k: String) -> Dictionary:
	var got := {}
	for id: String in Tables.BASES:
		var B: Dictionary = Tables.BASES[id]
		if B.k == k and B.get("drop") != 0.0:
			got[id] = {w = 1.0 if B.get("drop") == null else B.drop}
	return got


## A random piece of gear for dungeon level L. own: always this type, from a monster's own loot table.
static func new_item(L: float, own := "") -> Dictionary:
	var k: String = Tables.BASES[own].k if own else pick_w(Tables.GEAR, "drop")
	var tb := bases_of(k)
	var b := own if own else (pick_w(tb, "w") if tb.size() else "")
	var a := Dice.rnd(G.QUALITY.size())
	var g := pick_w(Tables.GRADE, "w", func(row: Dictionary) -> bool: return L >= row["from"])
	var it := {k = k, p = 2.0 + L + a, n = G.QUALITY[a] + " " + (Tables.BASES[b].n if b else Tables.GEAR[k].n)}
	if b:
		it.b = b
	if g != "common":
		it.g = g
	return it


static func is_con(it: Variant) -> bool:
	return it != null and Tables.CONSUMABLE.has(it.k)


static func gear_of(k: String) -> Dictionary:
	return Tables.GEAR.get(k, Tables.GEAR.chest)


static func grade_of(it: Variant) -> Dictionary:
	var g: Variant = it.get("g") if it != null else null
	return Tables.GRADE.get(g if g else "common", Tables.GRADE.common)


static func item_name(it: Dictionary) -> String:
	return Tables.CONSUMABLE[it.k].n if is_con(it) else it.get("n", "")


static func grade_name(it: Dictionary) -> String:
	var g: Variant = it.get("g")
	return (Tables.GRADE[g].n + " " if g and Tables.GRADE.has(g) else "") + item_name(it)


static func base_of(it: Variant) -> Dictionary:
	var b: Variant = it.get("b") if it != null else null
	return Tables.BASES.get(b, {}) if b else {}


static func item_icon(it: Dictionary) -> String:
	return Tables.CONSUMABLE[it.k].e if is_con(it) else gear_of(it.k).e


static func item_sub(it: Dictionary) -> String:
	if is_con(it):
		return "×" + Num.shown(it.q)
	return "+" + Num.shown(it.p) + (Tables.ELS[it.r].e if it.get("r") else "")


static func is_weapon(k: String) -> bool:
	var grp: Variant = Tables.GEAR[k].get("grp") if Tables.GEAR.has(k) else null
	return grp != null and grp != "" and grp != "shield"


static func durability(it: Variant) -> float:
	var d: Variant = it.get("durability") if it != null else null
	return clampf(d, 0, 100) if (d is float or d is int) and is_finite(d) else 100.0


static func low_condition(it: Variant) -> bool:
	return durability(it) < 30


## What one item adds: {atk, hp, def, regen}, those its kind gives.
static func item_stats(it: Dictionary) -> Dictionary:
	var kind := gear_of(it.k)
	var B := base_of(it)
	var st: Dictionary = B.stat if B.get("stat") else kind.stat
	var p: float = it.p * grade_of(it).mul
	var up: bool = (B.rd if B.get("rd") else kind.get("rd", "")) == "ceil"
	var q := {}
	for s: String in st:
		var x: float = p * st[s]
		var value := ceilf(x - 1e-9) if up else Num.jsround(x)
		q[s] = value - floorf(value * 0.2) if low_condition(it) else value
	return q


static func stat_txt(it: Dictionary) -> String:
	var got := []
	var q := item_stats(it)
	for s: String in q:
		if q[s]:
			var n: String = Text.t("inv.regen", {s = Tables.GEAR_REGEN.every}) if s == "regen" else STATN[s]
			got.append("+" + Num.shown(q[s]) + " " + n)
	return Text.joined(got, " · ")


static func rune_of(it: Variant) -> Dictionary:
	var r: Variant = it.get("r") if it != null else null
	return Tables.ENCHANT.rune.get(r, {}) if r else {}


static func rune_txt(it: Dictionary) -> String:
	var R := rune_of(it)
	if R.is_empty():
		return ""
	var v := "+" + (
		Num.shown(Num.jsround(R.flat * 100)) + "% " if R.get("flat") else Num.shown(ceilf(it.p * R.per)) + " "
	)
	var el: Dictionary = Tables.ELS[it.r]
	return el.e + " " + Text.t("inv.rune", {el = el.n, does = v + R.d}) + (
		Text.t("inv.runeWeak", {n = Num.jsround(Tables.ENCHANT.weak * 100), el = el.n.to_lower()})
		if is_weapon(it.k) else ""
	)


## What a champion's runes do in a battle: {spd, crit, els: the elements of their weapons}.
static func rune_fx(c: Dictionary) -> Dictionary:
	var o := {spd = 0.0, crit = 0.0, els = []}
	var eq: Dictionary = c.eq if c.get("eq") else {}
	for s: String in eq:
		var R := rune_of(eq[s])
		if R.is_empty():
			continue
		if R.stat == "spd" or R.stat == "crit":
			o[R.stat] += R.flat
		if is_weapon(eq[s].k):
			o.els.append(eq[s].r)
	return o


## Something found for the bag, or null: a quarter of such finds is nothing (BAG.none).
static func new_consumable() -> Variant:
	var k := pick_w(Tables.CONSUMABLE.merged({none = {find = Tables.BAG.none}}), "find")
	return null if k == "none" else {k = k, q = 1.0}


## Adds up to n of consumable k to c's bag, filling stacks first. Gives how many fit.
static func bag_add(c: Dictionary, k: String, n: float) -> float:
	ensure_inv(c)
	var left := n
	var most: float = Tables.BAG.stack
	for it: Variant in c.inv:
		if left and it and it.k == k and it.get("q", 0.0) < most:
			var some := minf(left, most - it.get("q", 0.0))
			it.q = it.get("q", 0.0) + some
			left -= some
	for i in c.inv.size():
		if left and not c.inv[i]:
			var some := minf(left, most)
			c.inv[i] = {k = k, q = some}
			left -= some
	return n - left


static func bag_count(c: Dictionary, k: String) -> float:
	var got := 0.0
	for it: Variant in c.get("inv", []):
		if it and it.k == k:
			got += it.get("q", 0.0)
	return got


## Puts an item in the stash; consumables join a stack; potions go to the town's own store (S.res, by kind).
static func stash_add(it: Dictionary) -> void:
	var S := State.S
	if Tables.POTION.has(it.k):
		S.res[it.k] = S.res.get(it.k, 0.0) + it.get("q", 1.0)
		return
	var stash: Array = State.have(S, "stash", [])
	if is_con(it):
		for x: Dictionary in stash:
			if x.k == it.k:
				x.q += it.q
				return
	stash.append(it)


## Dungeon loot for level L, into the stash. Gives the items.
static func drop(L: float) -> Array:
	var stash: Array = State.have(State.S, "stash", [])
	var got := []
	for i in 2 if L >= 20 else 1:
		got.append(new_item(L))
	stash.append_array(got)
	return got


## Fills in what a champion's sheet needs (bag, worn gear, level, ...), once.
static func ensure_inv(c: Dictionary) -> void:
	if c.get("hap") == null:
		c.hap = 50.0
	if not c.get("lv"):
		c.lv = 1.0
	if not c.get("inv") and not c.get("inv") is Array:
		c.inv = []
		c.inv.resize(10)
	if c.get("eq") == null:
		c.eq = {}
	if not c.get("skin"):
		c.skin = "default"
	_starter_weapon(c)
	_starter_clothes(c)


static func _starter_clothes(c: Dictionary) -> void:
	if c.get("sc"):
		return
	c.sc = 1.0
	for row: Array in G.STARTER_CLOTHES:
		var B: Dictionary = Tables.BASES[row[1]]
		if not c.eq.get(row[0]):
			c.eq[row[0]] = {k = B.k, p = G.STARTER_P, n = B.n, b = row[1]}


static func _starter_weapon(c: Dictionary) -> void:
	if c.get("sw"):
		return
	c.sw = 1.0
	if c.eq.get("main") or c.inv.any(func(it: Variant) -> bool: return it and not is_con(it) and is_weapon(it.k)):
		return
	var W := wield_of(c)
	_wear(c, "main", W.start)
	# (The newly summoned only, who have no clothes yet: tanks of a kept town were handed theirs once, oldtanks.gd.)
	if W.get("startOff") and not c.get("sc") and not c.eq.get("off"):
		_wear(c, "off", W.startOff)


## w: an item type (BASES) or a gear kind.
static func _wear(c: Dictionary, slot: String, w: String) -> void:
	var B: Dictionary = Tables.BASES.get(w, {})
	var k: String = B.get("k", w)
	if Tables.GEAR.has(k) and can_use(c, k):
		c.eq[slot] = {k = k, p = G.STARTER_P, n = Text.t("inv.starter", {item = B.n if B else Tables.GEAR[k].n})}
		if B:
			c.eq[slot].b = w


static func wield_of(c: Dictionary) -> Dictionary:
	var damage: bool = c.role == "damage"
	var who: Variant = c.get("cls") if damage else c.role
	return G.WIELD.get(who if who else "", G.WIELD_DEFAULT if damage else G.WIELD.tank)


## Whether W's weapons (WIELD) take in item it. One from before item types is judged by its kind.
static func _holds(W: Dictionary, it: Dictionary) -> bool:
	var b: Variant = it.get("b")
	return W.w.any(
		func(w: String) -> bool: return w == b or w == it.k or (not b and Tables.BASES.get(w, {}).get("k") == it.k)
	)


## Who can use weapon or shield it: their classes and roles by name; [] for gear anyone may try.
static func users_of(it: Dictionary) -> Array:
	if not gear_of(it.k).get("grp"):
		return []
	var roles: Dictionary = Tables.of("champions").ROLE
	return G.WIELD.keys().filter(func(id: String) -> bool: return _holds(G.WIELD[id], it)).map(
		func(id: String) -> String: return roles.get(id, id)
	)


static func can_use(c: Dictionary, k: String, it: Variant = null) -> bool:
	return use_why(c, it if it else {k = k}) == ""


## Why c cannot use item it, or '' if they can.
static func use_why(c: Dictionary, it: Dictionary) -> String:
	var grp: Variant = Tables.GEAR[it.k].get("grp") if Tables.GEAR.has(it.k) else null
	var wt: Variant = base_of(it).get("wt")
	var W := wield_of(c)
	if grp and not _holds(W, it):
		return Text.t("inv.cannotUse", {name = c.get("name")})
	if wt and not W.get("armor", []).has(wt):
		var who: String = c.cls if c.get("cls") else Tables.of("champions").ROLE.get(c.role, Text.t("inv.someone"))
		return Text.t("inv.cannotWear", {who = who, wt = G.ARMOR_WT[wt].to_lower()})
	return ""


## The bow or crossbow an Archer fights with: {shots, hit, crit?, pierce?, atk, d}; {} for everyone else.
static func ranged_of(c: Dictionary) -> Dictionary:
	if c.get("cls") != "Archer":
		return {}
	var m: Variant = c.eq.get("main") if c.get("eq") else null
	var k: String = m.k if m and Tables.GEAR.get(m.k, {}).get("shot") else "bow"
	var row: Dictionary = Tables.GEAR[k]
	var got: Dictionary = row.shot.duplicate()
	got.atk = row.stat.atk
	got.d = row.get("d")
	return got


static func two(it: Variant) -> bool:
	return it != null and gear_of(it.k).get("hands") == 2.0


## All that a champion's worn gear adds: {hp, atk, def, regen}.
static func eq_bonus(c: Dictionary) -> Dictionary:
	var q := {hp = 0.0, atk = 0.0, def = 0.0, regen = 0.0}
	var eq: Dictionary = c.eq if c.get("eq") else {}
	for s: String in eq:
		if not eq[s]:
			continue
		var add := item_stats(eq[s])
		for k: String in add:
			# (Regeneration does not add up: only the strongest piece works.)
			q[k] = maxf(q.regen, add[k]) if k == "regen" else q.get(k, 0.0) + add[k]
	for s: String in eq:
		var R := rune_of(eq[s])
		if R.get("per"):
			q[R.stat] += ceilf(eq[s].p * R.per)
	return q


# ---------- sets (SETS in js/gear.js) ----------
## The set item it belongs to, and how many of its pieces champion c wears: {set, on}; {} for other gear.
static func set_of(it: Variant, c: Variant = null) -> Dictionary:
	var b: Variant = it.get("b") if it else null
	if b:
		for s: Dictionary in G.SETS.values():
			if s.pieces.has(b):
				return {set = s, on = _worn_of(s, c)}
	return {}


static func _worn_of(s: Dictionary, c: Variant) -> int:
	var eq: Variant = c.get("eq") if c else null
	if not eq:
		return 0
	var worn: Array = eq.values().map(func(x: Variant) -> Variant: return x.get("b") if x else null)
	return s.pieces.filter(func(b: String) -> bool: return worn.has(b)).size()


## What c's sets add: shares of their whole health and attack.
static func set_bonus(c: Dictionary) -> Dictionary:
	var q := {hp = 0.0, atk = 0.0}
	for s: Dictionary in G.SETS.values():
		var on := _worn_of(s, c)
		var add: Dictionary = s.all if on == s.pieces.size() else s.some if on >= G.SET_SOME else {}
		for k: String in add:
			q[k] += add[k]
	return q


## (With a two-handed weapon in the main hand, the other hand is not free.)
static func _places(c: Dictionary, it: Dictionary) -> Array:
	var kind := gear_of(it.k)
	var both: bool = kind.get("off") and wield_of(c).get("dual") and not two(c.eq.get("main") if c.get("eq") else null)
	return kind.slots + (["off"] if both else [])


## The piece that equipping `it` would send to the bag, or null.
static func worn_for(c: Dictionary, it: Variant) -> Variant:
	if not it or is_con(it) or use_why(c, it):
		return null
	var eq: Dictionary = c.eq if c.get("eq") else {}
	var cand := _places(c, it)
	if two(it):
		return eq.get("main")
	return eq.get(cand[0]) if cand.all(func(s: String) -> bool: return eq.get(s) != null) else null


## Puts on what lies in bag slot idx. Gives '' or why not.
static func equip(c: Dictionary, idx: int) -> String:
	var it: Variant = c.inv[idx]
	if not it:
		return ""
	if is_con(it):
		return Text.t("inv.conUse")
	if use_why(c, it):
		return use_why(c, it)
	var eq: Dictionary = c.eq
	var cand := _places(c, it)
	var s: String = cand[0]
	if two(it):
		if eq.get("off"):
			return Text.t("inv.freeOff")
		s = "main"
	else:
		for x: String in cand:
			if not eq.get(x):
				s = x
				break
		if s == "off" and two(eq.get("main")):
			return Text.t("inv.twoHanded")
	c.inv[idx] = eq.get(s)
	eq[s] = it
	return ""


static func unequip(c: Dictionary, s: String) -> String:
	var it: Variant = c.eq.get(s)
	if not it:
		return ""
	var f: int = c.inv.find(null)
	if f < 0:
		return Text.t("inv.full")
	c.inv[f] = it
	c.eq.erase(s)
	return ""


static func to_stash(c: Dictionary, i: int) -> String:
	if c.inv[i]:
		stash_add(c.inv[i])
		c.inv[i] = null
	return ""


static func from_stash(c: Dictionary, i: int) -> String:
	var st: Dictionary = State.S.stash[i]
	if is_con(st):
		var n := bag_add(c, st.k, st.get("q", 0.0))
		st.q = st.get("q", 0.0) - n
		if st.q <= 0:
			State.S.stash.remove_at(i)
		return "" if n else Text.t("inv.full")
	var f: int = c.inv.find(null)
	if f < 0:
		return Text.t("inv.full")
	c.inv[f] = State.S.stash.pop_at(i)
	return ""
