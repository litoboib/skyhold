# What lies over the town you walk (js/townwalk.js and those beside it): the stores, the bar, the stick, the
# button beside whoever or whatever is near, what a place says, the guide's list, and the talk box.
# state: { hud: as pages/town.gd, bar: { weather }, near: { t, sign, talk } or none, x, y: where it stands,
#   panel: { parts } what is near says, guide: { near: nearest first, open: the landmarks shown, marks: [taps],
#   places: [taps] }, talk: look/talk.gd, call: { c, name, words } someone speaks unasked, names: look/names.gd }
# Asks "steer", "tap" and the rest of touch/fingers.gd; "bar" { k: "places" | "pick" | "map" }, "near",
# "nearest", "marks", "next", "lens" { k: "left" | "out" | "reset" | "in" | "right" }, and what the panels ask.
# put_names() moves the names without drawing the rest again: the view calls it for every picture.
extends "res://ui/page.gd"

const Parts := preload("res://ui/look/parts.gd")
const Fingers := preload("res://ui/touch/fingers.gd")
const Talk := preload("res://ui/look/talk.gd")
const Names := preload("res://ui/look/names.gd")
var hands: Fingers
var names: Names
var _lens := 212.0  # how wide the view's own buttons turn out


## The fingers stay when something else is shown: a thumb on the stick walks on.
func show_state(to: Dictionary) -> void:
	state = to
	built_for = size
	if not hands:
		names = Names.new()
		whole(names)
		hands = Fingers.new()
		hands.name = "Fingers"
		hands.asked.connect(ask)
		whole(hands)
	var at := {}
	for s in find_children("*", "ScrollContainer", true, false):
		at[str(s.name)] = Vector2i(s.scroll_horizontal, s.scroll_vertical)
	for c in hands.get_children():
		if c != hands.stick:
			hands.remove_child(c)
			c.queue_free()
	build()
	for s in find_children("*", "ScrollContainer", true, false):
		if at.get(str(s.name), Vector2i.ZERO) != Vector2i.ZERO:
			put_back.call_deferred(s, at[str(s.name)])


func build() -> void:
	var talking: bool = state.get("talk", {}) != {}
	hands.sticks = not talking and not state.has("guide")
	hands.stick.visible = hands.sticks
	stores()
	if talking:
		var box := Talk.new()
		box.asked.connect(ask)
		hands.add_child(box)
		box.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		box.put(state.talk)
	else:
		bar()
		if state.get("guide"):
			guide()
		elif state.get("panel"):
			says()
		elif state.get("near"):
			beside()
		if state.get("call"):
			called()
	if size.y > 460 or not (talking or state.get("guide")):
		lens()
	names.put(state.get("names", []), [Rect2(0, 0, size.x, 8 + 26 * Iron.ts), Rect2(0, size.y - (170 if talking else 52), size.x, 200), lens_box()] + ([Rect2(0, 0, 108, 70 + 26 * Iron.ts)] if state.get("trip") else []) + ([Rect2(size.x - 80, size.y * 0.48 - 4, 80, 72)] if state.get("near") and not talking else []))


## names: look/names.gd's list; marks: the way on the ground and the ring round what is near, as there.
func put_names(list: Array, marks := {}) -> void:
	names.put(list, names.keep, marks)


# The view's own buttons: turn, zoom, and back to how it was (js/square3dview.js). Under the stores where there
# is no room beside them.
func lens_box() -> Rect2:
	return Rect2(size.x - 8 - _lens, 8 if size.x > 720 else 14 + 26 * Iron.ts, 212, 40)


func lens() -> void:
	var row := K.row([], 3)
	for b: Array in [["↶", "left", "sq.turnLeft"], ["−", "out", "sq.zoomOut"], ["⌂", "reset", "sq.resetView"], ["+", "in", "sq.zoomIn"], ["↷", "right", "sq.turnRight"]]:
		row.add_child(K.button(b[0], asks("lens", {k = b[1]}), {kind = "btn", fill = false, wide = 40, low = 40, size = 18, wrap = false, name = t(b[2])}))
	hands.add_child(row)
	_lens = row.get_combined_minimum_size().x
	var at := lens_box()
	row.position = at.position
	row.size = at.size


func stores() -> void:
	var row := K.row([], 5)
	for h: Array in state.hud:
		var chip := K.panel("shade", K.row([K.words(h[0], {size = 12, wrap = false}), K.bold(str(int(h[1])), {size = 12, wrap = false})], 4), [6, 2])
		chip.size_flags_horizontal = Control.SIZE_FILL
		row.add_child(chip)
	hands.add_child(row)
	row.position = Vector2(8, 8)
	K.quiet(row)
	if state.get("trip"):
		var m := trip_button()
		hands.add_child(m)
		m.size = Vector2(96, 48)
		m.position = Vector2(8, 14 + 26 * Iron.ts)  # (the corner it has in today's town is the bar's here)


func bar() -> void:
	var o := {fill = false, size = 12.5, wrap = false, low = 42}
	var row := K.row(
		[
			K.button(state.bar.weather, asks("bar", {k = "weather"}), K.merged(o, {name = t("wx.forecast")})),
			K.gap(),
			K.button("⌖ " + t("walk.places"), asks("bar", {k = "places"}), o),
			K.button("🚶 " + t("walk.pick"), asks("bar", {k = "pick"}), o),
			K.button("🗺️ " + t("raid.minimap"), asks("bar", {k = "map"}), o)
		],
		6
	)
	var p := K.panel("rail", row, [8, 3])
	hands.add_child(p)
	p.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	p.grow_vertical = Control.GROW_DIRECTION_BEGIN


## A panel over the street, from the stick to the right edge, above the bar.
func over(inside: Array, left: float) -> void:
	var body := K.scroll(K.inset(K.col(inside, 7), [0, 0, 6, 0]))
	body.name = "Pages"
	var p := K.panel("slab", body, 10)
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	hands.add_child(p)
	var fit := func() -> void:
		var wide := minf(size.x - left - 8, 540)
		var most := size.y - 58 - 14 - 26 * Iron.ts
		var need: float = body.get_child(0).get_combined_minimum_size().y + 22
		p.size = Vector2(wide, minf(most, need))
		p.position = Vector2(size.x - wide - 8, size.y - 56 - p.size.y)
	body.get_child(0).minimum_size_changed.connect(fit, CONNECT_DEFERRED)
	p.size.x = minf(size.x - left - 8, 540)
	fit.call_deferred()


func says() -> void:
	over(Parts.make(state.panel.parts, ask), maxf(140, size.x * 0.45))


func guide() -> void:
	var g: Dictionary = state.guide
	var out: Array = [
		K.row(
			[
				K.title(t("walk.guide"), 17),
				K.button(t("walk.nearest"), asks("nearest"), {kind = "choice", on = g.get("near", false), fill = false, size = 13, wrap = false}),
				K.button("✕", asks("bar", {k = "places"}), {fill = false, wrap = false, wide = 42, name = t("walk.closeGuide")})
			]
		),
		K.button(("▾ " if g.get("open") else "▸ ") + t("sbm.find"), asks("marks"), {})
	]
	var two := func(list: Array) -> Control: return K.grid(list.map(func(b: Dictionary) -> Control: return Parts.tap(b, ask, {size = 13})), 130, 5, 2)
	if g.get("open"):
		out.append(two.call(g.marks))
	out.append(two.call(g.places))
	over(out, 8)


func beside() -> void:
	var n: Dictionary = state.near
	var b := K.button("", asks("near"), {kind = "bare", fill = false, name = n.t})
	var disc := Panel.new()
	disc.add_theme_stylebox_override("panel", Iron.box({top = Color("4a3826"), low = Color("17100a"), edge = Color("a98644") if n.get("talk") else Color("c9a35a"), wide = 3.0, round = 32.0}))
	disc.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(disc)
	disc.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	if n.get("talk"):
		disc.draw.connect(
			func() -> void:
				disc.draw_set_transform(Vector2(32, 30), 0, Vector2(1, 0.72))
				disc.draw_circle(Vector2.ZERO, 20, Color("e3b51d"), true, -1, true)
				disc.draw_set_transform(Vector2.ZERO)
				disc.draw_colored_polygon(PackedVector2Array([Vector2(24, 42), Vector2(35, 42), Vector2(25, 51)]), Color("e3b51d"))
				for i in 3:
					disc.draw_circle(Vector2(23 + i * 9, 30), 3, Color("33210f"), true, -1, true)
		)
	else:
		var held := K.col([K.words(n.sign, {size = 24 / Iron.ts, mid = true, wrap = false}), K.bold(n.t, {size = 11, mid = true, wrap = false})], 0)
		held.alignment = BoxContainer.ALIGNMENT_CENTER
		held.get_child(0).set_meta("small", true)
		K.quiet(held)
		b.add_child(held)
		held.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hands.add_child(b)
	b.size = Vector2(64, 64)
	b.position = Vector2(state.get("x", size.x - 76), state.get("y", size.y * 0.48))


# Someone speaks to you unasked (js/callbox.js): a dark band low in the middle; taps go through it.
func called() -> void:
	var c: Dictionary = state.call
	var high := 58 + 14 * (Iron.ts - 1)
	var face := TextureRect.new()
	face.texture = Face.close(c.c, high)
	face.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	face.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	face.custom_minimum_size = Vector2(high, high)
	var framed := K.panel("plate", face, 2)
	framed.add_theme_stylebox_override("panel", Iron.box({top = Color("6b5335"), low = Color("120e0b"), edge = Color("7d6340"), wide = 2.0, round = 0.0}, 2))
	framed.size_flags_horizontal = Control.SIZE_FILL
	var said := K.col([K.bold(c.name + ":", {size = 14, col = Color("f7e9c4")}), K.words(c.words, {size = 14, col = Color("cdaa80")})], 0)
	said.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var row := K.row([framed, said], 10)
	K.quiet(row)
	hands.add_child(row)
	hands.move_child(row, 1)
	var band := func(on: Control) -> void:
		var d := Color(0.055, 0.047, 0.05, 0.88)
		var s := on.size
		on.draw_polygon(PackedVector2Array([Vector2.ZERO, Vector2(s.x * 0.55, 0), s * Vector2(0.55, 1), Vector2(0, s.y)]), PackedColorArray([d, d, d, d]))
		on.draw_polygon(PackedVector2Array([Vector2(s.x * 0.55, 0), Vector2(s.x, 0), s, s * Vector2(0.55, 1)]), PackedColorArray([d, Color(d, 0), Color(d, 0), d]))
	row.draw.connect(band.bind(row))
	var wide := minf(size.x - 136 - 88, 430)
	row.size.x = wide
	var fit := func() -> void:
		row.size = Vector2(wide, row.get_combined_minimum_size().y)
		row.position = Vector2(136 + (size.x - 224 - wide) / 2, size.y - 60 - row.size.y)
	row.minimum_size_changed.connect(fit, CONNECT_DEFERRED)
	fit.call_deferred()
