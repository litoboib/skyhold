# The battles that are not in the opening: who may not set out, a break to defend against, a trip into the Mist, and a
# battle that is lost for good.  -- size=844x390 [shots=<folder>] [log=1] [only=refuse,pushes,defend,cut,lose,waits,alike,mist]
extends "play.gd"

const Tables := preload("res://rules/core/tables.gd")
const Dice := preload("res://rules/core/dice.gd")


# A town past its opening, with a party of so many.
func ready_town(n: int, lv := 4.0) -> void:
	g.Opening.opening_step()
	var five: Array = S().opening.five
	S().champs = five.slice(0, n)
	S().bench = five.slice(n)
	S().champs[0].hero = true
	S().manaCrystals = 50.0
	S().started = true
	S().erase("opening")
	S().heroAsked = true
	for c: Dictionary in five:
		c.lv = lv
	for k: String in ["wood", "stone", "crystals", "food", "herbs", "ore"]:
		S().res[k] = 400.0
	g.Ui.view = "game"
	g.Ui.tab = "town"
	g.draw()
	await rest(0.5)
	await shut()


## Waits until something is so, by the real clock and not by counting pictures: at the most so many seconds.
func until(so: Callable, most := 20.0) -> bool:
	var to := Time.get_ticks_msec() + most * 1000
	while Time.get_ticks_msec() < to:
		if so.call():
			return true
		await process_frame
	return so.call()


func names(list: Array) -> Array:
	return list.map(func(c: Dictionary) -> String: return c.name)


func play() -> void:
	# (These battles begin at the portal. Where the road is open, as in a trial, the goblin town is walked to.)
	load("res://rules/battle/road.gd").on = false
	await ready_town(3)
	var only: PackedStringArray = str(asked.get("only", "refuse,pushes,defend,cut,lose,waits,alike,mist")).split(",")
	for k: String in only:
		await call(k)


func refuse() -> void:
	var rest_of: Array = S().bench
	var three: Array = S().champs
	S().champs = three + rest_of
	S().champs.append(three[0].duplicate(true))
	while S().champs.size() <= Tables.PARTY_MAX:
		S().champs.append(three[0].duplicate(true))
	g.Taps.act(g, "enter")
	ok("a party of %d is refused at the goblin town" % S().champs.size(), not g.St.busy and g.F.R == null)
	g.Taps.act(g, "mist")
	ok("and in the Mist", not g.St.busy and g.F.R == null)
	S().champs = three
	S().bench = rest_of
	g.draw()
	await rest()


# Into the goblin town, and the battle is there. (From a packed game its first pictures take a while to open.)
func by_portal() -> void:
	g.Taps.act(g, "enter")
	var to := Time.get_ticks_msec() + 30000
	while g.F.R == null and Time.get_ticks_msec() < to:
		await process_frame
	if g.F.R == null:
		ok("the battle began", false)


# The stick only ever walks, and the attack button stops it only for the moment of each blow (0.35 s: shoot, step, shoot,
# the owner, 28 December 2026): a tank with goblins all round, near enough that every
# step points at one, walks on for as long as the thumb is down. (The owner's phone, 27 December 2026: they stood still.)
func pushes() -> void:
	await by_portal()
	await rest(0.5)
	var R: RefCounted = g.F.R
	var u: RefCounted = R.units.filter(func(m: RefCounted) -> bool: return m.beh == "tank")[0]
	var page: Control = g.stage.page
	g.fights.RaidOrders.raid_select(u)
	var home: Vector2 = page.hands.stick.global_position + page.hands.stick.home_rect().get_center()
	var big: Vector2 = page.wheel.big.get_global_rect().get_center()
	var from := Vector2(u.x, u.y)
	for how: String in ["the stick alone", "attack, then the stick", "the stick, then attack", "attack held, and the stick"]:
		var bad := []
		var far := 0.0
		var held := how.contains("held")
		var slid := 0.0  # how far the feet went while planted
		var stood := 0.0
		for d in 8:
			u.x = from.x
			u.y = from.y
			for m: RefCounted in R.units:
				m.order = null
				m.cast = null
				m.hp = m.max
			var k := 0
			for o: RefCounted in R.gobs:
				if not o.dead and k < 6:
					o.x = from.x + 40 * cos(TAU * k / 6)
					o.y = from.y + 40 * sin(TAU * k / 6)
					o.hp = 1e6
					o.max = 1e6
					o.aggro = true
					o.snared = 99.0  # (they strike, but do not crowd the way: how far the tank gets is then no chance)
					R.noisy = true
					k += 1
			await game(0.1)
			var at := Vector2(u.x, u.y)
			var way := Vector2.from_angle(TAU * (d + 0.5) / 8)
			u.cd = 0.0  # (ready to strike: a round takes about as long as the pause between two blows, so chance would decide)
			u.stand = 0.0
			R.snares.clear()  # (a kobold's would hold them)
			u.held = 0.0
			if how.begins_with("attack"):
				touch(big, true, 2)
				await game(0.1)
				if not how.contains("held"):
					touch(big, false, 2)
			touch(home, true, 1)
			slide(home + way * 45, way * 45, 1)
			if how.ends_with("then attack"):
				await game(0.15)
				touch(big, true, 2)
				await game(0.05)
				touch(big, false, 2)
			# (Until the first blow there is still the push of those around them.)
			for step in 48:
				var was := Vector2(u.x, u.y)
				var planted: bool = u.stand > R.t
				R.snares.clear()
				await game(1.0 / 60)
				if planted and u.stand > R.t:
					stood += 1.0 / 60
					slid += Vector2(u.x, u.y).distance_to(was)
			far += (Vector2(u.x, u.y) - at).dot(way)
			if u.order or R.dest == null or g.fights.Stick._march == null:
				bad.append("%d: %s" % [d, u.order.k if u.order else "stands"])
			touch(home, false, 1)
			if how.contains("held"):
				touch(big, false, 2)
			await game(0.1)
		ok("a tank among goblins walks on, all eight ways: %s, %.0f each %s" % [how, far / 8, bad if bad else ""], bad.is_empty() and far / 8 > (25 if how.contains("attack") else 40))
		if held:
			ok("and stands for each blow (%.2f s of 0.8, %.1f gone meanwhile)" % [stood / 8, slid / 8], stood / 8 > 0.15 and slid / 8 < 4)
	# (A tap on one is still the order to attack it.)
	g.fights.look()
	var foe: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return not o.dead)[0]
	g.fights.Delve.delve_tap(foe.x, foe.y)
	ok("and a tap on a goblin still sends them at it", u.order != null and u.order.k == "attack")
	# (Set aside: nothing of this battle counts.)
	g.St.busy = false
	g.fights.Raid.raid_close()
	await rest(0.5)
	await shut()


func defend() -> void:
	S().breakQ = 1.0
	g.draw()
	g.RaidDefense.maybe_defend()
	ok("the goblins at the gate: a battle begins", g.F.R != null)
	if g.F.R:
		await fight("the defense")
	ok("no break waits any more", S().get("breakQ", 0.0) == 0)
	print("      left: ", names(S().champs + S().bench))


func lose() -> void:
	if S().champs.is_empty():
		S().champs = [S().bench.pop_front()]
	var before := names(S().champs)
	await by_portal()
	await rest(0.2)
	for u: RefCounted in g.F.R.units:
		u.hp = 1.0
	for o: RefCounted in g.F.R.gobs:  # (so that it is surely lost)
		o.atk *= 20
	await fight("the lost battle", 200.0)
	var gone: Array = before.filter(func(n: String) -> bool: return not n in names(g.St.all_c()))
	ok("the fallen are gone for good: " + ", ".join(gone), gone.size() > 0)
	await shut()
	await shot("after the loss")
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	await reopen()
	ok("each has a grave", gone.all(func(n: String) -> bool: return S().fallen.any(func(f: Dictionary) -> bool: return f.n == n)))
	ok("and still are when the game is opened again", gone.all(func(n: String) -> bool: return not n in names(g.St.all_c())))
	await into_town()


func into_town() -> void:
	g.Ui.view = "game"
	g.Ui.tab = "town"
	g.draw()
	await rest(0.5)
	await shut()


# Someone falls, and the game is killed in the middle of the fight, with no word that it is being closed.
func cut() -> void:
	Dice.seed_with("somebody falls")
	await by_portal()
	await game(0.2)
	for o: RefCounted in g.F.R.gobs:  # (so that someone surely falls)
		o.atk *= 20
	var r: RefCounted = g.F.R
	for u: RefCounted in r.units:  # (and only one: with the whole party gone, nobody is home for what is played after)
		if u != r.lead:
			u.max *= 10000
			u.hp = u.max
			# (A healer whom nothing fells drew every goblin off the leader, once in some 40 times: theirs wait.)
			for id: String in u.c.get("heals", ["mend"]):
				u.hcd[id] = 1.0e6
			u.bcd = 1.0e6
	var home: Vector2 = g.stage.page.hands.stick.global_position + g.stage.page.hands.stick.home_rect().get_center()
	touch(home, true, 1)
	slide(home + Vector2(0, -40), Vector2(0, -40), 1)
	await walk_until(func() -> bool: return r.over or r.units.any(func(x: RefCounted) -> bool: return x.dead), 40)
	touch(home, false, 1)
	var fell: Array = r.units.filter(func(x: RefCounted) -> bool: return x.dead)
	var who: String = fell[0].name if fell else "nobody"
	ok("%s falls in the goblin town, and the fight goes on" % who, fell.size() > 0 and not r.over)
	await reopen()
	ok("killed in the middle of the fight, the game still knows %s is dead" % who, not who in names(g.St.all_c()))
	print("      it says: ", g.Ui.lobby_note)
	await into_town()


# A break waits while the player looks in on a party in the Mist: "To town" goes straight to the gate.
func waits() -> void:
	S().champs = S().champs if S().champs else [S().bench.pop_front()]
	for c: Dictionary in g.St.all_c():
		c.lv = 4.0
	S().manaCrystals = 50.0
	S().res.food = 400.0
	S().res.wood = 400.0
	g.Taps.act(g, "mist")
	await rest(0.3)
	ok("a party is in the Mist, on the screen", g.fights.on() and g.F.R.mist != null)
	S().breakQ = 1.0
	var field: RefCounted = g.F.R
	await press("To town")
	await rest(0.4)
	ok("“To town” with goblins at the gate shows the defense", g.F.R != null and g.F.R != field and g.F.R.mode == "defense" and g.fights.on() and g.stage.shown[0] == "battle" and g.Trip.trip() == field)
	await shot("from the Mist to the gate")
	await fight("the defense meanwhile")
	ok("then the town, and the party still out", g.stage.shown[0] == "street" and g.Trip.trip() == field)
	# (Home, for what is played after this.)
	field.mist.duration = 0.0
	for i in 200:
		if g.Trip.trip() == null:
			break
		now += 1000.0
		g.Trip.trip_tick()
	g.draw()
	await rest(0.8)
	if g.stage.shown_over[0] == "notice":
		await press(T.t("trip.done"))
	for c: Dictionary in g.St.all_c():
		c.erase("restUntil")


# An hour away with a party in the Mist: what comes of it is the same whether it is worked out in one go, or a little
# in each picture while the player taps about.
func alike() -> void:
	if S().champs.is_empty():
		S().champs = [S().bench.pop_front()]
	S().manaCrystals = 50.0
	S().res.merge({food = 400.0, wood = 400.0}, true)
	g.Taps.act(g, "mist")
	await rest(0.5)
	await press("To town")
	await rest(0.3)
	now = Device.clock.call()
	frozen = true
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	var left := {}
	for f in DirAccess.get_files_at(Device.folder):
		left[f] = FileAccess.get_file_as_bytes(Device.folder + "/" + f)
	var at := now
	var came := []
	for whole: bool in [true, false]:
		now = at
		for f: String in left:
			var to := FileAccess.open(Device.folder + "/" + f, FileAccess.WRITE)
			to.store_buffer(left[f])
			to.close()
		await reopen()
		await into_town()
		g.set_process(not whole)
		Dice.seed_with("an hour away")
		now += 3600000.0
		var pictures := 0
		if whole:
			g.Trip.trip_tick()
		else:
			await walk_until(func() -> bool: return g.Trip.catching_up(), 90)
			var tab: String = g.Ui.tab
			var ignored := true
			while g.Trip.catching_up():
				touch(Vector2(100 + pictures * 40 % 700, 60 + pictures * 23 % 300), pictures % 2 == 0)
				g._asked("go", {tab = "store"})
				ignored = ignored and g.Ui.tab == tab
				pictures += 1
				await process_frame
			touch(Vector2(100, 60), false)
			ok("taps while they catch up do nothing (%d pictures)" % pictures, ignored and pictures > 1)
		var r: RefCounted = g.Trip._run
		came.append(JSON.stringify([
			r.t, r.killed, r.over, r.units.map(func(u: RefCounted) -> Array: return [u.name, u.hp, u.calm, u.x, u.y, u.hunger]),
			r.mist.owed, r.mist.crystals, r.mist.get("log"), S().res, names(g.St.all_c()), Dice.rand(),
		]))
		g.set_process(true)
	ok("and an hour comes out the same as in one go", came[0] == came[1])
	if came[0] != came[1]:
		print(came[0], "\n", came[1])
	frozen = false
	from = Time.get_ticks_msec()
	if g.Trip.trip():
		g.Trip.trip().mist.duration = 0.0
	for i in 200:
		if g.Trip.trip() == null:
			break
		now += 1000.0
		g.Trip.trip_tick()
	g.draw()
	await rest(0.8)
	if g.stage.shown_over[0] == "notice":
		await press(T.t("trip.done"))
	for c: Dictionary in g.St.all_c():
		c.erase("restUntil")


func mist() -> void:
	if S().champs.is_empty():
		S().champs = S().bench.slice(0, 2)
		S().bench = S().bench.slice(2)
	var out := names(S().champs)
	g.Taps.act(g, "mist")
	await rest(0.3)
	ok("a trip into the Mist begins (%s)" % ", ".join(out), g.F.R != null and g.F.R.get("mist") != null and g.fights.on())
	if g.F.R == null:
		return
	# (Nobody falls before the way home was looked at: one alone, all that the lost battle left, now and then did, on the walk.)
	for u: RefCounted in g.F.R.units:
		u.max *= 1000
		u.hp = u.max
	await game(4)
	await shot("the mist")
	await step_by_step()


func step_by_step() -> void:
	var r: RefCounted = g.F.R
	var out := names(S().champs)
	# The stick takes over from "they know what to do".
	var home: Vector2 = g.stage.page.hands.stick.global_position + g.stage.page.hands.stick.home_rect().get_center()
	var was := Vector2(r.lead.x, r.lead.y)
	# (A trip goes by the phone's clock, however fast or slow the pictures come: it is waited for, not timed. While
	# they catch up with it no touch is heard, and a question or an ambush lets go of the thumb: then once more.)
	var gone := func() -> bool: return was.distance_to(Vector2(r.lead.x, r.lead.y)) > 20
	for i in 10:
		await until(func() -> bool: return not g.Trip.catching_up() and g._wait == null)
		touch(home, true, 1)
		slide(home + Vector2(-40, 0), Vector2(-40, 0), 1)
		var led := await until(gone, 3)
		touch(home, false, 1)
		if led:
			break
	ok("the stick leads the party (%.0f)" % was.distance_to(Vector2(r.lead.x, r.lead.y)), was.distance_to(Vector2(r.lead.x, r.lead.y)) > 20)
	await until(func() -> bool: return not g.Trip.catching_up() and g._wait == null)
	var b: Array = buttons().filter(func(x: BaseButton) -> bool: return "🎒" in words_of(x) or "/60" in words_of(x))
	await press_at(b[0].get_global_rect().get_center())
	await until(func() -> bool: return g.stage.shown_over[0] == "inventory")
	ok("the pack opens", g.stage.shown_over[0] == "inventory")
	await shot("the pack")
	root.propagate_notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	await rest()
	ok("and closes", not g.stage.shown_over[0] and g.fights.on())
	await press("To town")
	await rest(0.5)
	ok("home to the town while they are out", g.F.R == null and g.stage.shown[0] == "street" and g.Trip.trip() != null)
	await shot("town, a party out")
	var chip: BaseButton = find("Mist")
	ok("the way to them is on the page, free to tap", chip != null and chip.get_global_rect().end.y < g.stage.size.y - 60)
	g.Taps.act(g, "enter")
	ok("those in the Mist cannot fight in the goblin town too", g.F.R == null and not g.St.busy)
	g.Taps.act(g, "mist")
	ok("nor set out a second time", g.F.R == null and not g.St.busy)
	# The save, and the game opened again: the trip goes on.
	g.Trips.tap()
	g.draw()
	await rest()
	ok("the trip's page opens (%s)" % words_of(g.stage.over).left(60) if g.stage.over else "the trip's page opens", g.stage.shown_over[0] in ["notice", "find"])
	await shot("the trip")
	sane()
	await press(T.t("trip.lookIn"), false)
	await rest(0.5)
	if g.fights.on():
		ok("looking in on them", true)
		await press("To town")
		await rest(0.3)
	# (Seven days would take minutes here: the wall pulls them home after one.)
	for u: RefCounted in g.Trip.trip().units:
		u.max /= 1000
		u.hp = minf(u.max, u.hp)
	var m: Dictionary = g.Trip.trip().mist
	print("      a trip of %s, an hour is %s" % [m.duration, m.hour])
	m.duration = m.hour * 24
	var second := 0
	for i in 20:
		now += 1000.0
		var t0 := Time.get_ticks_usec()
		g.Trip.trip_tick()
		second = maxi(second, Time.get_ticks_usec() - t0)
	print("      an ordinary second of it: %.1f ms at worst" % [second / 1000.0])
	# The phone was away for an hour: the party catches up a little in each picture, while the player waits.
	now += 3600000.0
	var longest := 0
	var pictures := 0
	var waited := false
	await walk_until(func() -> bool: return g.Trip.catching_up(), 90)
	while g.Trip.catching_up():
		var t0 := Time.get_ticks_usec()
		await process_frame
		longest = maxi(longest, Time.get_ticks_usec() - t0)
		pictures += 1
		waited = waited or g._wait != null
		if pictures == 3:
			await shot("catching up")
	await rest(0.1)
	ok(
		"after an hour away they catch up over %d pictures, and the player can go on" % pictures,
		pictures > 5 and waited and g._wait == null
	)
	print("      the longest of them took %d ms (a busy machine is slower)" % [longest / 1000])
	var asks := 0
	var spent := 0
	var worst := 0
	var ticks := 0
	var h := 0
	while g.Trip.trip() and h < 400:
		h += 1
		await hours(1)
		for i in 12:  # (it goes on a little each second; an hour here is one jump of the clock)
			var from := Time.get_ticks_usec()
			g.Trip.trip_tick()
			from = Time.get_ticks_usec() - from
			spent += from
			worst = maxi(worst, from)
			ticks += 1
		g.draw()
		if asks < 5 and g.Trip.trip() and g.Trip.trip().mist.get("ask"):  # (later ones they settle themselves)
			g.Trips.tap()
			g.draw()
			await rest()
			if asks < 2:
				await shot("a question")
			asks += 1
			if asked.has("log"):
				print("      they ask: ", words_of(g.stage.over).replace("\n", " ").left(200))
			await rest(0.8)
			var bs: Array = buttons().filter(func(x: BaseButton) -> bool: return not x.disabled and words_of(x))
			await press_at(bs[0].get_global_rect().get_center())
			await rest(0.8)
			sane()
			for i in 3:
				if g.stage.shown_over[0]:
					root.propagate_notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
					await rest(0.3)
	ok("the trip ends by itself (after %d hours, %d questions)" % [h, asks], g.Trip.trip() == null)
	print("      a tick of it: %.1f ms, at worst %.1f" % [spent / 1000.0 / maxi(1, ticks), worst / 1000.0])
	g.draw()
	await rest(0.8)
	ok("the report shows", g.stage.shown_over[0] == "notice")
	print("      “%s”" % words_of(g.stage.over).replace("\n", " ").left(400) if g.stage.over else "")
	await shot("home again")
	sane()
	await press(T.t("trip.done"))
	ok("read, and gone", not S().get("tripReport"))
	print("      set out: ", out, "; in town: ", names(g.St.all_c()))
