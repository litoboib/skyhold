# What a review of 26 December 2026 found (docs/reviews/GODOT_REVIEW.md on codex/godot-review): each of these failed before
# it was put right.
# And what the owner asked for the day after (leads).  -- size=844x390 [only=jail,work,look,flat,date,leads]
extends "audit.gd"

const Check := preload("res://rules/town/savecheck.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const D := preload("res://rules/town/data.gd")
const Jail := preload("res://rules/town/jail.gd")
const Money := preload("res://rules/town/money.gd")


func play() -> void:
	for k: String in str(asked.get("only", "jail,work,look,flat,date,leads")).split(","):
		await fresh()
		await call(k)


func in_room() -> bool:
	return g.stage.shown[0] == "room"


# 2. Whoever goes to jail is no longer in the room; the player leaves it if it is them.
func jail() -> void:
	g.rooms.enter("guard")
	g.draw()
	await rest(0.3)
	var you: Dictionary = g.rooms.room.you.c
	var other: Dictionary = St().all_c().filter(func(c: Dictionary) -> bool: return not is_same(c, you))[0]
	g.rooms.room.men.append(g.rooms._man(other, "visit", 200, 200))
	Jail.send_to_jail([other], Clock.world_now())
	await rest(0.8)
	ok("in the guard house someone else is sent to jail: they are gone from the room, and you are not", in_room() and not g.rooms.room.men.any(func(m: Dictionary) -> bool: return is_same(m.c, other)))
	Jail.send_to_jail([you], Clock.world_now())
	await rest(0.8)
	ok("you are sent to jail: the room is left", not in_room() and not g.rooms.on())


func St() -> GDScript:
	return g.St


# 3. "Find them work", tapped inside a building, shows the work there is.
func work() -> void:
	var c: Dictionary = S().champs[0]
	for x: Dictionary in St().all_c():
		x.erase("tax")
	S().plots[0] = {k = "farm", l = 1.0, w = []}
	S().plots[0].hp = g.Town.max_hp(S().plots[0])
	c.tax = {at = Clock.world_now() + 23 * H}
	Money.pays(c, Money.purse(c))
	Money.earn(c, 970.0)
	g.rooms.enter("guard")
	g.draw()
	await rest(1.3)
	ok("the tax question comes up in the guard house", g.stage.shown_over[0] == "notice" and in_room())
	await rest(0.8)
	await press(T.t("tax.leave"))
	await rest(0.5)
	ok("“%s” leaves the room for the page of a place with work (%s, %s)" % [T.t("tax.leave"), g.stage.shown[0], g.Ui.tab], not g.rooms.on() and g.stage.shown[0] == "sheet" and g.Ui.tab == "work")
	# (Nobody can be given work: the room stays.)
	g.Ui.tab = "town"
	g.rooms.enter("guard")
	g.draw()
	g.Taps.to_work(g, [])
	ok("with nobody to be given work the room stays", g.rooms.on() and g.Ui.tab == "town")


# 4. A look that cannot be saved is not worn, and the page stays open with it.
func look() -> void:
	var c: Dictionary = S().champs[0]
	for old: Variant in [null, {hair = 1.0}]:
		c.erase("look")
		if old:
			c.look = old.duplicate()
		St().save()
		g.Ui.tab = "units"
		g.Ui.ugrid = false
		g.Ui.usel = 0
		g.draw()
		g.Taps.champion(g, "looks", {})
		g._show_over()
		await rest(0.2)
		g.Taps.go(g, "look", {k = "hair", n = 2})
		Device.refuse = true
		await press(T.t("look.apply"))
		await rest(0.2)
		ok("the look cannot be saved: the old one stays (%s)" % [c.get("look")], c.get("look") == old)
		ok("the page stays open with the new one, and says so", g.stage.shown_over[0] == "looks" and g.Start.tailor.look.get("hair") == 2.0 and g.stage.over.state.get("why", "") == T.t("look.saveFail"))
		await shot("a look that cannot be saved")
		Device.refuse = false
		await press(T.t("look.apply"))
		await rest(0.2)
		ok("saved the next time, it is worn and the page closes", c.get("look", {}).get("hair") == 2.0 and g.stage.shown_over[0] != "looks")
	# (Cancelled: nothing changes.)
	g.Taps.champion(g, "looks", {})
	g._show_over()
	await rest(0.2)
	g.Taps.go(g, "look", {k = "hair", n = 3})
	await rest(0.2)
	await press(T.t("look.cancel"))
	await rest(0.2)
	ok("called off, the look is as it was (%s, %s)" % [c.look, g.stage.shown_over[0]], c.look.hair == 2.0 and g.stage.shown_over[0] != "looks")


# 5. Settings has no switch for the 3D view (the owner, 27 December 2026), nor a quality while nothing draws by it. Who had
# it off in a trial gets 3D back. Where there are no streets, or nobody to walk them, the town is its map.
func flat() -> void:
	g.over = "settings"
	g._show_over()
	await rest(0.2)
	var says: Array = g.stage.over.find_children("*", "Label", true, false).map(func(l: Label) -> String: return l.text)
	ok("settings offers no 3D view and no graphics quality", T.t("set.anim") in says and not T.t("set.3d") in says and not T.t("set.gfx") in says)
	await shot("settings")
	await press(T.t("set.done"))
	Device.write(Prefs.FILE, JSON.stringify({t3d = false, sfx = 35.0}).to_utf8_buffer())
	St().save()
	await reopen()
	await into_town()
	ok("the 3D view was off in a trial: the streets are back", g.stage.shown[0] == "street" and g.streets.visible)
	ok("what else was set is kept", Prefs.SET.sfx == 35.0)
	Prefs.keep()
	ok("and the old choice is forgotten", not JSON.parse_string(Device.read(Prefs.FILE).get_string_from_utf8()).has("t3d"))
	Jail.send_to_jail(St().all_c().duplicate(), 0.0)
	g.draw()
	await rest(0.3)
	ok("with everyone in jail the town is its map", g.stage.shown[0] == "town")
	await fresh()
	root.remove_child(g)
	g.queue_free()
	g = load("res://ui/real/game.gd").new()
	root.add_child(g)
	await rest(0.3)
	await ready_town(3)
	ok("where there are no streets the town is its map, with no button to them", g.streets == null and g.stage.shown[0] == "town" and find(T.t("bar.walk")) == null)


# 6. News from a day no calendar has.
func date() -> void:
	for day: float in [99999999.0, -99999999.0, 100000000.0, -100000000.0]:
		S().journal = {rep = 1.0, news = [{day = day, line = "x"}], decor = [], honors = []}
		ok("a town with news of day %d is %s" % [day, "good" if absf(day) < 1e8 else "refused"], Check.valid_town(S()) == (absf(day) < 1e8))
	S().erase("journal")


# Whoever leads falls with the thumb still down: the one of them with the least health left, by the length of their bar,
# leads on at once, the same way (the owner, 27 December 2026).
func leads() -> void:
	for low: int in [1, 2]:
		if low > 1:
			await fresh()
		g.Taps.act(g, "enter")
		await rest(0.5)
		var R: RefCounted = g.F.R
		var first: RefCounted = R.lead
		var others: Array = R.units.filter(func(m: RefCounted) -> bool: return m != first)
		var home: Vector2 = g.stage.page.hands.stick.global_position + g.stage.page.hands.stick.home_rect().get_center()
		touch(home, true, 1)
		slide(home + Vector2(0, -45), Vector2(0, -45), 1)
		await game(1.0)
		for m: RefCounted in others:
			m.hp = m.max * 0.8
		others[low - 1].hp = others[low - 1].max * 0.4
		RaidHits.raid_fall(first, "")
		await game(0.3)
		var next: RefCounted = R.lead
		ok("%s falls, and %s with the least health leads" % [first.name, next.name], first.dead and next == others[low - 1])
		var y: float = next.y
		await game(1.5)
		ok("the thumb never lifted, and they walk on (%.0f)" % (y - next.y), y - next.y > 50 and R.lead == next)
		touch(home, false, 1)
		await game(0.3)
		ok("the thumb lifts, and nobody leads them on", R.dest == null and g.fights.Stick._march == null)
