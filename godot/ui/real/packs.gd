# What champions wear and carry, and the town's stash (js/invview.js): the inventory, and the Gear tab of a
# champion's page.
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const Ui := preload("res://ui/real/ui.gd")
const D := preload("res://rules/town/data.gd")
const J := preload("res://rules/town/js.gd")
const St := preload("res://rules/town/state.gd")
const Units := preload("res://rules/town/units.gd")
const CoreUnits := preload("res://rules/core/units.gd")
const CoreState := preload("res://rules/core/state.gd")
const Inv := preload("res://rules/core/inventory.gd")
const Tables := preload("res://rules/core/tables.gd")
const Potions := preload("res://rules/town/potions.gd")
const Bottles := preload("res://rules/battle/potions.gd")
const Wear := preload("res://rules/battle/wear.gd")
const Money := preload("res://rules/town/money.gd")

const LEFT := ["necklace", "ring1", "ring2", "brace1", "brace2", "belt"]
const RIGHT := ["head", "shoulder", "chest", "gloves", "pants", "boots", "main", "off"]
const WIDE := 5  # cells in a row of the bag
const PAGE := 30  # pieces of the stash on a page

static var SLOTS: Array = Tables.of("gear").SLOTS


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


static func stash() -> Array:
	return CoreState.have(St.S, "stash", [])


static func pages() -> int:
	return ceili(stash().size() / float(PAGE))


# ---------- slots ----------

static func pic(it: Dictionary) -> String:
	return "item:" + it.b if it.get("b") else "kind:" + it.k


## A cell with piece it in it, or an empty one.
static func cell(it: Variant, on := false) -> Dictionary:
	if it == null:
		return {k = "", name = ""}
	var out := {k = "", name = Inv.item_name(it), pic = pic(it), sub = Inv.item_sub(it)}
	if not Inv.is_con(it) and it.get("g", "common") != "common":
		out.col = Inv.grade_of(it).col
	if on:
		out.on = true
	return out


## One of the places a champion wears things.
static func worn(c: Dictionary, k: String, name: String) -> Dictionary:
	var it: Variant = c.get("eq", {}).get(k)
	if it != null:
		var out := cell(it)
		out.k = k
		out.name = name
		if Inv.durability(it) < 100:
			out.sub = J.num(Inv.durability(it)) + "%"
			out.subCol = "ff917d" if Inv.low_condition(it) else "f1ce82"
		return out
	if k == "off" and Inv.two(c.get("eq", {}).get("main")):
		return {k = k, name = t("inv.twoHanded"), held = true, pic = pic(c.eq.main)}
	return {k = k, name = name, bare = true, pic = "slot:" + k}


static func side(c: Dictionary, keys: Array) -> Array:
	return keys.map(func(k: String) -> Dictionary: return worn(c, k, SLOTS.filter(func(s: Array) -> bool: return s[0] == k)[0][1]))


static func bag(c: Dictionary) -> Array:
	var out := []
	for i: int in c.inv.size():
		out.append(cell(c.inv[i], Ui.isel != null and Ui.isel.src == "inv" and Ui.isel.i == i))
	return out


static func stash_cells() -> Array:
	Ui.stash_page = clampi(Ui.stash_page, 0, maxi(0, pages() - 1))
	var from := Ui.stash_page * PAGE
	var out := []
	for i in range(from, mini(from + PAGE, stash().size())):
		out.append(cell(stash()[i], Ui.isel != null and Ui.isel.src == "st" and Ui.isel.i == i))
	return out


# ---------- the inventory ----------

static func inventory() -> Dictionary:
	var all := Units.all_units()
	if Ui.usel >= all.size():
		Ui.usel = 0
	var c: Dictionary = all[Ui.usel].c
	Inv.ensure_inv(c)
	var from_stash := Ui.dbag == "stash"
	var cells := stash_cells() if from_stash else bag(c)
	while cells.is_empty() or cells.size() % WIDE:
		cells.append({k = "", name = ""})
	var s := CoreUnits.stats(c)
	var regen: Variant = Inv.eq_bonus(c).get("regen", 0.0)
	var knows: String = ", ".join(c.get("sskills", []))
	var cls: String = c.get("cls", "")
	var out := {
		who = all.map(func(u: Dictionary) -> Dictionary: return C.who(u.c)),
		at = Ui.usel,
		sub = t("inv.lvRole", {lv = c.get("lv", 1.0), role = cls if cls else knows if knows else D.ROLE[c.role]}),
		stats = t("inv.stats", {hp = s.hp, atk = s.atk, def = s.def}) + (" · " + t("inv.regenStat", {n = "+" + J.num(regen), s = D.GEAR_REGEN.every}) if regen else ""),
		left = side(c, LEFT),
		right = side(c, RIGHT),
		purse = "◆ " + J.num(J.down(Money.town_money())),
		cells = cells,
		tabs = [
			{k = "bag", t = t("inv.bagTab", {n = float(carried(c)), max = float(c.inv.size())}), pic = "slot:head", on = not from_stash},
			{k = "stash", t = t("inv.stashTab", {n = float(stash().size())}), pic = "slot:off", on = from_stash},
		],
	}
	if from_stash and pages() > 1:
		out.pages = {at = Ui.stash_page, of = pages()}
	var big: Variant = picked_item(c)
	if big != null:
		out.big = large(big)
	var acts := piece(c)
	if acts.is_empty():
		if from_stash:
			if stash().is_empty():
				acts.append(C.words(t("inv.stashEmpty"), true))
		else:
			if Potions.potions_all():
				out.pots = pots(c)
			acts.append_array(potion_acts(c))
		acts.append_array(repair(worn_items(c)))
	out.parts = acts
	return out


static func carried(c: Dictionary) -> int:
	return c.inv.filter(func(it: Variant) -> bool: return it != null).size()


static func worn_items(c: Dictionary) -> Array:
	return c.get("eq", {}).values().filter(func(it: Variant) -> bool: return it != null)


## The Gear tab: what champion.gd's page shows of it.
static func gear_tab(c: Dictionary) -> Dictionary:
	Inv.ensure_inv(c)
	var parts := []
	if Potions.potions_all():
		var p := pots(c)
		var kinds: Array = p.list.filter(func(x: Dictionary) -> bool: return not x.off)
		if kinds.size() > 1:
			parts.append(C.chips(kinds.map(func(x: Dictionary) -> Dictionary: return C.tap("%s · %s" % [D.POTION[x.k].n, J.num(x.n)], "pk", {k = x.k}, false, x.on))))
		parts.append({k = "words", t = p.t})
	parts.append_array(potion_acts(c))
	parts.append_array(repair(worn_items(c)))
	parts.append_array(piece(c))
	parts.append(C.title(t("inv.stash", {n = float(stash().size())})))
	if stash().is_empty():
		parts.append(C.words(t("inv.stashEmpty"), true))
	elif pages() > 1:
		parts.append(
			{
				k = "fewer", t = "%d / %d" % [Ui.stash_page + 1, pages()],
				less = C.tap("‹", "page", {by = -1}, Ui.stash_page == 0), more = C.tap("›", "page", {by = 1}, Ui.stash_page + 1 == pages()),
			}
		)
	return {
		gear = SLOTS.map(func(s: Array) -> Dictionary: return worn(c, s[0], s[1])),
		bag = bag(c),
		bagTitle = t("inv.title", {n = float(carried(c))}),
		stash = stash_cells(),
		parts = parts,
	}


# ---------- potions ----------

## The kind picked, or the first there is.
static func kind() -> String:
	if Potions.potion_stock(Ui.potion):
		return Ui.potion
	var some := Potions.kinds().filter(func(k: String) -> bool: return Potions.potion_stock(k) > 0)
	return some[0] if some else ""


static func pots(c: Dictionary) -> Dictionary:
	var k := kind()
	var one := func(x: String) -> Dictionary:
		var n: float = Potions.potion_stock(x)
		return {k = x, n = n, on = x == k, off = not n, name = "%s, %s" % [D.POTION[x].n, t("brew.have", {n = n})]}
	return {list = Potions.kinds().map(one), t = C.said("<b>%s</b> · %s" % [D.POTION[k].n, t("inv.packHas", {name = c.name, had = Inv.bag_count(c, k)})])}


static func many_of(n: int, most: int) -> int:
	return maxi(1, mini(n, most))


static func potion_acts(c: Dictionary) -> Array:
	if not Potions.potions_all():
		return [C.words(t("inv.packNote", {name = c.name, n = Potions.potions_held(c)}), true)]
	var k := kind()
	var most := int(Potions.potions_most(c, k))
	var n := many_of(Ui.potions, most)
	var had: float = Inv.bag_count(c, k)
	var stock: float = Potions.potion_stock(k)
	var sum := {name = c.name, had = had, has = had + n, stock = stock, left = stock - n}
	return [
		{k = "many", n = n, most = most, what = "many"},
		C.go([C.tap(t("inv.packMany" if n > 1 else "inv.pack", {n = float(n)}), "pack", {n = n, kind = k})]),
		C.words("%s<br>%s<br>%s" % [D.POTION[k].d, t("inv.packSum" if most else "inv.full", sum), t("potion.alone" if D.POTION[k].get("heal") else "potion.byHand")], true),
	]


# ---------- the piece picked ----------

static func picked_item(c: Dictionary) -> Variant:
	if Ui.isel == null:
		return null
	var list: Array = c.inv if Ui.isel.src == "inv" else stash()
	return list[Ui.isel.i] if Ui.isel.i < list.size() else null


## The piece they look at, shown large.
static func large(it: Dictionary) -> Dictionary:
	var out := {pic = pic(it), col = "#8a7458" if Inv.is_con(it) else Inv.grade_of(it).col}
	if Tables.of("gearmodels").GEAR3D.get(it.get("b"), {}).get("pack"):
		out.item = it
	return out


## The set it belongs to, what that gives, and how many pieces of it c wears.
static func set_line(it: Dictionary, c: Dictionary) -> String:
	var s := Inv.set_of(it, c)
	if s.is_empty():
		return ""
	var share := func(add: Dictionary) -> String:
		return ", ".join(add.keys().map(func(k: String) -> String: return t("inv.set." + k, {n = float(roundi(add[k] * 100))})))
	return t("inv.set.worn", {set = s.set.n, on = float(s.on), n = float(s.set.pieces.size()), some = Tables.of("gear").SET_SOME, a = share.call(s.set.some), b = share.call(s.set.all)})


static func line(it: Dictionary, c: Dictionary) -> String:
	if Inv.is_con(it):
		return "<b>%s %s</b> ×%s · %s %s" % [Inv.item_icon(it), Inv.item_name(it), J.num(it.q), D.CONSUMABLE[it.k].d, t("inv.fromBag", {name = c.name})]
	var out := ["<b>%s %s</b>" % [Inv.item_icon(it), it.n]]
	if it.get("saga"):
		var saga: Dictionary = it.saga
		if saga.get("title"):
			out.append(t("inv.legend"))
		out.append(t("inv.victoryOne" if saga.victories == 1 else "inv.victories", {n = saga.victories}))
		out.append(" → ".join(saga.bearers))
		if saga.get("heir"):
			out.append(t("inv.heirloom", {name = saga.heir}))
	var base: Dictionary = Inv.base_of(it)
	out.append_array([Inv.grade_of(it).n, t("ench.power", {p = it.p}), Inv.stat_txt(it)])
	if Inv.durability(it) < 100:
		out.append(t("wear.condition", {n = Inv.durability(it)}))
	if Inv.low_condition(it):
		out.append(t("wear.low"))
	if base.get("wt"):
		out.append(D.ARMOR_WT[base.wt])
	var set_of := set_line(it, c)
	if Inv.gear_of(it.k).get("d"):
		out.append(Inv.gear_of(it.k).d)
	if base.get("d") and not set_of:
		out.append(base.d)
	if set_of:
		out.append("<b>%s</b>" % set_of)
	var users := Inv.users_of(it)
	if users:
		out.append(t("inv.users", {who = ", ".join(users)}))
	if it.get("r"):
		out.append(Inv.rune_txt(it))
	var why := Inv.use_why(c, it)
	if why:
		out.append("<b>%s</b>" % why)
	return " · ".join(out)


static func repair(items: Array) -> Array:
	var cost := Wear.repair_cost(items)
	if not cost:
		return []
	var out := [C.go([C.tap(t("wear.all", {cost = cost}), "repairEquipped", {}, St.busy or Money.town_money() < cost)])]
	if items.any(func(it: Dictionary) -> bool: return Inv.low_condition(it)):
		out.append(C.words(t("wear.low"), true))
	return out


## The picked piece, what can be done with it, and what the last tap did.
static func piece(c: Dictionary) -> Array:
	var it: Variant = picked_item(c)
	var out := []
	if it != null:
		var acts := []
		var cost := Wear.repair_cost([it])
		if cost:
			acts.append(C.tap(t("wear.one", {cost = cost}), "repairItem", {}, St.busy or Money.town_money() < cost))
		var potion: bool = Bottles.is_potion(it)
		if Ui.isel.src == "inv":
			if potion:
				acts.append(C.tap(t("inv.return"), "rt"))
			elif not Inv.is_con(it):
				acts.append(C.tap(t("inv.equip"), "eq"))
			acts.append(C.tap(t("inv.returnAll" if potion else "inv.toStash"), "st2"))
		else:
			acts.append(C.tap(t("inv.give", {name = c.name}), "gv"))
		# (The buttons first: however long the words, they are in reach.)
		out.append(C.go(acts).merged({beside = true}))
		out.append(C.words(line(it, c)))
		if not Inv.is_con(it) and Inv.item_stats(it).get("regen"):
			out.append(C.words(t("inv.regenOne"), true))
		var now: Variant = Inv.worn_for(c, it)
		if now:
			out.append(C.words(t("inv.insteadOf", {name = Inv.grade_name(now), stats = Inv.stat_txt(now)}), true))
	if Ui.imsg:
		out.append(C.words(Ui.imsg, true))
	return out
