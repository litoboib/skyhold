# The town's journal, over nearly the whole screen: its pages down the left, what the open one says on
# the right (js/journal.js).
# state: { head, title, hard: "Hardcore" for the mark of such a town, tabs: [ tap ], parts: the open page
#   (look/parts.gd) }. Asks "close" and what the parts ask.
extends "res://ui/page.gd"

const Parts := preload("res://ui/look/parts.gd")


func build() -> void:
	var dark := ColorRect.new()
	dark.color = Color(0.04, 0.06, 0.09, 0.78)
	whole(dark)
	var tabs: Array = state.tabs.map(func(b: Dictionary) -> Control: return Parts.tap(b, ask, {kind = "choice", size = 13, wrap = false}))
	var left := K.col(
		[
			K.words(state.head, {size = 11, col = Iron.MUTE}),
			K.row([K.title(state.title, 18), K.button("✕", asks("close"), {fill = false, wide = 42, wrap = false, name = t("journal.close")})]),
			K.grid(tabs, 76 * Iron.ts, 5, 2)
		],
		6
	)
	if state.get("hard"):
		left.add_child(K.hard_mark(state.hard))
		left.move_child(left.get_child(-1), 2)
	left.custom_minimum_size.x = clampf(size.x * 0.3, 190, 240) * lerpf(1, Iron.ts, 0.5)
	left.size_flags_horizontal = Control.SIZE_FILL
	var side := K.scroll(left)
	side.name = "Tabs"
	side.size_flags_horizontal = Control.SIZE_FILL
	side.custom_minimum_size.x = left.custom_minimum_size.x
	var page := K.scroll(K.inset(K.col(Parts.make(state.parts, ask), 9), [0, 0, 8, 4]))
	page.name = "Pages"
	var line := ColorRect.new()
	line.color = Iron.LINE
	line.custom_minimum_size.x = 1
	var p := K.panel("slab", K.row([side, line, page], 12), 12)
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	whole(p)
	p.offset_left = 8
	p.offset_top = 8
	p.offset_right = -8
	p.offset_bottom = -8
