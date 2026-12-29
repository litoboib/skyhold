# The map of the road to the goblin town (js/roadview.js, css/looks/road.css): its three stops, and the ways on.
# state: { gate, title, stops: [ { i, name, state: "here" "reached" "next" "unknown", say, jump: it can be tapped } ],
#   line, go: [ taps (look/parts.gd) ] }
# Asks "close", "set_out" { i } (-1: on foot, from the gate), "walk" { circle, east }.
extends "res://ui/pages/dialog.gd"

const Parts := preload("res://ui/look/parts.gd")
const COLOURS := {here = Color("8fefe2"), reached = Color("8fefe2"), next = Color("ffda89"), unknown = Color("9c9689")}
const LIT := Color("64ffdf")
# What stands in each stop's circle, in lines on a square of 32: a fence, a pine, a town wall with its gate.
const DRAWN := [
	[[3, 27, 29, 27], [7, 27, 7, 7], [7, 17, 3, 12], [7, 14, 12, 8], [16, 27, 16, 4], [16, 18, 11, 13], [16, 14, 21, 8], [25, 27, 25, 7], [25, 20, 20, 14], [25, 15, 29, 9]],
	[[3, 26, 29, 26, 21, 16, 26, 16, 16, 4, 6, 16, 11, 16, 3, 26], [16, 26, 16, 30]],
	[[20, 28, 29, 28, 29, 7, 25, 7, 25, 12, 21, 12, 21, 7, 11, 7, 11, 12, 7, 12, 7, 7, 3, 7, 3, 28, 12, 28, 12, 22, 13.2, 19.2, 16, 18, 18.8, 19.2, 20, 22, 20, 28]],
]


# One stop: its circle, and under it its name and state.
class Stop:
	extends Control
	var i := 0
	var col := Color.WHITE
	var known := true
	var lit := false

	func _draw() -> void:
		var mid := size / 2
		var r := size.x / 2 - 4
		if lit:
			for k in 4:
				draw_circle(mid, r + 5 + k * 2, Color(LIT, 0.14), true, -1, true)
		draw_circle(mid, r + 3, Color("131617"), true, -1, true)
		draw_circle(mid, r, Color("1b2223"), true, -1, true)
		draw_circle(mid, r, col, false, 2, true)
		var k := r * 1.2 / 32
		if not known:
			var f := Iron.font("head")
			var fs := int(r * 1.1)
			draw_string(f, Vector2(0, mid.y + fs * 0.36), "?", HORIZONTAL_ALIGNMENT_CENTER, size.x, fs, col)
			return
		for line: Array in DRAWN[i]:
			var pts := PackedVector2Array()
			for n in range(0, line.size(), 2):
				pts.append(mid + (Vector2(line[n], line[n + 1]) - Vector2(16, 17)) * k)
			draw_polyline(pts, col, 1.8, true)


func build() -> void:
	var shut := K.button("✕", asks("close"), {fill = false, wrap = false, wide = 44, low = 44, name = t("field.road.close")})
	var gate := K.words(state.gate, {size = 13, col = Iron.MUTE, wrap = false})
	var head := K.row([gate, K.title(state.title, 20, {mid = true}), shut], 10)
	var wide := clampf(size.y * 0.16, 52, 76)
	var row := K.row([], 6)
	row.name = "Stops"
	for s: Dictionary in state.stops:
		row.add_child(stop(s, wide))
	row.draw.connect(trail.bind(row, wide))
	row.sort_children.connect(row.queue_redraw)
	var go := K.flow(state.go.map(func(b: Dictionary) -> Control: return Parts.tap(b, ask, {kind = "go", fill = false, size = 14, low = 46, wrap = false})), 8)
	go.alignment = FlowContainer.ALIGNMENT_CENTER
	var inside := K.col([K.gap(6), row, K.words(state.line, {size = 14, mid = true}), go], 12)
	slab(K.col([head, K.rule(), body(inside)], 8), 760, "close")


func stop(s: Dictionary, wide: float) -> Control:
	var col: Color = COLOURS[s.state]
	var ring := Stop.new()
	ring.i = s.i
	ring.col = col
	ring.known = s.state != "unknown"
	ring.lit = s.get("jump", false)
	ring.custom_minimum_size = Vector2(wide, wide)
	ring.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	ring.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var said := K.col([ring, K.bold(s.name, {size = 14, mid = true, col = col}), K.words(s.say, {size = 12, mid = true, col = col})], 3)
	if not s.get("jump"):
		K.grow(said)
		return said
	var b := K.holding(K.button("", asks("set_out", {i = s.i}), {kind = "bare"}), said)
	b.name = "Stop%d" % s.i
	return K.grow(b)


# The dashed way from circle to circle, behind them.
func trail(on: Control, wide: float) -> void:
	var at := []
	for c: Control in on.get_children():
		at.append(c.position + Vector2(c.size.x / 2, wide / 2))
	for n in range(1, at.size()):
		on.draw_dashed_line(at[n - 1] + Vector2(wide / 2 + 8, 0), at[n] - Vector2(wide / 2 + 8, 0), Color("b9a16d"), 2, 7, true, true)
