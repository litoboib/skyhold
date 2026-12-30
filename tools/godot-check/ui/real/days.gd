# Days of play by somebody who tries everything: taps whatever can be tapped, walks, fights, lets the hours go by, and has
# the game put away, killed and opened again at any moment. It stops at nothing but tells: an error, a page with no way on, a
# town that is not the one that was put away, a dead champion who is back, a party that cannot walk.
# fit=1: each page it comes to is also looked at as demo/fit.gd does (cut words, small or covered buttons).
#   -- size=844x390 seed=1 [seconds=50] [days=5] [from=<file.json>: an old town, as olddays.js writes them] [fit=1] [text=1: the largest] [fights=1: mostly in the goblin town, with whoever heals] [road=1: mostly out on the goblin road] [log=1]
# Buttons that never changed anything are named at the end. (Dungeon level 1 only: the owner's rule.)
extends "audit.gd"

const Road := preload("res://rules/battle/road.gd")
const Fray := preload("res://scenes/battle/fray.gd")
const Prefs2 := preload("res://ui/real/prefs.gd")
const DAY := 24.0

var dice := RandomNumberGenerator.new()
var trail: Array[String] = []
var ear := Ear.new()
var graves := {}
var idle := {}  # by button: how often a tap changed nothing, and how often it did
var last_at := Vector2.INF
var last_t := 0
var went := 0.0  # hours
var counts := {}
var fit: GDScript = load("/home/user/skyhold/tools/godot-check/ui/demo/fit.gd")
var housed := {}
var looked := {}  # by page and what it says
var unfit := {}


class Ear:
	extends Logger
	var heard: Array[String] = []

	func _log_error(_f: String, file: String, line: int, code: String, why: String, _e: bool, type: int, traces: Array[ScriptBacktrace]) -> void:
		if type != ERROR_TYPE_WARNING:
			heard.append("%s (%s:%d) %s" % [why if why else code, file.get_file(), line, traces[0].format().left(400) if traces else ""])


func play() -> void:
	OS.add_logger(ear)
	dice.seed = int(asked.get("seed", "1")) * 7919
	seed(int(asked.get("seed", "1")))
	Road.on = dice.randf() < 0.7 or asked.has("road")
	if asked.has("from"):
		await old_town(asked.from)
	elif dice.randf() < 0.6 or asked.has("road"):
		await fresh()
	var to := Time.get_ticks_msec() + int(asked.get("seconds", "50")) * 1000
	if asked.has("text"):
		Prefs2.put("ts", Prefs2.SIZES.max())
		g.stage.set_text_size(Prefs2.text_size())
	while Time.get_ticks_msec() < to and went < float(asked.get("days", "5")) * DAY:
		await one()
		told()
		if asked.has("fit"):
			await fits()
	if asked.has("fit"):
		var names := {}
		for k: String in looked:
			names[k.rstrip("0123456789")] = true
		print("LOOKED at ", ", ".join(names.keys()))
	for k: String in unfit:
		print("UNFIT  ", k, "  (", unfit[k], ")")
	print("      %.1f days, %s; alive %d, dead %d" % [went / DAY, counts, g.St.all_c().size(), graves.size()])
	for k: String in idle:
		if idle[k][1] == 0:
			print("NOTHING  %s: %d taps changed nothing" % [k, idle[k][0]])
	OS.remove_logger(ear)
	ok("days of play (seed %s)" % asked.get("seed", "1"), bad == 0)


## An old town, made ready by today's game.
func old_town(file: String) -> void:
	var s: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(file))
	s.v = float(g.St.SAVE_V)
	g.St.set_s(s)
	now = s.get("hapT", now) + 60000.0
	from = Time.get_ticks_msec()
	g.St.save()
	await reopen()
	g.Ui.view = "game"
	g.draw()
	await rest(0.2)


func said_so(what: String, how: String) -> void:
	counts[what] = counts.get(what, 0) + 1
	trail.append("%s [%s/%s %s]" % [how, g.stage.shown[0], g.stage.shown_over[0], "battle" if g.fights.on() else g.Ui.tab])
	if asked.has("log"):
		print("        ", trail[-1])


## Whatever is wrong now, with what led there.
func told() -> void:
	var before := bad
	for e in ear.heard:
		ok("no error: " + e, false)
	ear.heard.clear()
	sane()
	for f: Dictionary in S().get("fallen", []):
		graves[f.n] = true
	for c: Dictionary in g.St.all_c():
		if graves.has(c.name):
			ok("%s is dead, and is back" % c.name, false)
	if bad > before:
		print("        after:\n          " + "\n          ".join(trail.slice(-9)))
	if bad > 12:
		quit(1)


func one() -> void:
	if g.Ui.sel != 1:
		g.Ui.sel = 1
		g.draw()
	var r := dice.randf()
	if asked.has("road") and g.stage.shown[0] in ["street", "town"] and not g.stage.shown_over[0] and dice.randf() < 0.5:
		# (Some of them are about to go to jail for the tax: that may come while the game is closed on the way.)
		for c: Dictionary in S().champs:
			if dice.randf() < 0.4 and not c.get("jail") and c.get("life"):
				c.life.coin = 0.0
				c.tax = {at = Device.clock.call(), asked = Device.clock.call(), hours = float(dice.randi_range(1, 60)) + 940}
		Road.road_set_out()
		said_so("set out", "they set out on the road (%s)" % g.fights.on())
		await rest()
		return
	if asked.has("fights") and not g.fights.on() and not g.stage.shown_over[0] and g.stage.shown[0] in ["street", "town"] and g.fights.Raid.can_fight(1.0):
		# (Whoever heals, and two of the others: now an archer, now a mage, now an assassin.)
		var all: Array = (S().champs + S().bench).filter(func(c: Dictionary) -> bool: return not c.get("jail"))
		var heals: Array = all.filter(func(c: Dictionary) -> bool: return c.role == "healer").slice(0, 1)
		var rest_of: Array = all.filter(func(c: Dictionary) -> bool: return not c in heals)
		while rest_of.size() > 3 - heals.size():
			rest_of.remove_at(dice.randi() % rest_of.size())
		var jailed: Array = (S().champs + S().bench).filter(func(c: Dictionary) -> bool: return c.get("jail") != null)
		var go: Array = rest_of + heals
		S().bench = all.filter(func(c: Dictionary) -> bool: return not c in go) + jailed
		S().champs = go
		g.fights.Raid.fight(1.0)
		said_so("into the goblin town", "into the goblin town with %s" % [S().champs.map(func(c: Dictionary) -> String: return c.cls if c.get("cls") else c.role)])
		await rest(0.3)
		return
	if asked.has("road") and g.fights.on() and dice.randf() < 0.05:
		await leave_it("put away" if dice.randf() < 0.7 else "killed")
		return
	if r < 0.03:
		await leave_it("put away")
		return
	if r < 0.05:
		await leave_it("killed")
		return
	if r < 0.08:
		said_so("back", "the phone's back button")
		# (On the start screen it leaves the game, and with it this check.)
		if g.stage.shown[0] == "lobby" and not g.stage.shown_over[0]:
			return
		root.propagate_notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		await rest()
		ok("after back, what lies over the page (%s) is on the screen" % g.stage.shown_over[0], g.stage.over == null or g.stage.over.is_inside_tree())
		return
	if g.fights.on():
		await in_battle()
		return
	if r < 0.16 and not g.stage.shown_over[0] and g.stage.shown[0] != "lobby":
		var n := dice.randi_range(1, 5)
		said_so("hours", "%d hours go by" % n)
		went += n
		await hours(n)
		return
	if r < 0.24 and g.stage.shown[0] == "street":
		var a := Vector2.from_angle(dice.randf() * TAU) * 40
		said_so("walk", "walks in the streets")
		touch(Vector2(130, 260), true)
		slide(Vector2(130, 260) + a, a)
		await game(dice.randf_range(0.3, 2.0))
		touch(Vector2(130, 260) + a, false)
		await rest()
		return
	await tap_any()


func fits() -> void:
	var called := "%s/%s %s" % [g.stage.shown[0], g.stage.shown_over[0], g.Ui.tab]
	var key := called + str(buttons().size())
	if looked.get(key, 0) >= 3 or g.stage.shown[0] == "battle" and not g.stage.shown_over[0] and looked.get(key, 0) >= 1:
		return
	# (An open list lies over the page on purpose.)
	if not g.stage.find_children("*", "Control", true, false).filter(func(c: Control) -> bool: return c.top_level and c.is_visible_in_tree()).is_empty():
		return
	looked[key] = looked.get(key, 0) + 1
	for w: String in await fit.look(g.stage, g.stage):
		if not unfit.has(w):
			unfit[w] = called


func look_now() -> int:
	return hash([str(g.stage.shown), str(g.stage.shown_over), str(S()), str(Prefs2.SET), words_of(g.stage.page), words_of(g.stage.over) if g.stage.over else "", scrolled()])


func scrolled() -> Array:
	return g.stage.find_children("*", "ScrollContainer", true, false).map(func(c: ScrollContainer) -> Array: return [c.scroll_vertical, c.scroll_horizontal])


func tap_any() -> void:
	await rest()  # (a page drawn anew is scrolled back in the next picture)
	var all: Array = buttons().filter(func(b: BaseButton) -> bool: return not b.disabled)
	# (Out of the game: that is the phone's own business.)
	if all.is_empty():
		said_so("no button", "nothing to tap")
		if g.stage.shown[0] == "fallen" and not g.stage.shown_over[0]:
			# (Nobody is left: the days fly by until the portal has brought someone.)
			for i in 60:
				if g.stage.shown[0] == "fallen":
					await rest(1.0)
			ok("nobody was left, and somebody comes", g.stage.shown[0] != "fallen" and not g.St.all_c().is_empty())
			return
		if not g.stage.shown[0] in ["street", "battle"]:
			await rest(1.0)
			var R: RefCounted = g.F.R
			ok("a page with nothing to tap: %s / %s%s" % [g.stage.shown[0], g.stage.shown_over[0], " (%s, over %s, won %s, speed %s, %.1f s, brief “%s”, hands %s, alive %s, foes %d)" % [R.mode, R.over, R.won, R.speed, R.t, R.brief, g.stage.page.get("hands") != null, R.units.map(func(u: RefCounted) -> bool: return not u.dead), R.gobs.filter(func(o: RefCounted) -> bool: return not o.dead).size()] if R else ""], not buttons().is_empty() or g.stage.shown_over[0] != "")
		await press_there(g.stage.page.size - Vector2(300, 50))
		return
	var b: BaseButton = all[dice.randi_range(0, all.size() - 1)]
	# (The rail and the bar are always there: something of the page itself, mostly.)
	for i in 2:
		if seen_often(b):
			b = all[dice.randi_range(0, all.size() - 1)]
	var says := (words_of(b) if words_of(b) else b.tooltip_text if b.tooltip_text else str(b.accessibility_name)).replace("\n", " ").left(40)
	var key := "%s/%s “%s”" % [g.stage.shown[0], g.stage.shown_over[0], says]
	var p: Node = b.get_parent()
	while p is Control:
		if p is ScrollContainer:
			p.ensure_control_visible(b)
			await rest()
			if not is_instance_valid(b):
				return
		p = p.get_parent()
	var at := b.get_global_rect().get_center()
	if not Rect2(Vector2.ZERO, g.stage.size).has_point(at):
		if g.stage.shown[0] == "town":  # (a pin past the edge: the map is dragged about)
			return
		var held := []
		p = b.get_parent()
		while p is Control:
			if p is ScrollContainer:
				held.append([p.get_global_rect(), p.scroll_vertical, p.get_v_scroll_bar().max_value, p.vertical_scroll_mode])
			p = p.get_parent()
		ok("a button off the screen: %s at %s, in %s" % [key, at, held], false)
		return
	said_so("tap", "taps “%s”" % says)
	var was := look_now()
	await press_there(at)
	await rest()
	if not idle.has(key):
		idle[key] = [0, 0]
	idle[key][int(look_now() != was)] += 1


func seen_often(b: BaseButton) -> bool:
	var k := words_of(b)
	return counts.get("_" + k, 0) > 6 if k else true


func press_there(at: Vector2) -> void:
	# (Two quick taps on one spot are a double tap, which never pays.)
	var wait := 550 - (Time.get_ticks_msec() - last_t)
	if wait > 0 and at.distance_to(last_at) < 60:
		await rest(wait / 1000.0)
	last_at = at
	touch(at, true)
	await process_frame
	touch(at, false)
	last_t = Time.get_ticks_msec()
	await rest()


# A battle: led about, skills used, pages opened; now and then its foes are weak, or strong, so that it ends.
func in_battle() -> void:
	var R: RefCounted = g.F.R
	if g.stage.shown_over[0] or R == null or R.over or g.stage.page.get("hands") == null or not g.stage.page.hands.is_visible_in_tree():
		await tap_any()
		return
	var r := dice.randf()
	if r < 0.12:
		await tap_any()
		return
	if r < 0.17:
		var weak := dice.randf() < 0.75
		said_so("fate", "the foes grow %s" % ("weak" if weak else "strong"))
		for o: RefCounted in R.gobs:
			o.hp = minf(o.hp, 3.0) if weak else o.hp
			o.atk *= 1.0 if weak else 8.0
		return
	if r < 0.32:
		# A tap on a monster, or on the ground: everyone on that one, or go there.
		var spots: Array = R.gobs.filter(func(o: RefCounted) -> bool: return not o.dead).map(func(o: RefCounted) -> Vector2: return on_screen(o))
		spots = spots.filter(func(p: Vector2) -> bool: return Rect2(Vector2(90, 70), g.stage.size - Vector2(330, 140)).has_point(p))
		var there := dice.randf() < 0.75 and not spots.is_empty()
		said_so("taps a monster" if there else "taps the ground", "taps %s" % ("a monster" if there else "the ground"))
		await press_at(spots[dice.randi() % spots.size()] if there else Vector2(dice.randf_range(100, g.stage.size.x - 240), dice.randf_range(80, g.stage.size.y - 70)))
		await game(dice.randf_range(0.5, 5.0))
		in_houses(R)
		return
	var home := thumb()
	var by := Vector2.from_angle(dice.randf() * TAU) * 42
	var foe: Variant = null
	var u: RefCounted = g.Hud.played()
	if u:
		for o: RefCounted in R.gobs:
			if not o.dead and (foe == null or dist(o, u) < dist(foe, u)):
				foe = o
	if foe and dice.randf() < 0.75:
		var way: Variant = Walk.d_path(u, foe.x, foe.y) if R.walled else null
		var next: Variant = way[mini(1, way.size() - 1)] if way else foe
		by = Vector2(next.x - u.x, next.y - u.y).normalized() * 42
	said_so("fight", "fights on (%s, %.0f s)" % [R.mode, R.t])
	touch(home, true, 1)
	slide(home + by, by, 1)
	var w: Control = g.stage.page.get("wheel")
	if w and w.visible:
		touch(w.big.get_global_rect().get_center(), true, 2)
		for c: Control in w.skills:
			if c.o.has("id") and not c.o.off and dice.randf() < 0.5:
				touch(c.get_global_rect().get_center(), true, 3)
				await process_frame
				touch(c.get_global_rect().get_center(), false, 3)
	await game(dice.randf_range(0.5, 4.0))
	if w and is_instance_valid(w):
		touch(w.big.get_global_rect().get_center(), false, 2)
	touch(home + by, false, 1)
	await process_frame
	in_houses(R)


func on_screen(o: RefCounted) -> Vector2:
	var cam: Camera3D = g.fights.view.camera
	var at := Vector3(o.x * Fray.S, 0.6, o.y * Fray.S)
	return cam.unproject_position(at) if not cam.is_position_behind(at) else Vector2(-1, -1)


# Nobody stands inside a house, seen twice in the same place.
func in_houses(R: RefCounted) -> void:
	if R != g.F.R or not R.walled:
		return
	var now_in := {}
	for o: RefCounted in R.units + R.gobs:
		if not o.dead and not Walk.d_walk(o.x, o.y, true):
			var at := Vector2(o.x, o.y).round()
			now_in[o] = at
			ok("%s stands in a house at %s (%s)" % [o.name if o.name else "a goblin", at, R.mode], housed.get(o) != at)
	housed = now_in


# The game is put away (it is told, and saves) or killed (it is not), and opened again.
func leave_it(how: String) -> void:
	var was: String = "%s/%s" % [g.stage.shown[0], g.stage.shown_over[0]]
	said_so(how, "the game is %s on %s" % [how, was])
	var running: bool = g.fights.on() and not g.F.R.over
	var before := {}
	for c: Dictionary in g.St.all_c():
		before[c.name] = true
	if how == "put away":
		now = Device.clock.call()
		frozen = true
		g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	var kept := JSON.stringify([S().plots, S().res, S().get("manaCrystals"), S().get("fallen", []).size()])
	# (Half the time it stays closed for a while: up to two days and nights of the town, 2.5 minutes an hour.)
	var closed := dice.randi_range(1, 48) if dice.randf() < 0.5 else 0
	var walking: bool = running and g.F.R.road != null
	# (Who has fallen on the way is buried as the game opens again.)
	var fell: Array = g.F.R.units.filter(func(u: RefCounted) -> bool: return u.dead).map(func(u: RefCounted) -> String: return u.name) if walking else []
	if asked.has("log") and walking:
		print("          on the road: ", g.F.R.units.map(func(u: RefCounted) -> String: return "%s %d%s" % [u.name, u.hp, " fell" if u.dead else ""]))
	var dead_then: Array = S().get("fallen", []).map(func(f: Dictionary) -> String: return f.n)
	if closed:
		said_so("closed on the road" if walking else "closed a while", "it stays closed for %d hours" % closed)
		now += closed * 150000.0
		went += closed
	await reopen()
	if walking and how == "put away":
		for n: String in before.keys().filter(func(x: String) -> bool: return not fell.has(x)):
			ok("%s, alive on the road as the game was closed for %d hours, still lives" % [n, closed], dead_then.has(n) or g.St.all_c().any(func(c: Dictionary) -> bool: return c.name == n))
	if how == "put away":
		if not running and not closed:
			ok("the town is as it was put away on " + was, JSON.stringify([S().plots, S().res, S().get("manaCrystals"), S().get("fallen", []).size()]) == kept)
		from = Time.get_ticks_msec()
		frozen = false
	for c: Dictionary in g.St.all_c():
		if how == "put away" and not before.has(c.name):
			ok("%s was not there before the game was put away" % c.name, false)
	await rest(0.1)
	if g.fights.on():
		ok("the battle goes on (%s, speed %s)" % [g.F.R.mode, g.F.R.speed], g.F.R.speed > 0 or g.F.R.over or g.F.R.brief != "")
	if g.stage.shown[0] == "lobby":
		g.Ui.view = "game"
		g.draw()
		await rest()
