# A piece of gear by its own model, as large as fits here (scenes/figures/item_view.gd); a finger drawn sideways turns
# it (figItem in js/fig3d.js).
extends Control

const VIEW := "res://scenes/figures/item_view.gd"
const TURN := 0.012  # radians for each unit a finger draws

static var kept := {b = "", yaw = 0.0}  # the last one shown: a page drawn anew shows it as it was turned

var view: Control = null
var _down := false


func _init(item: Dictionary) -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	set_meta("tap", true)
	if kept.b != item.b:
		kept = {b = item.b, yaw = 0.0}
	# (Where the pages are looked at by themselves, there is no 3D.)
	if not ResourceLoader.exists(VIEW):
		return
	view = load(VIEW).new()
	add_child(view)
	view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	view.put(item)
	view.turn(kept.yaw)


func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		_down = e.pressed
		accept_event()
	elif e is InputEventMouseMotion and _down:
		kept.yaw += e.relative.x * TURN
		if view:
			view.turn(e.relative.x * TURN)
		accept_event()
