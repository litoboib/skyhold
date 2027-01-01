# The start screen: Stonebridge at dusk, the way into the town, and the menu along the bottom.
# state: { res: { wood, stone, crystals, people }, weather, break, say, journal, dot, update, note, anim,
#   hard: "Hardcore" for the mark of such a town, under the game's name (js/modeview.js) }
# (weather and break are ready words, as js/lobbymenu.js makes them.)
# Asks "town", "journal", "settings", "restart", "go" { tab }.
extends "res://ui/page.gd"

const Brand := preload("res://ui/look/brand.gd")
const Dusk := preload("res://ui/look/dusk.gd")
const EDGE := Color("86683a")
const PALE := Color("f3e4c3")


func chip(inside: Control, pad: Variant = [10, 6]) -> PanelContainer:
	var p := K.panel("plate", inside, pad)
	p.add_theme_stylebox_override("panel", Iron.box({top = Color("15111aeb"), low = Color("15111aeb"), edge = EDGE, round = 9.0}, pad))
	p.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return p


func build() -> void:
	var small := size.y <= 380
	var art := Dusk.new()
	art.name = "Art"
	art.drift = state.get("anim", true)
	whole(art)
	var brand := Brand.new()
	brand.text = "SKYHOLD"
	brand.high = clampf(size.x * 0.07, 38, 84)
	add_child(brand)
	brand.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	brand.anchor_left = 0.6
	brand.anchor_right = 0.98
	brand.offset_top = 62 + 8 * (Iron.ts - 1)
	brand.offset_bottom = brand.offset_top + brand.high * 1.3
	if state.get("hard"):
		var mark := K.hard_mark(state.hard, 13)
		mark.alignment = BoxContainer.ALIGNMENT_CENTER
		add_child(mark)
		mark.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
		mark.anchor_left = 0.6
		mark.anchor_right = 0.98
		mark.offset_top = brand.offset_top + brand.high * 1.1 + 12
		mark.offset_bottom = mark.offset_top + 24 * Iron.ts
	var r: Dictionary = state.res
	corner(chip(K.bold("🪵 %d   🪨 %d   ◆ %d   👥 %d" % [r.wood, r.stone, r.crystals, r.people], {wrap = false, col = PALE})), -10, 10)
	var left := K.col([], 8, false)
	corner(left, 10, 10, size.x * (0.58 if small else 0.48))
	if state.get("journal"):
		var j := K.button("📖 Journal", asks("journal"), {fill = false})
		for s: String in ["normal", "hover", "pressed", "hover_pressed"]:
			j.add_theme_stylebox_override(s, Iron.box({top = Color("15111aeb"), low = Color("15111aeb"), edge = EDGE, round = 9.0}, [10, 6]))
		j.add_theme_color_override("font_color", PALE)
		left.add_child(j)
	else:
		left.add_child(K.gap(K.THUMB - 8 if not small else 24.0))
	left.add_child(chip(K.words(state.weather + (" · " + state["break"] if state.get("break") else ""), {size = 12.5, col = PALE, wrap = false}), [10, 5]))
	var say := chip(K.words(state.say, {size = 13 if small else 14, col = PALE}), [12, 7])
	say.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var fairy := K.words("🧚", {size = 30, wrap = false})
	fairy.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	var guide := K.row([fairy, say], 10)
	# (A warning above takes its room on a low screen.)
	guide.visible = not (small and get_parent() and get_parent().get_parent().get("above"))
	left.add_child(guide)
	# The menu along the bottom.
	var bar := PanelContainer.new()
	bar.add_theme_stylebox_override("panel", Iron.box({top = Color("2d2322"), low = Color("120d10"), round = 0.0}, [0, 2, 0, 0]))
	add_child(bar)
	bar.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	bar.grow_vertical = Control.GROW_DIRECTION_BEGIN
	var tabs := K.row([], 0)
	bar.add_child(tabs)
	var line := K.rule(Color("b48743"))
	bar.add_child(line)
	line.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	line.custom_minimum_size.y = 2
	for tab: Array in [["units", "🛡️", "lobby.champions"], ["party", "⚔️", "lobby.party"], ["inv", "🎒", "lobby.inventory"], ["recruit", "✨", "lobby.recruit"]]:
		var b := K.button("", asks("go", {tab = tab[0]}), {kind = "bare", low = 64, name = t(tab[2])})
		var both := K.col([K.words(tab[1], {size = 24, mid = true}), K.bold(t(tab[2]), {size = 12.5, mid = true, wrap = false, col = Color("f6e3b8")})], 0)
		both.alignment = BoxContainer.ALIGNMENT_CENTER
		K.holding(b, both, [0, 4])
		if tabs.get_child_count():
			var between := K.rule(Color("b4874340"))
			between.custom_minimum_size = Vector2(1, 0)
			between.size_flags_horizontal = Control.SIZE_FILL
			tabs.add_child(between)
		tabs.add_child(b)
	var foot := bar.get_combined_minimum_size().y + (12 if small else 20)
	# The way into the town, and the gear.
	var town := K.button("", asks("town"), {kind = "bare", low = 56 if small else 68, name = t("lobby.town")})
	var red := {top = Color("93391f"), low = Color("4a150f"), edge = Color("d8a850"), wide = 2.0, lines = [[2, 2, Color("2a0c08")]], round = 5.0, glow = Color(0, 0, 0, 0.5)}
	for s: String in ["normal", "hover", "pressed", "hover_pressed"]:
		town.add_theme_stylebox_override(s, Iron.box(red))
	var inside := K.row([K.words("🏘️", {size = 30 / Iron.ts, wrap = false}), K.title(t("lobby.town"), 24, {col = Color("ffedc6"), wrap = false})], 10)
	K.holding(town, inside, [14, 0])
	if state.get("dot"):
		town.add_child(dot())
	corner(town, 12, -foot, minf(size.x * 0.48, 320), 56 if small else 68)
	var gear := K.button("⚙️", asks("settings"), {kind = "bare", size = 28 / Iron.ts, name = t("lobby.settings"), fill = false})
	for s: String in ["normal", "hover", "pressed", "hover_pressed"]:
		gear.add_theme_stylebox_override(s, Iron.box({top = Color("4a3826"), low = Color("1d1614"), edge = Color("c79a4e"), wide = 2.0, round = 30.0}))
	corner(gear, -12, -foot, 60, 60)
	if state.get("trip"):
		corner(trip_button(), 12, -foot - (56 if small else 68) - 8, 150, 48)
	if state.get("update"):
		var word := K.bold(t("lobby.update"), {size = 12.5 if small else 15.0, col = Color("ffe3b3"), wrap = false})
		var card := K.card(K.col([word, K.words(t("lobby.updateTap"), {size = 12, col = Color("ffe3b3"), wrap = false})], 0), asks("restart"), "plate", [10, 4])
		corner(card, 24 + minf(size.x * 0.48, 320), -foot)


func dot() -> Control:
	var d := Panel.new()
	d.add_theme_stylebox_override("panel", Iron.box({top = Color("ffd257"), low = Color("ffd257"), edge = Color("2a0c08"), wide = 2.0, round = 7.0}))
	d.mouse_filter = Control.MOUSE_FILTER_IGNORE
	d.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	d.offset_left = -10
	d.offset_right = 4
	d.offset_top = -4
	d.offset_bottom = 10
	return d


func resized_to() -> void:
	show_state(state)
