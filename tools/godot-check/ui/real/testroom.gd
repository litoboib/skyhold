# The test room of a trial build (ui/start/testroom.gd), by a finger: asked for in the settings, every skill of the tank used on
# the dummy, and afterwards the town is exactly as it was, in the save too.  -- size=844x390
extends "audit.gd"

const Orders := preload("res://rules/battle/raidorders.gd")


func play() -> void:
	await fresh()
	var room: CanvasLayer = load("res://ui/start/testroom.gd").new(g)
	root.add_child(room)
	Prefs.trial_room = ["Test room: try your tank's skills on a dummy", room.enter]
	g.St.save()
	var town: Dictionary = S()
	var was := _less(town)
	g.over = "settings"
	g._show_over()
	await rest(0.3)
	var go: Array = g.stage.over.find_children("*", "BaseButton", true, false).filter(func(b: BaseButton) -> bool: return b.text.begins_with("Test room"))
	ok("the settings have its button", go.size() == 1)
	for s: ScrollContainer in g.stage.over.find_children("*", "ScrollContainer", true, false):
		s.ensure_control_visible(go[0])
	await rest(0.2)
	await press_at((go[0] as Control).get_global_rect().get_center())
	await rest(0.6)
	await game(0.1)
	var R: RefCounted = g.F.R
	ok("the room is open, and the settings are gone", R != null and R.mode == "test" and g.fights.view != null and g.stage.over == null)
	ok("one tank stands in it, and one dummy", R.units.size() == 1 and R.units[0].c.role == "tank" and R.gobs.size() == 1)
	ok("in a copy of the town", not is_same(S(), town))
	var kept: Variant = Device.read(g.St.TOWN)
	await shot("room")
	var u: RefCounted = R.units[0]
	var d: RefCounted = R.gobs[0]
	var at := Vector2(d.x, d.y)
	var hp: float = u.hp
	u.x = d.x
	u.y = d.y + 34
	await game(0.3)
	for id: String in Orders.raid_abilities(u).map(func(a: Dictionary) -> String: return a.id):
		await walk_until(func() -> bool: return not u.cast and wait_of(u, id) <= 0.05, 60)
		g._asked("cast", {id = id})
		ok("%s works there" % id, await walk_until(func() -> bool: return wait_of(u, id) > 0.05, 4))
		await shot(id.replace(":", "-"))
		await game(0.5)
	var t: float = R.t
	await game(6)
	ok("time goes by (%.1f), nobody is hurt, and the dummy stands where it stood" % (R.t - t), R.t > t + 4 and u.hp >= hp and not d.dead and Vector2(d.x, d.y).distance_to(at) < 3 and not R.over)
	ok("blows land on it", d.lastHit != null)
	ok("the dummy is seen, and no goblin in it", room._stands.is_visible_in_tree() and g.fights.view.fighters.get_children().all(func(f: Node) -> bool: return not (f is Fighter and f.monster and f.visible)))
	ok("mana never runs out", u.mp == u.mmax)
	await paths(room)
	g.put_away()
	ok("put away meanwhile, nothing is written", Device.read(g.St.TOWN) == kept)
	var way: Rect2 = room._leave.get_global_rect()
	ok("its way out is on the screen %s" % way, Rect2(Vector2.ZERO, Vector2(root.size) / root.content_scale_factor).encloses(way))
	await press_at(way.get_center())
	await rest(0.6)
	ok("the way out leads back to the town", g.F.R == null and not g.St.busy and g.fights.view == null and g.stage.shown[0] in ["street", "town"])
	ok("it is the real town, exactly as it was but for the clock", is_same(S(), town) and _less(S()) == was)
	ok("and it is saved again as ever", g.St.save() and not room._leave.is_visible_in_tree())
	await shot("back")
	g.St.busy = true
	room.enter()
	ok("it does not open while the town is busy", room.room == null and is_same(S(), town))
	g.St.busy = false


# A Guardian's paths, tried there: the panel with every level reached, and each path's skills on the dummy.
func paths(room: CanvasLayer) -> void:
	var G: GDScript = load("res://rules/core/guardpath.gd")
	var T: GDScript = load("res://rules/core/text.gd")
	var real: float = g.F.R.units[0].c.get("lv", 1.0)
	for id: String in G.paths():
		var button: Rect2 = room._paths.get_global_rect()
		ok("%s: the button for paths and skills is on the screen %s" % [id, button], room._paths.is_visible_in_tree() and Rect2(Vector2.ZERO, Vector2(root.size) / root.content_scale_factor).encloses(button))
		await press_at(button.get_center())
		await rest(0.4)
		ok("  the Skills panel opens over the room, the room's buttons gone", g.stage.shown_over[0] == "paths" and not room._bar.visible)
		if g.stage.over.state.view != "paths":
			await press(T.t("paths.tab.paths"))
		await press(T.t("paths.take", {path = G.paths()[id].n}))
		await press(T.t("paths.tab.passives"))
		await press(G.paths()[id].masteries.values()[0].n)
		await shot("room panel " + id)
		await press(T.t("paths.done"))
		await rest(0.6)
		await game(0.2)
		var R: RefCounted = g.F.R
		var u: RefCounted = R.units[0]
		var d: RefCounted = R.gobs[0]
		var ids: Array = Orders.raid_abilities(u).map(func(a: Dictionary) -> String: return a.id)
		ok("  the room begins again with a %s, mastery and all: %s" % [G.paths()[id].n, ids], R.mode == "test" and room.room == R and u.c.path.id == id and u.c.path.get("mastery") and ids.size() == 5 and ids.all(func(k: String) -> bool: return k.begins_with("p:" + id)))
		ok("  the dummy stands, and no goblin is seen", room._stands.is_visible_in_tree() and R.gobs.size() == 1)
		u.x = d.x
		u.y = d.y + 34
		await game(0.3)
		for k: String in ids:
			await walk_until(func() -> bool: return not u.cast and wait_of(u, k) <= 0.05, 90)
			g._asked("cast", {id = k})
			ok("  %s works there" % k, await walk_until(func() -> bool: return wait_of(u, k) > 0.05, 4))
			await game(0.5)
		await shot("room " + id)
	ok("their level outside is what it was (%s)" % real, true)


func wait_of(u: RefCounted, id: String) -> float:
	for a: Dictionary in Orders.raid_abilities(u):
		if a.id == id:
			return a.wait.call()
	return -1.0


static func _less(s: Dictionary) -> String:
	var o := s.duplicate()
	o.erase("wt")
	return var_to_str(o)
