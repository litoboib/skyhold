# The pack of a party out in the Mist (js/packview.js): the Inventory page over the battle, for the champions on the
# trip. The bag is on the first tab; what the party carries together on the second; on the third, supplies and what
# can be made. Time keeps moving, but the party stands still.
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const Packs := preload("res://ui/real/packs.gd")
const J := preload("res://rules/town/js.gd")
const Inv := preload("res://rules/core/inventory.gd")
const CoreUnits := preload("res://rules/core/units.gd")
const Tables := preload("res://rules/core/tables.gd")
const F := preload("res://rules/battle/fight.gd")
const Pack := preload("res://rules/battle/pack.gd")
const Potions := preload("res://rules/battle/potions.gd")
const TripGear := preload("res://rules/battle/tripgear.gd")

const ICONS := {kits = "⛺", mend = "🔨", torch = "🏮", dropWood = "🪵", dropStone = "🪨"}

var r: F.Battle
var who := 0
var tab := "bag"
var pick := -1
var kits := 1  # how many camp kits to make at once
var msg := ""


func _init(battle: F.Battle) -> void:
	r = battle
	who = maxi(0, r.units.find(r.sel if r.sel else r.lead))


func _list(u: F.Body) -> Array:
	return r.mist.gear if tab == "found" else u.c.inv


func state() -> Dictionary:
	var t := func(key: String, with := {}) -> String: return C.t(key, with)
	var u := r.units[who]
	var c := u.c
	Inv.ensure_inv(c)
	var load := Pack.load_info(r)
	var why := TripGear.change_why(r, u)
	var note := msg if msg else why if why else C.t("packui.heavy" if load.heavy else "packui.live")
	var s := CoreUnits.stats(c)
	var cls: String = c.get("cls", "")
	var knows: String = ", ".join(c.get("sskills", []))
	var out := {
		who = r.units.map(func(x: F.Body) -> Dictionary: return C.who(x.c)), at = who,
		sub = t.call("inv.lvRole", {lv = c.get("lv", 1.0), role = cls if cls else knows if knows else Tables.of("champions").ROLE[c.role]}),
		stats = t.call("inv.stats", {hp = s.hp, atk = s.atk, def = s.def}), left = Packs.side(c, Packs.LEFT), right = Packs.side(c, Packs.RIGHT),
		purse = "🎒 %s/%s   ◆ %s" % [J.num(load.weight), J.num(load.capacity), J.num(r.mist.crystals)], cells = [],
		tabs = [
			{k = "bag", t = t.call("inv.bagTab", {n = float(Packs.carried(c)), max = float(c.inv.size())}), pic = "slot:head", on = tab == "bag"},
			{k = "found", t = t.call("packui.found", {n = r.mist.gear.size()}), pic = "slot:main", on = tab == "found"},
			{k = "made", t = t.call("packui.made"), pic = "slot:belt", on = tab == "made"},
		],
	}
	var parts := []
	if tab == "made":
		var m: Dictionary = r.mist
		parts.append({k = "words", t = "🪵 %s   🪨 %s   🌿 %s   ⛏️ %s   ⛺ %s%s" % [J.num(m.get("wood", 0.0)), J.num(m.get("stone", 0.0)), J.num(m.get("herbs", 0.0)), J.num(m.get("ore", 0.0)), J.num(m.kits), "   🏮" if m.get("lantern") else ""]})
		var most := int(Pack.kits_most(r))
		var n := Packs.many_of(kits, most)
		parts.append({k = "many", n = n, most = most, what = "many"})
		var list := []
		for x: Dictionary in Pack.field_recipes(r, n):
			var more := " · ⛺ %s → %s" % [J.num(m.kits), J.num(m.kits + x.n)] if x.id == "kits" and x.enabled else ""
			list.append({t = C.bare("%s %s\n%s%s" % [ICONS.get(x.id, "⚒"), x.label, x.cost, more]), what = "craft", with = {k = x.id, n = x.n}, off = not x.enabled, kind = "btn"})
		parts.append({k = "go", two = true, list = list})
	else:
		var list := _list(u)
		if tab == "found" and list.is_empty():
			parts.append(C.words(t.call("packui.noneFound"), true))
		else:
			out.cells = range(list.size()).map(func(i: int) -> Dictionary: return Packs.cell(list[i], i == pick))
		var it: Variant = list[pick] if pick >= 0 and pick < list.size() else null
		if it != null:
			out.big = Packs.large(it)
			var words := [C.words(Packs.line(it, c))]
			if Potions.is_potion(it):
				words.append(C.words(t.call("packui.potion", {name = u.name}), true))
			if not Inv.is_con(it):
				var acts := [C.tap(t.call("inv.equip"), "wear", {}, why != "" or Inv.use_why(c, it) != "")]
				if tab == "found":
					acts.append(C.tap(t.call("inv.give", {name = u.name}), "take", {}, why != ""))
				else:
					acts.append(C.tap(t.call("packui.leave"), "leave", {}, why != ""))
				# (The buttons first: however long the words, they are in reach.)
				parts.append(C.go(acts).merged({beside = true}))
			parts.append_array(words)
	parts.append(C.words(note, true))
	out.parts = parts
	return out


## Does what was asked; false if that was nothing of the pack's.
func asked(what: String, with: Dictionary, twice: bool) -> bool:
	var u := r.units[who]
	match what:
		"who", "tab":
			if what == "who":
				who = int(with.i)
			else:
				tab = with.k
			pick = -1
			msg = ""
		"cell":
			var i := int(with.i)
			var list := _list(u)
			pick = i if i < list.size() and list[i] != null and pick != i else -1
			msg = ""
		"big":
			pick = -1
			msg = ""
		"slot":
			msg = TripGear.trip_unequip(r, u, with.k)
			pick = -1
		"many":
			kits = int(with.n)
			msg = ""
		# (The second tap of a double tap makes no more, and never moves the next piece.)
		"craft":
			if twice or not r.speed:
				return false
			msg = Pack.craft(r, with.k, int(with.n))
			kits = 1
		"wear", "take", "leave":
			if twice or pick < 0:
				return false
			if what == "leave":
				msg = TripGear.leave_found(r, u, pick)
			elif tab == "found":
				msg = TripGear.take_found(r, u, pick, what == "wear")
			else:
				msg = TripGear.trip_equip(r, u, pick)
			pick = -1
		_: return false
	return true
