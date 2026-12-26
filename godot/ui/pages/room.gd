# Inside a building (js/interior.js), over the room itself: its name and ways out along the top, the stick, the
# button beside whoever is near, and what is said of them; or, while furnishing, the furniture to choose from.
# state: { name, build: whether furnishing, panel: { parts } or none, near, names: as pages/street.gd }
# Asks "steer", "tap" and the rest of touch/fingers.gd; "build", "leave", "near", and what the panel asks.
extends "res://ui/pages/street.gd"


func build() -> void:
	names = Names.new()
	add_child(names)
	names.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hands = Fingers.new()
	hands.name = "Fingers"
	hands.asked.connect(ask)
	add_child(hands)
	hands.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var makes: bool = state.get("build", false)
	hands.sticks = not makes
	hands.stick.visible = hands.sticks
	var o := {fill = false, size = 14, wrap = false, low = 42, wide = 84}
	var top := K.panel("rail", K.row([K.bold(state.name, {size = 16}), K.button(t("in.build"), asks("build"), K.merged(o, {kind = "choice", on = makes})), K.go(t("in.leave"), asks("leave"), o)], 6), [10, 4])
	hands.add_child(top)
	K.settle(top, size.x, func(c: Control) -> void: c.position = Vector2.ZERO)
	if state.get("panel"):
		if makes:
			beside_room()
		else:
			told()
	if state.get("near"):
		beside()
	names.put(state.get("names", []), [Rect2(0, 0, size.x, 56)])


## The furniture, down the right side.
func beside_room() -> void:
	var body := K.scroll(K.inset(K.col(Parts.make(state.panel.parts, ask), 7), [0, 0, 6, 0]))
	body.name = "Pages"
	var p := K.panel("slab", body, 10)
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	hands.add_child(p)
	var wide := minf(size.x * 0.46, 280 * lerpf(1, Iron.ts, 0.7))
	p.position = Vector2(size.x - wide - 8, 58)
	p.size = Vector2(wide, size.y - 66)


## What was picked or has just happened, low on the screen beside the stick.
func told() -> void:
	var p := K.panel("glass", K.col(Parts.make(state.panel.parts, ask), 6), 10)
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	hands.add_child(p)
	K.settle(p, minf(size.x - 148 - 84, 520), func(c: Control) -> void: c.position = Vector2(148, size.y - 8 - c.size.y))
