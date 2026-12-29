# What lies over a battle (js/raidscreen.js): the champion you play large at the top left with their bars,
# the others small below; how the fight stands and the news along the top; the stick on the left, the
# skills on the right, and a row of buttons along the bottom. Given anew as often as the rules change
# (ten times a second is plenty): only what is different is drawn again. (So hand over a new dictionary each time, not the last one changed.)
# state: {
#   units: [ as battle/unit.gd ], main: which is large, switch: whether their small portraits stand under the thumb,
#   top: [ { t, kind: "b" or "mute", col } ], night, news, job: { title, hint, done }, lesson,
#   map_on: whether there is a map, map: as battle/map.gd while it is open,
#   foe: as battle/foe.gd, wheel: as battle/wheel.gd (none: nobody is played),
#   bar: [ { k, t, on, off, look: "go" "stop", right, name } ], speeds: the speed now (a town's defense only),
#   brief: { text, hint, button } before a defense, find: as battle/find.gd, again: a find was put aside,
#   near: { icon, verb, name, talk } what stands close by, ways: [ { k, t, look } ] on the goblin road }
# Asks what touch/fingers.gd, wheel.gd, find.gd and map.gd ask, and: "pick" { i } (a champion was tapped), "bar" { k },
#   "speed" { x }, "map" { open }, "near", "foe_close", "brief", "again",
#   "way" { k }.
extends "res://ui/page.gd"

const Fingers := preload("res://ui/touch/fingers.gd")
const Wheel := preload("res://ui/battle/wheel.gd")
const Unit := preload("res://ui/battle/unit.gd")
const Find := preload("res://ui/battle/find.gd")
const Foe := preload("res://ui/battle/foe.gd")
const Sheet := preload("res://ui/battle/map.gd")
const Round := preload("res://ui/look/round.gd")

var hands: Fingers
var wheel: Wheel
var units: Array[Unit] = []
var top: PanelContainer
var top_line: HFlowContainer
var top_wide := 0.0
var news: PanelContainer
var job: PanelContainer
var foe: Foe
var map_button: Button
var bar: HBoxContainer
var buttons := {}
var faces: HBoxContainer
var seats := {}  # whose small portrait stands where: { of: their names, mine: who is played, at: [ places in units ] }
var find: Find
var again: Button
var near: Button
var ways: HFlowContainer
var brief: PanelContainer
var sheet: Sheet
var waiting := false
var last := {}  # what each part shows now
var set_for := ""  # what the whole was laid out for


## (Unlike a page, it is not built anew each time.)
func show_state(to: Dictionary) -> void:
	state = to
	if not is_inside_tree():
		return
	var now := "%s %s" % [size, Iron.ts]
	if set_for != now:
		set_for = now
		K.clear(self)
		last = {}
		build()
	put()


func resized_to() -> void:
	show_state(state)


func tall() -> bool:
	return size.y >= 461


func pframe() -> float:
	return 100.0 if tall() else 80.0


func pbar() -> float:
	return clampf(size.x * 0.23, 136, 190)


func rhead() -> float:
	return pframe() + pbar() + 14


func rheadh() -> float:
	return pframe() + 5 + 3 * Iron.ts


func rcol() -> float:
	return 64.0 if tall() else 58.0


func build() -> void:
	units.clear()
	buttons.clear()
	sheet = null
	hands = Fingers.new()
	hands.name = "Fingers"
	hands.asked.connect(heard)
	whole(hands)
	# (In this order: what comes later lies over what comes before.)
	job = pane("pane", [8, 4])
	news = pane("pane", [10, 5])
	news.add_child(K.words("", {size = 14, mid = true}))
	news.set_meta("back", true)
	top = pane("pane", [10, 6])
	top_line = K.flow([], 10)
	top_line.add_theme_constant_override("v_separation", 4)
	top.add_child(top_line)
	brief = pane("pane", [12, 5])
	brief.mouse_filter = MOUSE_FILTER_PASS
	map_button = K.button("🗺️", asks("map", {open = true}), {size = 18, wide = 44, low = 44, name = t("raid.minimap")})
	for s: String in ["normal", "hover", "pressed", "hover_pressed"]:
		map_button.add_theme_stylebox_override(s, Iron.box({top = Color("262a30ef"), low = Color("131518ef"), edge = Iron.TRIM2, round = 22.0}))
	hands.add_child(map_button)
	near = K.button("", asks("near"), {kind = "bare", wide = 64, low = 64})
	hands.add_child(near)
	wheel = Wheel.new()
	wheel.asked.connect(ask)
	hands.add_child(wheel)
	wheel.fit(size)
	ways = K.flow([], 5)
	ways.alignment = FlowContainer.ALIGNMENT_END
	hands.add_child(ways)
	relay(ways)
	bar = K.row([], 5)
	bar.add_child(K.gap())
	faces = K.row([], 4)
	faces.size_flags_horizontal = SIZE_SHRINK_END
	faces.size_flags_vertical = SIZE_SHRINK_END
	bar.add_child(faces)
	hands.add_child(bar)
	foe = Foe.new()
	relay(foe)
	foe.tapped.connect(asks("foe_close"))
	hands.add_child(foe)
	again = K.button("", asks("again"), {kind = "go", size = 13})
	again.text = "? " + t("find.again")
	hands.add_child(again)
	again.position = Vector2(68, rheadh() + 4)
	again.size = Vector2(minf(again.get_combined_minimum_size().x, rhead() - 74), 42)
	find = Find.new()
	find.asked.connect(ask)
	relay(find)
	hands.add_child(find)


func pane(look: String, pad: Array) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", Iron.look(look, pad))
	p.mouse_filter = MOUSE_FILTER_IGNORE
	hands.add_child(p)
	relay(p)
	return p


# (Words that wrap know how high they are only once their width is set: then all is laid again.)
func relay(p: Control) -> void:
	p.minimum_size_changed.connect(
		func() -> void:
			if not waiting:
				waiting = true
				lay.call_deferred()
	)


# The fingers' and the map's words, some of which are for this page itself.
func heard(what: String, with: Dictionary) -> void:
	if what == "key":
		match with.key:
			"1", "2", "3", "4", "5":
				ask("pick", {i = int(with.key) - 1})
			"Escape":
				ask("map" if sheet else "escape", {open = false} if sheet else {})
			"Shift":
				ask("dash")
			"g":
				ask("bar", {k = "gather"})
			"Enter":
				ask("near")
	else:
		ask(what, with)


# Whether that part of the state is not what is shown now.
func fresh(k: String, to: Variant) -> bool:
	if last.has(k) and last[k] == to:
		return false
	last[k] = to
	return true


func put() -> void:
	put_units()
	put_top()
	put_wheel()
	put_bar()
	put_news()
	put_map()


func put_units() -> void:
	var all: Array = state.units
	var main: int = state.get("main", 0)
	var n := all.size() - 1
	var few := n <= 2
	var tw := 54.0 if tall() else (50.0 if few else 44.0)
	var th := 62.0 if tall() else (56.0 if few else 45.0)
	var wide := 46.0 if tall() else (40.0 if few else 32.0)
	if fresh("who", [main, all.map(func(u: Dictionary) -> Array: return [u.c.name, u.has("fed"), u.get("lv", 1)])]):
		for u in units:
			hands.remove_child(u)
			u.queue_free()
		units.clear()
		var at := 0
		for i in all.size():
			var u := Unit.new()
			hands.add_child(u)
			hands.move_child(u, 1)
			u.tapped.connect(asks("pick", {i = i}))
			units.append(u)
			if i == main:
				u.position = Vector2(4, 4)
				u.build(all[i], true, pframe(), pbar())
				continue
			var more := at - 4
			var col := 0 if more < 0 else 1 + more % 3
			var row := at if more < 0 else more / 3
			u.position = Vector2(5 + col * (tw + 3), rheadh() + row * th)
			u.size = Vector2(tw, th - 1)
			u.build(all[i], false, 0, wide)
			at += 1
	for i in all.size():
		units[i].put(all[i])


func put_top() -> void:
	var list: Array = state.get("top", [])
	top.visible = list.size() > 0 and not (state.get("brief") and size.y <= 460)
	if fresh("top", [list, state.get("night", false)]):
		top.add_theme_stylebox_override("panel", Iron.look("night" if state.get("night") else "pane", [10, 6]))
		K.clear(top_line)
		for s: Dictionary in list:
			var l := K.words(s.t, {wrap = false, kind = "head" if s.get("kind") == "b" else "plain", col = Iron.TITLE if s.get("kind") == "b" else (Iron.MUTE if s.get("kind") == "mute" else Color(s.get("col", "ece5d6")))})
			l.add_theme_font_size_override("font_size", int(minf(13 * Iron.ts, size.x * 0.022)))
			top_line.add_child(l)
		# As short as what it says; a little smaller, then on more lines, where that is too long.
		var most := size.x - rhead() - 16
		var wide := 20.0 + 10.0 * maxi(0, list.size() - 1)
		for l: Control in top_line.get_children():
			wide += l.get_combined_minimum_size().x
		if wide > most:
			for l: Control in top_line.get_children():
				l.add_theme_font_size_override("font_size", maxi(11, int(l.get_theme_font_size("font_size") * (most - 10 * list.size()) / (wide - 10 * list.size()))))
			wide = most
		top_wide = minf(wide + 1, most)


func put_wheel() -> void:
	var w: Variant = state.get("wheel")
	wheel.visible = w != null and not state.get("brief")
	if wheel.visible:
		wheel.put(w)
	hands.stick.visible = state.get("stick", true)
	hands.sticks = hands.stick.visible


func put_bar() -> void:
	var list: Array = state.get("bar", [])
	var speed: Variant = state.get("speeds")
	if speed != null:
		list = [1, 2, 4].map(func(x: int) -> Dictionary: return {k = "x%d" % x, t = "%d×" % x, on = x == int(speed), speed = x}) + list
	# (Only a button that comes or goes is made anew: one whose words change is the same under the finger.)
	if fresh("bar", list.map(func(b: Dictionary) -> Array: return [b.k, b.get("right", false), b.get("look", ""), b.get("on", false)])):
		for b: Button in buttons.values():
			bar.remove_child(b)
			b.queue_free()
		buttons.clear()
		var left := 0
		for b: Dictionary in list:
			var kind: String = b.look if b.get("look") else "choice"
			var tap := asks("speed", {x = b.speed}) if b.has("speed") else asks("bar", {k = b.k})
			var made := K.button(b.t, tap, {kind = kind, on = b.get("on", false), fill = false, low = 40})
			made.add_theme_font_size_override("font_size", int(minf(clampf(size.x * 0.021, 12, 16) * Iron.ts, (size.x - 16 - 226) / 24)))
			bar.add_child(made)
			if b.get("mid"):
				# (Alone in the middle, away from the stick.)
				made.size_flags_horizontal = SIZE_EXPAND | SIZE_SHRINK_CENTER
			if b.get("right"):
				bar.move_child(made, bar.get_child_count() - 2)
			else:
				bar.move_child(made, left)
				left += 1
			buttons[b.k] = made
	for b: Dictionary in list:
		buttons[b.k].text = b.t
		buttons[b.k].disabled = b.get("off", false)
		buttons[b.k].tooltip_text = b.get("name", "")
	# (Everyone but the one you play; the fallen leave a gap, so that nobody else moves under the thumb.)
	var who: Array = seated() if state.get("switch") else []
	if fresh("faces", who.map(func(i: int) -> Array: return [i, state.units[i].c.name, state.units[i].get("dead", false)])):
		K.clear(faces)
		for i: int in who:
			var one: Dictionary = state.units[i]
			if one.get("dead"):
				faces.add_child(K.gap(48, 48))
				continue
			var b := K.button("", asks("pick", {i = i, row = true}), {kind = "bare", fill = false, low = 48, name = t("raid.play", {name = one.c.name})})
			b.custom_minimum_size = Vector2(48, 48)
			var r := Round.make(one.c, 44)
			b.add_child(r)
			r.position = Vector2(2, 2)
			b.set_meta("who", i)
			faces.add_child(b)
	bar.size = Vector2(size.x - 16, 0)
	bar.position = Vector2(8, size.y - 12 - bar.get_combined_minimum_size().y)


# Whose portrait stands where in the corner: the one last played takes the place of the one who was tapped.
func seated() -> Array:
	var names: Array = state.units.map(func(x: Dictionary) -> String: return x.c.name)
	var mine := -1
	for i in state.units.size():
		if state.units[i].get("sel"):
			mine = i
	if mine < 0:
		return []
	if seats.get("of") != names:
		seats = {of = names, mine = mine, at = range(names.size()).filter(func(i: int) -> bool: return i != mine)}
	elif seats.mine != mine:
		seats.at[seats.at.find(mine)] = seats.mine
		seats.mine = mine
	return seats.at


func put_news() -> void:
	var f: Variant = state.get("foe")
	foe.visible = f != null and not f.is_empty()
	if foe.visible:
		foe.put(f, size.y <= 460, state.units.size() > 5)
	var said: String = state.get("lesson", "") if state.get("lesson") else state.get("news", "")
	news.visible = said != ""
	if said:
		news.get_child(0).text = said
	var j: Variant = state.get("job")
	job.visible = j != null and not foe.visible
	if j != null and fresh("job", j):
		K.clear(job)
		job.add_child(K.col([K.bold(j.title, {size = 12, col = Color("a0eac6") if j.get("done") else Iron.TITLE}), K.words(j.hint, {size = 12})], 0))
	map_button.visible = state.get("map_on", false)
	var b: Variant = state.get("brief")
	brief.visible = b != null
	if b == null and has_node("Fingers/BriefGo"):
		get_node("Fingers/BriefGo").visible = false
	if b != null and fresh("brief", b):
		K.clear(brief)
		brief.add_child(K.rich("[b]%s[/b] %s\n%s" % [K.plain(b.title), K.plain(b.text), K.plain(b.hint)], {size = minf(13, 15 / Iron.ts)}))
		if has_node("Fingers/BriefGo"):
			var old := get_node("Fingers/BriefGo")
			hands.remove_child(old)
			old.queue_free()
		var go := K.go(b.button, asks("brief"), {low = 52, size = 16})
		go.name = "BriefGo"
		hands.add_child(go)
		go.reset_size()
		go.position = size - Vector2(8 + go.size.x, 64 + go.size.y)
	var n: Variant = state.get("near")
	var d: Variant = state.get("find")
	find.visible = d != null
	again.visible = state.get("again", false) and not foe.visible
	near.visible = n != null and d == null
	if n != null and fresh("near", n):
		K.clear(near)
		var look := Iron.box({top = Color("54431f"), low = Color("14100a"), edge = Iron.TRIM, wide = 3.0, round = 32.0, glow = Color(0.47, 0.75, 1, 0.5)})
		for s: String in ["normal", "hover", "pressed", "hover_pressed"]:
			near.add_theme_stylebox_override(s, look)
		var c := K.col([K.words(n.icon, {size = 24, mid = true, wrap = false}), K.bold(n.verb, {size = 11, mid = true, wrap = false, shade = true})], 0)
		c.alignment = BoxContainer.ALIGNMENT_CENTER
		K.holding(near, c)
		near.size = Vector2(64, 64)
	if d != null:
		find.put(d, true, size.x < 760 and size.y <= 480)
	put_ways()
	lay()


func put_ways() -> void:
	var list: Array = state.get("ways", [])
	ways.visible = not list.is_empty() and not foe.visible
	if fresh("ways", list):
		K.clear(ways)
		for w: Dictionary in list:
			ways.add_child(K.button(w.t, asks("way", {k = w.k}), {kind = w.get("look", "btn"), fill = false, size = 13, low = 42}))


# Where the panes along the top stand goes by how high the strip is, and by what else is open.
func lay() -> void:
	waiting = false
	if not is_instance_valid(top) or state.is_empty():
		return
	if top.visible:
		top.size = Vector2(top_wide, 0)
		top.position = Vector2(size.x - 8 - top_wide, 8)
	var under := 14.0 + (top.size.y if top.visible else 34.0)
	map_button.position = Vector2(size.x - 52, under)
	if ways.visible:
		# (Beside the map's button, under the strip; the news comes under them.)
		ways.size = Vector2(size.x - 58 - rhead(), 0)
		ways.position = Vector2(rhead(), under + 1)
	near.position = size - Vector2(64, 64) - (Vector2(12, 74) if not wheel.visible else Vector2(200, 60) if wheel.low else Vector2(225, 195))
	if map_button.visible and near.position.y < map_button.position.y + 50:
		near.position.x -= 52
	var crowd: bool = state.units.size() > 5
	var left := maxf(rhead(), (240.0 if tall() else 194.0) if crowd else 0.0)
	if foe.visible:
		var wide := minf(size.x * 0.58, (256.0 if size.y <= 460 else 230.0) * Iron.ts)
		if crowd and size.y <= 460:
			wide = size.x - rhead() - 8
		foe.size = Vector2(wide, 0)
		foe.position = Vector2(left, under) if crowd else Vector2(rcol(), rheadh() + 4)
		left = maxf(left, foe.position.x + foe.size.x + 10)
	if brief.visible:
		brief.position = Vector2(rhead(), 8 if size.y <= 460 else int(under))
		brief.size = Vector2(size.x - rhead() - 8, 0)
	if job.visible:
		job.position = Vector2(rhead(), under)
		job.size = Vector2(minf(size.x * 0.37, 280), 0)
	if news.visible:
		var l: Label = news.get_child(0)
		var little: bool = foe.visible or job.visible
		l.add_theme_font_size_override("font_size", maxi(11, int(minf((12.0 if little else 14.0) * Iron.ts, size.x * (0.0175 if little else 0.023)))))
		var edge := 112.0 if near.visible and near.position.x < size.x - 100 else 60.0
		# (Under a job it comes down to where the potions are.)
		var beside := maxf(170, wheel.reach()) if wheel.visible and wheel.low else 170.0
		var most := minf(size.x - left - (beside if job.visible else edge), 540)
		var f := l.get_theme_font("font")
		var need := f.get_string_size(l.text, HORIZONTAL_ALIGNMENT_LEFT, -1, l.get_theme_font_size("font_size")).x + 24
		var wide := minf(most, need)
		news.size = Vector2(wide, 0)
		news.position = Vector2(left + (0.0 if job.visible else (size.x - edge - left - wide) / 2), under + (job.size.y + 6 if job.visible else ways.size.y + 7 if ways.visible else 0.0))
	if find.visible:
		var little := size.x < 760
		if size.y <= 480:
			# Between the portraits and the stick on the left, the skills on the right and the buttons below.
			var x := minf(182.0 if little else 210.0, size.x - wheel.reach() - 232)  # (clear of the bars)
			var y := 56.0 if little else 62.0
			var room := size.y - y - (53 if little else 60)
			find.position = Vector2(x, y)
			find.size = Vector2(size.x - wheel.reach() - x, 0)
			find.size.y = minf(room, find.whole())
			news.visible = false
			job.visible = false
		else:
			var y := clampf(size.y - 468, 90, 172)
			var right: float = maxf(size.x / 2 - 258, 224 * wheel.u)
			var wide := minf(size.x - 62 - 224 * wheel.u, 516)
			find.size = Vector2(wide, 0)
			find.size.y = minf(size.y - y - 190, find.whole())
			find.position = Vector2(size.x - right - wide, y)


func put_map() -> void:
	var m: Variant = state.get("map")
	if m == null:
		if sheet:
			sheet.queue_free()
			sheet = null
			for c: Control in hands.get_children():
				c.remove_meta("unseen")
		return
	if not sheet:
		sheet = Sheet.new()
		sheet.z_index = 8
		sheet.asked.connect(ask)
		hands.add_child(sheet)
		sheet.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	for c: Control in hands.get_children():
		if c != sheet:
			c.set_meta("unseen", true)
	sheet.put(m)
