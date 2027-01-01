# The map of the road to the goblin town (js/roadview.js): the land it runs through, under the Mist that has burnt away
# as far as the party has come (ui/roadmap/), its three stops, and the ways on.
# state: { gate, title, stops: [ { i, name, state: "here" "reached" "next" "unknown", say, jump: it can be tapped } ],
#   line, go: [ taps (look/parts.gd) ], plain: an area on trial, which has no place on the map: only its name and ways }
# Asks "close", "set_out" { i } (-1: on foot, from the gate), "walk" { circle, east }.
extends "res://ui/page.gd"

const Parts := preload("res://ui/look/parts.gd")
const COLOURS := {here = Color("a8f5ea"), reached = Color("a8f5ea"), next = Color("ffe0a0"), unknown = Color("cfcabd")}
const NAME_WIDE := 134.0
const DARK := Color(0.01, 0.02, 0.03)

static var _soft: GradientTexture2D  # the dark behind a name
var map: RoadMap


# (The land stays as it is while what is said over it is made anew.)
func show_state(to: Dictionary) -> void:
	if map and map.get_parent() == self:
		remove_child(map)
	super(to)


func build() -> void:
	if state.get("plain"):
		var dark := ColorRect.new()
		dark.name = "Land"
		dark.color = Color(DARK, 0.82)
		dark.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(dark)
		var all: Control = get_parent() as Control
		dark.position = -position if all else Vector2.ZERO
		dark.size = all.size if all else size
		top()
		foot()
		return
	if not map:
		map = RoadMap.new()
		map.name = "Land"
	add_child(map)
	var far := 0
	var here := -1
	var next := -1
	var lit := []
	for s: Dictionary in state.stops:
		if s.state in ["here", "reached"]:
			far = maxi(far, s.i + 1)
		if s.state == "here":
			here = s.i
		if s.state == "next":
			next = s.i
		if s.get("jump"):
			lit.append(s.i)
	map.tell(far, here, lit, next)
	over_all()
	gate_name()
	for s: Dictionary in state.stops:
		stop(s)
	top()
	foot()


# The land lies under the whole screen, the edges a notch keeps free among it.
func over_all() -> void:
	var all: Control = get_parent() as Control
	map.position = -position if all else Vector2.ZERO
	map.size = all.size if all else size


func on_land(p: Vector2) -> Vector2:
	return map.position + map.spot(p)


# Letters are larger where there is room for them.
func grown() -> float:
	return clampf(size.y / 460, 1, 1.28)


# How wide a stop's name may be: the first one's not so wide that it reaches the gate.
func name_wide(i: int) -> float:
	var wide := NAME_WIDE * lerpf(1, Iron.ts, 0.7) * grown()
	if i == 0:
		wide = minf(wide, 2 * (map.spot(RoadMap.STOPS[0]).x - map.spot(RoadMap.GATE).x - map.ring().x - 4))
	return wide


func top() -> void:
	var shut := K.button("✕", asks("close"), {fill = false, wrap = false, wide = 44, low = 44, name = t("field.road.close")})
	corner(shut, -8, 8)
	var name := K.title(state.title, 22 * grown(), {mid = true, shade = true})
	name.name = "Title"
	add_child(name)
	name.position = Vector2(60, 8)
	K.settle(name, size.x - 120, func(_l: Control) -> void: pass)


func gate_name() -> void:
	var l := K.col([K.title(state.gate, 14 * grown(), {wrap = false, shade = true, col = Color("f0dcb0")})], 0)
	l.name = "Gate"
	add_child(l)
	var at := on_land(RoadMap.GATE)
	# (Under it, a little toward the town: over it flies the pennant.)
	var wide := l.get_combined_minimum_size().x
	at = Vector2(minf(at.x - wide * 0.8, on_land(RoadMap.STOPS[0]).x - name_wide(0) / 2 - 6 - wide), at.y + map.ring().y + 4)
	l.position = at.round()
	behind(l, 0.78)


# A stop's name and state under its circle. One that can be travelled to is a button, circle and all.
func stop(s: Dictionary) -> void:
	var col: Color = COLOURS[s.state]
	var r := map.ring()
	var known: bool = s.state != "unknown"
	var up := maxf(r.y + 5, 14)
	var name := K.title(s.name if known else "?", (15 if known else 22) * grown(), {mid = true, col = col, shade = true})
	var said := K.words(s.say if known else s.name, {size = 12.5 * grown(), kind = "bold", mid = true, col = col, shade = true})
	var both := K.col([name, said], -2)
	both.name = "Name"
	var c: Control = both
	if s.get("jump"):
		c = K.button("", asks("set_out", {i = s.i}), {kind = "bare", low = 0})
		c.name = "Stop%d" % s.i
		c.tooltip_text = s.name
		K.holding(c, both, [0, up * 2, 0, 4])
	var wide := name_wide(s.i)
	var at := on_land(RoadMap.STOPS[s.i])
	at.x = clampf(at.x, wide / 2 + 4, size.x - wide / 2 - 4)
	add_child(c)
	c.position = Vector2(at.x - wide / 2, at.y - up if s.get("jump") else at.y + up).round()
	K.settle(c, wide, func(_c: Control) -> void: pass)
	behind(both, 0.78 if known else 0.42)


# A soft dark behind words, so that they are read over the palest mist.
func behind(c: Control, strong: float) -> void:
	if not _soft:
		_soft = GradientTexture2D.new()
		var g := Gradient.new()
		g.set_color(0, DARK)
		g.set_color(1, Color(DARK, 0))
		g.add_point(0.55, Color(DARK, 0.62))
		_soft.gradient = g
		_soft.fill = GradientTexture2D.FILL_RADIAL
		_soft.fill_from = Vector2(0.5, 0.5)
		_soft.fill_to = Vector2(0.5, 0)
		_soft.width = 64
		_soft.height = 64
	c.draw.connect(func() -> void: c.draw_texture_rect(_soft, Rect2(-c.size * Vector2(0.16, 0.42), c.size * Vector2(1.32, 1.84)), false, Color(1, 1, 1, strong)))
	c.queue_redraw()


# What to do, and the taps for it, along the bottom.
func foot() -> void:
	var go := K.row(state.go.map(func(b: Dictionary) -> Control: return Parts.tap(b, ask, {kind = "go", fill = false, size = 14, low = 46, wrap = false})), 8)
	go.size_flags_horizontal = Control.SIZE_SHRINK_END
	var line := K.words(state.line, {size = 14, shade = true})
	var both := K.row([line, go], 14)
	both.name = "Foot"
	add_child(both)
	var wide := minf(size.x - 24, 860 * Iron.ts)
	K.settle(both, wide, func(c: Control) -> void: c.position = Vector2((size.x - wide) / 2, size.y - 10 - c.size.y).round())
