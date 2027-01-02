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


func play() -> void:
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
