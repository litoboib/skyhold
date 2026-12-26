# How full something is: a groove with a filled part.
extends Control

var share := 0.0
var col := Color("5fae74")


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color("0b0c0e"))
	if share > 0:
		draw_rect(Rect2(1, 1, maxf(1, (size.x - 2) * share), size.y - 2), col)
	draw_rect(Rect2(0.5, 0.5, size.x - 1, size.y - 1), Color("4d4a42"), false, 1)


func set_share(to: float) -> void:
	if absf(to - share) > 0.001:
		share = clampf(to, 0, 1)
		queue_redraw()
