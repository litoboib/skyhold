# Nobody is left (js/unitsview.js, lostCheck): the town has fallen, or waits for the portal to bring someone.
# state: { sign, title, text, note, parts: [ look/parts.gd ], button: or none }. Asks "found".
extends "res://ui/page.gd"

const Parts := preload("res://ui/look/parts.gd")


func build() -> void:
	var ground := Panel.new()
	ground.add_theme_stylebox_override("panel", Iron.box({top = Color("17120f"), low = Color("060505"), round = 0.0}))
	whole(ground)
	var said: Array = [K.words(state.sign, {size = 40, mid = true, wrap = false}), K.title(state.title, 26, {mid = true}), K.words(state.text, {mid = true})]
	said.append_array(Parts.make(state.get("parts", []), ask))
	if state.get("note"):
		said.append(K.words(state.note, {size = 13, mid = true, col = Iron.MUTE}))
	if state.get("button"):
		said.append(K.go(state.button, asks("found"), {low = 50, size = 16}))
	var held := K.col(said, 10)
	held.custom_minimum_size.x = minf(size.x - 48, 480)
	held.alignment = BoxContainer.ALIGNMENT_CENTER
	var page := K.scroll(K.inset(K.mid(held), 16))
	page.name = "Pages"
	whole(page)
	held.get_parent().custom_minimum_size.y = size.y - 32
