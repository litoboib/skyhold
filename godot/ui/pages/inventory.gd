# The inventory (js/invview.js, dollHtml): over the whole screen, the champion on their dais with their gear
# around them, and their bag or the town's stash on the right. A pack on a trip looks the same.
# state: { who: [ champions ], at: which of them, sub: level and role, stats: the line at their feet,
#   left: six slots, right: eight (look/slot.gd), purse, cells: [ slots ], pages: { at, of }, tabs: [ { t, pic, on, k } ],
#   pots: { list: [ { k, n, on, off, name } ], t: which and how many they have }, many: as in look/parts.gd,
#   big: the piece they look at, large in the champion's place { pic, col, item: itself, if it has a model of its own },
#   parts: what is said of the piece picked, and what can be done with it (look/parts.gd) }
# Asks "who" { i }, "slot" { k }, "cell" { i }, "page" { by }, "tab" { k }, "pot" { k }, "close", "big" (away with it), and what the parts ask.
extends "res://ui/page.gd"

const Parts := preload("res://ui/look/parts.gd")
const Slot := preload("res://ui/look/slot.gd")
const Round := preload("res://ui/look/round.gd")
const Turning := preload("res://ui/look/turning.gd")
const SLOT := 45.0


func build() -> void:
	var ground := Panel.new()
	ground.add_theme_stylebox_override("panel", Iron.box({top = Color("0b0908"), low = Color("17130f"), round = 0.0}))
	ground.mouse_filter = Control.MOUSE_FILTER_IGNORE
	whole(ground)
	var both := K.row([K.grow(hall(), 1.32 if size.x > 700 else 1.18, true), K.grow(side(), 1.0, true)], 10)
	whole(K.inset(both, [8, 6, 8, 6]))


func hall() -> Control:
	var c: Dictionary = state.who[state.at]
	var name := K.title((str(c.get("crest", "☀️")) + " " if c.get("hero") else "") + c.name, 19)
	# (One line, however long the name and large the text: on a second the slots under it left the screen.)
	name.autowrap_mode = TextServer.AUTOWRAP_OFF
	var room := (size.x - 26) * (1.32 / 2.32 if size.x > 700 else 1.18 / 2.18) * 0.34 - 4
	var wide := name.get_theme_font("font").get_string_size(name.text, HORIZONTAL_ALIGNMENT_LEFT, -1, Iron.px(19)).x
	name.add_theme_font_size_override("font_size", int(Iron.px(19) * clampf(room / wide, 0.5, 1)))
	var head := K.col([name, K.words(state.sub, {size = 12, col = Iron.MUTE})], 0)
	var row := K.row([], 5)
	for i: int in state.who.size():
		var b := K.button("", asks("who", {i = i}), {kind = "bare", fill = false, low = 42, name = state.who[i].name})
		var r := Round.make(state.who[i], 38)
		r.chosen = i == state.at
		r.modulate.a = 1.0 if r.chosen else 0.6
		b.add_child(r)
		r.position = Vector2(2, 2)
		row.add_child(b)
	var pick := K.scroll(row, true)
	pick.name = "Who"
	pick.custom_minimum_size.y = 46
	pick.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	var stage := Control.new()
	stage.mouse_filter = Control.MOUSE_FILTER_IGNORE
	stage.clip_contents = true
	stage.draw.connect(dais.bind(stage, c))
	var big: Dictionary = state.get("big", {})
	if big:
		look_at(stage, big, c)
	else:
		Turning.kept = {b = "", yaw = 0.0}  # (put away: the next one is seen from its front)
	var said: String = state.stats if not big else t("inv.turn") if big.get("item") else ""
	var feet := K.panel("shade", K.words(said, {size = minf(12, 15 / Iron.ts), mid = true, wrap = false}), [2, 3])
	feet.visible = said != ""
	stage.add_child(feet)
	feet.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	feet.grow_vertical = Control.GROW_DIRECTION_BEGIN
	var doll := K.row([column(state.left, 1), K.grow(stage, 1.0, true), column(state.right, 2)], 5)
	doll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	return K.col([K.row([K.grow(head, 0.34), K.grow(pick, 0.66)]), doll], 4)


# The piece itself, by its model or its picture, and the way back to the champion.
func look_at(stage: Control, big: Dictionary, c: Dictionary) -> void:
	var it: Control = Turning.new(big.item) if big.get("item") else K.pic(big.pic, 200)
	it.custom_minimum_size = Vector2.ZERO
	stage.add_child(it)
	it.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	it.offset_bottom = -22
	if not big.get("item"):
		it.offset_left = 8
		it.offset_right = -8
		it.offset_top = 8
	var back := K.button("✕", asks("big"), {fill = false, size = 19 / Iron.ts, wide = 44, low = 40, name = t("inv.back", {name = c.name})})
	stage.add_child(back)
	back.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	back.grow_horizontal = Control.GROW_DIRECTION_BEGIN


func column(list: Array, n: int) -> Control:
	var g := GridContainer.new()
	g.columns = n
	g.add_theme_constant_override("h_separation", 5)
	g.add_theme_constant_override("v_separation", 5)
	g.size_flags_vertical = Control.SIZE_EXPAND_FILL
	g.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for s: Dictionary in list:
		var b := Slot.make(s, asks("slot", {k = s.k}))
		b.custom_minimum_size.x = SLOT
		g.add_child(b)
	return g


func dais(on: Control, c: Dictionary) -> void:
	var s := on.size
	var big: Dictionary = state.get("big", {})
	on.draw_texture_rect(warm, Rect2(-s.x * 0.1, s.y * 0.05, s.x * 1.2, s.y * 0.9), false, Color.WHITE if not big else Color(big.col) * 2)
	var mid := Vector2(s.x / 2, s.y * 0.91)
	for r: Array in [[0.5, 0.1, Color("20170f")], [0.44, 0.085, Color("3a2c1e")], [0.38, 0.07, Color("6a5238")]]:
		var pts := PackedVector2Array()
		for i in 40:
			pts.append(mid + Vector2.from_angle(TAU * i / 40) * Vector2(s.x * r[0], s.y * r[1]))
		on.draw_colored_polygon(pts, r[2])
	if big:
		return
	var pic := Face.tall(c, s.y)
	var high := minf(s.y, s.x * 1.5)
	on.draw_texture_rect(pic, Rect2((s.x - high / 1.5) / 2, s.y - high, high / 1.5, high), false)


# The warm light in the hall behind them.
static var warm := glow()  # (made before it is drawn: it takes a moment)


static func glow() -> Texture2D:
	var g := Gradient.new()
	g.colors = [Color("4a3a2c"), Color("4a3a2c00")]
	var made := GradientTexture2D.new()
	made.gradient = g
	made.fill = GradientTexture2D.FILL_RADIAL
	made.fill_from = Vector2(0.5, 0.5)
	made.fill_to = Vector2(1, 0.5)
	made.width = 128
	made.height = 128
	return made


func side() -> Control:
	var shut := K.button("✕", asks("close"), {kind = "stop", fill = false, size = 19 / Iron.ts, wide = 44, name = t("inv.close")})
	var head := K.row([K.words(state.purse, {right = true}), shut])
	var inside: Array = []
	if state.get("pages"):
		var p: Dictionary = state.pages
		inside.append(
			K.row(
				[
					K.button(t("inv.prev"), asks("page", {by = -1}), {size = 13, off = p.at <= 1}),
					K.bold("%d / %d" % [p.at, p.of], {wrap = false}),
					K.button(t("inv.next"), asks("page", {by = 1}), {size = 13, off = p.at >= p.of})
				]
			)
		)
	var cells: Array = []
	for i: int in state.cells.size():
		cells.append(Slot.make(state.cells[i], asks("cell", {i = i}), clampf(size.y * 0.16, 50, 92)))
	inside.append(K.grid(cells, 40, 3, 5))
	if state.get("pots"):
		inside.append(pots())
		inside.append(K.rich(state.pots.t, {size = 13}))
	inside.append_array(Parts.make(state.parts, ask))
	var body := K.scroll(K.col(inside, 6))
	body.name = "Bag"
	var tabs := K.row([], 4)
	for q: Dictionary in state.tabs:
		var b := K.button("", asks("tab", {k = q.k}), {kind = "choice", on = q.get("on", false), name = q.t})
		var held := K.row([K.pic(q.pic, 26, 20), K.words(q.t, {size = 13, wrap = false, col = Iron.ON_INK if q.get("on") else Iron.MUTE})], 4)
		held.alignment = BoxContainer.ALIGNMENT_CENTER
		tabs.add_child(K.holding(b, held, [3, 2]))
	return K.panel("slab", K.col([head, body, tabs], 5), 8)


func pots() -> Control:
	var out: Array = []
	for p: Dictionary in state.pots.list:
		var held := K.col([K.mid(K.pic("kind:" + p.k, 24)), K.words(str(int(p.n)), {size = 12, mid = true, wrap = false, col = Iron.OFF_INK if p.get("off") else Iron.INK})], 0)
		var b := K.card(held, asks("pot", {k = p.k}), "on" if p.get("on") else ("off" if p.get("off") else "btn"), 2)
		b.disabled = p.get("off", false)
		b.tooltip_text = p.name
		if b.disabled:
			held.get_child(0).modulate.a = 0.5
		out.append(b)
	return K.grid(out, 40, 3, 6)
