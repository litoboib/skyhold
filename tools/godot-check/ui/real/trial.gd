# A trial build as the phone starts it (ui/start/start.tscn, which begins the game itself): its error counter, its page and
# its speed test are tapped by a finger in the middle of a battle, where the game's own touches would take the finger.
#   -- size=844x390 [dots=2: a phone with so many dots to a point; the size is in dots]
#   [only=errors | speed: a large screen is slow to draw here, so each part by itself]
extends "audit.gd"


func play() -> void:
	load("res://rules/battle/road.gd").on = false  # (in the phone's own files "enter" opens the road's page first)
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
	for tab: String in ["", "map"]:
		g.Ui.town = tab if tab else g.Ui.town
		g.draw()
		await rest(0.3)
		covered(s)
		s._chip.show()
		s._chip.text = "Errors: 24"
		await shot("town " + tab)
	g.Ui.town = "walk"
	g.draw()
	await rest(0.3)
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
	# (The Rest button shows only to a party that is hurt and out of the fight: the owner's picture, 29 December 2026.)
	# (Nobody near who could fight on: without pictures to draw, seconds of the battle go by in each rest here.)
	for o: RefCounted in R.gobs:
		if o.aggro or Vector2(o.x - R.lead.x, o.y - R.lead.y).length() < 700:
			o.hp = 0.0
			o.dead = true
	for u: RefCounted in R.units:
		u.hp = u.max * 0.4
		u.calm = 60.0
	await game(0.2)
	ok("the Rest button is there", buttons().any(func(b: BaseButton) -> bool: return words_of(b).begins_with(T.t("raid.rest").split("{")[0].strip_edges())))
	await shot("counter")
	covered(s)
	var number: String = s._chip.text
	s._chip.text = "Errors: 1200"
	await game(0.1)
	covered(s)
	s._chip.text = number
	# (Those of an earlier start: told in the town only, until they were read.)
	var had := [s._seen, s._old]
	s._seen = 0
	s._old = "1"
	s._tell()
	ok("errors of the last time do not lie over a battle", not s._chip.visible)
	s._seen = had[0]
	s._old = had[1]
	s._tell()
	await press_at(s._chip.get_global_rect().get_center())
	ok("a tap on it opens the page", s._page.visible and "made by the check" in s._text.text and "[a battle]" in s._text.text)
	await shot("errors")
	var t: float = R.t
	await rest(0.4)
	ok("the battle waits meanwhile", is_equal_approx(R.t, t))
	await press_at(s._go.get_global_rect().get_center())
	await rest(0.3)
	ok("and goes on after a tap on the way back", not s._page.visible and R.t > t)
	await fingers(s, R)
	g._asked("map", {open = true})
	await rest(0.3)
	ok("the map is open", g.fights.map_open)
	await fingers(s, R, true)
	g._asked("phone_back", {})
	await rest(0.3)


# Fingers that lie on the battle when the page opens, and are lifted while it is there.
func fingers(s: CanvasLayer, R: RefCounted, map := false) -> void:
	var w: Control = g.stage.page.wheel
	var held := [thumb(), w.big.get_global_rect().get_center(), w.skills[0].get_global_rect().get_center()]
	for i in 3:
		touch(held[i], true, i + 1)
	slide(held[0] + Vector2(0, 45), Vector2(0, 45), 1)
	await game(0.3)
	# (The map lies over the stick, and takes the finger to be dragged by it.)
	var walked: bool = g.stage.page.sheet.fingers.size() > 0 if map else g.fights.Stick.dir != null
	await press_at(s._chip.get_global_rect().get_center())
	for i in 3:
		touch(held[i], false, i + 1)
	await press_at(s._go.get_global_rect().get_center())
	await game(0.3)
	var said := [walked, g.fights.Stick.dir, g._down, g.stage.page.hands.down, w.big.held, g.F.R.get("fire"), g.fights.pv]
	ok("nothing is held after it: %s" % [said], walked and (not map or g.stage.page.sheet.fingers.is_empty()) and g.fights.Stick.dir == null and g._down.is_empty() and g.stage.page.hands.down.is_empty() and not w.big.held and not (R.fire and R.fire.held) and not g.fights.pv)


# The counter lies on nothing: neither here nor in the town.
func covered(s: CanvasLayer) -> void:
	var at: Rect2 = s._chip.get_global_rect()
	var under := []
	for c: Control in g.stage.page.find_children("*", "Control", true, false):
		# (Not what is drawn on the town's map, which is dragged about.)
		if g.stage.shown[0] == "town" and g.stage.page.get("view") and g.stage.page.view.is_ancestor_of(c):
			continue
		if c.is_visible_in_tree() and (c is BaseButton or c is Label or c is RichTextLabel or c is PanelContainer) and c.get_global_rect().intersects(at):
			under.append("%s %s" % [c.name, c.get_global_rect()])
	ok("the counter lies on nothing (%s)" % [under], under.is_empty() and root.get_visible_rect().encloses(at) and at.size.y >= 40)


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
