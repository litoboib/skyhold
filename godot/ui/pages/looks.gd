# Changing how a champion looks (js/atelier.js): their figure on the left, what can be changed on the right.
# state: { c: with the look chosen so far, name, near: only the face, tabs: [ [key, words] ], tab,
#   racks: [ { k, t, now: the words of what is chosen, list: [ { n, t, col: a colour, else words, on } ] } ], note, why }
# Asks "tab" { k }, "look" { k, n }, "shuffle", "zoom", "reset", "cancel", "apply".
extends "res://ui/page.gd"



func build() -> void:
	var dark := ColorRect.new()
	dark.color = Color(0.04, 0.06, 0.09, 0.78)
	whole(dark)
	var pic := TextureRect.new()
	pic.texture = Face.close(state.c, 300) if state.get("near") else Face.tall(state.c, 300)
	pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	pic.size_flags_vertical = Control.SIZE_EXPAND_FILL
	pic.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var o := {size = 13, wrap = true}
	var left := K.col(
		[
			K.mute(t("look.kicker"), {size = 11}),
			K.title(state.name, 18),
			K.panel("inner", pic, 4),
			K.grid([K.button(t("look.shuffle"), asks("shuffle"), o), K.button(t("look.full" if state.get("near") else "look.close"), asks("zoom"), o)], 90 * Iron.ts, 5, 2)
		],
		4
	)
	left.get_child(2).size_flags_vertical = Control.SIZE_EXPAND_FILL
	var racks: Array = []
	for r: Dictionary in state.racks:
		racks.append(K.row([K.bold(r.t, {size = 13}), K.mute(r.now, {size = 13, right = true})]))
		var list: Array = []
		for q: Dictionary in r.list:
			if q.get("col"):
				var b := K.button("", asks("look", {k = r.k, n = q.n}), {kind = "bare", fill = false, wide = 42, low = 42, name = q.t})
				var s := Panel.new()
				s.add_theme_stylebox_override("panel", Iron.box({top = Color(q.col), low = Color(q.col), edge = Iron.RING if q.get("on") else Color("5a5348"), wide = 3.0 if q.get("on") else 1.0, round = 18.0}))
				s.mouse_filter = Control.MOUSE_FILTER_IGNORE
				b.add_child(s)
				s.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT, Control.PRESET_MODE_MINSIZE, 3)
				list.append(b)
			else:
				list.append(K.button(q.t, asks("look", {k = r.k, n = q.n}), {kind = "choice", on = q.get("on", false), size = 13, fill = false, wrap = false}))
		racks.append(K.flow(list, 5))
	if state.get("note"):
		racks.append(K.mute(state.note))
	var page := K.scroll(K.inset(K.col(racks, 6), [0, 0, 6, 0]))
	page.name = "Pages"
	var tabs: Array = state.tabs.map(func(q: Array) -> Control: return K.button(q[1], asks("tab", {k = q[0]}), {kind = "choice", on = q[0] == state.tab, size = 13, wrap = false}))
	var foot := K.row([K.button(t("look.reset"), asks("reset"), {size = 13, low = 44}), K.button(t("look.cancel"), asks("cancel"), {size = 13, low = 44}), K.go(t("look.apply"), asks("apply"), {size = 14, low = 44})], 6)
	var right: Array = [K.grid(tabs, 62 * Iron.ts, 5), K.rule(), page, foot]
	if state.get("why"):
		right.insert(3, K.words(state.why, {size = 13, col = Iron.BAD}))
	var p := K.panel("slab", K.row([K.grow(left, 0.36, true), K.grow(K.col(right, 6), 0.64, true)], 12), 11)
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	whole(p)
	p.offset_left = maxf(8, (size.x - 820) / 2)
	p.offset_right = -p.offset_left
	p.offset_top = maxf(8, (size.y - 460) / 2)
	p.offset_bottom = -p.offset_top
