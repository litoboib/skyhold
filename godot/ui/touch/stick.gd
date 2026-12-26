# The stick: a faint outline waiting at the bottom left, and the stick itself under the thumb.
extends Control

const REACH := 50.0
## Where the outline's corner waits: from the left, from the bottom, and higher by this part of the screen's height (today's
## game has it at the bottom; the owner asked for it a little higher, 26 December 2026).
var home := Vector2(64, 60)
const HIGHER := 0.07
var held := false
var from := Vector2.ZERO
var knob := Vector2.ZERO
## Glowing, while a lesson speaks of it.
var look_at_me := false


func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE


## The place of the outline, for what must keep clear of it.
func home_rect() -> Rect2:
	return Rect2(home.x, size.y * (1 - HIGHER) - home.y - 100, 100, 100)


func _draw() -> void:
	if held:
		draw_circle(from, 50, Color(0.08, 0.12, 0.16, 0.25), true, -1, true)
		draw_arc(from, 48.5, 0, TAU, 64, Color(1, 1, 1, 0.55), 3, true)
		draw_circle(from + knob + Vector2(0, 2), 23, Color(0, 0, 0, 0.3), true, -1, true)
		draw_circle(from + knob, 22, Color(1, 1, 1, 0.75), true, -1, true)
		return
	var c := home_rect().get_center()
	draw_circle(c, 50, Color(0.08, 0.12, 0.16, 0.15), true, -1, true)
	draw_arc(c, 49, 0, TAU, 64, Color("ffd98a") if look_at_me else Color(0.82, 0.66, 0.34, 0.45), 2, true)
	draw_circle(c, 20, Color(1, 1, 1, 0.3), true, -1, true)
