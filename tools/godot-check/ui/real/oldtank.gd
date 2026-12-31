# A town kept by trial 37 or before (version 1), opened by today's game: each tank without a shield has been handed one,
# once, wherever they are, and in the next battle the shield strikes.  -- size=933x704 shots=<folder>
extends "bash.gd"

const Inv := preload("res://rules/core/inventory.gd")


func tanks() -> Array:
	return g.St.all_c().filter(func(c: Dictionary) -> bool: return c.role == "tank")


func shields(c: Dictionary) -> Array:
	return ([c.eq.get("off")] + c.inv).filter(func(it: Variant) -> bool: return it != null and it.k == "shield").map(func(it: Dictionary) -> String: return it.b)


# The town as that version wrote it, and today's game opened on it.
func kept_by_before() -> void:
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	S().v = 1.0
	for f: String in [g.St.TOWN, g.St.GOOD]:
		Device.write(f, g.St.pack(S()))
	await reopen()
	await rest(0.3)


func play() -> void:
	await fresh()
	for c: Dictionary in g.St.all_c():
		c.role = "tank"
		for k: String in ["cls", "el", "heals", "dskills", "sskills"]:
			c.erase(k)
		c.tskills = []
		Inv.ensure_inv(c)
		c.eq.off = null
		c.inv.fill(null)
	var all := tanks()
	ok("there are tanks enough (%d)" % all.size(), all.size() >= 4)
	var maul := {k = "weapon2h", b = "warhammer", p = 9.0, n = "Maul"}
	var tower := {k = "shield", b = "tower_shield", p = 7.0, n = "Tower"}
	all[1].eq.main = maul
	all[2].eq.off = tower
	all[3].inv[4] = tower.duplicate()
	var names := all.map(func(c: Dictionary) -> String: return c.name)
	await kept_by_before()
	var now := func(i: int) -> Dictionary: return g.St.champion(names[i])
	ok("the town is today's (version %d)" % S().v, S().v == g.St.SAVE_V)
	ok("free arm: on the arm (%s)" % [now.call(0).eq.off], now.call(0).eq.off == {k = "shield", b = "buckler", p = 2.0, n = "Worn Buckler"})
	ok("two-handed: in the bag", now.call(1).eq.get("off") == null and shields(now.call(1)) == ["buckler"] and now.call(1).eq.main == maul)
	ok("one worn stays, one in the bag is enough", shields(now.call(2)) == ["tower_shield"] and shields(now.call(3)) == ["tower_shield"])
	now.call(0).eq.off = null
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	await reopen()
	ok("put away since: no second one", shields(now.call(0)).is_empty())

	await fresh()
	var u := await into_battle()
	var who: String = u.name
	await fresh()
	for c: Dictionary in tanks():
		Inv.ensure_inv(c)
		c.eq.off = null
	await kept_by_before()
	u = await into_battle()
	ok("%s of a kept town goes to battle with it (%s)" % [who, u.c.eq.off.n], u.c.eq.off.b == "buckler")
	await strike(u, "buckler")

	await fresh()
	g.Taps.act(g, "mist")
	await rest(0.5)
	for c: Dictionary in tanks():
		Inv.ensure_inv(c)
		c.eq.off = null
	await kept_by_before()
	var trip: RefCounted = g.Trip.trip()
	var out: Array = trip.units.filter(func(o: RefCounted) -> bool: return o.beh == "tank")
	ok("a tank out in the Mist has one, and the trip goes on (%d)" % out.size(), out.size() > 0 and trip.speed > 0 and out.all(func(o: RefCounted) -> bool: return shields(o.c) == ["buckler"] and g.St.champion(o.name) == o.c))
