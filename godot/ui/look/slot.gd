# A slot for a piece of gear, or a cell of a bag: a dark plate with the piece on it, its strength in
# the corner, its grade in the edge (js/invview.js).
# slot: { pic, sub: what stands in the corner, col: the grade's, on, held: the other hand of a two-handed
#   weapon, bare: an empty slot, name }
extends Control

const Iron := preload("res://ui/look/iron.gd")
const Art := preload("res://ui/art.gd")
const K := preload("res://ui/kit.gd")
var slot := {}


static func make(of: Dictionary, tap: Callable, low := 0.0) -> Button:
	var b := K.button("", tap, {kind = "bare", name = of.get("name", ""), low = maxf(K.THUMB, low)})
	b.custom_minimum_size.x = 40
	b.size_flags_vertical = SIZE_EXPAND_FILL
	var s: Control = load("res://ui/look/slot.gd").new()
	s.slot = of
	s.mouse_filter = MOUSE_FILTER_IGNORE
	b.add_child(s)
	s.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	if of.get("sub"):
		var l := K.words(of.sub, {size = 11 if Iron.ts < 1.2 else 13 / Iron.ts, wrap = false, col = Color(of.get("subCol", "eadbbd")), shade = true})
		l.set_meta("over", true)
		s.add_child(l)
		l.set_anchors_and_offsets_preset(PRESET_BOTTOM_RIGHT, PRESET_MODE_MINSIZE, 2)
		l.grow_horizontal = GROW_DIRECTION_BEGIN
		l.grow_vertical = GROW_DIRECTION_BEGIN
	return b


func _draw() -> void:
	var on: bool = slot.get("on", false)
	var col := Color(slot.col) if slot.get("col") else Color("4a4437")
	var low := Color(slot.col).darkened(0.62) if slot.get("col") else Color("241c16")
	draw_style_box(Iron.box({top = Color("14110f"), low = low if slot.get("pic") else Color("1d1712"), edge = Iron.RING if on else col, wide = 2.0 if on or slot.get("col") else 1.0}), Rect2(Vector2.ZERO, size))
	if slot.get("pic"):
		var high := minf(size.y - 8, (size.x - 6) * 1.35)
		var pic := Art.get_pic(slot.pic, high)
		if pic:
			var s := pic.get_size()
			var k := minf((size.x - 6) / s.x, (size.y - 8) / s.y)
			var a := 0.3 if slot.get("held") else (0.35 if slot.get("bare") else 1.0)
			draw_texture_rect(pic, Rect2((size - s * k) / 2, s * k), false, Color(0.62, 0.62, 0.62, a) if slot.get("bare") else Color(1, 1, 1, a))
