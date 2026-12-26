# What today's game does and the screens once did not: the clock, a party in the Mist and a town's defense at the same
# time, a thumb lifted under a page that came up, the game put away. Each of these failed before it was put right.
# -- size=844x390 [only=empty,release,ordinary,mark,order,away,faces,card,start,still,sparks,redrawn,readings,slow,notice,freeze]
extends "battles.gd"

const H := 3600000.0
const Prefs := preload("res://ui/real/prefs.gd")
var Trip: GDScript = load("res://rules/battle/trip.gd")


func play() -> void:
	for k: String in str(asked.get("only", "empty,release,ordinary,mark,order,away,faces,card,start,still,sparks,redrawn,readings,slow,notice,freeze")).split(","):
		await fresh(k == "empty")
		await call(k)


# Each begins in a town of its own.
func fresh(small := false) -> void:
	g.F.R = null
	g.St.busy = false
	g.queue_free()
	await process_frame
	Trip._run = null
	Trip._late = {}
	for f in DirAccess.get_files_at(Device.folder):
		DirAccess.remove_absolute(Device.folder + "/" + f)
	await open()
	await ready_town(3)
	if small:
		S().bench = []


func thumb() -> Vector2:
	var s: Control = g.stage.page.hands.stick
	return s.global_position + s.home_rect().get_center()


func set_mist() -> RefCounted:
	g.Taps.act(g, "mist")
	await rest(0.6)
	return g.F.R


## To the gate, with a party in the Mist or without.
func gate(mist: bool) -> RefCounted:
	if mist:
		await set_mist()
		await press("To town")
		await rest(0.3)
	S().breakQ = 1.0
	g.RaidDefense.maybe_defend()
	await rest(0.6)
	return g.F.R


# 1. A jump of the clock during a defense, with a party in the Mist.
func freeze() -> void:
	var R: RefCounted = await gate(true)
	await press(T.t("raid.defend"))
	now += H
	var behind := await walk_until(func() -> bool: return Trip.catching_up(), 30)
	var t: float = R.t
	await process_frame
	await process_frame
	ok("during a defense the clock jumps: the party in the Mist is behind, and the defense waits", behind and R.t == t)
	await walk_until(func() -> bool: return not Trip.catching_up(), 60)
	ok("they catch up while the defense is on", not Trip.catching_up() and g.F.R == R)
	t = R.t
	await game(0.5)
	ok("it goes on then, with nothing lying over it", R.t > t and g._wait == null)
	g.fights.RaidOrders.raid_select(null)
	await press_at(g.stage.page.units[1].get_global_rect().get_center())
	ok("and hears the player", R.sel == R.units[1])


# 2 and 12. Everyone is dead: the days do not fly behind the report, and do on the start screen.
func empty() -> void:
	g.Taps.act(g, "enter")
	await rest(0.3)
	var R: RefCounted = g.F.R
	for o: RefCounted in R.gobs:
		o.atk *= 40
	touch(thumb(), true, 1)
	slide(thumb() + Vector2(0, -40), Vector2(0, -40), 1)
	for i in 60:
		if R.over:
			break
		var u: RefCounted = g.Hud.played()
		for o: RefCounted in R.gobs.filter(func(x: RefCounted) -> bool: return not x.dead).slice(0, 4) if u else []:
			o.x = u.x + 12
			o.y = u.y
		await game(1.0)
	touch(thumb(), false, 1)
	await rest(0.3)
	ok("everyone falls, and the report is open", R.over and g.St.all_c().is_empty() and g.fights.on())
	var at: float = Clock.world_now()
	await rest(3)
	var went: float = (Clock.world_now() - at) / H
	ok("behind it no days fly by (%.2f hours in 3 s)" % went, went < 0.5)
	g.Ui.view = "lobby"
	at = Clock.world_now()
	await press(words_of(buttons()[-1]))
	await rest(3)
	went = (Clock.world_now() - at) / H
	ok("on the start screen they do (%.1f hours in 3 s)" % went, g.stage.shown[0] == "lobby" and went > 3)


# 3. The pack is opened, and the thumb lifted, while the party walks.
func release() -> void:
	var R: RefCounted = await set_mist()
	var home := thumb()
	touch(home, true, 1)
	slide(home + Vector2(40, 0), Vector2(40, 0), 1)
	await rest(0.4)
	ok("the thumb leads them", g.fights.Stick.dir != null)
	g._asked("bar", {k = "pack"})
	await rest(0.2)
	ok("the pack comes over it", g.stage.shown_over[0] == "inventory")
	touch(home + Vector2(40, 0), false, 1)
	await rest(0.2)
	ok("the way they were led is let go of", g.fights.Stick.dir == null)
	root.propagate_notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	await rest(0.8)
	var x: float = R.lead.x
	touch(home, true, 1)
	slide(home + Vector2(-40, 0), Vector2(-40, 0), 1)
	await rest(1.5)
	ok("the next push leads the other way (%.0f)" % (R.lead.x - x), g.fights.Stick.dir != null and g.fights.Stick.dir[0] < 0 and R.lead.x < x - 5)
	g._show_over()
	touch(home, false, 1)
	# The great button, let go of while they catch up with the clock.
	R.fire = {held = true, who = R.lead.name, a = 0.0, owed = false}
	Trip._late = {left = 0, more = 0, dt = 0.0, smooth = true}
	g._asked("attack", {held = false})
	ok("and so is the great button's, whatever else waits", not R.fire.held or g.fights.FreeShot.presser() == null)
	Trip._late = {}


# 4. Ordinary time with a party out: a little in every picture, and no tap is lost.
func ordinary() -> void:
	await set_mist()
	await press("To town")
	await rest(0.5)
	var r: RefCounted = Trip.trip()
	var most := 0.0
	var deaf := 0
	var t: float = r.t
	var began := t
	var to := Time.get_ticks_msec() + 4000
	while Time.get_ticks_msec() < to and Trip.trip():
		OS.delay_msec(12)  # (pictures as slow as a phone's)
		await process_frame
		most = maxf(most, r.t - t)
		t = r.t
		deaf += int(Trip.catching_up() or g._wait != null)
	ok("in 4 s they live %.1f s, at most %.2f s in one picture" % [t - began, most], t - began > 3 and most < 0.5)
	ok("and no picture is deaf", deaf == 0)


# 5. Before the defense starts: a steady thumb.
func mark() -> void:
	var R: RefCounted = await gate(false)
	var u: RefCounted = R.units[0]
	if R.sel != u:
		g.fights.RaidOrders.raid_select(u)
	var home := thumb()
	touch(home, true, 1)
	slide(home + Vector2(0, -40), Vector2(0, -40), 1)
	await game(2)
	var far: float = Vector2(u.order.x - u.x, u.order.y - u.y).length() if u.order else 0.0
	ok("the thumb held still, the mark takes one step (%.0f)" % far, far > 5 and far < 60)
	slide(home + Vector2(-40, 0), Vector2(-40, 40), 1)
	await game(0.3)
	var next: float = Vector2(u.order.x - u.x, u.order.y - u.y).length()
	ok("and another as it moves (%.0f)" % next, absf(next - far) > 1)
	touch(home, false, 1)


# 6. In the defense: another order while the thumb is held.
func order() -> void:
	var R: RefCounted = await gate(false)
	var u: RefCounted = R.units[0]
	g.fights.RaidOrders.raid_select(null)
	g.fights.RaidOrders.raid_select(u)
	await press(T.t("raid.defend"))
	touch(thumb(), true, 1)
	slide(thumb() + Vector2(0, 40), Vector2(0, 40), 1)
	await game(0.5)
	var first: Variant = u.order
	await game(0.5)
	ok("the held thumb sends them on and on", first and first.k == "move" and not is_same(u.order, first))
	var o: RefCounted = R.gobs.filter(func(x: RefCounted) -> bool: return not x.dead)[0]
	u.cast = null
	u.order = {k = "attack", g = o}
	await game(1)
	ok("an order to strike stands, under the same thumb", u.order == null or u.order.k == "attack")
	touch(thumb(), false, 1)


# 7 and 8. The game loses the focus, in town and during a defense with a party out.
func away() -> void:
	var file := func() -> PackedByteArray: return FileAccess.get_file_as_bytes(Device.folder + "/town.sav")
	g.St.save()
	var was: PackedByteArray = file.call()
	S().res.wood += 7.0
	g._notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	ok("the focus goes: the town is saved", was != file.call())
	var at: float = S().wt
	now += H
	ok("and the time out of sight does not count (%.2f hours)" % ((Clock.world_now() - at) / H), Clock.world_now() - at < H / 10)
	await gate(true)
	g.F.R.speed = 0.0
	g.St.save()
	was = file.call()
	S().res.wood += 7.0
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	ok("so it is in a defense, with a party in the Mist", was != file.call())


# 9. The row of faces: whoever is played already.
func faces() -> void:
	g.Taps.act(g, "enter")
	await rest(0.6)
	var R: RefCounted = g.F.R
	await press_at(g.stage.page.faces.get_child(1).get_global_rect().get_center())
	ok("a face in the row is played", R.lead == R.units[1])
	R.speed = 0.0
	R.lead.home = {x = R.lead.x, y = R.lead.y}
	await press_at(g.stage.page.faces.get_child(1).get_global_rect().get_center())
	ok("the same once more changes nothing", R.lead == R.units[1] and R.lead.home != null)


# 10. A monster tapped is struck at, and shows its card.
func card() -> void:
	var R: RefCounted = await gate(false)
	g.fights.RaidOrders.raid_select(null)
	g.fights.RaidOrders.raid_select(R.units[0])
	R.brief = ""
	R.speed = 0.0
	var u: RefCounted = R.units[0]
	var o: RefCounted = R.gobs[0]
	o.spawnAt = 0.0
	o.x = u.x
	o.y = u.y - 70
	RenderingServer.render_loop_enabled = true
	await game(1)
	RenderingServer.render_loop_enabled = false
	await press_at(g.fights.view.screen(o.x, 0.6, o.y))
	ok("a tap on a monster sends them at it", u.order and u.order.k == "attack")
	ok("and its card opens", g.fights.foe != null)


# 11. The town's hours are looked at before the party in the Mist is taken up again.
func start() -> void:
	await set_mist()
	await press("To town")
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	g.queue_free()
	await process_frame
	Trip._run = null
	Trip._late = {}
	var seen := []
	var real: Callable = Clock.real
	Clock.real = func() -> float:
		seen.append(Trip.trip() == null)
		return real.call()
	await open()
	Clock.real = real
	ok("the town's hours come first, then the party in the Mist", seen[0] and Trip.trip() != null)


# A heavy blow holds the fight still for a moment, while the picture goes on; not with moving things turned off.
func still() -> void:
	g.Taps.act(g, "enter")
	await rest(0.6)
	var R: RefCounted = g.F.R
	for moves: bool in [true, false]:
		Prefs.put("anim", moves)
		await game(0.3)
		g.Hooks.emit("fx", "freeze", 0.05)
		var t: float = R.t
		var stood := 0
		while R.t == t and stood < 60:
			await process_frame
			stood += 1
		ok("a heavy blow: the fight stands still for %d pictures (moving things %s)" % [stood - 1, "on" if moves else "off"], stood - 1 in [2, 3, 4] if moves else stood <= 1)
	# (A blow with them off: any error stops the check.)
	var u: RefCounted = g.F.R.units[0]
	g.Hooks.emit("fx", "hit", g.F.R.gobs[0], {x = u.x, y = u.y}, "#ffffff", true)
	Prefs.put("anim", true)


# Every kind of news a fight tells of gets through to its view and its sounds, with all its parts.
func sparks() -> void:
	await gate(false)
	var most := 0
	for folder: String in ["battle", "core", "town"]:
		for f in DirAccess.get_files_at("res://rules/" + folder):
			if f.ends_with(".gd"):
				for line in FileAccess.get_file_as_string("res://rules/%s/%s" % [folder, f]).split("\n"):
					if 'Hooks.emit("fx", "' in line and line.ends_with(")"):
						# (Its parts: the commas outside any brackets of its own.)
						var deep := 0
						var n := 0
						for c in line.split('Hooks.emit("fx", ')[1]:
							deep += int(c in "([{") - int(c in ")]}")
							n += int(c == "," and deep == 0)
						most = maxi(most, n)
	var takes := [g.fights._fx, g.sound._fx].map(func(c: Callable) -> int: return c.get_argument_count() - 1)
	ok("news of a fight has at most %d parts, and is heard with %s" % [most, takes], most >= 6 and takes.min() >= most)
	var fx: RefCounted = g.fights.view.fx
	var was: int = fx.parts.size()
	g.Hooks.emit("fx", "burst", g.F.R.units[0].x, g.F.R.units[0].y, "#e6ff8c", 8, 190, 0.5)
	ok("the slash's sparks fly (%d)" % (fx.parts.size() - was), fx.parts.size() == was + 8)
	# The ring of how far a healer reaches, once chosen.
	var healer: RefCounted = g.F.R.units.filter(func(o: RefCounted) -> bool: return o.beh == "healer")[0]
	g.fights.RaidOrders.raid_select(null)
	g.fights.RaidOrders.raid_select(healer)
	await game(0.1)
	var ring: Variant = g.fights.mirror.it.reach
	ok("the view is told how far who is chosen reaches (%s)" % ring, ring and ring.r > 50)


# The display is drawn anew ten times a second: a button that comes back under the finger still hears it.
func redrawn() -> void:
	var R: RefCounted = await gate(false)
	var go := find(T.t("raid.defend"))
	var at := go.get_global_rect().get_center()
	for kept: bool in [false, true]:
		touch(at, true)
		await process_frame
		g.stage.page.last.erase("brief")
		g.stage.page.put()
		await process_frame
		if kept:
			ok("the button is another now", not is_instance_valid(go) or go != find(T.t("raid.defend")))
			touch(at, false)
		else:
			# (and a finger that slides off it does no harm)
			slide(at - Vector2(200, 60), Vector2(-200, -60))
			touch(at - Vector2(200, 60), false)
			await process_frame
			ok("sliding off it starts nothing", R.brief != "")
			go = find(T.t("raid.defend"))
			await rest(0.6)
	await rest(0.1)
	ok("and the tap counts all the same", R.brief == "")


# What a debug build on a phone tells of itself (godot/PHONE_TEST.md).
func readings() -> void:
	ok("on a computer it tells nothing", not g.has_node("Readings"))
	var r: Node = g.Readings.new(g)
	g.add_child(r)
	g.St.save()
	await game(1)
	r.speed()
	ok("speed, a save, and the clock in winter and summer are told (%d lines)" % r.told.size(), ["phone: ", "clock on 15.1.", "clock on 15.7.", "save: ", "speed: "].all(func(k: String) -> bool: return r.told.any(func(l: String) -> bool: return l.begins_with(k))))
	r.queue_free()
	await rest()


# A phone that will not save says so, and the page makes room for it: nothing lies under it.
func notice() -> void:
	g._warning("write")
	await rest(0.2)
	for tab: String in ["town", "units", "store", "lobby", "journal", "battle"]:
		if tab == "battle":
			g.over = ""
			g.Ui.view = "game"
			g.Taps.act(g, "enter")
			await rest(0.6)
		elif tab == "journal":
			g.Ui.view = "game"
			g.Taps.open_journal(g)
		else:
			g.Ui.view = "lobby" if tab == "lobby" else "game"
			g.Ui.tab = tab if tab != "lobby" else "town"
			g.draw()
		await rest(0.3)
		var by: Rect2 = g.stage.notice.get_global_rect()
		var all := Rect2(Vector2.ZERO, g.stage.size).grow(1)
		var under := buttons().filter(func(b: BaseButton) -> bool: return b.get_global_rect().intersects(by)).map(words_of)
		var held := func(b: BaseButton) -> bool:
			var p: Node = b.get_parent()
			while p and not p is ScrollContainer:
				p = p.get_parent()
			return p != null
		var out := buttons().filter(func(b: BaseButton) -> bool: return not held.call(b) and not all.encloses(b.get_global_rect())).map(words_of)
		# (Over a battle it lies on the top right corner, as in today's game.)
		if tab == "battle":
			under = []
		ok("the warning on %s: whole, no button under it %s or pushed out %s" % [tab, under, out], all.encloses(by) and by.size.y > 20 and under.is_empty() and out.is_empty())
		await shot("a warning on " + tab)
	g._warning(null)
	await rest(0.2)
	ok("and gone once it saves", g.stage.notice == null and g.stage.above == 0)


# A slow phone takes long over each event: the mouse's word of a tap, which Godot adds to the finger's, is no second tap.
func slow() -> void:
	var sloth := Sloth.new()
	root.add_child(sloth)  # (heard before the game: the last one in is asked first)
	await rest(0.6)
	touch(Vector2(400, 200), true)
	touch(Vector2(400, 200), false)
	ok("one tap on a slow phone is one tap", not g.twice() and sloth.heard >= 2)
	sloth.queue_free()
	await rest(0.1)
	touch(Vector2(400, 200), true)
	touch(Vector2(400, 200), false)
	ok("two quick ones are two", g.twice())


class Sloth:
	extends Node
	var heard := 0

	func _input(e: InputEvent) -> void:
		if (e is InputEventScreenTouch or e is InputEventMouseButton) and e.pressed:
			heard += 1
			OS.delay_msec(30)
