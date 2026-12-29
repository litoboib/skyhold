# Fingers on the battle's controls, one and several at once, and what each asked for (run.js touches).
extends RefCounted

var demo: Control
var page: Control
var said: Array = []
var bad := 0
var done := 0


func run(d: Control) -> int:
	demo = d
	demo.stage.asked.connect(func(what: String, with: Dictionary) -> void: said.append([what, with]))
	await fresh()
	var big := mid(page.wheel.big)
	var skill := {}
	for c: Control in page.wheel.skills:
		skill[c.o.get("aim", "")] = c
	# A thumb on the left walks; the stick follows it and lets go.
	await down(0, Vector2(150, 250))
	await move(0, Vector2(155, 250))
	expect("a small slip is not yet the stick", [])
	await move(0, Vector2(200, 250))
	expect("the stick leads right", [["steer", {dir = Vector2.RIGHT}]])
	# Meanwhile the other thumb strikes, casts and dashes.
	await down(1, big)
	expect("the great button strikes as it goes down", [["attack", {held = true}]])
	await up(1, big)
	expect("and is let go", [["attack", {held = false}]])
	await down(1, big)
	await move(1, big + Vector2(2, 20))
	await move(1, big + Vector2(4, 45))
	await move(1, big + Vector2(4, 70))
	await up(1, big + Vector2(4, 70))
	expect("slid down, it dashes, once", [["attack", {held = true}], ["dash", {}], ["attack", {held = false}]])
	await down(1, big)
	await move(1, big + Vector2(60, 30))
	await up(1, big + Vector2(60, 30))
	expect("sideways is no dash", [["attack", {held = true}], ["attack", {held = false}]])
	# Two fingers on it: it strikes until the last is lifted.
	for off: bool in [false, true]:
		await down(1, big)
		await down(2, big + Vector2(8, 0))
		said.clear()
		if off:
			await cancel(2, big)
		else:
			await up(2, big + Vector2(8, 0))
		expect("one of two fingers %s: it goes on" % ["taken" if off else "lifted"], [])
		check("and stays lit", page.wheel.big.held)
		await up(1, big)
		expect("the last lifted: it is let go", [["attack", {held = false}]])
		check("and dark", not page.wheel.big.held)
	await move(0, Vector2(150, 190))
	expect("the first thumb still steers", [["steer", {dir = Vector2.UP}]])
	await up(0, Vector2(150, 190))
	expect("let go, they stand", [["steer", {dir = Vector2.ZERO}]])
	# Taps on the world, and a finger held still on it.
	await tap(0, Vector2(400, 200))
	expect("a tap on the world", [["tap", {at = Vector2(400, 200)}]])
	await down(0, Vector2(420, 200))
	await wait(0.6)
	await up(0, Vector2(420, 200))
	expect("held still", [["hold", {at = Vector2(420, 200)}]])
	await down(0, Vector2(500, 200))
	await move(0, Vector2(560, 200))
	await up(0, Vector2(560, 200))
	expect("a slide on the right is nothing", [])
	await down(0, Vector2(480, 180))
	await down(1, Vector2(560, 220))
	await up(1, Vector2(560, 220))
	await up(0, Vector2(480, 180))
	expect("two fingers on the world are no taps", [])
	# Skills: a tap, a turn, a spot, called off.
	if skill.has("arc"):
		var at := mid(skill.arc)
		var id: String = skill.arc.o.id
		await tap(0, at)
		expect("a tap casts", [["look", {id = id}], ["look", {id = ""}], ["cast", {id = id}]])
		await down(0, at)
		await move(0, at + Vector2(-40, 0))
		await up(0, at + Vector2(-40, 0))
		expect("slid, it is turned that way", [["look", {id = id}], ["aim", {id = id, dir = PI}], ["look", {id = ""}], ["cast", {id = id, dir = PI}]])
		await down(0, at)
		await wait(0.5)
		await up(0, at)
		expect("held and let go: only a look", [["look", {id = id}], ["look", {id = ""}]])
	else:
		print("    (no skill that turns in this sample)")
	aimed("spot")
	await settle()
	var s: Control = page.wheel.skills[1]
	var at := mid(s)
	await down(0, at)
	await move(0, at + Vector2(-84, 0))
	await up(0, at + Vector2(-84, 0))
	expect("a spot as far as it reaches", [["look", {id = s.o.id}], ["aim", {id = s.o.id, off = Vector2.LEFT}], ["look", {id = ""}], ["cast", {id = s.o.id, off = Vector2.LEFT}]])
	await down(0, at)
	await move(0, at + Vector2(-60, 0))
	await move(0, at + Vector2(-5, 0))
	await up(0, at + Vector2(-5, 0))
	expect("slid back, it is called off", [["look", {id = s.o.id}], ["aim", {id = s.o.id, off = Vector2.LEFT * (38.0 / 62.0)}], ["aim", {id = s.o.id, off = null}], ["look", {id = ""}]])
	# A skill that only shows how far it reaches (Taunt): the circle goes when the touch is taken away.
	aimed("")
	await settle()
	said.clear()
	await down(0, at)
	await cancel(0, at)
	expect("a touch taken away: its reach goes, and nothing is cast", [["look", {id = s.o.id}], ["look", {id = ""}]])
	await down(0, at)
	page.hands.let_all_go()
	expect("and so when all is let go of", [["look", {id = s.o.id}], ["look", {id = ""}]])
	await up(0, at)
	aimed("spot")
	await settle()
	said.clear()
	# Aiming with one thumb while the other strikes: the strike does not disturb it.
	await down(0, at)
	await move(0, at + Vector2(-84, 0))
	await tap(1, big)
	await up(0, at + Vector2(-84, 0))
	expect(
		"aiming goes on beside a strike",
		[["look", {id = s.o.id}], ["aim", {id = s.o.id, off = Vector2.LEFT}], ["attack", {held = true}], ["attack", {held = false}], ["look", {id = ""}], ["cast", {id = s.o.id, off = Vector2.LEFT}]]
	)
	# A plain button with the second finger, while the first walks.
	await down(0, Vector2(120, 250))
	await move(0, Vector2(120, 300))
	await tap(1, mid(page.map_button))
	await up(0, Vector2(120, 300))
	expect("a plain button beside the stick", [["steer", {dir = Vector2.DOWN}], ["map", {open = true}], ["steer", {dir = Vector2.ZERO}]])
	await tap(0, mid(page.map_button))
	expect("and alone: once", [["map", {open = true}]])
	await tap(0, mid(page.units[1]))
	expect("a small portrait", [["pick", {i = 1}]])
	# Potions.
	demo.show_sample(find_sample("battle, the potions"))
	await settle()
	said.clear()
	await tap(0, mid(page.wheel.pot))
	expect("the potion is drunk", [["drink", {k = page.wheel.pot.o.k}]])
	await tap(0, mid(page.wheel.swap))
	await settle()
	if page.wheel.pots:
		var other: Button = page.wheel.pots.find_children("*", "Button", true, false)[1]
		await tap(0, mid(other))
		expect("another potion is chosen, not drunk", [["potion", {k = page.state.wheel.potions[1].k}]])
	else:
		expect("the potions are laid out", ["(nothing)"])
	# The monster's card: a tap closes it, a slide on it is the stick's.
	demo.show_sample(find_sample("battle, a monster"))
	await settle()
	said.clear()
	var on: Vector2 = mid(page.foe)
	await tap(0, on)
	expect("a tap puts the card away", [["foe_close", {}]])
	await down(0, on)
	await move(0, on + Vector2(0, 40))
	await up(0, on + Vector2(0, 40))
	expect("a slide on it walks", [["steer", {dir = Vector2.DOWN}], ["steer", {dir = Vector2.ZERO}]])
	# A find: its answers wait a moment, then count.
	demo.show_sample(find_sample("mist, a find"))
	await settle()
	said.clear()
	await tap(0, mid(page.find.answers[0]))
	expect("too soon", [])
	await wait(0.7)
	await tap(0, mid(page.find.answers[0]))
	expect("answered", [["answer", {k = "a"}]])
	# The map: one finger drags it, two make it larger.
	demo.show_sample(find_sample("battle, the map"))
	await settle()
	said.clear()
	var before: float = page.sheet.sc
	await down(0, Vector2(300, 200))
	await down(1, Vector2(400, 200))
	await move(1, Vector2(450, 200))
	await up(1, Vector2(450, 200))
	await up(0, Vector2(300, 200))
	check("two fingers make the map larger", absf(page.sheet.sc / before - 1.5) < 0.01)
	expect("and ask for nothing", [])
	# Keys.
	await fresh()
	await key(KEY_D, true)
	await key(KEY_W, true)
	await key(KEY_D, false)
	await key(KEY_W, false)
	await key(KEY_SHIFT, true)
	await key(KEY_2, true)
	expect("keys", [["steer", {dir = Vector2.RIGHT}], ["steer", {dir = Vector2(1, -1).normalized()}], ["steer", {dir = Vector2.UP}], ["steer", {dir = Vector2.ZERO}], ["dash", {}], ["pick", {i = 1}]])
	print("Fingers: %d of %d as they should." % [done - bad, done])
	return 1 if bad else 0


func fresh() -> void:
	demo.show_sample(find_sample("battle"))
	page = demo.stage.page
	await settle()
	said.clear()


# The same battle with its second skill one that is aimed at a spot.
func aimed(how: String) -> void:
	var s: Dictionary = page.state.duplicate(true)
	s.wheel.skills[1].merge({aim = how, reach = true, off = false, wait = 0}, true)
	page.show_state(s)


func find_sample(n: String) -> int:
	for i in demo.samples.size():
		if demo.samples[i].name == n:
			return i
	return 0


func settle() -> void:
	for i in 5:
		await demo.get_tree().process_frame


# (By the clock: the game's own time runs ahead of it here.)
func wait(s: float) -> void:
	var till := Time.get_ticks_msec() + s * 1000
	while Time.get_ticks_msec() < till:
		await demo.get_tree().process_frame


static func mid(c: Control) -> Vector2:
	return c.get_global_rect().get_center()


func send(e: InputEvent) -> void:
	Input.parse_input_event(e)
	Input.flush_buffered_events()
	await demo.get_tree().process_frame


func touch(id: int, at: Vector2, on: bool) -> void:
	var e := InputEventScreenTouch.new()
	e.index = id
	e.position = at * demo.get_window().content_scale_factor
	e.pressed = on
	await send(e)


func cancel(id: int, at: Vector2) -> void:
	var e := InputEventScreenTouch.new()
	e.index = id
	e.position = at * demo.get_window().content_scale_factor
	e.canceled = true
	await send(e)


func down(id: int, at: Vector2) -> void:
	await touch(id, at, true)


func up(id: int, at: Vector2) -> void:
	await touch(id, at, false)


func tap(id: int, at: Vector2) -> void:
	await down(id, at)
	await up(id, at)


func move(id: int, at: Vector2) -> void:
	var e := InputEventScreenDrag.new()
	e.index = id
	e.position = at * demo.get_window().content_scale_factor
	await send(e)


func key(k: int, on: bool) -> void:
	var e := InputEventKey.new()
	e.keycode = k
	e.pressed = on
	await send(e)


func expect(what: String, want: Array) -> void:
	check(what, same(said, want), "    asked %s\n    not   %s" % [said, want])
	said.clear()


func check(what: String, good: bool, more := "") -> void:
	done += 1
	if not good:
		bad += 1
		print("WRONG: ", what, "\n", more)


static func same(a: Variant, b: Variant) -> bool:
	if a is Array and b is Array:
		return a.size() == b.size() and range(a.size()).all(func(i: int) -> bool: return same(a[i], b[i]))
	if a is Dictionary and b is Dictionary:
		return a.size() == b.size() and a.keys().all(func(k: Variant) -> bool: return b.has(k) and same(a[k], b[k]))
	if a is Vector2 and b is Vector2:
		return a.distance_to(b) < 0.02
	if a is float and b is float:
		return absf(a - b) < 0.01
	return typeof(a) == typeof(b) and a == b
