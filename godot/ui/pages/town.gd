# The Town tab's map (js/map.js, js/sbmap.js): Stonebridge from above, dragged with a finger, a button on
# every place, the stores along the top, and the panel of the place picked.
# state, besides the frame's: { hud: [ [sign, amount, name] ], pins: [ { k, x, y (points on the map), sign, label,
#   kind: "fx" (one of the town's own), "lot" or "", dim, on, hp: 0 to 1, name } ],
#   folk: [ { k, x, y, c, found, on, name } ],
#   panel: { title, left: on the left side, parts, go: [ taps ], after: [ parts ] } (look/parts.gd),
#   foot: { weather, words, walk } or build: [ { k, t, pic, on, dim } ],
#   road: { x, y, t } the gate the goblin road begins at,
#   tale: { title, lines, next }: someone speaks,
#   find: { list: [ [key, name] ], at, go: { t, off } }, line: [ [x, y] ] the way there, goal: [x, y], here: [x, y] }
# Asks "pin" { k }, "act" { k } (as js/map.js act()), "build" { k }, "find" { v }, "find_go", "tale", and what the panel asks.
extends "res://ui/pages/frame.gd"

const Parts := preload("res://ui/look/parts.gd")
const MAP := preload("res://ui/made/townmap.webp")
const WIDE := 1105.0
const HOME := Vector2(552, 552)

static var from := Vector2(-1, -1)  # where it was dragged to, for the next time
var view: ScrollContainer
var strolling := {}  # who walks about on the map: [their button, how large the map is drawn]


## Those who stroll have gone on: { k: { x, y } }.
func folk_at(where: Dictionary) -> void:
	for k: String in where:
		if strolling.has(k) and is_instance_valid(strolling[k][0]):
			strolling[k][0].position = Vector2(where[k].x, where[k].y) * strolling[k][1] - Vector2(22, 30)


func inside(room: Control) -> void:
	strolling = {}
	var foot := bar()
	view = K.scroll(sheet(), true)
	view.name = "Map"
	view.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER
	view.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER
	view.set_meta("map", true)
	var both := K.col([view, foot], 0)
	room.add_child(both)
	both.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	stores(room)
	if state.get("panel"):
		panel(room)
	elif state.get("say"):
		var said := guide()
		room.add_child(said)
		K.settle(said, minf(300 * lerpf(1, Iron.ts, 0.5), room_wide() * 0.5), func(c: Control) -> void: c.position = Vector2(8, 8 + 30 * Iron.ts))
	if state.get("tale") and not state.get("panel") and not state.get("build"):  # (not over an open place: its buttons would be under it)
		tale(room)
	elif state.get("find") and not state.get("panel") and not state.get("build"):
		finder(room)
	where.call_deferred()


func room_wide() -> float:
	return size.x - RAIL


func where() -> void:
	if not is_instance_valid(view):
		return
	var to := from
	if to.x < 0:
		to = HOME - view.size / 2 - Vector2(0, 10)
	if state.get("goal"):
		to = Vector2(state.goal[0], state.goal[1]) - view.size / 2
	for p: Dictionary in state.pins + state.get("folk", []):
		if p.get("on"):
			# (Beside its panel, not under it.)
			var free := view.size.x - (panel_wide() if state.get("panel") else 0.0)
			var x := free / 2 if not state.get("panel", {}).get("left", false) else view.size.x - free / 2
			to = Vector2(p.x - x, p.y - view.size.y / 2)
	# (Drawn anew it stays where it was, at once: a picture from elsewhere flickered, and a tap in it missed.)
	if was_at.get("Map", Vector2i.ZERO) != Vector2i.ZERO:
		to = Vector2(was_at.Map)
	view.scroll_horizontal = int(to.x)
	view.scroll_vertical = int(to.y)
	if not view.scroll_ended.is_connected(kept):
		view.scroll_ended.connect(kept)


# (Only what a finger did: where a page put the map by itself is not kept.)
func kept() -> void:
	from = Vector2(view.scroll_horizontal, view.scroll_vertical)


func sheet() -> Control:
	var s := Control.new()
	var k := maxf(1, room_wide() / WIDE)
	s.custom_minimum_size = Vector2(WIDE, WIDE) * k
	s.mouse_filter = Control.MOUSE_FILTER_PASS
	var pic := K.pic("", 0)
	pic.texture = MAP
	s.add_child(pic)
	pic.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	if state.get("line") or state.get("goal"):
		var way := Control.new()
		way.mouse_filter = Control.MOUSE_FILTER_IGNORE
		way.draw.connect(road.bind(way, k))
		s.add_child(way)
	for p: Dictionary in state.pins:
		s.add_child(pin(p, k))
	for f: Dictionary in state.get("folk", []):
		var b := K.button("", asks("pin", {k = f.k}), {kind = "bare", fill = false, name = f.name})
		s.add_child(b)
		b.size = Vector2(44, 44)
		b.position = Vector2(f.x, f.y) * k - Vector2(22, 30)
		strolling[f.k] = [b, k]
		var r := preload("res://ui/look/round.gd").make(f.c, 26)
		r.chosen = f.get("on", false)
		b.add_child(r)
		r.position = Vector2(9, 9)
		if f.get("found"):
			var star := K.words("✨", {size = 12, wrap = false})
			star.set_meta("over", true)
			b.add_child(star)
			star.position = Vector2(30, 2)
	# (Over the people: one who stands there took the tap.)
	if state.get("road"):
		var gate := K.button(state.road.t, asks("act", {k = "road"}), {fill = false, wrap = false, size = 13, low = 45})
		s.add_child(gate)
		gate.reset_size()
		# (On the street before the gate: at the gate itself, by the map's edge, the list of landmarks lies over it.)
		gate.position = Vector2(state.road.x, state.road.y - 66) * k - gate.size / 2
	return s


func road(on: Control, k: float) -> void:
	var pts := PackedVector2Array()
	for p: Array in state.get("line", []):
		pts.append(Vector2(p[0], p[1]) * k)
	if pts.size() > 1:
		on.draw_polyline(pts, Color("342119"), 6.5 * k, true)
		for i in pts.size() - 1:
			on.draw_dashed_line(pts[i], pts[i + 1], Color("ffdb73"), 3.2 * k, 6, true, true)
	if state.get("here"):
		var at := Vector2(state.here[0], state.here[1]) * k
		on.draw_circle(at, 8, Color("fff0bf"), true, -1, true)
		on.draw_circle(at, 6, Color("246875"), true, -1, true)
	if state.get("goal"):
		var at := Vector2(state.goal[0], state.goal[1]) * k
		on.draw_circle(at, 18, Color("52270d"), false, 7, true)
		on.draw_circle(at, 18, Color("fff2bb"), false, 3, true)


func pin(p: Dictionary, k: float) -> Control:
	var b := K.button("", asks("pin", {k = p.k}), {kind = "bare", fill = false, low = 42, name = p.name})
	var kind: String = p.get("kind", "")
	var own := kind == "fx"
	var sign := K.words(p.sign, {size = minf(20, 24 / Iron.ts), mid = true, wrap = false, col = Color("24160c") if not own else Iron.INK, dark = not own})
	sign.set_meta("small", true)
	sign.set_meta("over", true)
	var disc := K.panel("plate", sign, 0)
	var ground := Color("2a3f46") if own else Color(1, 0.98, 0.93, 0.92)
	disc.add_theme_stylebox_override("panel", Iron.box({top = ground, low = ground, edge = Iron.RING if p.get("on") else (Color("937746") if own else Color("5f4a33")), wide = 4.0 if p.get("on") else 2.0, round = 18.0, dashed = kind == "lot"}))
	disc.modulate = Color(0.6, 0.6, 0.6) if p.get("dim") else Color.WHITE
	b.add_child(disc)
	disc.size = Vector2(36, 36)
	disc.position = Vector2(4, 3)
	b.size = Vector2(44, 42)
	b.position = Vector2(p.x, p.y) * k - Vector2(22, 21)
	if p.get("label"):
		var l := K.panel("shade", K.bold(p.label, {size = 11, wrap = false, mid = true}), [5, 0])
		l.set_meta("back", true)
		l.get_child(0).set_meta("over", true)
		b.add_child(l)
		l.reset_size()
		l.position = Vector2(22 - l.size.x / 2, 40)
	if p.has("hp"):
		var bar := K.bar(p.hp, Color("3f9a62") if p.hp > 0.6 else (Color("d9a43a") if p.hp > 0.3 else Color("c4553c")), "", 5)
		b.add_child(bar)
		bar.size = Vector2(30, 5)
		bar.position = Vector2(7, 41 + 18 * Iron.ts)
	return b


func stores(room: Control) -> void:
	var row := K.row([], 5)
	for h: Array in state.hud:
		var held := K.row([K.words(h[0], {size = 12, wrap = false}), K.bold(str(int(h[1])), {size = 12, wrap = false})], 4)
		var chip := K.panel("shade", held, [6, 2])
		chip.size_flags_horizontal = Control.SIZE_FILL
		row.add_child(chip)
	room.add_child(row)
	row.position = Vector2(8, 8)
	K.quiet(row)


func panel_wide() -> float:
	return minf(room_wide() * minf(0.62, 0.49 + (Iron.ts - 1) * 0.4), 380 + (Iron.ts - 1) * 200)


func panel(room: Control) -> void:
	var p: Dictionary = state.panel
	var out: Array = Parts.make(p.parts, ask)
	var foot: Control = null
	if p.get("go"):
		var two: bool = p.go.size() > 1
		foot = K.grid(p.go.map(func(b: Dictionary) -> Control: return Parts.tap(b, ask, {kind = b.get("kind", "go"), low = 42, size = 13 if two else 14.5})), 90, 7, mini(2, p.go.size()))
	out.append_array(Parts.make(p.get("after", []), ask))
	var shut := K.button("✕", asks("act", {k = "close"}), {fill = false, wrap = false, wide = 42, name = t("panel.close")})
	var body := K.scroll(K.inset(K.col(out, 6), [0, 0, 6, 0]))
	body.name = "Pages"
	var held: Array = [K.row([K.title(p.title, 18), shut]), body]
	if foot:
		held.append(foot)
	var slab := K.panel("slab", K.col(held, 5), 9)
	slab.mouse_filter = Control.MOUSE_FILTER_STOP
	room.add_child(slab)
	var wide := panel_wide()
	slab.anchor_bottom = 1
	slab.offset_top = 12 + 26 * Iron.ts
	slab.offset_bottom = -58 if not state.get("build") else -104 * Iron.ts
	slab.anchor_left = 0.0 if p.get("left") else 1.0
	slab.anchor_right = slab.anchor_left
	slab.offset_left = 6 if p.get("left") else -wide - 6
	slab.offset_right = slab.offset_left + wide


func bar() -> Control:
	if state.get("build"):
		var row := K.row([], 7)
		for c: Dictionary in state.build:
			var l := K.words(c.t, {size = 11, mid = true})
			l.custom_minimum_size.x = 76 * Iron.ts
			var pic := K.pic(c.pic, 54, 60)
			var b := K.card(K.col([pic, l], 0), asks("build", {k = c.k}), "on" if c.get("on") else "btn", 3)
			b.size_flags_horizontal = Control.SIZE_FILL
			b.modulate.a = 0.6 if c.get("dim") else 1.0
			row.add_child(b)
		var list := K.scroll(row, true)
		list.name = "Buildings"
		list.custom_minimum_size.y = 84 * lerpf(1, Iron.ts, 0.8) + 4
		return K.panel("rail", K.row([K.button("✕", asks("act", {k = "leave"}), {fill = false, wide = 44, low = 44, wrap = false, name = t("bar.leave")}), list], 8), [6, 5])
	var f: Dictionary = state.foot
	var inside: Array = [K.button(f.weather, asks("pin", {k = "weather"}), {fill = false, size = 12.5, wrap = false, low = 40, name = t("wx.forecast")}), K.rich(f.words, {size = 12.5, col = Iron.MUTE})]
	inside[1].size_flags_vertical = Control.SIZE_SHRINK_CENTER
	inside[1].size_flags_horizontal = Control.SIZE_EXPAND_FILL if room_wide() < 620 else Control.SIZE_FILL
	inside[1].custom_minimum_size.x = 0 if room_wide() < 620 else 210 * Iron.ts
	if f.get("walk"):
		inside.append(K.button(f.walk, asks("act", {k = "walk"}), {fill = false, size = 12.5, wrap = false, low = 40}))
	var row := K.row(inside, 10)
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	return K.panel("rail", row, [10, 5])


func finder(room: Control) -> void:
	var f: Dictionary = state.find
	var pick := preload("res://ui/look/pick.gd").make(f.list, f.at, func(v: Variant) -> void: ask("find", {v = v}))
	pick.custom_minimum_size = Vector2(190 * lerpf(1, Iron.ts, 0.7), 42)
	pick.autowrap_mode = TextServer.AUTOWRAP_OFF
	var row := K.row([pick], 5)
	if f.get("go"):
		row.add_child(K.go(f.go.t, asks("find_go"), {off = f.go.get("off", false), size = 13, low = 42, fill = false, wrap = false}))
	row.name = "Finder"
	room.add_child(row)
	row.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM, Control.PRESET_MODE_MINSIZE)
	row.offset_bottom = -60
	row.offset_top = -104
	row.grow_horizontal = Control.GROW_DIRECTION_BOTH


func tale(room: Control) -> void:
	var q: Dictionary = state.tale
	var next := K.button(q.next, asks("tale"), {fill = false, size = 13, wrap = false})
	next.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	var slab := K.panel("slab", K.col([K.title(q.title, 18), K.mute("\n".join(q.lines)), next], 6), 12)
	slab.mouse_filter = Control.MOUSE_FILTER_STOP
	room.add_child(slab)
	K.settle(slab, room_wide() - 16, func(c: Control) -> void: c.position = Vector2(8, size.y - 58 - c.size.y))
