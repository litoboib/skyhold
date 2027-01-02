# A town kept by trial 53 or before (version 4), opened by today's game: its mana potions are gone from the store, the
# stash and every bag, an order for some is stopped, the town has been paid their usual price, and is told so once. A
# party out in the Mist comes back to a trip that goes on.  -- size=933x704
extends "bash.gd"

const Old := preload("res://rules/town/oldmana.gd")
const Inv := preload("res://rules/core/inventory.gd")


# The town as that version wrote it, and today's game opened on it.
func kept_by_before() -> void:
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	S().v = 4.0
	for f: String in [g.St.TOWN, g.St.GOOD]:
		Device.write(f, g.St.pack(S()))
	g.Ui.lobby_note = ""
	await reopen()
	await rest(0.3)


func mana_left() -> Array:
	var all: Array = S().res.keys() + S().get("stash", []).map(func(it: Dictionary) -> String: return it.k)
	for c: Dictionary in g.St.all_c():
		all += c.get("inv", []).filter(func(it: Variant) -> bool: return it != null).map(func(it: Dictionary) -> String: return it.k)
	for p: Variant in S().plots:
		if p is Dictionary and p.get("brew"):
			all.append(p.brew.k)
	return all.filter(func(k: String) -> bool: return Old.MANA_POTIONS.has(k))


# ---------- the cases of tests/rules/nomana.test.js, one by one ----------

# No skill has a price, every skill but a path's plain blows waits, and nobody in a battle has mana.
func no_price() -> void:
	var Tables: GDScript = load("res://rules/core/tables.gd")
	var G: GDScript = load("res://rules/core/guardpath.gd")
	var rows := {}
	for tab: Dictionary in [Tables.HEAL_SKILLS, Tables.DPS_SKILLS, Tables.TANK_SKILLS, Tables.SUPPORT_USE, G.skills()]:
		rows.merge(tab)
	for el: String in Tables.MAGE_SPELLS:
		for sp: Dictionary in Tables.MAGE_SPELLS[el]:
			rows[sp.n] = sp
	rows.merge({bubble = Tables.RAID.bubble, bash = Tables.RAID.bash, taunt = Tables.RAID.skill.tank})
	var priced: Array = rows.keys().filter(func(k: String) -> bool: return rows[k].has("mp"))
	var free: Array = rows.keys().filter(func(k: String) -> bool: return rows[k].get("job") != "strike" and not rows[k].get("cd", 0.0) > 0)
	var deep := [func(_o: Dictionary) -> Array: return []]
	deep[0] = func(o: Dictionary) -> Array:
		var out := []
		for k: String in o:
			out.append(k)
			if o[k] is Dictionary:
				out.append_array(deep[0].call(o[k]))
		return out
	var word := RegEx.create_from_string("(?i)^mp|mana")
	var raid: Array = deep[0].call(Tables.RAID).filter(func(k: String) -> bool: return word.search(k) != null)
	var body: Array = load("res://rules/battle/fight.gd").Body.new().get_property_list().map(func(x: Dictionary) -> String: return x.name).filter(func(k: String) -> bool: return k.begins_with("mp") or k.begins_with("mmax"))
	ok("many skills (%d)" % rows.size(), rows.size() > 60)
	ok("none has a price %s, the battle's numbers none of mana %s, a champion in battle no mana %s" % [priced, raid, body], priced.is_empty() and raid.is_empty() and body.is_empty())
	ok("every one but a path's plain blows waits %s" % [free], free.is_empty())
	ok("the potions there are: %s" % [Tables.POTION.keys()], Tables.POTION.keys() == ["potionS", "potion", "potionL"])


# No word of the game speaks of mana, but for mana crystals, the money.
func no_word() -> void:
	var Tables: GDScript = load("res://rules/core/tables.gd")
	var G: GDScript = load("res://rules/core/guardpath.gd")
	var word := RegEx.create_from_string("(?i)\\bmana\\b(?! crystal)|tonic")
	var said := []
	var look := [func(_v: Variant, _at: String) -> void: pass]
	look[0] = func(v: Variant, at: String) -> void:
		if v is String:
			# (But for the one line that tells a kept town what it was paid for its potions.)
			if not at.ends_with(".save.manaPaid") and word.search(v) != null:
				said.append(at + ": " + v)
		elif v is Dictionary:
			for k: Variant in v:
				look[0].call(v[k], at + "." + str(k))
		elif v is Array:
			for i: int in v.size():
				look[0].call(v[i], at + "." + str(i))
	look[0].call({
		TEXT = T.TEXT, HEAL_SKILLS = Tables.HEAL_SKILLS, DPS_SKILLS = Tables.DPS_SKILLS, TANK_SKILLS = Tables.TANK_SKILLS,
		MAGE_SPELLS = Tables.MAGE_SPELLS, DESC = Tables.of("skills").DESC, PATHS = G.paths(), PATH_SKILLS = G.skills(),
		CONSUMABLE = Tables.CONSUMABLE, BASES = Tables.BASES, BLD = Tables.of("buildings").BLD, PATH_CLASSES = G.classes(),
	}, "")
	ok("no word of the game speaks of mana, but for mana crystals %s" % [said.slice(0, 5)], said.is_empty())


# A kept town's mana potions are paid for once at their usual price, wherever they were; all else stays.
func paid_once() -> void:
	var coat := {k = "chest", p = 1.0, n = "C"}
	var s := {
		manaCrystals = 50.0, res = {food = 3.0, potion = 2.0, tonicS = 4.0, tonic = 1.0, tonicL = 2.0},
		stash = [{k = "tonic", q = 2.0}, coat],
		champs = [{inv = [{k = "tonicL", q = 1.0}, {k = "potion", q = 2.0}, null]}],
		bench = [{inv = [coat, {k = "tonicS", q = 5.0}]}, {}, {name = "Bram", inv = [{k = "tonicL", q = 9.0}]}],
		# (Fell as the app was closed: what they carried goes with them.)
		slain = [{n = "Bram"}], plots = [null, {k = "farm"}],
	}
	Old.drop_mana(s)
	var once: Dictionary = s.duplicate(true)
	Old.drop_mana(s)
	# (Small 4 + 5 at 150, regular 1 + 2 at 400, large 2 + 1 at 1,000.)
	var want := {
		manaCrystals = 50.0 + 5550, res = {food = 3.0, potion = 2.0}, stash = [coat],
		champs = [{inv = [null, {k = "potion", q = 2.0}, null]}], bench = [{inv = [coat, null]}, {}, {name = "Bram", inv = [null]}],
		slain = [{n = "Bram"}], plots = [null, {k = "farm"}], manaPaid = 5550.0,
	}
	ok("a kept town's mana potions are paid for once at their usual price, wherever they were; all else stays", once == want)
	ok("a second time changes nothing", s == once)


# Mana potions still in the making are given up, and pay back what the unfinished ones cost.
func in_the_making() -> void:
	await fresh()
	S().manaCrystals = 50.0
	S().res.herbs = 1.0
	S().plots[0] = {k = "apoth", l = 2.0, hp = 50.0, w = []}
	S().plots[1] = {k = "apoth", l = 2.0, hp = 50.0, w = []}
	S().plots[0].brew = {k = "tonic", n = 2.0, h = 3.0, paid = {crystals = 300.0, herbs = 5.0}}
	S().plots[1].brew = {k = "potionS", n = 2.0, h = 3.0, paid = {crystals = 105.0, herbs = 2.0}}
	await kept_by_before()
	var kept := {k = "potionS", n = 2.0, h = 3.0, paid = {crystals = 105.0, herbs = 2.0}}
	var now := [g.St.problem, S().v, S().manaCrystals, S().res.herbs, S().plots[0].get("brew"), S().plots[1].get("brew")]
	ok("an order for mana potions is given up and pays back what the unfinished ones cost: %s" % [now], now == ["", float(g.St.SAVE_V), 650.0, 11.0, null, kept])


# What a party carries of them on a trip is paid for once as the town opens, as what the town holds is.
func old_bags() -> void:
	await fresh()
	g.Taps.act(g, "mist")
	await rest(0.5)
	ok("a party is out in the Mist", g.Trip.trip() != null)
	if g.Trip.trip() == null:
		return
	var out: Array = g.Trip.trip().units.map(func(u: RefCounted) -> String: return u.name)
	S().manaCrystals = 50.0
	S().res.tonicS = 1.0
	S().res.tonicL = 1.0
	g.St.champion(out[0]).inv[0] = {k = "tonic", q = 2.0}
	g.St.champion(out[1]).inv[0] = {k = "tonicS", q = 3.0}
	var left := func() -> bool:
		return RegEx.create_from_string("tonic").search(JSON.stringify([S().res, g.St.all_c(), g.Trip.trip().units.map(func(u: RefCounted) -> Dictionary: return u.c)])) != null
	await kept_by_before()
	# 150 + 1,000 in the store, 2 at 400 and 3 at 150 in the bags.
	var first := [g.St.problem, S().manaCrystals, g.Ui.lobby_note.contains(T.t("save.manaPaid", {n = 2400.0})), left.call()]
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	g.Ui.lobby_note = ""
	await reopen()
	var second := [g.St.problem, S().manaCrystals, g.Ui.lobby_note, left.call()]
	ok("what a party carries on a trip is paid for once as the town opens: %s, then %s" % [first, second], first == ["", 2450.0, true, false] and second == ["", 2450.0, "", false])


# A party out in the Mist goes on without the potions for mana.
func old_trip() -> void:
	await fresh()
	for c: Dictionary in g.St.all_c():
		Inv.ensure_inv(c)
		c.inv[1] = {k = "potion", q = 1.0}
	g.Taps.act(g, "mist")
	await rest(0.5)
	var run: RefCounted = g.Trip.trip()
	ok("a party is out in the Mist", run != null)
	if run == null:
		return
	var one: RefCounted = run.units[0]
	one.c.inv[0] = {k = "tonic", q = 2.0}
	run.used = {tonicS = 1.0, potion = 1.0}
	var hp: Array = run.units.map(func(u: RefCounted) -> float: return u.hp)
	Old.mana_gone(run)
	ok("a party out in the Mist goes on without the potions for mana: bag %s, used %s" % [one.c.inv.slice(0, 2), run.used],
		one.c.inv.slice(0, 2) == [null, {k = "potion", q = 1.0}] and run.used == {potion = 1.0} and run.units.map(func(u: RefCounted) -> float: return u.hp) == hp)


func play() -> void:
	await no_price()
	await no_word()
	await paid_once()
	await in_the_making()
	await old_bags()
	await old_trip()
	await fresh()
	var all: Array = g.St.all_c()
	S().res.tonicS = 2.0
	S().res.tonic = 1.0
	S().stash = S().get("stash", []) + [{k = "tonicL", q = 2.0}, {k = "potion", q = 1.0}]
	Inv.ensure_inv(all[0])
	all[0].inv[0] = {k = "tonic", q = 3.0}
	all[0].inv[1] = {k = "potionS", q = 2.0}
	S().plots[7] = {k = "apoth", l = 1.0, hp = 100.0}
	S().plots[7].brew = {k = "tonicS", n = 2.0, h = 1.0, paid = {crystals = 100.0}}
	var had: float = S().get("manaCrystals", 0.0)
	var name: String = all[0].name
	# 2 small and 1 regular in the store, 2 large in the stash, 3 regular in a bag: 300 + 400 + 2000 + 1200; the order: 200.
	var worth := 3900.0
	await kept_by_before()
	ok("the town is today's (version %d)" % S().v, S().v == g.St.SAVE_V)
	ok("no mana potion is left anywhere %s" % [mana_left()], mana_left().is_empty())
	ok("the healing ones are as they were", g.St.champion(name).inv[1] == {k = "potionS", q = 2.0} and S().stash.any(func(it: Dictionary) -> bool: return it.k == "potion"))
	ok("the town was paid their price and the stopped order's cost (%d more crystals)" % (S().manaCrystals - had), S().manaCrystals - had == worth + 200)
	ok("and is told so once: %s" % g.Ui.lobby_note, g.Ui.lobby_note.contains(T.t("save.manaPaid", {n = worth})) and not S().has("manaPaid"))
	g.Ui.lobby_note = ""
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	await reopen()
	ok("opened again: nothing paid twice, nothing said", S().manaCrystals - had == worth + 200 and g.Ui.lobby_note == "")

	await fresh()
	g.Taps.act(g, "mist")
	await rest(0.5)
	var out: RefCounted = g.Trip.trip()
	ok("a party is out in the Mist", out != null and out.units.size() > 0)
	if out == null:
		return
	Inv.ensure_inv(out.units[0].c)
	out.units[0].c.inv[2] = {k = "tonicS", q = 1.0}
	out.used.tonic = 2.0
	await kept_by_before()
	var trip: RefCounted = g.Trip.trip()
	ok("the trip goes on without mana potions (%d out)" % (trip.units.size() if trip else 0), trip != null and trip.speed > 0 and not trip.used.has("tonic") and mana_left().is_empty()
		and trip.units.all(func(u: RefCounted) -> bool: return not u.c.get("inv", []).any(func(it: Variant) -> bool: return it != null and Old.MANA_POTIONS.has(it.k))))
	await game(3.0)
	ok("and a few seconds of it pass", g.Trip.trip() != null or not S().has("trip"))
