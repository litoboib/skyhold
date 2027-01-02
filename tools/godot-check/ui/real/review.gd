# What a review of 26 December 2026 found (docs/reviews/GODOT_REVIEW.md on codex/godot-review): each of these failed before
# it was put right.
# And what the owner asked for the day after (leads).  -- size=844x390 [only=jail,work,look,flat,lists,drawn,merchant,keepers,date,leads,corner,dropped,large,tougher,troll,warchief,promised,portal,back,plans]
extends "audit.gd"

const Check := preload("res://rules/town/savecheck.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const D := preload("res://rules/town/data.gd")
const Jail := preload("res://rules/town/jail.gd")
const Hours := preload("res://rules/town/clock.gd")
const Money := preload("res://rules/town/money.gd")


func play() -> void:
	# (Its battles are entered by the portal: in a trial the goblin town is walked to, and the portal says no.)
	load("res://rules/battle/road.gd").on = false
	for k: String in str(asked.get("only", "jail,work,look,flat,lists,drawn,merchant,keepers,date,leads,corner,dropped,large,tougher,troll,warchief,promised,portal,back,making,plans")).split(","):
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


# 5. Settings has no switch for the 3D view (the owner, 27 December 2026), and its graphics quality
# works. Who had it off in a trial gets 3D back. Where there are no streets, or nobody to walk them, the town is its map.
func flat() -> void:
	g.over = "settings"
	g._show_over()
	await rest(0.2)
	var says: Array = g.stage.over.find_children("*", "Label", true, false).map(func(l: Label) -> String: return l.text)
	ok("settings offers a graphics quality, and no 3D view", T.t("set.gfx") in says and not T.t("set.3d") in says)
	await shot("settings")
	var auto: String = Quality.level()
	ok("it is Auto, and says what that is here (%s)" % Quality.here(), quality().text == T.t("set.gfx.autoHere", {level = Quality.here()}))
	for to: Array in [["low", "Low"], ["high", "High"], ["auto", ""]]:
		await press_at(quality().get_global_rect().get_center())
		await rest(0.2)
		var words: String = T.t("set.gfx." + to[0]) if to[1] else T.t("set.gfx.autoHere", {level = Quality.here()})
		var one: Button = root.find_children("PickList", "Control", true, false)[0].find_children("*", "Button", true, false).filter(func(b: Button) -> bool: return b.text == words)[0]
		await press_at(one.get_global_rect().get_center())
		await rest(0.3)
		var is_now: String = to[0] if to[1] else auto
		ok("“%s” is drawn by (%s, shadows %d) and kept" % [words, Quality.level(), Quality.shadow(4096)], Quality.level() == is_now and quality().text == words and Prefs.SET.get("gfx") == (to[0] if to[1] else null))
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


func quality() -> Button:
	return boxes(g.stage.over)[0]


# The boxes with a list to choose from.
static func boxes(at: Node) -> Array:
	return at.find_children("*", "Button", true, false).filter(func(b: Button) -> bool: return b.has_method("show_list"))


# What is tapped in a list is chosen. (The tap once closed the list and chose nothing, in every trial up to the tenth.)
func lists() -> void:
	g.over = "settings"
	g._show_over()
	await rest(0.2)
	for i in boxes(g.stage.over).size():
		var b: Button = boxes(g.stage.over)[i]
		var p: Node = b.get_parent()
		while p is Control:
			if p is ScrollContainer:
				p.ensure_control_visible(b)
			p = p.get_parent()
		await rest(0.2)
		await press_at(b.get_global_rect().get_center())
		var one: Button = root.find_children("PickList", "Control", true, false)[0].find_children("*", "Button", true, false)[1]
		var words := one.text
		await press_at(one.get_global_rect().get_center())
		ok("“%s”, tapped in its list, is chosen" % words, boxes(g.stage.over)[i].text == words)
	for k: String in ["gfx", "lead", "ts"]:
		Prefs.SET.erase(k)
	Prefs.draws()
	g.stage.set_text_size(1.0)
	await rest(0.6)  # (a tap this soon after the page is drawn anew does nothing)
	await press(T.t("set.done"))
	ok("settings is closed", g.stage.shown_over[0] == "")
	g.Ui.town = "map"
	g.draw()
	await rest(0.3)
	var find_box: Button = boxes(g.stage.page)[0]
	await press_at(find_box.get_global_rect().get_center())
	g._next = 0.0
	await rest(0.2)
	ok("the town's half minute does not close the open list", g._owed)
	var place: Button = root.find_children("PickList", "Control", true, false)[0].find_children("*", "Button", true, false)[1]
	var name := place.text
	await press_at(place.get_global_rect().get_center())
	ok("and so is a landmark on the map (%s)" % name, boxes(g.stage.page)[0].text == name)


# The Merchant has no building: his name is over his head while he stands at his cart, and at no other hour. He has
# nothing to say yet, and is not talked to.
func merchant() -> void:
	var st: Node = g.streets
	var spot := Vector2(2.45, 14.6)
	var wrong := []
	var seen := 0
	for hour in 24:
		Clock.set_world(Clock.world_now() + fposmod(hour - Hours.hour_of(Clock.world_now()), 24) * 3600000.0)
		st.stand(spot)
		await rest(0.15)
		var to := Time.get_ticks_msec() + 3000
		while st.town.phase != g.Weather.wx_now().phase and Time.get_ticks_msec() < to:
			await process_frame
		await rest()  # (the town looks at the clock now and then)
		var named: Array = st._keepers().filter(func(k: Dictionary) -> bool: return k.k == "")
		var bodies: Array = st.town.folk._keepers.filter(func(k: Dictionary) -> bool: return k.days)
		var there: bool = hour >= 7 and hour < 18
		seen += int(there)
		if named.size() != int(there) or bodies.size() != 1 or bodies[0].f.visible != there or st.talk:
			wrong.append([hour, named.size(), bodies.map(func(k: Dictionary) -> bool: return k.f.visible)])
		if hour in [12, 22]:
			await shot("merchant at %d" % hour)
	ok("the Merchant and his name are there from 7 to 18 and no other hour %s" % [wrong], wrong.is_empty() and seen == 11)


# Whoever speaks for a shop has a face, a name or a post, and words; the button to talk shows beside them, and works.
func keepers() -> void:
	var st: Node = g.streets
	var Chat: GDScript = load("res://ui/real/chat.gd")
	var who: Array = st.places.filter(func(p: Dictionary) -> bool: return not Chat.keeper_of(p).is_empty())
	ok("%d shopkeepers speak in the town" % who.size(), who.size() == 4)
	for p: Dictionary in who:
		var k: Dictionary = Chat.keeper_of(p)
		var spots := [p.door]
		if k.has("stand"):
			for i in 8:
				var by := Vector2(k.stand[0], k.stand[1]) + Vector2.from_angle(TAU * i / 8) * 1.3
				if st.town.ground.is_open(by.x, by.y):
					spots.append(by)
		for at: Vector2 in spots:
			st.stop()
			st.stand(at)
			await rest(0.7)
			var shows: bool = st.near.get("p") == p and st.near.person
			g._asked("near", {})
			var to := Time.get_ticks_msec() + 8000
			while not st.talk and Time.get_ticks_msec() < to:
				await process_frame
			var says: Dictionary = st.talk
			ok("%s answers %.1f from the door" % [says.get("name", "") + " " + says.get("post", "?"), at.distance_to(p.door)], shows and says and says.line and (says.name or says.post) and says.c.has("role"))
	st.stop()


# The quality changes while the town, a room or a battle is on the screen.
func drawn() -> void:
	for where: String in ["town", "room", "battle"]:
		if where == "room":
			g.rooms.enter("lodge")
			g.draw()
		elif where == "battle":
			g.rooms.leave()
			g.Taps.act(g, "enter")
		await rest(0.6)
		for level: String in ["high", "medium", "low", "high"]:
			Prefs.put("gfx", level)
			await rest(0.3)
			await shot("%s at %s" % [where, level])
			ok("%s at %s: sharpness %.2f, shadows %d, %d pictures a second at most" % [where, level, root.scaling_3d_scale, Quality.shadow(4096), Engine.max_fps], Quality.level() == level and Engine.max_fps == (30 if level == "low" else 0))
	Prefs.put("gfx", "auto")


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
		# (No monster is there yet: whoever leads next could be killed as well, step into a kobold's snare, or be stopped
		# by one who stands in the way.)
		for o: RefCounted in R.gobs:
			o.spawnAt = INF
			o.aggro = false
		R.snares.clear()  # (a kobold awake by now has laid one already)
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


# The corner's small portraits: everyone but the one you play, who takes the place of the one tapped; the fallen leave a gap.
func corner() -> void:
	await fresh()
	g.Taps.act(g, "enter")
	await rest(0.5)
	var R: RefCounted = g.F.R
	for o: RefCounted in R.gobs:
		o.spawnAt = INF
	var page: Control = g.stage.page
	var row := func() -> Array:
		return page.faces.get_children().filter(func(c: Node) -> bool: return not c.is_queued_for_deletion()).map(func(c: Node) -> int: return c.get_meta("who", -1))
	var spots := func() -> Array: return page.faces.get_children().filter(func(c: Node) -> bool: return not c.is_queued_for_deletion()).map(func(c: Control) -> Vector2: return c.get_global_rect().get_center())
	ok("the corner shows all but the one played %s" % [row.call()], row.call() == [1, 2] and R.lead == R.units[0])
	var at: Array = spots.call()
	await press_at(at[1])
	await until(func() -> bool: return R.lead == R.units[2] and row.call() == [1, 0])
	ok("a tap plays that one, and the last one stands there instead %s" % [row.call()], R.lead == R.units[2] and row.call() == [1, 0] and spots.call() == at)
	RaidHits.raid_fall(R.units[1], "")
	await until(func() -> bool: return row.call() == [-1, 0])
	ok("the fallen leave a gap %s" % [row.call()], row.call() == [-1, 0] and spots.call() == at)
	var r := Rect2(Vector2.ZERO, page.size)
	var w: Control = page.wheel
	var all: Array = [w.big] + w.skills.filter(func(c: Control) -> bool: return c.visible) + [page.faces]
	ok("the great button and the skills are on the screen, and none touches another", all.all(func(c: Control) -> bool: return r.encloses(c.get_global_rect())) and all.all(func(a: Control) -> bool:
		return all.all(func(b: Control) -> bool: return a == b or (a.get_global_rect().get_center().distance_to(b.get_global_rect().get_center()) >= (a.size.x + b.size.x) / 2 if page.faces not in [a, b] else not a.get_global_rect().intersects(b.get_global_rect())))))


# Gear a goblin leaves shows on the ground by its name, is spoken of, and is the party's once the battle is won.
func dropped() -> void:
	await fresh()
	g.Taps.act(g, "enter")
	await rest(0.5)
	var R: RefCounted = g.F.R
	R.fog.vis.fill(1)
	for o: RefCounted in R.gobs:
		o.atk = 0.0
	var one: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return not o.boss)[0]
	one.x = R.lead.x + 90
	one.y = R.lead.y - 60
	var had: int = S().stash.size() if S().has("stash") else 0
	var it: Dictionary = load("res://rules/core/inventory.gd").new_item(R.LS, "goblin_shield")
	var called: String = load("res://rules/core/inventory.gd").grade_name(it)
	RaidHits.raid_hurt_gob(one, 99999.0, R.lead, "")
	RaidHits._leave_gear(one, [it])
	ok("the battle says what was found (%s)" % R.msg, called in str(R.msg))
	await game(2.0)
	await shot("left")
	var lies: Array = g.fights.view.over.loot._heaps.filter(func(l: Dictionary) -> bool: return l.get("name", "") == called)
	ok("its name lies on the ground (%s)" % called, lies.size() == 1)
	ok("it has a picture of its own in the stash", load("res://ui/made/drawings.gd").NAMES.has("item:goblin_shield"))
	for o: RefCounted in R.gobs.duplicate():
		if not o.dead:
			RaidHits.raid_hurt_gob(o, 99999.0, R.lead, "")
	await until(func() -> bool: return R.won or R.over)
	ok("it comes home once the battle is won", R.won and R.gear.has(it))
	await rest(0.3)
	await press(T.t("raid.leave"))
	await until(func() -> bool: return R.over)
	await rest(0.8)
	ok("what came of the battle names it", called in words_of(g.stage.over))
	await shot("told")
	var home: Array = S().get("stash", [])
	ok("and lies in the stash (%d things, %d before)" % [home.size(), had], home.any(func(x: Dictionary) -> bool: return x.get("b") == "goblin_shield"))


## A piece picked in the inventory, and in the pack of a trip: large by its own model, a finger turns it, ✕ puts it away.
func large() -> void:
	await fresh()
	var I: GDScript = load("res://rules/core/inventory.gd")
	var c: Dictionary = g.Taps.Units.all_units()[0].c
	I.ensure_inv(c)
	for i: int in 3:
		c.inv[i] = I.new_item(1.0, ["goblin_shield", "chief_cleaver", "chief_helm"][i])
	g.Taps.tab(g, "inv")
	g.Ui.usel = 0
	g.Ui.dbag = "bag"
	g.draw()
	await rest(0.3)
	await turns("the inventory", g.stage.page, 0)
	await press_at(cell(g.stage.page, 2))
	await rest(0.3)
	var said: String = load("res://ui/real/packs.gd").line(c.inv[2], c)
	ok("one without a model is shown by its picture", g.stage.page.state.big.get("item") == null and turning(g.stage.page) == null)
	ok("and told with its set", "0/5" in said and "+8% health" in said)
	ok("a blade is told with who can hold it", T.t("inv.users", {who = "Brawler, Guardian"}) in load("res://ui/real/packs.gd").line(c.inv[1], c))
	await shot("picture")
	var R: RefCounted = await set_mist()
	# (Monsters that come would shut the pack, as they should.)
	R.gobs.clear()
	R.mist.gear.append(I.new_item(1.0, "goblin_shield"))
	await caught_up()
	g._asked("bar", {k = "pack"})
	await rest(0.3)
	g._asked("tab", {k = "found"})
	await rest(0.3)
	await turns("the pack", g.stage.over, R.mist.gear.size() - 1)
	g._show_over()


func cell(page: Control, i: int) -> Vector2:
	var all := page.find_child("Bag", true, false).find_children("*", "BaseButton", true, false)
	return (all[i] as Control).get_global_rect().get_center()


func turning(page: Control) -> Control:
	for x in page.find_children("*", "Control", true, false):
		if x.get_script() == load("res://ui/look/turning.gd"):
			return x
	return null


# After a second in which nothing was drawn (a busy computer) a party in the Mist catches up with the clock, and taps
# wait until it has.
func caught_up() -> void:
	await rest()
	await until(func() -> bool: return not Trip.catching_up() and g._wait == null)


# Its picture as it is drawn now.
func seen(it: Control) -> Image:
	it.view.turn(0)
	RenderingServer.render_loop_enabled = true
	for n in 3:
		await RenderingServer.frame_post_draw
	RenderingServer.render_loop_enabled = false
	return it.view.texture.get_image()


func turns(where: String, page: Control, i: int) -> void:
	await press_at(cell(page, i))
	await rest(0.3)
	var it := turning(page)
	ok("%s: the piece picked stands there, large" % where, it != null)
	if not it:
		return
	await shot("large")
	var before: Image = await seen(it)
	var solid := 0
	for x in range(0, before.get_width(), 4):
		for y in range(0, before.get_height(), 4):
			solid += int(before.get_pixel(x, y).a > 0.5)
	ok("%s: it is drawn, and fills its place (%d%%)" % [where, solid * 1600.0 / before.get_width() / before.get_height()], solid * 16.0 / before.get_width() / before.get_height() > 0.15)
	var from := it.get_global_rect().get_center()
	var yaw: float = it.kept.yaw
	await caught_up()
	touch(from, true)
	for n in 10:
		slide(from + Vector2(8 * (n + 1), 0), Vector2(8, 0))
		await rest(0.05)
	touch(from + Vector2(80, 0), false)
	ok("%s: a finger turns it (%.2f)" % [where, it.kept.yaw - yaw], is_instance_valid(it) and absf(it.kept.yaw - yaw - 0.96) < 0.1)
	await shot("turned")
	ok("%s: and it is seen turned" % where, (await seen(it)).get_data() != before.get_data())
	yaw = it.kept.yaw
	g.draw()
	g._show_over()
	await rest(0.2)
	it = turning(page)
	ok("%s: it stays so when the page is drawn anew" % where, it != null and it.kept.yaw == yaw)
	var back := page.find_children("*", "BaseButton", true, false).filter(func(b: BaseButton) -> bool: return b.text == "✕" and b.theme_type_variation != "StopButton")
	await press_at((back[0] as Control).get_global_rect().get_center())
	await rest(0.3)
	ok("%s: put away, the next is seen from its front" % where, load("res://ui/look/turning.gd").kept.yaw == 0.0)
	ok("%s: ✕ puts it away, and the page stays" % where, is_instance_valid(page) and page.is_inside_tree() and turning(page) == null and not page.state.get("big"))


# The goblin town grows with the party's stars, and the portal's page says so on its own level alone.
func tougher() -> void:
	var page := str(load("res://ui/real/map.gd").portal())
	ok("the portal's page says the goblins grow", load("res://ui/real/tell.gd").t("portal.tougher") in page)
	var had: Array = S().champs.map(func(c: Dictionary) -> float: return c.star)
	var was := []
	for stars: float in [1.0, 2.0, 3.0]:
		await fresh()
		for c: Dictionary in S().champs:
			c.star = stars
		g.Taps.act(g, "enter")
		await rest(0.5)
		var one: RefCounted = g.F.R.gobs.filter(func(o: RefCounted) -> bool: return o.k == "goblin")[0]
		was.append([one.max, one.atk])
	print("  a goblin's health and blow by stars: ", was)
	ok("goblins are stronger at two stars, and again at three (%d champions, stars %s before)" % [had.size(), had], was[1][0] > was[0][0] and was[1][1] > was[0][1] and was[2][0] > was[1][0] and was[2][1] > was[1][1])


# The Granary Troll, a smaller boss: each of his three moves comes to the picture as the rules have it, and his card has
# no crown (that is the warchief's).
func troll() -> void:
	g.Taps.act(g, "enter")
	await rest(0.5)
	var R: RefCounted = g.F.R
	var him: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return o.mini)[0]
	var lead: RefCounted = R.lead
	for o: RefCounted in R.gobs:
		if o != him:
			o.dead = true
	him.x = lead.x + 60
	him.y = lead.y - 90
	him.spawnAt = 0.0
	him.aggro = true
	R.fog.vis.fill(1)
	var moves := {}
	for i in 900:
		for m: RefCounted in R.units:
			m.hp = m.max
		him.hp = him.max * (0.4 if moves.has("sack") else 1.0)  # (he charges only once below half)
		await process_frame
		if moves and i % 60 == 0 and not (him.windup or him.charge or him.aim or him.daze > 0):
			# (Close by he only slams: the other two are for whoever stands further off.)
			him.x = R.lead.x
			him.y = R.lead.y - 150
			him.next.any = 0.0
		var act: String = him.act if him.windup or him.charge or him.aim else ""
		var seen: Dictionary = g.fights.mirror.of(him)
		if act and not moves.has(act) and seen.act == act:
			moves[act] = seen.mini and is_same(seen.charge, him.charge) and seen.heads == him.heads
			await rest(0.15)
			await shot("troll " + act)
		if moves.size() == 3:
			break
	ok("the troll's slam, sack and charge are drawn as the rules have them %s" % moves, moves.size() == 3 and not moves.values().has(false))
	var Hud: GDScript = load("res://ui/real/hud.gd")
	var chief: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return o.boss and not o.mini)[0]
	ok("his card has no crown, the warchief's has one (%s; %s)" % [Hud.foe(him).title, Hud.foe(chief).title], not "👑" in Hud.foe(him).title and Hud.foe(chief).title.ends_with("👑"))


# Android's back button shuts a list that is open, and only then the page it is on.
func back() -> void:
	for k: String in ["settings", "journal", "map"]:
		if k == "map":
			g.over = ""
			g.Ui.town = "map"
			g.draw()
		else:
			g.over = k
			g._show_over()
		await rest(0.3)
		for i in 9:
			var at: Control = g.stage.over if g.stage.over else g.stage.page
			if boxes(at) or k != "journal":
				break
			g.Taps.Journal.tab = g.Taps.Journal.TABS[i][0] if g.Taps.Journal.TABS[i] is Array else g.Taps.Journal.TABS[i]
			g._show_over()
			await rest(0.3)
		var was: Array = [g.stage.shown[0], g.stage.shown_over[0], g.Ui.town]
		var b: Button = boxes(g.stage.over if g.stage.over else g.stage.page)[0]
		b.show_list()
		await rest(0.6)
		var there: bool = g.Pick.is_open()
		root.propagate_notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		await rest(0.6)
		ok("%s: back shuts the list only" % k, there and not g.Pick.is_open() and was == [g.stage.shown[0], g.stage.shown_over[0], g.Ui.town])
		root.propagate_notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		await rest(0.6)
		ok("and then the page", was != [g.stage.shown[0], g.stage.shown_over[0], g.Ui.town])


# The portal's page tells the elements of the champions who have one, and trips over nobody who has none.
func portal() -> void:
	var map: GDScript = load("res://ui/real/map.gd")
	var ear: Logger = load("res://ui/start/start.gd").Ear.new()
	OS.add_logger(ear)
	S()["seen"] = {"1": 1.0}
	for c: Dictionary in S().champs:
		c.erase("el")
	var none := str(map.portal())
	S().champs[0].el = map.D.ELS.keys()[0]
	S().champs[1].el = ""
	var one := str(map.portal())
	OS.remove_logger(ear)
	var words: String = map.t("portal.mages", {list = "|"}).get_slice("|", 0)
	ok("the portal's page gives no error, with elements and without (%s)" % [ear.heard], ear.heard.is_empty())
	ok("and tells of the mages only when there are any", words not in none and words in one)


# What the result page promises is in the save already: the game may be closed there.
func promised() -> void:
	var words: String = load("res://rules/battle/raidresults.gd").Text.t("raid.found", {items = "|"}).get_slice("|", 0)
	var seen := 0
	var kept := 0
	for i in 12:
		await fresh()
		load("res://rules/core/dice.gd").seed_with("promised %d" % i)
		g.Taps.act(g, "enter")
		await rest(0.1)
		var R: RefCounted = g.F.R
		load("res://rules/battle/raidresults.gd").raid_finish(true)
		if words not in str(R.result):
			continue
		seen += 1
		var kept_town: Dictionary = g.St.unpack(load("res://rules/town/device.gd").read(g.St.TOWN))
		kept += int(kept_town.res == S().res and str(kept_town.get("stash")) == str(S().get("stash")))
	ok("what the result page promises is saved before it is shown (%d of %d)" % [kept, seen], seen > 0 and kept == seen)


# The goblin warchief: his wide sweep, his horn and those it calls, and his rage come to the picture and to the count.
func warchief() -> void:
	g.Taps.act(g, "enter")
	await rest(0.5)
	var R: RefCounted = g.F.R
	var him: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return o.boss and not o.mini)[0]
	for o: RefCounted in R.gobs:
		if o != him:
			o.dead = true
	him.x = R.lead.x + 20
	him.y = R.lead.y - 40
	him.spawnAt = 0.0
	him.aggro = true
	R.fog.vis.fill(1)
	var seen := {}
	var wrong := []
	var before: int = R.gobs.size()
	for i in 1500:
		for m: RefCounted in R.units:
			m.hp = m.max
			m.atk = 0.0
		if seen.has("horn") and not seen.has("called") and not him.cast and R.gobs.size() == before:
			him.horns = 0  # (a tank nobody steers may break the horn off: he lifts it again)
		him.hp = him.max * (1.0 if not seen.has("sweep") else 0.6 if not seen.has("called") else 0.2)
		await process_frame
		g.fights.mirror.fresh()
		var it: Dictionary = g.fights.mirror.of(him)
		if it.rage != him.rage or (it.tgt != null) != (him.tgt != null) or (him.tgt and not is_same(it.tgt, g.fights.mirror.of(him.tgt))):
			wrong.append(i)
		var does := ""
		if him.cast:
			does = "horn"
		elif him.windup and him.windup.get("half") != null:
			does = "sweep"
		elif him.rage:
			does = "rage"
		elif R.gobs.size() > before:
			does = "called"
		if does and not seen.has(does):
			seen[does] = true
			await rest(0.4)
			await shot("warchief " + does)
		if seen.size() == 4:
			break
	ok("the warchief sweeps, blows his horn, is answered and rages %s" % [seen.keys()], seen.size() == 4)
	ok("he is drawn as the rules have him %s" % [wrong.slice(0, 3)], wrong.is_empty())
	ok("the count has those he called (%d now, %d before)" % [R.gobs.size(), before], R.gobs.size() > before and ("/%d" % R.gobs.size()) in words_of(g.stage.page).replace(" ", ""))


# How the party walks and whom they strike first, chosen on its page (each tap once did nothing).
func plans() -> void:
	g.Ui.tab = "party"
	g.draw()
	await rest(0.3)
	var plan := func() -> Dictionary: return g.Acts.Tactics.party_plan(S())
	for of: Array in [["formation", g.Acts.Tactics.FORMATIONS], ["priority", g.Acts.Tactics.PRIORITIES]]:
		for id: String in of[1]:
			await press(T.t("lobby.tactic." + id))
			ok("%s: “%s” is chosen by a tap" % [of[0], T.t("lobby.tactic." + id)], plan.call()[of[0]] == id)


# The phone's back button on the page of the looks, while the main character is made: that page is there again.
func making() -> void:
	g.hero = true
	g.Start.new_hero()
	g.draw()
	await rest(0.3)
	g.Taps.creator(g, "appearance", {})
	await rest(0.3)
	ok("the looks lie over the making of a champion", g.stage.shown_over[0] == "looks")
	root.propagate_notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	await rest(0.5)
	ok("back leads to the making again, and it is on the screen", g.stage.shown_over[0] == "creator" and g.stage.over.is_inside_tree())
	await shot("the making again")
