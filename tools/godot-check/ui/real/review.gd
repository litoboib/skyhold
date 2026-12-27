# What a review of 26 December 2026 found (docs/reviews/GODOT_REVIEW.md on codex/godot-review): each of these failed before
# it was put right.  -- size=844x390 [only=jail,work,look,flat,date]
extends "audit.gd"

const Check := preload("res://rules/town/savecheck.gd")
const D := preload("res://rules/town/data.gd")
const Jail := preload("res://rules/town/jail.gd")
const Money := preload("res://rules/town/money.gd")


func play() -> void:
	for k: String in str(asked.get("only", "jail,work,look,flat,date")).split(","):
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


# 5. "3D view" switched off: the town is its map, with no way back to the streets, and the quality cannot be chosen.
func flat() -> void:
	await walk_until(func() -> bool: return g.streets != null, 30)
	g.draw()
	await rest(0.3)
	ok("the town is the streets", g.stage.shown[0] == "street" and g.streets.visible)
	g.over = "settings"
	g._show_over()
	await rest(0.2)
	await press(T.t("set.3d"))
	await rest(0.3)
	ok("the 3D view is switched off: the map comes, and the streets are not drawn", g.stage.shown[0] == "town" and not g.streets.visible)
	ok("the graphics quality cannot be chosen", quality().disabled)
	await shot("without the 3D view, settings")
	await press(T.t("set.done"))
	await rest(0.3)
	ok("the map stays, with no button to the streets", g.stage.shown[0] == "town" and find(T.t("bar.walk")) == null)
	await shot("without the 3D view, the town")
	ok("the choice of streets or map is kept for later", g.Ui.town == "walk")
	g.over = "settings"
	g._show_over()
	await rest(0.2)
	await press(T.t("set.3d"))
	await rest(0.2)
	ok("switched on again, the quality can be chosen", not quality().disabled)
	await press(T.t("set.done"))
	await rest(0.3)
	ok("and the streets are back", g.stage.shown[0] == "street" and g.streets.visible)
	# (With everyone in jail there is nobody to walk as.)
	Jail.send_to_jail(St().all_c().duplicate(), Clock.world_now())
	g.draw()
	await rest(0.3)
	ok("with everyone in jail the town is its map", g.stage.shown[0] == "town")
	# Begun without it, the 3D town is not made; it is once it is wanted.
	Prefs.put("t3d", false)
	await reopen()
	await rest(2.0)
	ok("begun with the 3D view off, the 3D town is not made", g.streets == null and not g._building)
	Prefs.put("t3d", true)
	g.Taps.settings(g, "set", {key = "t3d", value = true})
	await walk_until(func() -> bool: return g.streets != null, 40)
	ok("switched on, it is", g.streets != null)


func quality() -> Button:
	var all := []
	var look_in := func(n: Node, again: Callable) -> void:
		for c in n.get_children():
			if c is Button and c.has_method("show_list"):
				all.append(c)
			again.call(c, again)
	look_in.call(g.stage.over, look_in)
	return all[0]


# 6. News from a day no calendar has.
func date() -> void:
	for day: float in [99999999.0, -99999999.0, 100000000.0, -100000000.0]:
		S().journal = {rep = 1.0, news = [{day = day, line = "x"}], decor = [], honors = []}
		ok("a town with news of day %d is %s" % [day, "good" if absf(day) < 1e8 else "refused"], Check.valid_town(S()) == (absf(day) < 1e8))
	S().erase("journal")
