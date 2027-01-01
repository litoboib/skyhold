# Plays a new town through the real screens with a finger's own touches (js/ is not needed): the opening, a walk
# through Stonebridge, building, work, the inn, talk, the journal, and some days going by; then the game is
# closed and opened again. It looks after every tap whether anything impossible shows. (run.js play)
#   -- [size=844x390] [shots=<folder>] [days=5]
extends SceneTree

const Signals := preload("res://rules/core/hooks.gd")
const T := preload("res://rules/core/text.gd")
const Walk := preload("res://rules/battle/delvewalk.gd")
const Route := preload("res://rules/town/stonebridgeroute.gd")
var g: Node
var said := {}
var bad := 0
var done := 0
var asked := {size = "844x390", shots = "", days = "5"}
var now := 1798275600000.0  # (26 December 2026, 9 in the morning)
var from := 0
var frozen := false  # the clock stands still but for what a check adds to it
var nth := 0
var deeper := false  # whether a deeper level may be looked at
var Device: GDScript = load("res://rules/town/device.gd")
var Clock: GDScript = load("res://rules/core/clock.gd")


func _initialize() -> void:
	for a in OS.get_cmdline_user_args():
		if "=" in a:
			asked[a.get_slice("=", 0)] = a.get_slice("=", 1)
	var s: PackedFloat64Array = asked.size.split_floats("x")
	root.size = Vector2i(int(s[0]), int(s[1]))
	seed(7)
	RenderingServer.render_loop_enabled = false
	Quality.adapts = false  # (this machine is slow: Auto would step down)
	# (A town of its own for each run, or two at once would find each other's saves.)
	Device.folder = "user://play%s" % asked.size + ("" if asked.has("part") else "-%d" % OS.get_process_id())
	DirAccess.make_dir_recursive_absolute(Device.folder)
	# (part=2: goes on from what another run of this left behind.)
	for f in DirAccess.get_files_at(Device.folder) if asked.get("part", "1") == "1" else PackedStringArray():
		DirAccess.remove_absolute(Device.folder + "/" + f)
	Signals.on("raid:open", _only_the_first)
	from = Time.get_ticks_msec()
	Device.clock = func() -> float: return now + (0 if frozen else Time.get_ticks_msec() - from)
	Clock.real = Device.clock
	Device.offset = func(_at: float) -> float: return 0.0
	await open()
	# (Without a screen, --headless, every window is 64x64 whatever was asked for.)
	var page: Vector2 = g.stage.page.size * root.content_scale_factor
	if Vector2(root.size) != Vector2(s[0], s[1]) or not page.is_equal_approx(Vector2(root.size)):
		print("WRONG  the window is %s and the page %s, not %s: run it on a screen (run.js does)" % [root.size, page, asked.size])
		return quit(1)
	await play()
	print("\n%d checks, %d wrong" % [done, bad])
	if not asked.has("part"):
		for f in DirAccess.get_files_at(Device.folder):
			DirAccess.remove_absolute(Device.folder + "/" + f)
		DirAccess.remove_absolute(Device.folder)
	# (Godot calls a sound that still plays as it closes a leak: the game goes first, and the sounds have a moment to end.)
	# (And all beside it: the start page and the speed test look at their game in every picture.)
	for n in root.get_children():
		n.queue_free()
	await rest(0.3)
	quit(1 if bad else 0)


# Checks stay on dungeon level 1 (the owner's rule), and after a win the gate offers the next one. (Only hides.gd opens a
# deeper one, to look at: nobody fights there.)
func _only_the_first() -> void:
	var R: RefCounted = load("res://rules/battle/fight.gd").R
	if R and R.mode == "dungeon" and not deeper:
		print("WRONG  a check opened dungeon level %d: they stay on level 1" % R.LS)
		quit(1)


func open() -> void:
	g = load("res://ui/real/game.gd").new()
	g.solid = true
	root.add_child(g)
	while g.streets == null and g.solid:
		await process_frame
	await rest()


func S() -> Dictionary:
	return g.St.S


func rest(s := 0.0) -> void:
	var to := Time.get_ticks_msec() + s * 1000
	for i in 3:
		await process_frame
	while Time.get_ticks_msec() < to:
		await process_frame


## So many seconds of the game (the pictures come as fast as they can: --fixed-fps 60).
func game(s: float) -> void:
	for i in ceili(s * 60):
		await process_frame


func ok(what: String, is_so: bool) -> void:
	done += 1
	if not is_so:
		bad += 1
	print(("  " if is_so else "WRONG  ") + what)


func shot(called: String, after := 0.3) -> void:
	if not asked.shots:
		return
	nth += 1
	await game(after)
	# (Only these pictures are drawn. It needs --fixed-fps 60, and must go if there ever are GPU particles.)
	RenderingServer.render_loop_enabled = true
	for i in 4:
		await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png("%s/%02d-%s.png" % [asked.shots, nth, called])
	RenderingServer.render_loop_enabled = false


# ---------- a finger ----------

func touch(at: Vector2, down: bool, id := 0) -> void:
	var e := InputEventScreenTouch.new()
	e.index = id
	e.position = at * root.content_scale_factor
	e.pressed = down
	Input.parse_input_event(e)
	Input.flush_buffered_events()


func slide(at: Vector2, by: Vector2, id := 0) -> void:
	var e := InputEventScreenDrag.new()
	e.index = id
	e.position = at * root.content_scale_factor
	e.relative = by
	Input.parse_input_event(e)
	Input.flush_buffered_events()


func press_at(at: Vector2) -> void:
	touch(at, true)
	await process_frame
	touch(at, false)
	# (Quicker taps on the same spot are a double tap, which never pays.)
	await rest(0.55)


static func words_of(n: Node) -> String:
	var out := ""
	if n is Button or n is Label:
		out = n.text
	elif n is RichTextLabel:
		out = n.get_parsed_text()
	for k in n.get_children():
		out += " " + words_of(k)
	return out.strip_edges()


func buttons() -> Array:
	var all: Array = g.stage.over.find_children("*", "BaseButton", true, false) if g.stage.over else g.stage.page.find_children("*", "BaseButton", true, false)
	return all.filter(func(b: BaseButton) -> bool: return b.is_visible_in_tree() and not b.is_queued_for_deletion())


func find(what: String) -> BaseButton:
	for exact: bool in [true, false]:
		for b: BaseButton in buttons():
			var says := words_of(b) if words_of(b) else b.tooltip_text
			if (says == what or b.accessibility_name == what) if exact else (what in says or what in b.accessibility_name):
				return b
	return null


## Presses the button that says so; false when there is none, or it cannot be pressed.
func press(what: String, must := true) -> bool:
	var b := find(what)
	if b == null or b.disabled:
		if must:
			ok("press “%s”%s" % [what, "" if b == null else " (it is off)"], false)
			print("      on ", g.stage.shown[0], " ", g.stage.shown_over[0], ": ", " | ".join(buttons().map(func(x: BaseButton) -> String: return words_of(x).left(24))))
		return false
	var p: Node = b.get_parent()
	while p is Control:
		if p is ScrollContainer:
			p.ensure_control_visible(b)
			await rest()
			if not is_instance_valid(p):
				break
		p = p.get_parent()
	if not is_instance_valid(b):
		return await press(what, must)
	await press_at(b.get_global_rect().get_center())
	sane()
	return true


## Whether what shows can be: no raw key, nothing below zero, everyone somewhere.
func sane() -> void:
	var s := S()
	var wrong := []
	for k: String in ["wood", "stone", "crystals", "food", "herbs", "ore"]:
		if s.res.get(k, 0) < 0:
			wrong.append("%s is %s" % [k, s.res[k]])
	var all := {}
	for c: Dictionary in g.St.all_c():
		if all.has(c.name):
			wrong.append(c.name + " is there twice")
		all[c.name] = 1
	var raw := RegEx.create_from_string("\\b[a-z]{2,}\\.[a-z]{3,}[A-Za-z.]*\\b|<null>|\\{[a-z]+\\}|</?b>|\\[/?(?:b|i|color|img)[\\]=]")
	for over: Variant in [g.stage.page, g.stage.over]:
		if over:
			var hit := raw.search(words_of(over))
			if hit and not hit.get_string() in said:
				said[hit.get_string()] = 1
				wrong.append("the page %s says “%s”" % [g.stage.shown[0], hit.get_string()])
	for w: String in wrong:
		ok(w, false)


## So many hours go by.
func hours(n: float) -> void:
	for i in int(n * 5):  # (an hour in town is 2.5 minutes of play, told every half minute)
		now += 30000.0
		g.tick()
		await process_frame
	sane()


func walk_until(reached: Callable, most := 40.0) -> bool:
	for i in int(most * 60):
		if reached.call():
			return true
		await process_frame
	return false


func shut() -> void:
	for i in 6:
		if g.stage.shown_over[0] == "notice":
			for b: String in ["Pay for all", "Do not pay"]:
				if await press(b, false):
					break
		elif g.stage.shown_over[0] == "creator":
			await press(T.t("hero.later"), false)
		elif g.stage.shown_over[0] == "told":
			await press(words_of(buttons()[0]), false)
		else:
			return


# ---------- the play ----------

func play() -> void:
	ok("the start screen shows", g.stage.shown[0] == "lobby")
	await shot("start")
	await press(T.t("tab.town"), false) if find(T.t("tab.town")) else await press("Town")
	ok("a new town begins with the opening", g.stage.shown[0] == "opening")
	var steps := 0
	while (g.stage.shown[0] == "opening" or g.fights.on()) and steps < 40:
		steps += 1
		if steps in [1, 5, 7, 8, 9, 12]:
			await shot("opening-%d" % steps)
		if g.fights.on():
			await fight("the opening")
			continue
		var st: Dictionary = g.stage.shown[1]
		var acts: Array = st.get("acts", []).filter(func(a: Dictionary) -> bool: return not a.get("off"))
		if g.stage.shown_over[0]:
			await shut()
		elif st.look == "mode" and acts.is_empty():
			# (The town's mode comes first: Hardcore unless this run asks for mode=normal, so that the fallen stay dead.)
			await press(T.t("mode." + asked.get("mode", "hardcore")))
		elif acts.is_empty() or (st.get("cast") and not st.cast.any(func(x: Dictionary) -> bool: return x.get("on"))):
			var i := steps % maxi(1, st.get("cast", []).size())
			g.stage.page.ask("who", {i = i})
			await rest(0.55)
		else:
			await press(acts[0].t)
	ok("the opening ends (%d taps)" % steps, g.stage.shown[0] != "opening")
	print("      now: ", g.stage.shown[0], ", ", g.St.all_c().size(), " champions")
	await shut()
	await town_walk()
	await town_work()
	await town_days()
	await again()


# ---------- a battle ----------

## Fights the battle on the screen to its end, by the stick, the great button and the skills, and reads what came of
## it. most: how many seconds of it at the most.
func fight(called: String, most := 600.0) -> void:
	var R: RefCounted = g.F.R
	await rest(0.2)
	ok("%s: the battle shows (%s, %d against %d)" % [called, R.mode, R.units.size(), R.gobs.size()], g.stage.shown[0] == "battle" and g.fights.view != null)
	await shot(called + " begins")
	var page: Control = g.stage.page
	if R.brief:
		await press(T.t("raid.defend"))
	var home: Vector2 = page.hands.stick.global_position + page.hands.stick.home_rect().get_center()
	var way := Vector2.ZERO
	var held := false
	var stuck := 0
	var aside := 0  # so many more rounds another way, out of a corner
	var asides := 0
	var aside_to := Vector2.ZERO
	var trail := []  # its last rounds, told if the battle does not end
	var was := Vector2.INF
	var hits := 0
	var pics := {}
	for i in int(most * 4):
		if g.F.R != R or R.over:
			break
		var u: RefCounted = g.Hud.played()
		var to := Vector2.ZERO
		if R.won and page.buttons.has("leave"):
			break
		if u:
			var foe: RefCounted = null
			for o: RefCounted in R.gobs:
				if not o.dead and R.t >= o.spawnAt and (foe == null or dist(o, u) < dist(foe, u)):
					foe = o
			if foe:
				var gap := Vector2(foe.x - u.x, foe.y - u.y)
				var close: float = 130.0 if u.rw else 30.0
				if gap.length() > close:
					to = gap.normalized()
					# (Round the walls, as a player who sees them would.)
					if R.walled:
						var way_to: Variant = Walk.d_path(u, foe.x, foe.y)
						if way_to:
							var next: Dictionary = way_to[mini(1, way_to.size() - 1)]
							to = Vector2(next.x - u.x, next.y - u.y).normalized()
			var here := Vector2(u.x, u.y)
			stuck = stuck + 1 if to and here.distance_to(was) < 4 else maxi(0, stuck - 1)
			was = here
			# Out of a corner: a second another way, and never the same ways in turn. (Turning by a fixed count went round
			# and round the same four pushes for ever, once in some hundred battles.)
			if to and aside > 0:
				aside -= 1
				to = aside_to
			elif to and stuck > 3:
				asides += 1
				aside_to = to.rotated(asides * 2.4)
				to = aside_to
				aside = 3
				stuck = 0
			if foe and dist(foe, u) < 260 and page.wheel.visible:
				hits += 1
				# The skills that are ready, one after another; a quick tap casts.
				var ring: Array = page.wheel.skills.filter(func(x: Control) -> bool: return x.visible)
				var c: Control = ring[i % ring.size()] if ring else page.wheel.skills[0]
				if c.visible and c.o.has("id") and not c.o.off:
					touch(c.get_global_rect().get_center(), true, 3)
					await process_frame
					touch(c.get_global_rect().get_center(), false, 3)
				if not pics.has("fighting") and hits > 6:
					pics.fighting = 1
					await shot(called + " fighting")
		if not held and page.wheel.visible:
			touch(page.wheel.big.get_global_rect().get_center(), true, 2)
			held = true
		elif held and i % 8 == 7:
			touch(page.wheel.big.get_global_rect().get_center(), false, 2)
			held = false
		if to != way:
			if not way:
				touch(home, true, 1)
			slide(home + to * 40, to * 40, 1)
			if not to:
				touch(home, false, 1)
			way = to
		if u:
			trail.append("%.1f s: %d,%d pushes %s, stuck %d, %d slain, health %s" % [R.t, u.x, u.y, to.round(), stuck, R.killed, R.units.map(func(x: RefCounted) -> int: return int(x.hp))])
			trail = trail.slice(-16)
		await game(0.25)
		if i % 40 == 0:
			sane()
			if asked.has("log"):
				print("      %4.0f s: %d foes left, health %s, %s" % [R.t, R.gobs.filter(func(o: RefCounted) -> bool: return not o.dead).size(), R.units.map(func(x: RefCounted) -> int: return int(x.hp)), page.state.get("lesson", "")])
				if stuck > 3:
					var foe: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return not o.dead).reduce(func(a: RefCounted, b: RefCounted) -> RefCounted: return a if dist(a, u) < dist(b, u) else b)
					print("          stuck at %d,%d steering %s, marches %s, goal %s, a fight %s, orders %s; nearest %s at %d,%d awake %s; says %s; after them: %s" % [u.x, u.y, to, g.fights.Stick._march, R.dest, R.fightWas, R.units.map(func(x: RefCounted) -> String: return str(x.order.k) if x.order else "-"), foe.k, foe.x, foe.y, foe.aggro, R.msg, R.gobs.filter(func(o: RefCounted) -> bool: return o.aggro and not o.dead).map(func(o: RefCounted) -> String: return "%s %d,%d %s" % [o.k, o.x, o.y, o.state])])
	if way:
		touch(home, false, 1)
	if held:
		touch(page.wheel.big.get_global_rect().get_center(), false, 2)
	await rest(0.1)
	if g.F.R == R and not R.over and not R.won:
		print("      it did not end. The scripted player's last rounds:\n        " + "\n        ".join(trail))
		print("      the party: ", R.units.map(func(x: RefCounted) -> String: return "%s %d,%d%s orders %s" % [x.beh, x.x, x.y, " dead" if x.dead else "", x.order.k if x.order else "-"]))
		print("      the monsters: ", R.gobs.filter(func(o: RefCounted) -> bool: return not o.dead).map(func(o: RefCounted) -> String: return "%s %d,%d%s" % [o.k, o.x, o.y, " awake" if o.aggro else ""]))
	if g.F.R == R and not R.over and R.won:
		await press(T.t("raid.leave"))
	ok("%s: it ends (%s after %.0f s, %d slain)" % [called, "won" if R.won else "lost", R.t, R.killed], R.over)
	await rest(0.8)
	await shot(called + " over")
	if g.fights.on():
		ok("%s: what came of it is told" % called, g.stage.shown_over[0] in ["told", "notice"])
		if g.stage.shown_over[0]:
			print("      “%s”" % words_of(g.stage.over).replace("\n", " ").left(230))
			await press(words_of(buttons()[-1]))
		await rest()
	if g.fights.on():
		quit(1)
	ok("%s: back from it" % called, not g.fights.on() and g.fights.view == null and not g.St.busy)


static func dist(a: RefCounted, b: RefCounted) -> float:
	return Vector2(a.x - b.x, a.y - b.y).length()


func town_walk() -> void:
	var st: Node = g.streets
	if g.stage.shown[0] != "street":
		await press("Town")
	ok("Stonebridge shows, to walk in", g.stage.shown[0] == "street" and st.visible)
	if st.talk:
		ok("the Guild Master speaks", "Oriel" in st.talk.name)
		await shot("guild master")
		while st.talk:
			await press_at(g.stage.page.size - Vector2(300, 50))
	if g.stage.shown[0] != "street":
		await press("Town")
	st.stand(st.START)
	await rest(0.3)
	await shot("the square")
	var was: Vector2 = st.at
	touch(Vector2(130, 260), true)
	slide(Vector2(170, 250), Vector2(40, -10))
	await game(1.5)
	await shot("walking by the stick")
	touch(Vector2(170, 250), false)
	await rest()
	ok("the stick walks (%.1f steps)" % st.at.distance_to(was), st.at.distance_to(was) > 1.5)
	was = st.at
	await rest(0.3)
	ok("let go, they stand", st.at.distance_to(was) < 0.01)
	# To the inn, by the list of places.
	await press(T.t("walk.places"))
	await shot("places")
	await press(T.t("sq.place.lodge"))
	await game(1.0)
	await shot("on the way to the inn")
	var there := await walk_until(func() -> bool: return not st.talk.is_empty())
	if there and st.talk.name == T.t("sq.name.baker"):
		ok("Orrin the baker has something to say", true)
		await shot("the baker")
		while st.talk:
			await press_at(g.stage.page.size - Vector2(300, 50))
		await press(T.t("walk.places"))
		await press(T.t("sq.place.lodge"))
		there = await walk_until(func() -> bool: return not st.talk.is_empty())
	ok("the innkeeper speaks at the inn", there and st.talk.name == T.t("sq.name.inn"))
	await shot("the innkeeper")
	await press(T.t("walk.lodge"))
	ok("the inn's page opens", g.stage.shown[0] == "sheet" and g.Ui.tab == "lodge")
	await press(T.t("tab.town"), false)
	g.Ui.msel = ""
	g.draw()
	await rest()
	ok("back to the streets", g.stage.shown[0] == "street")
	await press(T.t("walk.places"))
	root.propagate_notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	await rest()
	ok("the phone's back button closes the list first", g.stage.shown[0] == "street" and not g.stage.shown[1].has("guide"))
	# Every place can be walked to.
	var far := []
	for p: Dictionary in st.places:
		if Route.route(st.START.x, st.START.y, p.door.x, p.door.y).is_empty():
			far.append(p.name)
	ok("there is a way to every place" + (": not " + ", ".join(far) if far else ""), far.is_empty())
	# Someone in town, to talk with.
	if st.crowd.men:
		var m: Dictionary = st.crowd.men[0]
		st.stand(m.at + Vector2(1.0, 0))
		await rest(0.4)
		st.meet(m.c.name)
		# (They walk up to each other, picture by picture: on a busy machine that is not done in a set time.)
		await walk_until(func() -> bool: return not st.talk.is_empty())
		ok("%s talks" % m.c.name, st.talk.get("name") == m.c.name)
		# (Not by press(): the seconds of this quick game run on while it waits, and the pictures are gone.)
		var chat: Vector2 = find(T.t("walk.chat")).get_global_rect().get_center()
		touch(chat, true)
		await process_frame
		touch(chat, false)
		await game(0.3)
		var pops: Array = g.stage.page.names.list.filter(func(h: Dictionary) -> bool: return h.has("pop")).map(func(h: Dictionary) -> String: return h.t)
		ok("a little picture over the head of each who can be seen (%s)" % ", ".join(pops), pops.size() == (2 if st.town.folk.figure(m.c.name).visible else 1) and st.you.name in pops)
		await shot("a talk")
		await press(T.t("walk.ask"))
		await press(T.t("walk.bye"))
		ok("goodbye ends the talk", st.talk.is_empty())
	else:
		print("      (nobody else is out)")
	# To walk as another.
	if g.St.all_c().size() > 1:
		await press(T.t("walk.pick"))
		var other: String = g.St.all_c()[1].name if g.St.all_c()[0].name == st.you.name else g.St.all_c()[0].name
		await press(other)
		ok("now they walk as " + other, st.you.name == other and S().walker == other)


func on_map(pin: String) -> void:
	if g.stage.shown[0] == "street":
		await press(T.t("raid.minimap"))
	elif g.stage.shown[0] != "town":
		await press("Town")
	if g.stage.shown[0] == "street":
		await press(T.t("raid.minimap"))
	g.Ui.msel = ""
	g.draw()
	g.stage.page.ask("pin", {k = pin})
	await rest()


func town_work() -> void:
	await on_map("0")
	ok("the map shows", g.stage.shown[0] == "town")
	await shot("an empty lot")
	var wood: float = S().res.wood
	S().res.merge({wood = 500.0, stone = 500.0, food = 60.0, herbs = 30.0, ore = 30.0}, true)
	S().manaCrystals = 9000.0
	g.draw()
	await rest()
	g.stage.page.ask("build", {k = "farm"})
	await rest()
	await press(T.t("bld.build"))
	ok("a farm is built on the first lot", S().plots[0] != null and S().plots[0].k == "farm")
	var left: float = S().res.wood
	ok("and paid for once (%s wood of 500, had %s)" % [500 - left, wood], left < 500)
	await press(T.t("bld.manage"))
	ok("the farm's work shows", g.stage.shown[0] == "sheet" and g.Ui.tab == "work")
	await shot("the farm")
	await on_map("3")
	g.stage.page.ask("build", {k = "workshop"})
	await rest()
	await press(T.t("bld.build"))
	ok("a workshop is built", S().plots[3] != null and S().plots[3].k == "workshop")
	# Each page of the rail and the bar.
	for tab: String in ["units", "party", "inv", "store", "lodge", "def", "wild", "synth", "recruit", "work", "town"]:
		g.Ui.tab = tab
		g.Ui.msel = ""
		g.draw()
		await rest()
		await shot("tab " + tab)
		sane()
	g.Ui.tab = "wild"
	g.draw()
	await rest()
	ok("the guild says how dangerous a trip looks", [T.t("odds.safe"), T.t("odds.risky"), g.Taps.C.tm("odds.doomed")].any(func(k: String) -> bool: return k in words_of(g.stage.page)))
	# The inn is made bigger, and a new champion comes through the portal by themselves.
	S().tripsHome = 9.0  # (the inn grows with the trips that came home, and there are none to make yet)
	g.Ui.tab = "lodge"
	g.Ui.msel = ""
	g.draw()
	await rest()
	# (Always once: whoever fell in the goblin town may have left a bed free.)
	var beds: float = g.Lodge.free_beds()
	var size_was: float = S().lodge.lv
	S().res.merge({wood = 900.0, stone = 900.0}, true)
	await press(T.t("lodge.upgrade"))
	ok(
		"the inn is made one bigger (level %d, had %d; %d beds free, had %d)" % [S().lodge.lv, size_was, g.Lodge.free_beds(), beds],
		S().lodge.lv == size_was + 1 and g.Lodge.free_beds() == beds + g.Lodge.INN.beds
	)
	await on_map("chamber")
	await shot("the summoning hall")
	var had: int = g.St.all_c().size()
	S().portal.held = 9000.0
	await hours(2)
	ok("someone new came through the portal (%d, had %d)" % [g.St.all_c().size(), had], g.St.all_c().size() > had)
	await shot("someone new")
	await shut()
	# The journal.
	g.Taps.open_journal(g)
	await rest()
	for i in g.stage.shown_over[1].get("tabs", []).size():
		await press(g.stage.shown_over[1].tabs[i].t)
		await shot("journal %d" % i)
	g.over = ""
	g.draw()


func town_days() -> void:
	g.Ui.tab = "town"
	g.Ui.town = "walk"
	g.Ui.msel = ""
	g.draw()
	await rest()
	for day in int(asked.days):
		for part in 4:
			await hours(6)
			await rest(0.3)
			ok("day %d, %s: %d out in town, the town's hour is right" % [day + 1, g.Weather.wx_now().phase, g.streets.crowd.men.size()], g.Weather.wx_now().phase == g.streets.town.phase or not g.streets.visible)
			if day == 0:
				await shot("day %d %s" % [day + 1, g.Weather.wx_now().phase])
			await shut()
			if day < 1:
				# (they go about their day: nobody stands in a wall)
				await game(5)
				var inside: Array = g.streets.crowd.men.filter(func(m: Dictionary) -> bool: return g.streets.ways.blocked(m.at))
				ok("nobody stands in a wall", inside.size() == 0)
	ok("everyone is still there", g.St.all_c().size() > 0)


# The game is gone from the phone's memory, and is opened again from what it saved.
func reopen() -> void:
	g.F.R = null
	g.St.battle = null
	g.St.busy = false
	root.remove_child(g)
	g.queue_free()
	await rest()
	await open()


func again() -> void:
	# (No hour of the town may strike between the two looks at it.)
	now = Device.clock.call()
	frozen = true
	g.tick()
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	var kept := JSON.stringify([S().plots, S().res, S().champs.map(func(c: Dictionary) -> String: return c.name)])
	await reopen()
	ok("the town is as it was left", JSON.stringify([S().plots, S().res, S().champs.map(func(c: Dictionary) -> String: return c.name)]) == kept)
