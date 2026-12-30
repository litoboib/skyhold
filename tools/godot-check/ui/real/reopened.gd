# The game put away in every kind of place and state, killed there, and opened again: the player can walk, in town and out of
# it, and no battle stands still.  -- size=844x390 [only=town,road,goblins,mist]
extends "audit.gd"

const Road := preload("res://rules/battle/road.gd")
const Troll := preload("res://rules/battle/troll.gd")


func play() -> void:
	for k: String in str(asked.get("only", "town,road,goblins,mist")).split(","):
		await call(k)


func speed_page() -> CanvasLayer:
	var speed: CanvasLayer = load("res://ui/start/speed.gd").new(g)
	speed.times = 1
	speed.count = 1
	speed.rounds = 1
	root.add_child(speed)
	speed.asked = true
	await rest(0.2)
	RenderingServer.render_loop_enabled = true
	speed.run()
	var to := Time.get_ticks_msec() + 60000
	while speed.table.is_empty() and Time.get_ticks_msec() < to:
		await process_frame
	return speed


func put_away(what: String) -> void:
	RenderingServer.render_loop_enabled = false
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	await reopen()
	await rest(0.3)
	print("      %s: opened on %s / %s" % [what, g.stage.shown[0], g.stage.shown_over[0]])


func battle_moves() -> bool:
	var R: RefCounted = g.F.R
	if not R:
		return false
	for a: float in [0.0, PI / 2, PI, -PI / 2]:
		var p := Vector2(R.lead.x, R.lead.y)
		var by := Vector2.from_angle(a) * 45
		touch(thumb(), true, 1)
		slide(thumb() + by, by, 1)
		await game(0.7)
		touch(thumb() + by, false, 1)
		if R.lead.dead or Vector2(R.lead.x, R.lead.y).distance_to(p) > 15:
			return R.speed > 0
	return false


func town_moves() -> bool:
	await into_town()
	g.Ui.town = "walk"
	g.draw()
	await rest(0.3)
	for a: float in [PI, 0.0, PI / 2, -PI / 2]:
		var p: Vector3 = g.streets.town.hero
		var by := Vector2.from_angle(a) * 45
		touch(thumb(), true, 1)
		slide(thumb() + by, by, 1)
		await game(0.7)
		touch(thumb() + by, false, 1)
		if p.distance_to(g.streets.town.hero) > 0.4:
			return g.can_process() and not g.St.busy
	return false


func town() -> void:
	for what: String in ["street", "map", "settings", "party", "inventory", "road", "inside", "speed"]:
		await fresh()
		Road.on = true
		Road.road_upgrade()
		await into_town()
		var speed: CanvasLayer = null
		match what:
			"map": g.Ui.town = "map"
			"settings", "road": g.over = what
			"party": g.Ui.tab = "units"
			"inventory": g.Ui.tab = "inv"
			"inside": g.rooms.enter("guard")
			"speed": speed = await speed_page()
		if what != "speed":
			g.draw()
			g._show_over()
		await rest(0.4)
		await put_away(what)
		ok("town, closed on “%s”: they walk again" % what, await town_moves())
		if speed:
			speed.queue_free()


func road() -> void:
	for what: String in str(asked.get("in", "speed,settings,hold,foe")).split(","):
		await fresh()
		Road.on = true
		Road.road_set_out()
		await rest(0.4)
		await _within(what)
		await put_away("road, " + what)
		ok("the road, closed on “%s”: they walk again" % what, await battle_moves())


# On foot, and there in the middle of the town, before the Granary Troll and before the warchief.
func goblins() -> void:
	for what: String in str(asked.get("in", "speed,settings,foe,troll,chief,portal")).split(","):
		await fresh()
		Road.on = what != "portal"
		if what == "portal":
			g.St.save()
			g.fights.Raid.fight(1.0)
		else:
			# (As from the road's last way out: Road.road_travel.)
			Road.road_set_out()
			await rest(0.3)
			var carry: Array = g.F.R.units.duplicate()
			g.St.busy = false
			g.fights.Raid.raid_close()
			g.fights.Raid.start_town(1.0, null, {roadTown = true, carry = carry})
			g.St.save()
		await rest(0.5)
		var R: RefCounted = g.F.R
		if what in ["troll", "chief"]:
			var big: Array = R.gobs.filter(func(o: RefCounted) -> bool: return o.boss)
			var o: RefCounted = big[-1] if what == "chief" else big[0]
			for u: RefCounted in R.units:
				u.x = o.x
				u.y = o.y + 60
				u.max = 1e6
				u.hp = 1e6
			await game(1.0)
			print("      ", what, ": before ", o.k, ", awake ", o.aggro)
		await _within(what)
		await put_away("goblin town, " + what)
		if what == "portal":
			ok("the goblin town by the portal, closed: the town, and they walk", g.F.R == null and await town_moves())
		else:
			ok("the goblin town, closed on “%s”: they walk again" % what, await battle_moves())


func mist() -> void:
	for what: String in ["walking", "map", "pack", "stopped"]:
		await fresh()
		g.Taps.act(g, "mist")
		await rest(0.5)
		match what:
			"map": g._asked("map", {open = true})
			"pack": g._asked("bar", {k = "pack"})
			"stopped": g.F.R.speed = 0.0
		await rest(0.2)
		await put_away("mist, " + what)
		var trip: RefCounted = g.Trip.trip()
		ok("the Mist, closed on “%s”: the trip goes on, not stopped" % what, trip != null and trip.speed > 0)
		ok("  and in town they walk", await town_moves())


func _within(what: String) -> void:
	match what:
		"speed": await speed_page()
		"settings":
			g.over = "settings"
			g._show_over()
		"hold":
			touch(thumb(), true, 1)
			slide(thumb() + Vector2(0, -45), Vector2(0, -45), 1)
			await game(0.4)
		"foe":
			g.fights.foe = g.F.R.gobs[0]
			g.fights.look()
	await rest(0.2)
