# The speed test of a trial build (ui/start/speed.gd), by a finger: asked for in the settings, begun in the goblin town, and
# afterwards everything is as it was. road=1: on the goblin road instead; town=1: in
# the town's streets.  -- size=844x390 [road=1|town=1]
extends "audit.gd"

const Road := preload("res://rules/battle/road.gd")


func play() -> void:
	await fresh()
	var speed: CanvasLayer = load("res://ui/start/speed.gd").new(g)
	speed.times = 2  # (slow enough here)
	speed.count = 2
	speed.rounds = 1
	root.add_child(speed)
	Prefs.trial_go = ["Speed test: tap here, then start it in town or in a fight", func() -> void: speed.asked = true]
	g.over = "settings"
	g._show_over()
	await rest(0.3)
	var go: Array = g.stage.over.find_children("*", "BaseButton", true, false).filter(func(b: BaseButton) -> bool: return b.text.begins_with("Speed test"))
	ok("the settings have its button", go.size() == 1)
	for s: ScrollContainer in g.stage.over.find_children("*", "ScrollContainer", true, false):
		s.ensure_control_visible(go[0])
	await rest(0.2)
	await press_at((go[0] as Control).get_global_rect().get_center())
	ok("it is asked for, and the settings close", speed.asked and g.stage.over == null)
	await rest(0.3)
	ok("in town its button shows", speed._begin.visible)
	if asked.has("town"):
		await in_town(speed)
		return
	var road := asked.has("road")
	Road.on = road
	if road:
		Road.road_set_out()
	else:
		g.Taps.act(g, "enter")
	await rest(0.6)
	var R: RefCounted = g.F.R
	ok("in the goblin town its button shows", speed._begin.visible)
	await shot("begin")
	RenderingServer.render_loop_enabled = true
	var v: Viewport = root
	var was := [R.speed, v.msaa_3d, v.scaling_3d_scale, g.fights.view.light.shadows, Engine.max_fps, DisplayServer.window_get_vsync_mode()]
	await press_at(speed._begin.get_global_rect().get_center())
	var t: float = R.t
	ok("it runs, and the battle stands still", speed.running and R.speed == 0)
	var to := Time.get_ticks_msec() + 240000
	while speed.table.is_empty() and Time.get_ticks_msec() < to:
		await process_frame
	ok("not a moment of the battle went by", is_equal_approx(R.t, t))
	ok("it tells of grass and stones, and every time is a real one", speed.table.all(func(l: String) -> bool: return not l.contains("nan") and not l.contains(": 0.00 ms")) and ["grass and stones", "trees, walls and wheels"].all(func(k: String) -> bool: return speed.table.any(func(l: String) -> bool: return l.begins_with("without " + k))))
	ok("trees, hedges and fences are measured on the road, and only there", road == speed.table.any(func(l: String) -> bool: return l.begins_with("without trees, hedges and fences")))
	for l: String in speed.table:
		print("      ", l)
	await rest(0.2)
	var page: Vector2 = Vector2(root.size) / root.content_scale_factor
	ok("the whole table is on the screen (%.0f of %.0f high)" % [speed._text.get_global_rect().end.y, page.y], speed._text.get_global_rect().end.y <= page.y and not speed._text.get_global_rect().intersects(speed._back.get_global_rect()))
	await shot("table")
	await press_at(speed._back.get_global_rect().get_center())
	await rest(0.3)
	var view: Node = g.fights.view
	ok("everything is as it was", was == [R.speed, v.msaa_3d, v.scaling_3d_scale, view.light.shadows, Engine.max_fps, DisplayServer.window_get_vsync_mode()])
	ok("and all of it is seen", view.goblins.find_children("*", "MultiMeshInstance3D", true, false).all(func(o: Node3D) -> bool: return o.visible) and view.place.visible and view.place._grid.visible and view.fighters.visible and view.props.visible and view.over._face.visible and view.over._edges.visible and g.stage.visible and not view.marks.off and not view.scenery.off and not view.scenery.things_off)
	ok("the battle goes on", R.t > t and not speed.running)
	var y: float = R.lead.y
	var home := thumb()
	touch(home, true, 1)
	slide(home + Vector2(0, -45), Vector2(0, -45), 1)
	await game(0.6)
	touch(home, false, 1)
	ok("and the thumb leads them again (%.0f)" % (y - R.lead.y), y - R.lead.y > 15)


func in_town(speed: CanvasLayer) -> void:
	var town: Node3D = g.streets.town
	var all := func() -> Array: return town.find_children("*", "Node3D", true, false).filter(func(o: Node3D) -> bool: return not o.visible).map(func(o: Node3D) -> String: return str(town.get_path_to(o)))
	await shot("town-begin")
	RenderingServer.render_loop_enabled = true
	var v: Viewport = root
	# (How many pictures a second there may be is the town's own to say: fewer while nobody moves.)
	var was := [v.msaa_3d, v.scaling_3d_scale, town.light.shadows, DisplayServer.window_get_vsync_mode()]
	var seen: Array = all.call()
	await press_at(speed._begin.get_global_rect().get_center())
	ok("it runs, and the town stands still", speed.running and not g.can_process())
	var to := Time.get_ticks_msec() + 200000
	while speed.table.is_empty() and Time.get_ticks_msec() < to:
		await process_frame
	var now_not: Array = all.call()
	ok("everything that was seen is seen again", seen == now_not)
	ok("it tells of the houses and the people, and every time is a real one", speed.table.all(func(l: String) -> bool: return not l.contains("nan")) and ["houses, stalls and trees", "people and animals", "shadows"].all(func(k: String) -> bool: return speed.table.any(func(l: String) -> bool: return l.begins_with("without " + k))))
	for l: String in speed.table:
		print("      ", l)
	await rest(0.2)
	var page: Vector2 = Vector2(root.size) / root.content_scale_factor
	ok("the whole table is on the screen", speed._text.get_global_rect().end.y <= page.y and not speed._text.get_global_rect().intersects(speed._back.get_global_rect()))
	await shot("town-table")
	await press_at(speed._back.get_global_rect().get_center())
	await walk_until(func() -> bool: return not speed.running, 5)
	ok("everything is as it was, and the town goes on", was == [v.msaa_3d, v.scaling_3d_scale, town.light.shadows, DisplayServer.window_get_vsync_mode()] and g.can_process() and not speed.running)
	await shot("town-after")
