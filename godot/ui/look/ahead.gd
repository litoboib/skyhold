# One of every kind of thing the pages draw (a filled shape, a line, a framed panel, a picture, letters), drawn once behind
# the start screen. A phone makes its graphics ready for a kind the first time it is drawn, and stood still a moment at
# the first map and the first battle, whose buttons and lines were the first of their kind
# (tools/godot-check/ui/real/stalls.gd).
extends Control

const Iron := preload("res://ui/look/iron.gd")
const PICTURES := 4  # drawn so often, then it goes

var _left := PICTURES


func _init() -> void:
	size = Vector2(16, 16)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _process(_dt: float) -> void:
	_left -= 1
	queue_redraw()
	if _left < 0:
		queue_free()


func _draw() -> void:
	var c := Color(1, 1, 1, 0.02)
	var three := PackedVector2Array([Vector2(0, 0), Vector2(8, 0), Vector2(4, 8)])
	var dots := Image.create(4, 4, false, Image.FORMAT_RGBA8)
	dots.fill(c)
	var picture := ImageTexture.create_from_image(dots)
	# filled, with and without a picture
	draw_rect(Rect2(0, 0, 8, 8), c)
	draw_rect(Rect2(0, 0, 8, 8), c, false, 1.0)
	draw_texture_rect(picture, Rect2(0, 0, 8, 8), false, c)
	draw_texture_rect_region(picture, Rect2(0, 0, 8, 8), Rect2(0, 0, 2, 2), c)
	draw_colored_polygon(three, c)
	draw_polygon(three, PackedColorArray([c, c, c]), three, picture)
	draw_circle(Vector2(4, 4), 4, c)
	draw_circle(Vector2(4, 4), 4, c, false, 1.0, true)
	# lines: thin, wide, smooth, in pieces, round
	draw_line(Vector2.ZERO, Vector2(8, 8), c)
	draw_line(Vector2.ZERO, Vector2(8, 8), c, 2.0, true)
	draw_dashed_line(Vector2.ZERO, Vector2(8, 8), c, 1.0, 2.0)
	draw_polyline(three, c, 1.0)
	draw_polyline(three, c, 2.0, true)
	draw_multiline(three.slice(0, 2), c, 1.0)
	draw_arc(Vector2(4, 4), 4, 0, PI, 8, c, 2.0, true)
	draw_arc(Vector2(4, 4), 4, 0, PI, 8, c, 1.0)
	for n in [1, 2, 3]:
		draw_primitive(three.slice(0, n), PackedColorArray([c, c, c]).slice(0, n), three.slice(0, n))
	draw_primitive(three.slice(0, 3), PackedColorArray([c, c, c]), three, picture)
	# panels: plain with round corners, a rim and a shadow; and framed with a picture
	var flat := StyleBoxFlat.new()
	flat.bg_color = c
	flat.set_corner_radius_all(3)
	flat.set_border_width_all(1)
	flat.border_color = c
	flat.shadow_size = 2
	flat.shadow_color = c
	draw_style_box(flat, Rect2(0, 0, 12, 12))
	var framed := StyleBoxTexture.new()
	framed.texture = picture
	framed.set_texture_margin_all(1)
	draw_style_box(framed, Rect2(0, 0, 12, 12))
	for look: String in Iron.LOOKS:
		draw_style_box(Iron.look(look), Rect2(0, 0, 16, 16))
	# letters, plain and with an edge
	for kind: String in ["plain", "bold", "head"]:
		var font := Iron.font(kind)
		draw_string(font, Vector2(0, 12), "Aa", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, c)
		draw_string_outline(font, Vector2(0, 12), "Aa", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, 2, c)
