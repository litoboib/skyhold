# A champion's tall card (js/unitsview.js, champCard): their picture filling it, what they are at the
# top left, their level, stars and name along the bottom.
# card: { c: who, signs: [ ], tag ("PARTY"), away: why they cannot go, owes: what they owe }
extends Control

const Iron := preload("res://ui/look/iron.gd")
const Face := preload("res://ui/face.gd")
const K := preload("res://ui/kit.gd")

var card := {}
var lit: Variant = null  # a ring round it, of this colour


## The card as a button; its height goes by its width (3 to 5).
static func make(of: Dictionary, tap: Callable, ring: Variant = null) -> Button:
	var b := K.button("", tap, {kind = "bare", name = of.c.name})
	var c: Control = load("res://ui/look/card.gd").new()
	c.card = of
	c.lit = ring
	c.mouse_filter = MOUSE_FILTER_IGNORE
	b.add_child(c)
	c.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	b.resized.connect(func() -> void: b.custom_minimum_size.y = roundf(b.size.x * 5 / 3))
	return b


func _ready() -> void:
	clip_contents = true
	resized.connect(build)
	build()


func build() -> void:
	K.clear(self)
	queue_redraw()
	if size.x < 20:
		return
	var c: Dictionary = card.c
	var pic := TextureRect.new()
	pic.texture = Face.tall(c, size.y)
	pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	pic.show_behind_parent = false
	pic.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(pic)
	pic.set_anchors_and_offsets_preset(PRESET_FULL_RECT, PRESET_MODE_MINSIZE, 2)
	var over := Control.new()
	over.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(over)
	over.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	over.draw.connect(draw_over.bind(over))
	var y := 4.0
	for s: String in card.get("signs", []):
		var l := K.words(s, {size = 12 / Iron.ts, mid = true, wrap = false})
		l.set_meta("over", true)
		l.set_meta("small", true)
		over.add_child(l)
		l.size = Vector2(22, 22)
		l.position = Vector2(4, y)
		y += 25
	if card.get("tag"):
		var l := K.bold(card.tag.to_upper(), {size = 11, wrap = false, col = Color("160d04")})
		l.set_meta("over", true)
		over.add_child(l)
		l.reset_size()
		l.position = Vector2(size.x - l.size.x - 5, 5)
		over.set_meta("tag", l.get_rect().grow_individual(7, 1, 5, 1))
	var lv := K.bold(str(int(c.get("lv", 1))), {size = 20, wrap = false, col = Iron.NUM, shade = true})
	var small := K.bold("LV.", {size = 11, wrap = false, col = Iron.NUM, shade = true})
	var stars := K.words("★".repeat(int(c.star)), {size = 11, wrap = false, col = Iron.NUM, shade = true})
	var name := K.bold((str(c.get("crest", "☀️")) + " " if c.get("hero") else "") + c.name, {size = 12.5, wrap = false, shade = true})
	for l: Label in [lv, small, stars, name]:
		l.set_meta("over", true)
		over.add_child(l)
		l.reset_size()
	# (A long name in smaller letters, or in a line of its own, never cut.)
	var room := size.x - 10 - lv.size.x - 4
	var at := name.get_theme_font_size("font_size")
	var own := false
	while name.size.x > (size.x - 10 if own else room) and at > 11:
		at -= 1
		if at == 11 and not own:
			own = true
			at = Iron.px(12.5)
		name.add_theme_font_size_override("font_size", at)
		name.reset_size()
	var foot := size.y - 6
	name.position = Vector2(size.x - 6 - name.size.x, foot - name.size.y)
	if own:
		foot -= name.size.y
	lv.position = Vector2(6, foot - lv.size.y + 3)
	small.position = Vector2(6, lv.position.y - small.size.y + 6)
	stars.position = Vector2(size.x - 6 - stars.size.x, small.position.y)
	if card.get("away"):
		var l := K.bold(card.away, {size = minf(12, size.x / 8 / Iron.ts), mid = true, col = Iron.INK})
		var p := K.panel("glass", l, [4, 4])
		p.set_meta("back", true)
		l.set_meta("over", true)
		over.add_child(p)
		var lay := func() -> void:
			p.size = Vector2(size.x - 12, 0)
			p.position = Vector2(6, maxf(30, small.position.y - p.size.y - 2))
		p.minimum_size_changed.connect(lay, CONNECT_DEFERRED)
		lay.call()
	if card.get("owes"):
		var l := K.bold(card.owes, {size = 11, wrap = false, mid = true, col = Iron.BAD, shade = true})
		l.set_meta("over", true)
		over.add_child(l)
		l.size.x = size.x
		l.position = Vector2(0, small.position.y - l.size.y)


func role() -> Color:
	return Iron.ROLE.get(card.c.role, Iron.TRIM)


func _draw() -> void:
	var col := role()
	draw_style_box(Iron.box({top = col.darkened(0.55), low = Color("120e0b")}), Rect2(Vector2.ZERO, size))


func draw_over(o: Control) -> void:
	# The dark foot its words stand on, then the frame.
	var h := size.y * 0.44
	var dark := Color(0, 0, 0, 0.85)
	o.draw_polygon(
		PackedVector2Array([Vector2(0, size.y - h), Vector2(size.x, size.y - h), Vector2(size.x, size.y - h * 0.5), Vector2(0, size.y - h * 0.5)]), PackedColorArray([Color(0, 0, 0, 0), Color(0, 0, 0, 0), dark, dark])
	)
	o.draw_rect(Rect2(0, size.y - h * 0.5, size.x, h * 0.5), dark)
	for l in o.get_children():
		if l is Label and l.position.x == 4.0 and l.size.x == 22.0:
			var c: Vector2 = l.position + Vector2(11, 11)
			var pts := PackedVector2Array()
			for i in 6:
				pts.append(c + Vector2.from_angle(TAU * i / 6) * 11)
			o.draw_colored_polygon(pts, Color(0.04, 0.03, 0.02, 0.8))
	if o.has_meta("tag"):
		var r: Rect2 = o.get_meta("tag")
		o.draw_colored_polygon(PackedVector2Array([r.position + Vector2(6, 0), Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x + 6, r.end.y), Vector2(r.position.x, r.get_center().y)]), Iron.TRIM)
	o.draw_rect(Rect2(2, size.y - 5, size.x - 4, 3), Iron.TRIM)
	o.draw_rect(Rect2(1, 1, size.x - 2, size.y - 2), role(), false, 2)
	if lit != null:
		o.draw_rect(Rect2(1.5, 1.5, size.x - 3, size.y - 3), lit, false, 3)
