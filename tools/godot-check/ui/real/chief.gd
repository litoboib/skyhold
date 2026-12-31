# The goblin town is won as its warchief falls: with goblins still after the party the player is told so, sees Leave and
# taps it, and is home with a page that says it; come to by the portal, and on foot by the road. So too with nobody left near,
# and whoever fights on gets the whole town.   -- size=640x360 shots=<folder>
extends "midblow.gd"

func play() -> void:
	for how: String in ["portal", "road"]:
		await anew()
		if how == "road":
			Road.on = true
			Road.road_set_out()
			await rest(0.3)
			var carry: Array = g.F.R.units.duplicate()
			g.St.busy = false
			g.fights.Raid.raid_close()
			g.fights.Raid.start_town(1.0, null, {roadTown = true, carry = carry})
		else:
			g.fights.Raid.fight(1.0)
		await rest(0.6)
		var R: RefCounted = g.F.R
		g.fights.RaidOrders.raid_select(R.units[0])
		ok("%s: no Leave before" % how, find(t_("raid.leave")) == null)
		var chief: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return o.boss and not o.mini)[0]
		var near: Array = R.gobs.filter(func(o: RefCounted) -> bool: return not o.boss).slice(0, 5)
		for i in near.size():
			near[i].x = R.lead.x + 40 * cos(TAU * i / 5)
			near[i].y = R.lead.y + 40 * sin(TAU * i / 5)
			near[i].aggro = true
			near[i].atk = 1.0
			near[i].max = 9999.0
			near[i].hp = 9999.0
		chief.x = R.lead.x + 20
		chief.y = R.lead.y
		chief.hp = 1.0
		Hits.raid_strike(R.lead, chief)
		var told := []  # (a lesson told for the first time may follow at once)
		await until(func() -> bool:
			told.append_array([R.msg, R.msgNext])
			return t_("raid.chiefDown") in told, 5)
		ok("  the warchief is dead, %d goblins are not: it is won, and goes on" % (R.gobs.size() - R.killed), R.won and not R.over and R.killed < R.gobs.size())
		await rest(0.4)
		ok("  they are told and how to go home", t_("raid.chiefDown") in told)
		await shot("%s won" % how, 0.0)
		var leave := find(t_("raid.leave"))
		var at := leave.get_global_rect() if leave else Rect2()
		var over: Array = buttons().filter(func(b: BaseButton) -> bool: return b != leave and b.get_global_rect().grow(-2).intersects(at))
		ok("  Leave is there, large enough and with nothing over it (%s, %d)" % [at.size, over.size()], leave != null and not leave.disabled and minf(at.size.x, at.size.y) >= 44 and over.is_empty() and Rect2(Vector2.ZERO, root.get_visible_rect().size).encloses(at))
		ok("  goblins are after them still", R.gobs.any(func(o: RefCounted) -> bool: return not o.dead and o.aggro))
		if not leave:
			continue
		await press_at(at.get_center())
		await until(func() -> bool: return g.over != "" or g.stage.shown_over[0] != "", 6)
		await shot("%s left" % how)
		var said := words_of(g.stage.over) if g.stage.over else ""
		ok("  one tap, and it is over: %s" % said.left(150), R.over and said != "")
		await close_it()
		await rest(0.4)
		ok("  and they are in town, all three", g.streets.visible and g.F.R == null and S().champs.size() == 3)
	sane()


static func t_(k: String) -> String:
	return preload("res://rules/core/text.gd").t(k)


# Each in a town of its own.
func anew() -> void:
	g.F.R = null
	g.St.busy = false
	g.queue_free()
	await process_frame
	Road.on = false
	for f in DirAccess.get_files_at(Device.folder):
		DirAccess.remove_absolute(Device.folder + "/" + f)
	await open()
	await ready_town(3)
