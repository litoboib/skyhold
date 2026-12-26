# The rooms inside the buildings, by touch: in at the inn's own door, the stick, talking, being someone else, the
# furniture and what it says, furnishing, out again; then every other building's room, and goblins who come meanwhile.
# (run.js play rooms)   -- size=844x390 [shots=<folder>] [text=2: the largest letters]
extends "battles.gd"

const Rooms := preload("res://rules/town/rooms.gd")
const D := preload("res://rules/town/data.gd")


func in_room() -> bool:
	return g.stage.shown[0] == "room"


# Taps a spot of the room, as the view shows it.
func tap_at(x: float, y: float, h := 0.0) -> void:
	await press_at(g.rooms.view.screen(x, h, y))


# The camera goes with whoever you are: what is out of the picture, or under a bar, is walked to by the stick first.
func up_to(x: float, y: float) -> void:
	var home: Vector2 = g.stage.page.hands.stick.global_position + g.stage.page.hands.stick.home_rect().get_center()
	var holds := false
	for i in 40:
		var v: Node = g.rooms.view
		var clear := Rect2(20, v.top + 10, g.stage.page.size.x - v.right - 40, g.stage.page.size.y - v.top - v.below - 20)
		var at: Vector2 = v.screen(x, 0.2, y)
		if clear.has_point(at):
			break
		var you: Dictionary = g.rooms.room.you
		var way := Vector2(x - you.x, y - you.y).normalized()
		if i % 12 > 7:  # (round what stands between)
			way = way.rotated(PI / 2 if i % 24 > 12 else -PI / 2)
		if not holds:
			touch(home, true, 1)
			holds = true
		slide(home + way * 40, way * 40, 1)
		await game(0.2)
	if holds:
		touch(home, false, 1)
		await game(0.8)


# Taps someone: nearer first if they are out of the picture, and again if they walked on from under the finger.
func pick_out(m: Dictionary) -> void:
	var R: Dictionary = g.rooms.room
	for i in 5:
		await up_to(m.x, m.y)
		await tap_at(m.x, m.y, 0.6)
		if R.sel and is_same(R.sel.get("m"), m):
			return


func says() -> String:
	return " ".join(g.rooms.parts.filter(func(p: Dictionary) -> bool: return p.k == "words").map(func(p: Dictionary) -> String: return p.t))


# Whether anything on the page reaches over its edge, or a button is too small for a thumb.
func fits() -> bool:
	var all := Rect2(Vector2.ZERO, g.stage.page.size).grow(1)
	for b in buttons():
		var held: Node = b.get_parent()
		while held and not held is ScrollContainer:
			held = held.get_parent()
		if held == null and not all.encloses(b.get_global_rect()):
			print("      out of the screen: ", words_of(b), b.get_global_rect())
			return false
		if minf(b.size.x, b.size.y) < 40:
			print("      small: ", words_of(b), b.size)
			return false
	return true


func play() -> void:
	await ready_town(5)
	if asked.has("text"):
		g.stage.set_text_size([1.0, 1.15, 1.3][int(asked.text)])
	g.Ui.town = "walk"
	g.draw()
	await rest(0.3)
	g.streets.see("lodge")
	await walk_until(func() -> bool: return not g.streets.talk.is_empty(), 20)
	var stood: Vector2 = g.streets.at
	ok("the inn's keeper asks you in", find(T.t("walk.enter")) != null)
	var t0 := Time.get_ticks_msec()
	await press(T.t("walk.enter"))
	ok("inside the inn (%d ms)" % (Time.get_ticks_msec() - t0), in_room() and g.rooms.key == "lodge")
	ok("the town is out of sight meanwhile", not g.streets.visible)
	await rest(0.3)
	await shot("inn")
	ok("all of it fits", fits())
	await stick()
	await people()
	await furniture()
	await furnishing()
	await press(T.t("in.leave"))
	await rest(0.3)
	ok("out again, before the inn's door", g.stage.shown[0] == "street" and g.streets.visible and g.streets.at.distance_to(stood) < 0.1)
	await shot("out")
	await reopen()
	await into_town()
	ok("the chair is there after the game was closed", S().decor.lodge.size() == 1)
	await every()
	await gate()
	await goblins()


func stick() -> void:
	var you: Dictionary = g.rooms.room.you
	var home: Vector2 = g.stage.page.hands.stick.global_position + g.stage.page.hands.stick.home_rect().get_center()
	var was := Vector2(you.x, you.y)
	var worst := 0
	you.x = 180.0
	you.y = 420.0
	was = Vector2(you.x, you.y)
	touch(home, true, 1)
	for way: Vector2 in [Vector2.UP, Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT]:
		slide(home + way * 40, way * 40, 1)
		for i in 90:
			var t0 := Time.get_ticks_usec()
			await process_frame
			worst = maxi(worst, Time.get_ticks_usec() - t0)
			if Rooms.blocked(g.rooms.room.room.props, you.x, you.y) and you.y < Rooms.H - 8:
				return ok("nobody walks into the furniture", false)
		if way == Vector2.UP:
			ok("the stick walks (%d)" % was.distance_to(Vector2(you.x, you.y)), was.distance_to(Vector2(you.x, you.y)) > 60)
	touch(home, false, 1)
	ok("never through the furniture; no picture took longer than %d ms" % (worst / 1000), worst < 100000)
	was = Vector2(you.x, you.y)
	await game(0.5)
	ok("and stands when the thumb lets go", was.distance_to(Vector2(you.x, you.y)) < 1)


func people() -> void:
	var R: Dictionary = g.rooms.room
	if R.men.size() < 2:
		R.men.append(g.rooms._man(g.St.all_c().filter(func(c: Dictionary) -> bool: return not is_same(c, R.you.c))[0], "rest", 180.0, 300.0))
		await game(0.3)
	var m: Dictionary = R.men.filter(func(o: Dictionary) -> bool: return not is_same(o, R.you))[0]
	await pick_out(m)
	await walk_until(func() -> bool: return find(T.t("walk.chat")) != null, 10)
	ok("up to %s, who says how they are: “%s”" % [m.c.name, says().left(90)], find(T.t("walk.chat")) != null)
	await shot("someone")
	ok("their words fit", fits())
	var food: float = S().res.food
	await press(T.t("walk.chat"))
	await rest(0.2)
	await shot("talking")
	ok("the talk fits", fits())
	await press(T.t("walk.meal"))
	ok("a meal together costs the town 2 food", is_equal_approx(S().res.food, food - 2))
	for w: String in ["walk.ask", "walk.check", "walk.quest", "walk.rumor"]:
		await press(T.t(w))
	await press(T.t("walk.bye"))
	ok("and goodbye", g.rooms.parts.is_empty() and R.sel == null)
	await pick_out(m)
	var control := T.t("in.control", {name = m.c.name}).get_slice(" ", 1)
	await walk_until(func() -> bool: return find(control) != null, 10)
	await press(control)
	ok("now you are " + m.c.name, is_same(R.you, m) and m.mine)


# Every piece that does something: up to it, and what it says.
func furniture() -> void:
	var R: Dictionary = g.rooms.room
	for q: Dictionary in R.room.props.duplicate():
		if not g.rooms._uses(q):
			continue
		if R.sel:
			g._asked("phone_back", {})
		R.men = [R.you]  # (nobody stands in the way of the finger)
		await game(1.0)
		await up_to(q.x + q.w / 2, q.y + q.h / 2)
		await tap_at(q.x + q.w / 2, q.y + q.h / 2, 0.2)
		ok("a tap on the %s picks it" % q.n, R.sel != null and is_same(R.sel.get("q"), q))
		await walk_until(func() -> bool: return not g.rooms.parts.is_empty(), 12)
		sane()
		ok("%s: “%s”" % [q.n, says().get_slice("\n", 1).left(100)], says().contains(q.n))
	var seat: Dictionary = R.room.props.filter(func(q: Dictionary) -> bool: return true if q.get("rest") else false)[0]
	g.rooms._tap(seat.x + seat.w / 2, seat.y + seat.h / 2)
	await walk_until(func() -> bool: return g.rooms._busy(), 12)
	await press(T.t("in.pose." + g.rooms._pose_for(seat)))
	ok("they take their ease", R.you.pose != "")
	await shot("at ease")


func furnishing() -> void:
	var R: Dictionary = g.rooms.room
	await press(T.t("in.build").get_slice(" ", 1))
	ok("furnishing", R.build and find("Chair") != null)
	await rest(0.6)
	await shot("furnishing")
	ok("the furniture fits", fits())
	var wood: float = S().res.wood
	await press("Chair")
	# A free square.
	var spot := Vector2.INF
	for y in range(400, 120, -40):
		for x in range(20, 360, 40):
			if spot == Vector2.INF and Rooms.fit_why("lodge", "chair", x - 20, y - 20) == "":
				spot = Vector2(x, y)
	await game(1.5)
	await tap_at(spot.x, spot.y)
	var mine: Array = S().get("decor", {}).get("lodge", [])
	ok("a chair for 8 wood, where the finger pointed", mine.size() == 1 and is_equal_approx(S().res.wood, wood - 8) and Vector2(mine[0].x + 20, mine[0].y + 20).distance_to(spot) < 30)
	await tap_at(spot.x, spot.y)
	ok("not a second one on top of it", mine.size() == 1 and g.rooms._why == T.t("in.taken"))
	await press("Chair")  # (nothing is picked)
	await tap_at(spot.x, spot.y, 0.2)
	ok("a tap on it picks it", R.bsel != null)
	await shot("a piece picked")
	await rest(0.6)
	await press(T.t("in.toStorage").get_slice(" ", 1))
	ok("into storage", S().decor.lodge.is_empty() and S().furn.chair == 1)
	await press("Chair")
	await tap_at(spot.x, spot.y)
	ok("and out of it for nothing", S().decor.lodge.size() == 1 and S().furn.chair == 0 and is_equal_approx(S().res.wood, wood - 8))
	await press(T.t("in.build").get_slice(" ", 1))
	ok("done: “%s”" % says(), not R.build)


# Each building's room, with what each piece in it says.
func every() -> void:
	var had: Array = S().plots.duplicate()
	for k: String in D.ROOMS:
		var key := k
		if not k in ["lodge", "guard"]:
			key = "0"
			S().plots[0] = {k = k, l = 1.0, hp = D.BLD[k].hp if D.BLD[k].has("hp") else 100.0, w = [], made = 3.0}
			if D.JOB.has(k):
				S().plots[0].w = [g.St.all_c()[1].name]
		var t0 := Time.get_ticks_msec()
		g.rooms.enter(key)
		g.draw()
		if not in_room():
			ok("into %s" % k, false)
			continue
		await rest(0.2)
		var took := Time.get_ticks_msec() - t0
		await shot(k)
		var quiet := []
		var broken := RegEx.create_from_string("\\{\\w+\\}|<null>|room\\.")
		for q: Dictionary in g.rooms.room.room.props:
			if q.get("say"):
				var line: String = g.rooms.Say.says(q, key)
				if line == "" or broken.search(line):
					quiet.append("%s “%s”" % [q.n, line])
		ok("%s: %d pieces, %d people (%d ms)%s" % [k, g.rooms.room.room.props.size(), g.rooms.room.men.size(), took, "" if quiet.is_empty() else ": " + ", ".join(quiet)], quiet.is_empty() and fits())
		sane()
		if k == "forge":
			var worker: Dictionary = g.rooms.room.men[0]
			ok("who works there is at work", worker.r == "job" or not D.JOB.has(k))
		g._asked("phone_back", {})
		await rest(0.1)
		if in_room():
			ok("the phone's back button leaves", false)
			g.rooms.leave()
			g.draw()
	S().plots = had
	g.draw()


# Goblins come while you are inside: the defense takes the screen, and afterwards the town is there.
# The town's own time brings the goblins to the gate while the player is in a room.
func gate() -> void:
	g.rooms.enter("guard")
	g.draw()
	await rest(0.2)
	S().clearedAt = Clock.world_now() - g.Defenses.LIMIT - 3600000.0  # (one break, not several)
	g.tick()
	await rest(0.5)
	ok("goblins at the gate: the town's defense takes the screen from the room", g.fights.on() and g.F.R.mode == "defense" and not g.rooms.on() and g.rooms.view == null and g.stage.shown[0] == "battle")
	await fight("the defense")
	ok("then the streets, not the room", g.stage.shown[0] == "street" and not g.rooms.on())


func goblins() -> void:
	var all: Array = g.St.all_c()
	S().champs = all.slice(0, 3)
	S().bench = all.slice(3)
	g.rooms.enter("guard")
	g.draw()
	await rest(0.2)
	ok("in the guard house", in_room())
	g.Taps.act(g, "enter")
	await rest(0.5)
	ok("a battle takes the screen, and the room is gone", g.fights.on() and not g.rooms.on() and g.rooms.view == null and g.stage.shown[0] == "battle")
