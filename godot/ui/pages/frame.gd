# The frame round every page of the game: the rail of tabs on the left, the guide's words along the
# top. Pages with it are made on this, and say what is in it with inside().
# state, besides the page's own: { tab (or rail, where tab is the page's own), say, trip (what the Mist button says, if a party is out), dot }
# Asks "go" { tab: "lobby" | "town" | "units" | "store" }, "trip".
extends "res://ui/page.gd"

const RAIL := 84.0


func build() -> void:
	var rail := PanelContainer.new()
	rail.name = "Rail"
	rail.add_theme_stylebox_override("panel", Iron.look("rail", 6))
	rail.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(rail)
	rail.set_anchors_and_offsets_preset(Control.PRESET_LEFT_WIDE)
	rail.offset_right = RAIL
	var edge := ColorRect.new()
	edge.color = Iron.TRIM2
	edge.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(edge)
	edge.set_anchors_and_offsets_preset(Control.PRESET_LEFT_WIDE)
	edge.offset_left = RAIL - 1
	edge.offset_right = RAIL
	var tabs := K.col([], 8 if size.y > 330 else 4)
	tabs.alignment = BoxContainer.ALIGNMENT_CENTER
	for tab: Array in [["lobby", "tab.lobby"], ["town", "tab.town"], ["units", "tab.units"], ["store", "tab.store"]]:
		var word := t(tab[1])
		if tab[0] == "lobby" and Iron.ts < 1.1:
			word = "‹ " + word
		var b := K.button(word, asks("go", {tab = tab[0]}), {kind = "choice", on = state.get("rail", state.get("tab", "")) == tab[0], low = 56 if not state.get("trip") or size.y > 380 else 46, size = 16})
		for s: String in ["normal", "hover", "disabled"]:
			b.add_theme_stylebox_override(s, Iron.look("btn", [2, 6]))
		for s: String in ["pressed", "hover_pressed"]:
			b.add_theme_stylebox_override(s, Iron.look("on", [2, 6]))
		snug(b, word, RAIL - 18)
		tabs.add_child(b)
		if tab[0] == "lobby" and state.get("dot"):
			b.add_child(dot())
	if state.get("trip"):
		var m := K.button(state.trip, asks("trip"), {kind = "choice", on = state.get("tripAsks", false), size = 11, wrap = true, low = 48})
		for s: String in ["normal", "hover"]:
			m.add_theme_stylebox_override(s, Iron.look("btn", [2, 3]))
		for s: String in ["pressed", "hover_pressed"]:
			m.add_theme_stylebox_override(s, Iron.look("on", [2, 3]))
		tabs.add_child(m)
	rail.add_child(tabs)
	var page := Control.new()
	page.name = "Inside"
	page.mouse_filter = Control.MOUSE_FILTER_IGNORE
	whole(page)
	page.offset_left = RAIL
	inside(page)


func dot() -> Control:
	var d := Panel.new()
	d.add_theme_stylebox_override("panel", Iron.box({top = Iron.BAD, low = Iron.BAD, edge = Color.BLACK, wide = 2.0, round = 7.0}))
	d.mouse_filter = Control.MOUSE_FILTER_IGNORE
	d.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	d.offset_left = -10
	d.offset_right = 4
	d.offset_top = -4
	d.offset_bottom = 10
	return d


## Letters just small enough for a word to stand whole in so much room (never under 11 points).
static func snug(b: Button, word: String, room: float) -> void:
	var at := b.get_theme_font_size("font_size")
	var f := Iron.font("bold")
	while at > 11 and f.get_string_size(word, HORIZONTAL_ALIGNMENT_LEFT, -1, at).x > room:
		at -= 1
	b.add_theme_font_size_override("font_size", at)


## What stands in the frame: a page writes this one. (Most call scrolled() in it.)
func inside(_room: Control) -> void:
	pass


## The guide's words, then the page's own pieces below each other, moved with a finger.
func scrolled(room: Control, pieces: Array, foot: Control = null) -> void:
	var s := K.scroll(K.inset(K.col(([guide()] if state.get("say") else []) + pieces), [8, 8, 10, 12]))
	s.name = "Pages"
	if foot:
		var both := K.col([s, foot], 0)
		room.add_child(both)
		both.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	else:
		room.add_child(s)
		s.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)


func guide() -> Control:
	var f := K.words("🧚", {size = 22, wrap = false})
	f.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	return K.row([f, K.panel("plate", K.words(state.say, {size = 13}), [10, 6])], 6)


## A page's title with a way back at its right end.
func heading(text: String, back := "", then := "town", with := {}) -> Control:
	var l := K.title(text, 18)
	if not back:
		return l
	return K.row([l, K.button(back, asks(then, with), {fill = false, size = 13})])


## Boxes of a number over what it counts.
func facts(list: Array) -> Control:
	var out: Array = []
	for f: Array in list:
		out.append(K.panel("plate", K.col([K.bold(f[0], {mid = true}), K.words(f[1], {size = 12, mid = true, col = Iron.MUTE})], 2), [6, 8]))
	return K.grid(out, 120 * Iron.ts, 6, list.size())
