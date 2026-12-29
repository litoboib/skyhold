# A box that opens a list to choose one from.
extends Button

const Iron := preload("res://ui/look/iron.gd")
const K := preload("res://ui/kit.gd")
var list := []  # [[value, words], ...]
var chosen: Callable
var open: Control
static var shown: Control  # the list that is open, if one is


static func make(choices: Array, now: Variant, then: Callable) -> Button:
	var b: Button = load("res://ui/look/pick.gd").new()
	b.list = choices
	b.chosen = then
	b.custom_minimum_size.y = K.THUMB
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	b.mouse_filter = Control.MOUSE_FILTER_PASS
	b.add_theme_font_override("font", Iron.font())
	b.add_theme_font_size_override("font_size", Iron.px(14))
	for s: String in ["normal", "hover", "pressed", "hover_pressed"]:
		b.add_theme_stylebox_override(s, Iron.look("btn", [10, 7, 30, 7]))
	for c: Array in choices:
		if c[0] == now:
			b.text = c[1]
	b.set_meta("now", now)
	b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	b.pressed.connect(b.show_list)
	return b


func _draw() -> void:
	var at := Vector2(size.x - 22, size.y / 2 - 3)
	draw_polyline([at, at + Vector2(6, 6), at + Vector2(12, 0)], Iron.TRIM, 2, true)


func show_list() -> void:
	if open:
		return shut()
	open = Control.new()
	shown = open
	open.name = "PickList"
	open.theme = Iron.theme()
	open.top_level = true
	open.z_index = 50
	open.mouse_filter = Control.MOUSE_FILTER_STOP
	open.gui_input.connect(
		func(e: InputEvent) -> void:
			if e is InputEventMouseButton and e.pressed:
				shut()
	)
	add_child(open)
	var all := get_viewport_rect().size
	open.position = Vector2.ZERO
	open.size = all
	var rows: Array = []
	for c: Array in list:
		rows.append(K.button(c[1], choose.bind(c[0]), {kind = "choice", on = c[0] == get_meta("now")}))
	var s := K.scroll(K.col(rows, 4))
	var p := K.panel("slab_plain", s, 6)
	p.mouse_filter = Control.MOUSE_FILTER_STOP  # (a tap in the list is not one beside it, which closes it)
	open.add_child(p)
	var here := get_global_rect()
	var high := minf(all.y - 16, list.size() * (K.THUMB + 4) + 12)
	p.size = Vector2(maxf(here.size.x, 160), high)
	p.position = Vector2(minf(here.position.x, all.x - p.size.x - 8), clampf(here.end.y + 4, 8, all.y - high - 8))


func choose(v: Variant) -> void:
	shut()
	chosen.call(v)


## Whether a list is open: the page under it is not drawn anew meanwhile.
static func is_open() -> bool:
	return is_instance_valid(shown) and shown.is_inside_tree() and not shown.is_queued_for_deletion()


## Shuts the list that is open, if one is; says whether one was (Android's back button shuts it before the page).
static func shut_open() -> bool:
	if not is_open():
		return false
	shown.get_parent().shut()
	return true


func shut() -> void:
	if open:
		open.queue_free()
		open = null
