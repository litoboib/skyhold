## What core.js asks of today's game, asked of godot/rules/core/.
extends SceneTree

const Text := preload("res://rules/core/text.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Clock := preload("res://rules/core/clock.gd")
const Inv := preload("res://rules/core/inventory.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Units := preload("res://rules/core/units.gd")
const DIR := "res://"


func _init() -> void:
	var seeds := int(JSON.parse_string(FileAccess.get_file_as_string(DIR + "core.json")))
	var out := {v = State.SAVE_V, seeds = []}
	out.dice = Dice.with_dice(1, func() -> Array: return range(10000).map(func(_i: int) -> float: return Dice.rand()))
	out.shuffled = Dice.with_dice(
		3, func() -> Array: return [1, 2, 3, 7, 12, 40].map(func(n: int) -> Array: return Dice.shuffle(range(n)))
	)
	# (A name may hold what looks like a mark.)
	out.words = [
		Text.t("raid.linked"), Text.t("no.such.key", {n = 1}), Text.t("trip.dh", {d = "{h}", h = 2.5}),
		Text.t("trip.dh", {h = "{d}"}), Text.t("raid.fell", {name = "{name} {"})
	]
	for one in seeds:
		out.seeds.append(town(one))
	var file := FileAccess.open(DIR + "core-gd.json", FileAccess.WRITE)
	file.store_string(JSON.stringify(out, "", true, true))
	file.close()
	quit()


func town(from: int) -> Dictionary:
	State.S = State.fresh()
	Clock.set_world(1.7e12)
	Clock.clock_held(func() -> bool: return true)
	State.S.b.forge = float(from % 4)
	State.S.b.barracks = float(from % 3)
	var got := {champs = [], said = []}
	Dice.with_dice(from, live.bind(got))
	got.S = State.S
	return got


func live(got: Dictionary) -> void:
	var S := State.S
	var said: Array = got.said
	# (What only goblins leave: their weapons, and their sets.)
	var theirs := Tables.BASES.keys().filter(func(b: String) -> bool: return Tables.BASES[b].get("drop") == 0.0)
	for i in 5:
		var c := {name = Units.new_name()}
		c.role = Dice.pick(["tank", "healer", "damage", "enhancer", "sabotager"])
		c.star = 1.0 + Dice.rnd(5)
		c.tier = float(Units.tier_roll())
		c.v = Units.vr()
		Units.set_floor(c, Dice.rnd(30))
		if Dice.rnd(4) == 0:
			c.born = 1.0
		Units.add_cls(c)
		Inv.ensure_inv(c)
		c.hap = float(Dice.rnd(101))
		(S.champs if i < 3 else S.bench).append(c)
		for k in 9:
			var it := {}
			if Dice.rnd(8):
				var L := 1.0 + Dice.rnd(25)
				it = Inv.new_item(L, "" if Dice.rnd(3) else Dice.pick(theirs))
			else:
				var found: Variant = Inv.new_consumable()
				it = found if found != null else Inv.new_item(1.0)
			if not Inv.is_con(it) and Dice.rnd(2):
				it.r = Dice.pick(Tables.ELS.keys())
			if Dice.rnd(5) == 0:
				it.durability = float(Dice.rnd(100))
			c.inv[k] = it
			var worn: Variant = Inv.worn_for(c, it)
			said.append(
				[Inv.grade_name(it), Inv.item_sub(it), Inv.item_icon(it), worn.n if worn else null, Inv.equip(c, k)]
			)
			if not Inv.is_con(it):
				said.append([Inv.stat_txt(it), Inv.rune_txt(it), Inv.use_why(c, it), Inv.users_of(it)])
				var of := Inv.set_of(it, c)
				if of:
					said.append([of.set.n, of.on])
		said.append(Inv.bag_add(c, "heal", Dice.rnd(30)))
		said.append_array([Inv.bag_count(c, "heal"), Inv.unequip(c, "main"), Inv.to_stash(c, Dice.rnd(10))])
		var bow := Inv.ranged_of(c)
		said.append_array([bow if bow else null, Inv.rune_fx(c), Inv.eq_bonus(c), Units.fearful(c), Inv.set_bonus(c)])
		Inv.drop(1.0 + Dice.rnd(25))
		said.append(Inv.from_stash(c, Dice.rnd(S.stash.size())))
		got.champs.append([Units.stats(c), Units.mood(c), Units.mage_path(c), Units.floor_of(c), Units.j_lv(c, "smith")])
	var all := State.all_c()
	S.plots[0] = {w = all.slice(0, 2).map(func(c: Dictionary) -> String: return c.name)}
	for i in 12:
		var a: Dictionary = Dice.pick(all)
		var b: Dictionary = Dice.pick(all)
		Rel.rel_add(a.name, b.name, Dice.rnd(120) - 40.0)
		var v := Rel.rel_v(a.name, b.name)
		said.append_array([v, Rel.rel_lab(v), Rel.clash(a, b)])
	for i in 20:
		Rel.bf_events()
	Rel.rel_hour()
	said.append(all.map(func(c: Dictionary) -> float: return Rel.bond_mul(c, all)))
	var gone: Dictionary = S.bench.pop_back()
	said.append(Rel.grief_for(gone.name, 1))
	Rel.rel_fix()
	Rel.grief_hour()
	said.append(
		all.map(func(c: Dictionary) -> Array: return c.get("memories", []).map(Rel.recall))
	)
	said.append(Dice.rand())
