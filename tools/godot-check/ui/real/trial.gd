# A trial build as the phone starts it (ui/start/start.tscn, which begins the game itself): its error counter, its page and
# its speed test are tapped by a finger in the middle of a battle, where the game's own touches would take the finger.
#   -- size=844x390 [dots=2: a phone with so many dots to a point; the size is in dots]
#   [only=errors | speed: a large screen is slow to draw here, so each part by itself]
extends "audit.gd"


func play() -> void:
	await fresh()
	g.St.save()
	g.queue_free()
	for i in 3:
		await process_frame
	# (Slow to draw here, and a tap does not ask for it.)
	RenderingServer.render_loop_enabled = asked.has("shots")
	load("res://ui/screen.gd").given = float(asked.get("dots", "0"))
	var s: CanvasLayer = load("res://ui/start/start.tscn").instantiate()
	# (What an earlier run left: it would wait for a tap on "Try again".)
	for left: String in [s.NOTE, s.ERRORS]:
		if FileAccess.file_exists(left):
			DirAccess.remove_absolute(left)
	root.add_child(s)
	while not s._went:
		await process_frame
	g = s.game.get_child(0)
	await rest(0.3)
	if s._page.visible:
		print("(the page is open: ", s._text.text.right(400), ")")
		await press_at(s._go.get_global_rect().get_center())
	var speed: CanvasLayer = root.get_children().filter(func(n: Node) -> bool: return n.get_script() and n.get_script().resource_path.ends_with("start/speed.gd"))[0]
	Prefs.trial_go[1].call()
	g.Taps.act(g, "enter")
	await rest(0.6)
	var R: RefCounted = g.F.R
	ok("a battle is on, and its hands take every touch", g.fights.on() and R != null and g.stage.page.get("hands").active)
	var only: String = asked.get("only", "errors,speed")
	if "errors" in only:
		await errors(s, R)
	if "speed" in only:
		await speed_test(speed, R)
	var y: float = R.lead.y
	touch(thumb(), true, 1)
	slide(thumb() + Vector2(0, -45), Vector2(0, -45), 1)
	await game(1.0)
	touch(thumb(), false, 1)
	ok("the thumb leads them (%.0f)" % (y - R.lead.y), absf(y - R.lead.y) > 8)


func errors(s: CanvasLayer, R: RefCounted) -> void:
	push_error("made by the check, no fault")
	await rest(0.3)
	ok("the counter shows (%s)" % s._chip.text, s._chip.visible)
	await press_at(s._chip.get_global_rect().get_center())
	ok("a tap on it opens the page", s._page.visible and "made by the check" in s._text.text and "[a battle]" in s._text.text)
	await shot("errors")
	var t: float = R.t
	await rest(0.4)
	ok("the battle waits meanwhile", is_equal_approx(R.t, t))
	await press_at(s._go.get_global_rect().get_center())
	await rest(0.3)
	ok("and goes on after a tap on the way back", not s._page.visible and R.t > t)


func speed_test(speed: CanvasLayer, R: RefCounted) -> void:
	# (Whether it can be tapped, not what it measures: speed.gd here looks at that.)
	speed.times = 1
	speed.rounds = 1
	speed.settle = 1
	speed.count = 1
	ok("the speed test's button shows", speed._begin.visible)
	await press_at(speed._begin.get_global_rect().get_center())
	ok("a tap begins it", speed.running)
	while speed.running and speed.table.is_empty():
		await process_frame
	await rest(0.3)
	await shot("table")
	var t: float = R.t
	await press_at(speed._back.get_global_rect().get_center())
	await rest(0.3)
	ok("and a tap ends it", not speed.running and R.t > t)
