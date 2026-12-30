# A slab over the page, which goes dark behind it. The dialogs of pages/ are made on this.
extends "res://ui/page.gd"


## wide: at most so wide (in points; grows with the text). look: its ground (look/iron.gd).
## A tap beside it asks for `away`, if there is such a thing.
func slab(inside: Control, wide: float, away := "", look := "slab", pad: Variant = 14) -> PanelContainer:
	var dark := ColorRect.new()
	dark.color = Color(0.04, 0.06, 0.09, 0.78)
	dark.name = "Dark"
	whole(dark)
	if away:
		dark.gui_input.connect(
			func(e: InputEvent) -> void:
				if e is InputEventMouseButton and e.pressed:
					ask(away)
		)
	var p := K.panel(look, inside, pad)
	p.name = "Slab"
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(p)
	p.set_meta("wide", wide)
	p.minimum_size_changed.connect(place.bind(p))
	# (Words that wrap ask for less height once they have their width.)
	var scrolls: Control = p.find_child("Body", true, false)
	if scrolls:
		scrolls.get_child(0).minimum_size_changed.connect(place.bind(p), CONNECT_DEFERRED)
	place.call_deferred(p)
	return p


func place(p: PanelContainer) -> void:
	if not is_instance_valid(p) or not is_inside_tree():
		return
	var room := size - Vector2(16, 16)
	var wide := minf(room.x, float(p.get_meta("wide")) * lerpf(1, Iron.ts, 0.6))
	p.size = Vector2(wide, 0)
	# (A page within that can scroll asks for no height of its own: it gets what is left.)
	var body: Control = p.find_child("Body", true, false)
	if body:
		var inner: Control = body.get_child(0)
		body.custom_minimum_size.y = 0
		var rest := p.get_combined_minimum_size().y
		body.custom_minimum_size.y = maxf(0, minf(inner.get_combined_minimum_size().y, room.y - rest))
	p.size = Vector2(wide, minf(room.y, p.get_combined_minimum_size().y))
	p.position = ((size - p.size) / 2).round()


func resized_to() -> void:
	var p := get_node_or_null("Slab")
	if p:
		place(p)


## The part of a dialog that scrolls when the screen is too low for all of it.
func body(inside: Control) -> ScrollContainer:
	var s := K.scroll(inside)
	s.name = "Body"
	return s
