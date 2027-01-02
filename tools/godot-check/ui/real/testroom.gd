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
	await paths(room)
	await trying(room)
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
	for id: String in G.paths_for(room._who):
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


# "Try a path": each path at each level in one tap, goblins that hit back, everything ready again, and a fall.
func trying(room: CanvasLayer) -> void:
	var G: GDScript = load("res://rules/core/guardpath.gd")
	var Notes: GDScript = load("res://rules/town/deathnote.gd")
	var screen := Rect2(Vector2.ZERO, Vector2(root.size) / root.content_scale_factor)
	var tap := func(text: String) -> void:
		if not room._panel.visible:
			await press_at(room._try.get_global_rect().get_center())
			await rest(0.2)
		var b: Array = room._panel.find_children("*", "Button", true, false).filter(func(x: Button) -> bool: return x.text == text)
		ok("  the chooser has \"%s\" on the screen" % text, b.size() == 1 and b[0].is_visible_in_tree() and screen.encloses(b[0].get_global_rect()))
		await press_at(b[0].get_global_rect().get_center())
		await rest(0.5)
		await game(0.2)
	ok("the button to try a path is on the screen", room._try.is_visible_in_tree() and screen.encloses(room._try.get_global_rect()))
	await press_at(room._try.get_global_rect().get_center())
	await rest(0.3)
	ok("the chooser opens, all of it on the screen %s" % room._panel.get_global_rect(), room._panel.is_visible_in_tree() and screen.encloses(room._panel.get_global_rect()))
	await shot("chooser")
	for id: String in G.paths():
		var P: Dictionary = G.paths()[id]
		for l: float in room.LEVELS:
			await tap.call(P.n)
			await tap.call("Level %d" % l)
			var u: RefCounted = g.F.R.units[0]
			var ids: Array = Orders.raid_abilities(u).map(func(a: Dictionary) -> String: return a.id)
			ok("%s at level %d: rank %d, %s, %s: %s" % [P.n, l, G.path_rank(u.c), "the ultimate" if G.ultimate_of(u.c) else "no ultimate yet", "mastery " + str(u.c.path.get("mastery")) if G.mastery_of(u.c) else "no mastery yet", ids],
				room.room == g.F.R and u.c.path.id == id and u.c.lv == l and G.path_rank(u.c) == (2 if l >= G.lv().rank2 else 1)
				and (G.ultimate_of(u.c) != "") == (l >= G.lv().ultimate) and (G.mastery_of(u.c) != null) == (l >= G.lv().mastery)
				and ids.size() == 5 and room._panel.visible)
		await shot("try " + id)
		# A Mage's path: whoever walks it is a Mage, and each of its skills can be used on the dummy.
		# A healer's too: hurt and ailing first, so that there is somebody for each heal.
		if P.of != "guardian":
			var m: RefCounted = g.F.R.units[0]
			var row: Dictionary = G.classes()[P.of]
			ok("%s is walked by a %s: %s" % [P.n, row.n, m.name], m.c.get("cls", "") == row.get("cls", "") and m.c.role == row.role)
			for a: String in Orders.raid_abilities(m).map(func(x: Dictionary) -> String: return x.id):
				# (Not before the last one is cast: a busy machine would have the next asked for in the middle of it.)
				await walk_until(func() -> bool: return not m.cast, 30)
				room.ready_again()
				# (One that snaps the chains needs chains to snap, and they last 5 seconds: put on again just before.)
				if a.begins_with("p:") and G.skills()[a.trim_prefix("p:")].get("spell") == "chains":
					for b: String in G.path_slots(m.c):
						if G.skills()[b].get("binds"):
							g._asked("cast", {id = "p:" + b})
							await walk_until(func() -> bool: return m.chains != null, 5)
							await walk_until(func() -> bool: return not m.cast, 30)
				await game(0.1)
				if P.of == "healer":
					m.hp = m.max * 0.4
					m.ails = [{id = "chill", left = 9.0, next = 99.0, amt = 0.0}]
					m.bud = null
					m.bloom = null
					m.hgcd = 0.0
				var had: float = m.hp
				g._asked("cast", {id = a})
				await walk_until(func() -> bool: return wait_of(m, a) > 0.5, 5)
				if P.of == "healer" and (a.begins_with("h:") or G.skills()[a.trim_prefix("p:")].get("heal")):
					# (The first heal of one that heals several times comes a little later.)
					await walk_until(func() -> bool: return m.hp > had, 4)
					ok("  %s heals them (%d to %d)" % [a, had, m.hp], m.hp > had)
				ok("  %s is cast on the dummy (then waits %.1f s)" % [a, wait_of(m, a)], wait_of(m, a) > 0.5)
			await game(4.0)  # (what strikes later, and the false name's bolts)
			ok("  and the room stands", g.F.R == room.room and not m.dead)
			# Their own Skills panel: the Mage's three paths and no Guardian's, six places, the other paths a tap away.
			await tap.call("Close")
			await press_at(room._paths.get_global_rect().get_center())
			await rest(0.4)
			var T: GDScript = load("res://rules/core/text.gd")
			var page: Dictionary = g.stage.over.state if g.stage.shown_over and g.stage.shown_over[0] == "paths" else {}
			ok("  their Skills panel opens with six places %s" % [page.get("places", []).map(func(x: Dictionary) -> String: return x.id)], page.get("places", []).size() == 6 and page.places.all(func(x: Dictionary) -> bool: return x.id != ""))
			await shot("mage panel " + id)
			await press(T.t("paths.tab.paths"))
			var ways: Array = g.stage.over.state.ways.map(func(w: Dictionary) -> String: return w.id)
			ok("  and offers a %s's paths alone %s" % [row.n, ways], ways == G.paths_for(m.c) and ways.size() == 3 and ways.has(id))
			if P.of == "healer":
				ok("  the sixth place is %s" % page.places[5].id, page.places[5].id == (G.ultimate_of(m.c) if G.ultimate_of(m.c) else "h:chorus"))
			await shot("mage paths " + id)
			await press(T.t("paths.done"))
			await rest(0.6)
			await game(0.2)
	# Goblins that hit back, and everything ready again.
	await tap.call(G.paths().vanguard.n)
	var R: RefCounted = g.F.R
	var u: RefCounted = R.units[0]
	await tap.call("Add 3 goblins")
	ok("three goblins come in beside the dummy, awake", R.gobs.size() == 4 and R.gobs.slice(1).all(func(x: RefCounted) -> bool: return x.aggro and not x.dead))
	await game(1.0)
	ok("and they are seen, the dummy's own goblin still not", g.fights.view.fighters.get_children().filter(func(f: Node) -> bool: return f is Fighter and f.monster and f.visible).size() == 3)
	var full: float = u.max
	ok("they hurt the Guardian", await walk_until(func() -> bool: return u.hp < full, 30))
	await shot("goblins")
	for id: String in Orders.raid_abilities(u).map(func(a: Dictionary) -> String: return a.id).slice(1):
		if wait_of(u, id) <= 0.05:
			g._asked("cast", {id = id})
			await game(0.4)
	await tap.call("Ready again")
	var waits: Array = Orders.raid_abilities(u).map(func(a: Dictionary) -> String: return "%s %.1f" % [a.id, a.wait.call()])
	ok("ready again: no skill waits %s, and the Guardian is well (%d of %d)" % [waits, u.hp, u.max], Orders.raid_abilities(u).all(func(a: Dictionary) -> bool: return a.wait.call() <= 0.05) and u.hp >= u.max * 0.8)
	# A fall in there: up again, with the same path, and nothing written down.
	u.hp = 1.0
	for x: RefCounted in R.gobs.slice(1):
		x.atk = 1.0e6
	ok("the Guardian falls there", await walk_until(func() -> bool: return u.dead or g.F.R != R, 40))
	await rest(2.0)
	await game(0.3)
	var again: RefCounted = g.F.R
	ok("and stands up again in the room, as they were", again != null and again != R and room.room == again and not again.over and not again.units[0].dead and again.units[0].c.path.id == u.c.path.id and again.gobs.size() == 1 and g.stage.shown_over[0] != "told")
	ok("no death note is written", Notes.read_notes().is_empty())
	await tap.call("Add 3 goblins")
	await tap.call("Send them away")
	ok("sent away, the dummy alone is left standing", g.F.R.gobs.filter(func(x: RefCounted) -> bool: return not x.dead).size() == 1)
	# A town without a Guardian: a stand-in, made for the copy alone.
	var real: Dictionary = room._who
	var many: int = g.St.all_c().size()
	var mages: int = g.St.all_c().filter(func(c: Dictionary) -> bool: return c.get("cls") == "Mage").size()
	await tap.call(G.paths().hellbinder.n)
	var mage: RefCounted = g.F.R.units[0]
	ok("a Mage's path with %d Mage(s) in town: %s goes in" % [mages, mage.name], mage.c.get("cls") == "Mage" and mage.c.path.id == "hellbinder" and (g.St.all_c().size() == many) == (mages > 0))
	many = g.St.all_c().size()
	for k: String in ["champs", "bench"]:
		g.St.S[k] = g.St.S.get(k, []).filter(func(c: Dictionary) -> bool: return c.role != "tank")
	many = g.St.all_c().size()
	await tap.call(G.paths().revenant.n)
	var s: RefCounted = g.F.R.units[0]
	ok("whoever is no Guardian gets a stand-in: %s, %s, level %d, with %s" % [s.name, s.c.get("cls"), s.c.lv, s.c.eq.keys()], s.c.role == "tank" and not is_same(s.c, real) and s.c.path.id == "revenant" and s.c.eq.has("main") and s.c.eq.has("off") and g.St.all_c().size() == many + 1)
	await shot("stand-in")
	await tap.call("Close")
	ok("the chooser shuts", not room._panel.visible)


func wait_of(u: RefCounted, id: String) -> float:
	for a: Dictionary in Orders.raid_abilities(u):
		if a.id == id:
			return a.wait.call()
	return -1.0


static func _less(s: Dictionary) -> String:
	var o := s.duplicate()
	o.erase("wt")
	return var_to_str(o)
