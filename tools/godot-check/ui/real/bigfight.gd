# The big fight test of a trial build (ui/start/bigfight.gd), by a finger: asked for in the settings, a whole band awake round
# the party and one skill after another, then the table, and afterwards the town is exactly as it was, in the save too.
#   -- size=844x390 [shots=<folder>]
extends "audit.gd"


func play() -> void:
	await fresh()
	var speed: CanvasLayer = load("res://ui/start/speed.gd").new(g)
	speed.times = 2  # (slow enough here)
	speed.count = 2
	speed.rounds = 1
	speed.pictures = 40
	root.add_child(speed)
	var big: CanvasLayer = load("res://ui/start/bigfight.gd").new(g, speed)
	root.add_child(big)
	Prefs.trial_big = ["Big fight test", big.test]
	g.St.save()
	var town: Dictionary = S()
	var was := _less(town)
	g.over = "settings"
	g._show_over()
	await rest(0.3)
	var go: Array = g.stage.over.find_children("*", "BaseButton", true, false).filter(func(b: BaseButton) -> bool: return b.text.begins_with("Big fight"))
	ok("the settings have its button", go.size() == 1)
	for s: ScrollContainer in g.stage.over.find_children("*", "ScrollContainer", true, false):
		s.ensure_control_visible(go[0])
	await rest(0.2)
	await press_at((go[0] as Control).get_global_rect().get_center())
	await game(0.3)
	var R: RefCounted = g.F.R
	ok("the fight is on, and the settings are gone", R != null and g.fights.view != null and g.stage.over == null)
	ok("in a copy of the town", not is_same(S(), town))
	ok("three champions, and the largest band (%d)" % R.gobs.size(), R.units.size() == 3 and R.gobs.size() >= 4 and R.gobs.all(func(o: RefCounted) -> bool: return o.aggro and dist(o, R.lead) < 260))
	var kept: Variant = Device.read(g.St.TOWN)
	var most := 0
	var to := Time.get_ticks_msec() + 20000
	while not speed.running and Time.get_ticks_msec() < to:
		await process_frame
		most = maxi(most, g.fights.view.effects.alive.size())
	RenderingServer.render_loop_enabled = true
	ok("it is measured by itself, with effects in the air (%d at the most)" % most, speed.running and most > 20)
	var t: float = R.t
	await shot("fight")
	to = Time.get_ticks_msec() + 200000
	while speed.table.is_empty() and Time.get_ticks_msec() < to:
		await process_frame
	ok("the fight goes on meanwhile (%.1f s)" % (R.t - t), R.t > t + 0.5)
	for l: String in speed.table:
		print("      ", l)
	ok("the table tells of the effects, the goblins and how it plays", speed.table.any(func(l: String) -> bool: return l.begins_with("without the skills' effects")) and speed.table.any(func(l: String) -> bool: return l.begins_with("as it is played")) and "BIG FIGHT" in speed.table[1] and not speed.table.any(func(l: String) -> bool: return "nan" in l))
	await rest(0.2)
	var page: Vector2 = Vector2(root.size) / root.content_scale_factor
	ok("the whole table is on the screen (%.0f of %.0f)" % [speed._text.get_global_rect().end.y, page.y], speed._text.get_global_rect().end.y <= page.y and speed._text.get_global_rect().end.x <= page.x and not speed._text.get_global_rect().intersects(speed._back.get_global_rect()))
	await shot("table")
	print("      used: ", big.used)
	ok("every champion's skills were used", big.used.size() >= 6)
	ok("nobody fell", R.units.all(func(u: RefCounted) -> bool: return not u.dead) and R.gobs.all(func(o: RefCounted) -> bool: return not o.dead))
	g.put_away()
	ok("put away meanwhile, nothing is written", Device.read(g.St.TOWN) == kept)
	await press_at(speed._back.get_global_rect().get_center())
	await rest(0.6)
	RenderingServer.render_loop_enabled = false
	ok("the way back leads to the town", g.F.R == null and not g.St.busy and g.fights.view == null and g.stage.shown[0] in ["street", "town"])
	ok("it is the real town, exactly as it was but for the clock", is_same(S(), town) and _less(S()) == was)
	ok("and it is saved again as ever", g.St.save() and not big._leave.visible)


static func _less(s: Dictionary) -> String:
	var o := s.duplicate()
	o.erase("wt")
	return var_to_str(o)
