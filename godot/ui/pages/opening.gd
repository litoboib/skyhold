# How a new town begins (js/openingview.js): the bells, the five who answered, the arrival, who comes along.
# state: { look: "bells", "mode" (the first question of a new town: its mode, js/modeview.js), "cast" or "town",
#   top: the words above, away: whether ✕ shows, modes: [ { m, t, lead, lines, on, hard } ],
#   remode: { t, note, hard } the mode chosen, to change it,
#   cast: [ { c, kind, on } ], solid: the figures stand there in 3D already, you, crowd: [ c ],
#   who: c, name, words, more, gift: { pic, t }, acts: [ taps ], input: { label, text, why } }
# Asks "lobby", "who" { i }, "mode" { m }, "remode", "name" { v }, "dice", and what the buttons ask.
extends "res://ui/page.gd"

const Parts := preload("res://ui/look/parts.gd")


func build() -> void:
	if not state.get("solid"):
		var sky := TextureRect.new()
		sky.texture = light(state.look)
		sky.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		sky.mouse_filter = Control.MOUSE_FILTER_IGNORE
		whole(sky)
	if state.look == "bells":
		bells()
	else:
		var band := say()
		var lay := (modes if state.look == "mode" else figures).bind(band)
		band.resized.connect(lay, CONNECT_DEFERRED)
		lay.call_deferred()
	if state.get("top"):
		var p := K.panel("plate", K.title(state.top, 21, {wrap = false}), [18, 2])
		add_child(p)
		p.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP, Control.PRESET_MODE_MINSIZE, 8)
		p.grow_horizontal = Control.GROW_DIRECTION_BOTH
		if state.get("remode"):
			remode(p)
	if state.get("away"):
		corner(K.button("✕", asks("lobby"), {kind = "bare", wide = 44, low = 44, name = t("open.lobby")}), -6, 4, 44, 44)


static func light(look: String) -> Texture2D:
	var g := Gradient.new()
	var made := GradientTexture2D.new()
	made.gradient = g
	made.fill = GradientTexture2D.FILL_RADIAL
	match look:
		"bells":
			g.offsets = [0, 0.42, 0.75]
			g.colors = [Color("4a1f14"), Color("190d12"), Color("07060b")]
			made.fill_from = Vector2(0.5, 1.2)
			made.fill_to = Vector2(1.4, 1.2)
		"mode":
			g.offsets = [0, 0.45, 0.8]
			g.colors = [Color("33202a"), Color("150e17"), Color("07060b")]
			made.fill_from = Vector2(0.5, 1.2)
			made.fill_to = Vector2(1.4, 1.2)
		"cast":
			g.offsets = [0, 0.4, 0.75]
			g.colors = [Color("2e2352"), Color("171230"), Color("0b0a14")]
			made.fill_from = Vector2(0.5, 0.52)
			made.fill_to = Vector2(1.15, 0.52)
		_:
			g.offsets = [0, 0.3, 0.68, 1]
			g.colors = [Color("b99cff"), Color("5b3fb0"), Color("1a1238"), Color("0b0a14")]
			made.fill_from = Vector2(0.5, 0.36)
			made.fill_to = Vector2(1.2, 0.36)
	made.width = 256
	made.height = 128
	return made


func buttons() -> Array:
	return state.get("acts", []).map(func(b: Dictionary) -> Control: return Parts.tap(b, ask, {kind = b.get("kind", "go"), low = 44, wide = 118, fill = false, wrap = false}))


func bells() -> void:
	var row := K.row(buttons(), 12)
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	var all := K.col([K.title(state.words, 25, {mid = true}), row], 26)
	all.alignment = BoxContainer.ALIGNMENT_CENTER
	whole(K.inset(all, [maxf(24, size.x * 0.09), 20]))


func say() -> Control:
	var row := K.row([], 12)
	if state.get("who"):
		var face := TextureRect.new()
		face.texture = Face.close(state.who, 62)
		face.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		face.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
		face.custom_minimum_size = Vector2(62, 62) if size.x > 700 else Vector2(52, 52)
		face.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var f := K.panel("inner", face, 1)
		f.size_flags_horizontal = Control.SIZE_FILL
		f.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		row.add_child(f)
	var said := K.col([], 2)
	said.alignment = BoxContainer.ALIGNMENT_CENTER
	if state.get("input"):
		var q: Dictionary = state.input
		var line := LineEdit.new()
		line.text = q.text
		line.max_length = 14
		line.custom_minimum_size = Vector2(150, 44)
		line.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		line.text_changed.connect(func(v: String) -> void: ask("name", {v = v}))
		said.add_child(K.words(q.label, {size = 13, col = Iron.TITLE}))
		said.add_child(K.row([line, K.button("🎲", asks("dice"), {fill = false, wide = 48, low = 44, name = t("hero.random")})], 6))
		if q.get("why"):
			said.add_child(K.words(q.why, {size = 13, col = Iron.BAD}))
	else:
		if state.get("name"):
			said.add_child(K.bold(state.name, {size = 14, col = Iron.TITLE}))
		said.add_child(K.words(state.words, {size = 16}))
		if state.get("more"):
			said.add_child(K.mute(state.more, {size = 13}))
		if state.get("gift"):
			said.add_child(K.row([K.pic(state.gift.pic, 34, 34), K.bold(state.gift.t, {size = 13, col = Iron.TITLE})], 8))
	row.add_child(said)
	var many := buttons()
	if many:
		var acts: Control = K.row(many, 6) if state.look == "cast" and size.x > 700 else K.col(many, 6, false)
		acts.size_flags_horizontal = Control.SIZE_FILL
		acts.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		if state.look == "cast" and size.x > 700:
			many.reverse()
			for b: Control in many:
				acts.move_child(b, -1)
		row.add_child(acts)
	var p := K.panel("slab", row, [12, 9])
	p.name = "Say"
	p.custom_minimum_size.y = 82 if state.look == "cast" else 0
	add_child(p)
	var wide := minf(size.x - 24, 860)
	p.size = Vector2(wide, 0)
	var fit := func() -> void:
		p.size = Vector2(wide, p.get_combined_minimum_size().y)
		p.position = Vector2((size.x - wide) / 2, size.y - 10 - p.size.y)
	p.minimum_size_changed.connect(fit, CONNECT_DEFERRED)
	fit.call_deferred()
	return p


## The two modes side by side between the words above and the words below, the picked one lit.
func modes(band: Control, px := 15.0) -> void:
	if not is_instance_valid(band) or band.position.y < 60:
		return
	var had := get_node_or_null("Modes")
	if had:
		remove_child(had)
		had.queue_free()
	var top := 12 + 21 * 1.3 * Iron.ts + 8
	var wide := minf(size.x - 24, 860)
	var free := band.position.y - top - 6
	var room := Rect2((size.x - wide) / 2, top + maxf(0, free - 340) / 2, wide, minf(340, free))
	var row := K.row(state.modes.map(mode_card.bind(minf(px, 17 / Iron.ts))), 10)
	row.name = "Modes"
	add_child(row)
	move_child(row, 1)
	row.position = room.position
	row.size = room.size
	# (The words as large as the room lets them be: how high they stand is known once they are laid out.)
	if px > 9:
		await get_tree().process_frame
		if is_instance_valid(row) and row.get_parent() == self and row.get_combined_minimum_size().y > room.size.y + 0.5:
			modes(band, px - 1)


func mode_card(q: Dictionary, px: float) -> Control:
	var head := K.row([K.title(q.t, px + 5, {wrap = false})], 7)
	if q.get("hard"):
		head.add_child(K.pennant(px + 6))
		head.move_child(head.get_child(1), 0)
	var lines: Array = [head, K.bold(q.lead, {size = px, col = Color("ffab93") if q.get("hard") else Iron.TITLE})]
	for l: String in q.lines:
		lines.append(K.words(l, {size = px, col = Color("e2d5bb")}))
	var inside := K.col(lines, 3 * Iron.ts, false)
	var b := K.card(inside, asks("mode", {m = q.m}), "slab", [12, 7], q.get("on", false))
	b.name = "Mode_" + q.m
	b.accessibility_name = q.t
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.size_flags_vertical = Control.SIZE_FILL
	return b


## The mode chosen, under the words above: a tap takes the choice back, while nobody lives here yet.
func remode(plate: Control) -> void:
	var q: Dictionary = state.remode
	var line := ColorRect.new()
	line.color = Color("c9b795")
	line.custom_minimum_size.y = 1
	line.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var words := K.col([K.words(q.t, {size = 13, wrap = false}), K.words(q.note, {size = 13, wrap = false, col = Color("c9b795")}), line], 0)
	var row := K.row([words], 6)
	if q.get("hard"):
		row.add_child(K.pennant(19))
		row.move_child(row.get_child(1), 0)
	var b := K.button("", asks("remode"), {kind = "bare", low = 44, name = "%s: %s" % [q.t, q.note], fill = false})
	K.holding(b, row, [6, 0])
	b.name = "Remode"
	corner(b, 8, 4)
	# (Where the words above leave it no room beside them, they move over and are set a little smaller: under them it
	# would lie on the first of the five.)
	var head: Label = plate.find_children("*", "Label", true, false)[0]
	var place := func() -> void:
		if not is_instance_valid(b) or not is_instance_valid(plate):
			return
		var full := Iron.px(21)
		var long := head.get_theme_font("font").get_string_size(head.text, HORIZONTAL_ALIGNMENT_LEFT, -1, full).x
		var from := b.position.x + b.size.x + 6
		var to := size.x - 52
		var edge := plate.size.x - head.size.x
		if (size.x - long - edge) / 2 >= from:
			return
		head.add_theme_font_size_override("font_size", mini(full, maxi(Iron.px(12), int(full * (to - from - edge) / long))))
		plate.offset_left = (from + to) / 2 - size.x / 2
		plate.offset_right = plate.offset_left
	place.call_deferred()
	resized.connect(place, CONNECT_DEFERRED)


## The figures between the words above and the words below.
func figures(band: Control) -> void:
	if not is_instance_valid(band) or band.position.y < 60:
		return
	var had := get_node_or_null("Figures")
	if had:
		remove_child(had)
		had.queue_free()
	var top := 48.0
	var room := Rect2(0, top, size.x, band.position.y - top - 4)
	var all := Control.new()
	all.name = "Figures"
	all.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(all)
	move_child(all, 1)
	if state.look == "cast":
		var n: int = state.cast.size()
		for i in n:
			var q: Dictionary = state.cast[i]
			var words := K.col([K.bold(q.c.name, {size = 15, mid = true, col = Color("ffdf9b") if q.get("on") else Iron.INK, shade = true}), K.words(q.kind, {size = 12.5, mid = true, col = Color("c9b795"), shade = true})], 0)
			var b := K.button("", asks("who", {i = i}), {kind = "bare", name = q.c.name})
			all.add_child(b)
			b.position = Vector2(room.size.x * i / n, room.position.y)
			b.size = Vector2(room.size.x / n, room.size.y)
			var foot := words.get_combined_minimum_size().y + 4
			if not state.get("solid"):
				b.add_child(figure(q.c, Rect2(0, 0, b.size.x, room.size.y - foot), q.get("on", false)))
			b.add_child(words)
			K.quiet(words)
			words.position = Vector2(2, room.size.y - foot)
			words.size.x = b.size.x - 4
			if q.get("on"):
				var line := ColorRect.new()
				line.color = Color("d8b06a")
				line.mouse_filter = Control.MOUSE_FILTER_IGNORE
				b.add_child(line)
				line.position = Vector2(b.size.x * 0.2, room.size.y - 3)
				line.size = Vector2(b.size.x * 0.6, 2)
	elif state.get("you") and not state.get("solid"):
		var h := band.position.y
		all.add_child(figure(state.you, Rect2(0, h * 0.1, size.x, h * 0.52), true))
		var step := h * 0.22
		var n: int = state.crowd.size()
		for i in n:
			all.add_child(figure(state.crowd[i], Rect2(size.x / 2 + (i - n / 2.0) * step, h * 0.68, step, h * 0.24), false))


func figure(c: Dictionary, r: Rect2, ring: bool) -> Control:
	var on := Control.new()
	on.mouse_filter = Control.MOUSE_FILTER_IGNORE
	on.position = r.position
	on.size = r.size
	var pic := Face.tall(c, r.size.y)
	on.draw.connect(
		func() -> void:
			var high := minf(r.size.y, r.size.x * 1.5)
			on.draw_texture_rect(pic, Rect2((r.size.x - high / 1.5) / 2, r.size.y - high, high / 1.5, high), false, Color.WHITE if ring or state.look != "cast" else Color(1, 1, 1, 0.85))
			if ring:
				on.draw_set_transform(Vector2(r.size.x / 2, r.size.y - high / 2), 0, Vector2(0.7, 1) if state.look != "cast" else Vector2(0.88, 1))
				on.draw_arc(Vector2.ZERO, high / 2 - 2, 0, TAU, 64, Color("ffe2a6"), 3, true)
	)
	return on
