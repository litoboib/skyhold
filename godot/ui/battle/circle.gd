# One round button of a battle: the great one, a skill, a potion. What a finger on it means is the
# wheel's to say (wheel.gd).
# o: { kind: "big" "skill" "pot" "more" "none", pic (a drawing's name) or sign (an emoji), name,
#   wait (how much of its rest is left, 0 to 1), say (over it: seconds, or the mana it needs),
#   off, dry, now, ripe, thru, count, mana }
extends Control

const Iron := preload("res://ui/look/iron.gd")
const Art := preload("res://ui/art.gd")
const K := preload("res://ui/kit.gd")
const WELL := '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="g" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></radialGradient></defs><circle cx="50" cy="50" r="49" fill="url(#g)"/></svg>'
# (A skill's well glows in its own colour behind the picture, and every rim is bevelled metal with a gloss over it:
# the owner, 31 December 2026, after Diablo Immortal's.)
const LIT := '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="g" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="%s"/><stop offset=".55" stop-color="%s"/><stop offset="1" stop-color="#0b0c10"/></radialGradient></defs><circle cx="50" cy="50" r="49" fill="url(#g)"/></svg>'
const RIM := '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset=".5" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><circle cx="50" cy="50" r="%s" fill="url(#s)"/><circle cx="50" cy="50" r="%s" fill="none" stroke="#000" stroke-opacity=".75" stroke-width="%s"/><circle cx="50" cy="50" r="%s" fill="none" stroke="url(#m)" stroke-width="%s"/><circle cx="50" cy="50" r="49.4" fill="none" stroke="#000" stroke-opacity=".8" stroke-width="1.2"/></svg>'

var o := {}
var held := false:
	set(to):
		held = to
		queue_redraw()
var off_call := false:  # the thumb is back on it: let go, it is called off
	set(to):
		off_call = to
		queue_redraw()
var wheel: Control
var words: Label
var sign: Label
var count: Label


func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	set_meta("tap", true)


func put(to: Dictionary) -> void:
	if to == o:
		return
	o = to
	tooltip_text = o.get("name", "")
	sign = said(sign, o.get("sign", ""), {size = 39 * size.x / 87 if o.kind == "big" else 24 * size.x / 51})
	words = said(words, o.get("say", ""), {kind = "bold", size = 13, col = Color("a9d2ff") if o.get("dry") else Color.WHITE, shade = true})
	count = said(count, str(int(o.count)) if o.get("count") else "", {kind = "bold", size = 13, shade = true})
	for l: Label in [sign, words]:
		if l:
			l.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
			l.set_meta("over", true)
	if words:
		# (What it lacks takes two lines; seconds take one.)
		words.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART if " " in words.text else TextServer.AUTOWRAP_OFF
		words.add_theme_font_size_override("font_size", mini(Iron.px(13), 15) if " " in words.text else Iron.px(13))
	if count:
		count.set_meta("over", true)
		count.set_anchors_and_offsets_preset(PRESET_BOTTOM_RIGHT, PRESET_MODE_MINSIZE, 3)
	var c := Color(0.62, 0.62, 0.62) if o.get("off") and not o.get("dry") else Color.WHITE
	c.a = 0.45 if o.get("thru") else (0.8 if o.kind == "none" else 1.0)
	modulate = c
	queue_redraw()


func said(l: Label, text: String, how: Dictionary) -> Label:
	if text.is_empty():
		if l:
			l.queue_free()
		return null
	if not l:
		how.merge({mid = true, wrap = false})
		l = K.words(text, how)
		add_child(l)
	l.text = text
	l.add_theme_color_override("font_color", how.get("col", Color.WHITE))
	return l


func touches(at: Vector2) -> bool:
	return at.distance_to(get_global_rect().get_center()) <= size.x / 2 + 2


func finger_down(id: int, at: Vector2) -> void:
	if o.kind != "none":
		wheel.pressed_on(self, id, at)


func finger_move(id: int, at: Vector2) -> void:
	if o.kind != "none":
		wheel.slid(self, id, at)


func finger_up(id: int, at: Vector2, time: float) -> void:
	if o.kind != "none":
		wheel.let_go(self, id, at, time)


func finger_lost(id: int) -> void:
	if o.kind != "none":
		wheel.lost(self, id)


func _draw() -> void:
	if o.is_empty():
		return
	var mid := size / 2
	var r := size.x / 2
	var big: bool = o.kind == "big"
	var ring := Color("8d8a80")
	if big:
		ring = Iron.TRIM
	elif o.kind == "none":
		ring = Color("45433d")
	elif o.kind == "pot":
		ring = Iron.BLUE if o.get("mana") else Iron.RED
	if o.get("dry"):
		ring = Color("3f7fd6")
	var halo := Color.TRANSPARENT
	if off_call:
		ring = Color("ff7a5c")
	elif held:
		ring = Color("fff3c8")
		halo = Color("ffd34d")
	elif o.get("now"):
		ring = Color("e6b8ff")
		halo = Color("b06bff")
	elif o.get("ripe"):
		ring = Color("ffc9b8")
		halo = Color("ff5a3c")
	draw_circle(mid + Vector2(0, 2), r + 1, Color(0, 0, 0, 0.4), true, -1, true)
	if halo.a > 0:
		draw_arc(mid, r + 1.5, 0, TAU, 48, halo, 3, true)
		for i in 3:
			draw_arc(mid, r + 4 + i * 2, 0, TAU, 48, Color(halo, 0.35 - i * 0.1), 2.5, true)
	if o.kind == "none":
		draw_circle(mid, r - 1, Color("050506"), true, -1, true)
	else:
		var glow: String = Art.Drawings.GLOW.get(o.get("pic", ""), "")
		if glow:
			# (Dimmer behind a drawn one, which is of that colour itself.)
			var c := Color(glow)
			var lit: bool = Art.Drawings.PAINTED.has(o.pic)
			var tones := ["#" + (c.lightened(0.12) if lit else c.darkened(0.45)).to_html(false), "#" + c.darkened(0.62 if lit else 0.8).to_html(false)]
			draw_texture_rect(Art.draw("lit" + tones[0], LIT % tones, size.x), Rect2(Vector2.ZERO, size), false)
		else:
			var tones: Array = ["#54431f", "#14100a"] if big else ["#3a3f47", "#101114"]
			draw_texture_rect(Art.draw("well" + tones[0], WELL % tones, size.x), Rect2(Vector2.ZERO, size), false)
	var w := 4.5 if big else 3.5
	if o.get("pic"):
		# (They fill their circles, as in Diablo Immortal: the owner, 31 December 2026. A painted one goes to the ring.)
		var full: bool = Art.Drawings.PAINTED.has(o.pic)
		var high := size.x * (0.95 if full else minf(0.74 * Iron.ts, 0.83) if big else 0.59 if o.kind == "pot" else minf(0.72 * Iron.ts, 0.8))
		var t := Art.painted(o.pic, high, true) if full else Art.get_pic(o.pic, high)
		if t:
			var part := t.get_size() * (high / t.get_size().y)
			draw_texture_rect(t, Rect2(mid - part / 2, part), false, Color(1, 1, 1, 0.3 if o.get("dry") else 1.0))
	# The rim over it all: light above, dark below, a dark line inside it, and a gloss on the upper half of the well.
	var wide := w * 100 / size.x
	var metal := ["#" + ring.lightened(0.5).to_html(false), "#" + ring.to_html(false), "#" + ring.darkened(0.6).to_html(false)]
	var rim := RIM % (metal + ["%.2f" % (49.4 - wide), "%.2f" % (49.4 - wide), "1.6", "%.2f" % (49.4 - wide / 2), "%.2f" % wide])
	draw_texture_rect(Art.draw("rim%s%d" % [metal[1], int(big)], rim, size.x), Rect2(Vector2.ZERO, size), false)
	var wait: float = clampf(o.get("wait", 0.0), 0, 1)
	if wait > 0.99:
		draw_circle(mid, r - w, Color(0, 0, 0, 0.65), true, -1, true)
	elif wait > 0.01:
		var pts := PackedVector2Array([mid])
		var n := maxi(2, int(40 * wait))
		for i in n + 1:
			pts.append(mid + Vector2.UP.rotated(TAU * wait * i / n) * (r - w))
		draw_colored_polygon(pts, Color(0, 0, 0, 0.65))
