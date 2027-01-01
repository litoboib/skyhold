# The goblin road by a finger's touches: from the South Gate through the Fields and the Wood into the goblin town, home from a
# circle and back to it, the game closed in the middle of a fight and opened again, a party that falls; and that all is as
# ever while the road is off.
#   -- size=844x390 [only=off,setting,home,closed,held,on,lost]
extends "audit.gd"

const Road := preload("res://rules/battle/road.gd")
const Roads := preload("res://ui/real/roads.gd")


func play() -> void:
	for k: String in str(asked.get("only", "off,setting,home,spoken,closed,held,on,lost")).split(","):
		Road.on = k != "off"
		await fresh()
		await call(k)
	Road.on = false


func page_says() -> String:
	return words_of(g.stage.over if g.stage.over else g.stage.page)


## The road's map, once its land has come out of the dark: how far the mist has burnt away. (-1: it does not come.)
func land() -> int:
	var map: RoadMap = g.stage.over.find_child("Land", true, false)
	# (Its pictures are read beside the game: on a busy machine 600 undrawn frames can go by before they are there.)
	var from := Time.get_ticks_msec()
	var i := 0
	while i < 600 or Time.get_ticks_msec() - from < 20000:
		if map.ready_to_see():
			return map.reached
		i += 1
		await process_frame
	return -1


## Whether nothing of its pictures is left.
func let_go() -> bool:
	return not ["land", "mist-0", "mist-1", "mist-2", "mist-3"].any(func(f: String) -> bool: return ResourceLoader.has_cached("res://ui/roadmap/%s.webp" % f))


func has_way(k: String) -> bool:
	return Roads.ways().any(func(w: Dictionary) -> bool: return w.k == k)


## Nobody of the party can fall, what they strike does, and they go at whoever is after them (one who holds their
## ground lets an archer shoot from afar).
func strong() -> void:
	for u: RefCounted in g.F.R.units:
		u.hp = u.max
		u.atk = 400.0
		u.stance = "engage"


## Walks by the road's map until so() is true.
func walks(tap: String, so: Callable, most := 240) -> bool:
	for i in most:
		if so.call():
			return true
		if g.stage.shown_over[0] == "road":
			await press_at(find("✕").get_global_rect().get_center())
		strong()
		if Road.road_calm() and not g.F.R.dest:
			await press(T.t("field.road.map"))
			await press(tap)
		await game(1.0)
	return so.call()


## At the South Gate, on foot.
func at_gate() -> void:
	g.Ui.town = "walk"
	g.draw()
	await rest(0.3)
	g.streets.stand(Roads.door() - Vector2(0, 6))
	var home := thumb()
	touch(home, true, 1)
	slide(home + Vector2(0, 45), Vector2(0, 45), 1)
	await game(2.5)
	touch(home, false, 1)
	await game(0.5)


# The way it is without the road.
func off() -> void:
	await at_gate()
	ok("off: the South Gate is barred", T.t("walk.guild") in page_says() and not T.t("field.road.set") in page_says())
	g.Ui.town = "map"
	g.Ui.msel = "portal"
	g.Ui.sel = 1
	g.draw()
	await rest(0.4)
	ok("the map has no gate to tap", not T.t("field.road.set") in page_says())
	ok("the portal leads into the goblin town", find(T.t("portal.liberate")) != null)
	await press(T.t("portal.liberate"))
	await rest(0.3)
	var R: RefCounted = g.F.R
	ok("and does, with nothing of the road", R != null and R.road == null and not R.roadTown and not g.stage.page.ways.visible)
	ok("and nothing of it is in the save", not S().get("road"))


# On foot, and by the map.
func setting() -> void:
	await at_gate()
	await shot("the gate")
	ok("the South Gate leads out", T.t("field.road.set") in page_says() and not T.t("walk.guild") in page_says())
	await press(T.t("field.road.set"))
	ok("the road's map opens", g.stage.shown_over[0] == "road")
	ok("mist lies over all but the town", await land() == 0)
	await shot("the road's map")
	ok("one stop is next, the others unknown", Road.road_stops().map(func(s: Dictionary) -> String: return s.state) == ["next", "unknown", "unknown"])
	root.propagate_notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	await rest(0.4)
	ok("Android's back closes it", g.stage.shown_over[0] == "")
	ok("and its pictures are let go", let_go())
	g.Ui.town = "map"
	g.Ui.msel = "portal"
	g.Ui.sel = 1
	g.draw()
	await rest(0.4)
	await shot("the portal")
	ok("the portal sends them to the gate", T.t("field.road.gate") in page_says() and find(T.t("portal.liberate")) == null)
	g.Ui.msel = ""
	g.draw()
	await rest(0.3)
	# (Not in the moment in which the map, just drawn anew, is put back: checks run a hundred times too fast.)
	while Engine.get_process_frames() <= g.stage.page._placed:
		await process_frame
	g.stage.page.view.scroll_vertical = 9999
	await rest(0.3)
	await shot("the gate on the map")
	# (Drawn anew, the map does not jump: a tap in that picture missed.)
	var stood: int = g.stage.page.view.scroll_vertical
	var jumped := []
	g.draw()
	g.draw()
	for i in 4:
		await process_frame
		if g.stage.page.view.scroll_vertical != stood:
			jumped.append(g.stage.page.view.scroll_vertical)
		if i == 0:
			g.draw()
	ok("the map stays where it is as it is drawn anew %s" % [jumped if jumped else ""], jumped.is_empty())
	await press(T.t("field.road.set"))
	ok("the gate on the map opens the road's map too", g.stage.shown_over[0] == "road")
	var was: Array = S().champs
	S().champs = []
	g._show_over()
	await rest(0.6)
	ok("nobody to go: it says so", T.t("field.road.need") in page_says() and find(T.t("field.road.set")).disabled)
	S().champs = was
	g._show_over()
	await rest(0.6)
	await press(T.t("field.road.set"))
	await rest(0.4)
	ok("they set out", Road.on_road() and g.fights.on() and T.t("field.road.fields") in page_says())
	await shot("the Fields")


func set_out() -> void:
	g.Taps.act(g, "road")
	await rest(0.6)
	await press(T.t("field.road.set"))
	await rest(0.4)


# To the circle, home from it, and back to it.
func home() -> void:
	await set_out()
	ok("at the entrance the way home is there once it is calm", has_way("home"))
	ok("the circle is reached and opens", await walks(T.t("field.road.walk"), func() -> bool: return Road.road_open(0) and Road.road_calm()))
	await game(0.5)
	await shot("the circle")
	g.F.R.haul += 7
	var had: float = S().manaCrystals
	var named: Array = g.F.R.map.chests.map(func(c: Dictionary) -> String: return "near.road." + c.find)
	ok("every find has a name of its own %s" % [named], not named.is_empty() and named.all(func(k: String) -> bool: return T.t(k) != k and T.t(k) != T.t("near.chest")))
	var was_at := [g.F.R.lead.x, g.F.R.lead.y]
	var c: Dictionary = g.F.R.map.chests[0]
	g.F.R.lead.x = c.x
	g.F.R.lead.y = c.y + 50
	for i in 3:
		g.F.R.fog.vis.fill(1)
		g.F.R.fog.seen.fill(1)
	var by: Dictionary = g.fights.Hud.near() if g.fights.get("Hud") else {}
	ok("and is called by it when they stand near", by.get("name") == T.t("near.road." + c.find))
	g.F.R.lead.x = was_at[0]
	g.F.R.lead.y = was_at[1]
	await press(T.t("field.road.home"))
	await rest(0.6)
	ok("home, with what they found", g.F.R == null and g.fights.dark == null and g.stage.shown[0] in ["street", "town"] and S().manaCrystals > had)
	g.Taps.act(g, "road")
	await rest(0.6)
	ok("the mist has burnt away as far as the Fields", await land() == 1)
	await shot("a circle to travel to")
	await press_at(g.stage.over.find_child("Stop0", true, false).get_global_rect().get_center())
	await rest(0.4)
	ok("the lit circle is tapped, and they stand at it", Road.on_road() and Road.road_near(g.F.R.map.circle))
	await press("🗺️") if find("🗺️") else await press(T.t("raid.minimap"))
	await rest(0.3)
	ok("the battle's own map opens", g.fights.map_open)
	await shot("the battle's map")


# What the side paths say (rules/battle/roadside.gd), at the usual and the largest text: each line is on the screen, whole,
# and over no button: not a skill's, not the map's, not a way's.
func spoken() -> void:
	await set_out()
	var R: RefCounted = g.F.R
	var page: Control = g.stage.page
	var who := T.t("field.road.named.sackfingers")
	var lines := ["scarecrow", "flees", "fled", "horn", "line", "arch"].map(func(k: String) -> String: return T.t("field.road." + k, {name = who}))
	lines.append_array([T.t("raid.teach.lookout"), T.t("raid.teach.lookoutKill")])
	for ts: float in [1.0, 1.3]:
		g.stage.set_text_size(ts)
		var wrong := []
		var seen := 0
		for line: String in lines:
			R.msg = line
			R.msgT = 3.0
			await rest(0.15)
			var box: Rect2 = page.news.get_global_rect()
			var l: Label = page.news.get_child(0)
			var taps: Array = page.wheel.find_children("*", "Control", true, false) + page.ways.get_children() + [page.map_button]
			taps = taps.filter(func(c: Control) -> bool: return c.is_visible_in_tree() and (c is BaseButton or c.get_script() == page.wheel.Circle))
			seen = maxi(seen, taps.size())
			var under: Array = taps.filter(func(c: Control) -> bool: return c.get_global_rect().intersects(box))
			if not page.news.visible or l.text != line or not root.get_visible_rect().encloses(box) or l.get_line_count() > l.get_visible_line_count() or under:
				wrong.append("%s %s %d/%d over %d" % [line.left(24), box, l.get_visible_line_count(), l.get_line_count(), under.size()])
		ok("the side paths' %d lines are read whole and over none of %d buttons, text at %s %s" % [lines.size(), seen, ts, wrong], wrong.is_empty() and seen > 3)
	g.stage.set_text_size(1.0)
	await shot("a side path's line")


# Closed in the middle of a fight, and opened again.
func closed() -> void:
	await set_out()
	await walks(T.t("field.road.exit"), func() -> bool: return g.F.R.gobs.any(func(o: RefCounted) -> bool: return o.aggro and not o.dead))
	var R: RefCounted = g.F.R
	R.units[0].hp = R.units[0].max * 0.5
	R.loot.append({x = R.lead.x + 60, y = R.lead.y, at = R.t, n = 3.0})
	g.put_away()
	var was := [R.units[0].hp, R.gobs.filter(func(o: RefCounted) -> bool: return not o.dead).size(), snappedf(R.lead.x, 1), snappedf(R.lead.y, 1)]
	# (As if the phone had ended it: nothing more is saved.)
	g.queue_free()
	g.F.R = null
	g.St.busy = false
	await process_frame
	g = load("res://ui/real/game.gd").new()
	g.solid = true
	root.add_child(g)
	await process_frame
	var t: float = g.F.R.t if g.F.R else -1.0
	while g.streets == null:
		await process_frame
	R = g.F.R
	ok("opened again, the walk is on", R != null and Road.on_road() and g.fights.on() and g.stage.shown[0] == "battle")
	ok("it waited for the town to be built", R.t - t < 0.2)
	ok("as it was left %s" % [was], [R.units[0].hp, R.gobs.filter(func(o: RefCounted) -> bool: return not o.dead).size(), snappedf(R.lead.x, 1), snappedf(R.lead.y, 1)] == was)
	ok("and what lay there lies there", g.fights.view.over.loot._heaps.any(func(h: Dictionary) -> bool: return h.n == 3))
	await shot("opened again")
	await rest(0.4)
	ok("the fight goes on", R.t > t and g.get_viewport().get_camera_3d() == g.fights.view.camera)


# All the way to the goblin town.
func on() -> void:
	await set_out()
	ok("the way out of the Fields is reached", await walks(T.t("field.road.exit"), func() -> bool: return has_way("next")))
	await game(0.5)
	await shot("the way on")
	var hp: float = g.F.R.units[0].hp
	var home := thumb()
	touch(home, true, 1)
	slide(home + Vector2(0, -45), Vector2(0, -45), 1)
	var go := find(T.t("field.road.go", {name = T.t("field.road.woods")}))
	touch(go.get_global_rect().get_center(), true, 2)
	touch(go.get_global_rect().get_center(), false, 2)
	await process_frame
	ok("the screen goes dark first", g.fights.dark != null and int(g.F.R.road.i) == 0)
	await game(1.5)
	ok("they come into the Wood", Road.on_road() and int(g.F.R.road.i) == 1 and T.t("field.road.woods") in page_says() and g.fights.dark == null)
	ok("their health came along", is_equal_approx(g.F.R.units[0].hp, hp))
	ok("and the thumb still leads", g.fights.Stick.dir != null)
	touch(home, false, 1)
	await rest(0.2)
	ok("until it lifts", g.fights.Stick.dir == null)
	await shot("the Wood")
	await press(T.t("field.road.map"))
	if g.fights.road_open:
		await land()
	await shot("two ways")
	ok("two ways lead on", find(T.t("field.road.west")) != null and find(T.t("field.road.east")) != null)
	# The Briar Walk is a third (rules/battle/roadside.gd): four buttons, all on the screen, none over another.
	var foot: Array = [T.t("field.road.walk"), T.t("field.road.west"), T.t("field.road.east"), T.t("field.road.side.briar")].map(func(w: String) -> Control: return find(w))
	var all := root.get_visible_rect()
	var clear := foot.all(func(b: Control) -> bool:
		return b != null and all.encloses(b.get_global_rect()) and not foot.any(func(o: Control) -> bool: return o != null and o != b and o.get_global_rect().intersects(b.get_global_rect())))
	ok("and a third by the Briar Walk, its button with the others on the screen", clear)
	ok("the line under the map says so", T.t("field.road.sideHint.briar") in page_says())
	if g.fights.road_open and foot[3]:
		await press(T.t("field.road.side.briar"))
		var R1: RefCounted = g.F.R
		ok("tapped, they leave the road for the walk's mouth", not g.fights.road_open and R1.lead.x < 900 and R1.lead.y > 2500)
		for i in 40:
			if R1.side != null and R1.side.get("arch"):
				break
			await game(0.25)
		var drops: Array = R1.gobs.filter(func(o: RefCounted) -> bool: return o.role == "drop")
		ok("the thorn arch holds the first under it, and three drop from the trees", R1.side != null and R1.side.get("arch") == true and drops.size() == 3 and drops.all(func(o: RefCounted) -> bool: return o.aggro and R1.t >= o.spawnAt))
		await game(0.3)
		ok("and the game says so (%s)" % R1.msg, T.t("field.road.arch") in page_says())
		g.F.R.dest = null  # (the rest of this walk goes by the road, as it did)
	if g.fights.road_open:  # (an ambush may have shut it)
		await press_at(find("✕").get_global_rect().get_center())
	ok("the way out of the Wood is reached", await walks(T.t("field.road.west"), func() -> bool: return has_way("next")))
	await game(0.5)
	await shot("before the town")
	await press(T.t("field.road.go", {name = T.t("field.road.town")}))
	await game(1.5)
	ok("they stand in the goblin town", g.F.R != null and g.F.R.roadTown and not Road.on_road() and T.t("raid.hud.town", {level = 1}) in page_says())
	ok("and nothing of the road lies over it", not g.stage.page.ways.visible)
	await shot("the goblin town")


# Everybody falls.
func lost() -> void:
	await set_out()
	var names: Array = S().champs.map(func(c: Dictionary) -> String: return c.name)
	for u: RefCounted in g.F.R.units:
		u.hp = 1.0
	await press(T.t("field.road.map"))
	ok("the map is open as they fall", g.fights.road_open)
	for u: RefCounted in g.F.R.units:
		u.hp = 0.0
		u.dead = true
	await rest(1.2)
	ok("the page says that they fell on the road", g.F.R != null and g.F.R.over and g.stage.shown_over[0] == "told" and T.t("field.road.loss") in page_says())
	ok("and names them", names.all(func(n: String) -> bool: return n in page_says()))
	await shot("lost")
	await press(T.t("raid.end.return"))
	await rest(0.5)
	ok("a tap leads back to the town", g.F.R == null and not g.fights.on() and g.stage.shown[0] != "battle")
	ok("they are dead, and the walk is over", not names.any(func(n: String) -> bool: return g.St.champion(n) != null) and not S().road.get("run"))


# Put away while something held the walk still (a trial's speed test, the road's map, the battle's own, a rest), and opened
# again: they can walk.
func held() -> void:
	for what: String in ["speed test", "road map", "map", "rest", "pack"]:
		await fresh()
		await set_out()
		var R: RefCounted = g.F.R
		match what:
			"speed test": R.speed = 0.0
			"road map": await press(T.t("field.road.map"))
			"map": g._asked("map", {open = true})
			"rest":
				for u: RefCounted in R.units:
					u.hp = u.max * 0.5
					u.calm = 60.0
				await game(0.1)
				g._asked("bar", {k = "rest"})
			"pack": g.fights.TripGear.pack_wait(R, true)
		await rest(0.1)
		g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
		await reopen()
		var was := Vector2(g.F.R.lead.x, g.F.R.lead.y) if g.F.R else Vector2.ZERO
		var home := thumb()
		touch(home, true, 1)
		slide(home + Vector2(45, 0), Vector2(45, 0), 1)
		await game(1.0)
		touch(home + Vector2(45, 0), false, 1)
		ok("closed with the %s on: they walk again after" % what, g.F.R != null and Vector2(g.F.R.lead.x, g.F.R.lead.y).distance_to(was) > 15)
