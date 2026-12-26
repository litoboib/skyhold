# A bar to slide a finger along, 0 to 100 in fives. As high as a thumb, though its line is thin.
extends Control

const Iron := preload("res://ui/look/iron.gd")
signal moved(to: float)
signal done(to: float)
var value := 0.0
var off := false
var down := false


func _init() -> void:
	custom_minimum_size = Vector2(100, 42)
	size_flags_horizontal = Control.SIZE_EXPAND_FILL
	focus_mode = Control.FOCUS_ALL
	set_meta("tap", true)


func _draw() -> void:
	var y := size.y / 2
	var x := 9 + (size.x - 18) * value / 100
	var c := Iron.TRIM if not off else Color("5d594f")
	draw_style_box(Iron.box({top = Color("0b0c0e"), low = Color("0b0c0e"), edge = Color("5d594f"), round = 4.0}), Rect2(0, y - 4, size.x, 8))
	draw_style_box(Iron.box({top = c, low = c, round = 4.0}), Rect2(0, y - 4, x, 8))
	draw_circle(Vector2(x, y), 9, c)
	if has_focus():
		draw_arc(Vector2(x, y), 12, 0, TAU, 24, Iron.RING, 2, true)


func _gui_input(e: InputEvent) -> void:
	if off:
		return
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		down = e.pressed
		if down:
			put(e.position.x)
		else:
			done.emit(value)
		accept_event()
	elif e is InputEventMouseMotion and down:
		put(e.position.x)
		accept_event()
	elif e.is_action_pressed("ui_left") or e.is_action_pressed("ui_right"):
		value = clampf(value + (5 if e.is_action_pressed("ui_right") else -5), 0, 100)
		moved.emit(value)
		done.emit(value)
		queue_redraw()
		accept_event()


func put(x: float) -> void:
	value = clampf(snappedf((x - 9) / maxf(size.x - 18, 1) * 100, 5), 0, 100)
	moved.emit(value)
	queue_redraw()
