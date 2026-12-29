# What every screen has in common. A screen holds no rules: it is given what to show (`state`, a
# dictionary, described at the top of each) and says what the player asked for (`asked`).
extends Control

const Iron := preload("res://ui/look/iron.gd")
const Art := preload("res://ui/art.gd")
const Face := preload("res://ui/face.gd")
const K := preload("res://ui/kit.gd")
const Words := preload("res://ui/words.gd")

## What the player wants: a word for it, and what it is about.
signal asked(what: String, with: Dictionary)

var state := {}
var built_for := Vector2.ZERO
var was_at := {}  # where each part that scrolls stood before it was drawn anew: { its name: Vector2i }
var _placed := 0  # the picture (frame) by which what was drawn last stands where it was


## Shows this. Asked again with other facts it is drawn anew, where it was scrolled to.
func show_state(to: Dictionary) -> void:
	state = to
	built_for = size
	var at := {}
	if Engine.get_process_frames() < _placed:
		at = was_at  # (Drawn twice at once: what was drawn just now does not stand where it belongs yet.)
	else:
		for s in find_children("*", "ScrollContainer", true, false):
			at[str(s.name)] = Vector2i(s.scroll_horizontal, s.scroll_vertical)
	_placed = Engine.get_process_frames() + 2
	was_at = at
	K.clear(self)
	build()
	for s in find_children("*", "ScrollContainer", true, false):
		if at.has(str(s.name)) and at[str(s.name)] != Vector2i.ZERO:
			put_back.call_deferred(s, at[str(s.name)])


func put_back(s: ScrollContainer, at: Vector2i) -> void:
	if is_instance_valid(s) and is_inside_tree():
		await get_tree().process_frame
	if is_instance_valid(s):
		s.scroll_horizontal = at.x
		s.scroll_vertical = at.y


## Every screen says here what it is made of.
func build() -> void:
	pass


func ask(what: String, with := {}) -> void:
	asked.emit(what, with)


## The same, ready to be a button's tap.
func asks(what: String, with := {}) -> Callable:
	return func() -> void: ask(what, with)


static func t(key: String, parts := {}) -> String:
	return Words.t(key, parts)


## Fills the whole of this screen with c.
func whole(c: Control) -> Control:
	add_child(c)
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	return c


## Puts c at a corner: x and y from the left and top, or from the right and bottom if below zero
## (-0.0 is the very edge). wide or high 0: as large as it needs to be.
func corner(c: Control, x: float, y: float, wide := 0.0, high := 0.0) -> Control:
	add_child(c)
	var right := x < 0 or is_zero_approx(x) and 1 / x < 0
	var low := y < 0 or is_zero_approx(y) and 1 / y < 0
	c.anchor_left = 1.0 if right else 0.0
	c.anchor_right = c.anchor_left
	c.anchor_top = 1.0 if low else 0.0
	c.anchor_bottom = c.anchor_top
	c.grow_horizontal = Control.GROW_DIRECTION_BEGIN if right else Control.GROW_DIRECTION_END
	c.grow_vertical = Control.GROW_DIRECTION_BEGIN if low else Control.GROW_DIRECTION_END
	c.offset_left = x - wide if right else x
	c.offset_right = x if right else x + wide
	c.offset_top = y - high if low else y
	c.offset_bottom = y if low else y + high
	return c


func low_screen() -> bool:
	return size.y <= 460


func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED and not state.is_empty() and is_inside_tree():
		resized_to()


## (A phone that is unfolded, or a window pulled larger. Those that lay themselves out by hand do it here.)
func resized_to() -> void:
	if size != built_for:
		anew.call_deferred()


func anew() -> void:
	if size != built_for:
		show_state(state)


## The way to a party that is out in the Mist: state.trip says how they are, tripAsks lights it.
func trip_button() -> Button:
	var m := K.button(state.trip, asks("trip"), {kind = "choice", on = state.get("tripAsks", false), size = 11, wrap = true, low = 48})
	for s: String in ["normal", "hover"]:
		m.add_theme_stylebox_override(s, Iron.look("btn", [2, 3]))
	for s: String in ["pressed", "hover_pressed"]:
		m.add_theme_stylebox_override(s, Iron.look("on", [2, 3]))
	return m
