# A Guardian's Skills panel, over the whole screen of a phone held sideways (js/pathview.js, css/looks/paths.css): the
# six places always at the foot, only the skills and the words between scrolling.
# state: { name, sub, view ("skills" "passives" "paths"), tabs: [ { k, t, on } ], done, note,
#   places: [ { n, id, pic, name, here, sel, glow, off, tag } ],
#   skills: grid: [ { id, name, pic, n, shut, at, on, job, pace } ],
#     skill: { name, facts, text, shield: { t, warn }, mast: { n, d }, how, button: { t, what, go, off } },
#     beside: { passive: { n, d }, mastery: { n, d }, asleep }
#   passives: passive: { n, facts, d, next, weak }, mastery: { title, note, warn, cards: [ { id, n, needs, tag, d, on, off,
#     restore: { t, id } } ] }
#   paths: ways: [ { id, n, pics, d, passive, gear, mine, take: { t, off } } ] }
# Asks "view" { v }, "skill" { id }, "place" { n }, "mastery" { id }, "restore" { id }, "path" { id },
#   "do" { what: "place" "stop" }, "close".
extends "res://ui/page.gd"

const TALL := 560.0  # with this height to spare (an unfolded phone, a tablet): larger cards, and the passive in view


func build() -> void:
	var ground := ColorRect.new()
	ground.color = Color("101114")
	whole(ground)
	var tall := size.y >= TALL
	var tabs: Array = state.tabs.map(
		func(b: Dictionary) -> Control: return K.button(b.t, asks("view", {v = b.k}), {kind = "choice", on = b.on, size = 13.5, low = 44, fill = false, wrap = false})
	)
	var who := K.col([K.title(state.name, 17, {wrap = false}), K.words(state.sub, {size = 11.5, col = Iron.MUTE, wrap = false, kind = "bold"})], 0)
	who.clip_contents = true
	var head := K.row([who] + tabs + [K.button(state.done, asks("close"), {size = 13.5, low = 44, fill = false, wrap = false})], 5)
	var main: Control
	match state.view:
		"paths": main = ways()
		"passives": main = passives()
		_: main = skills(tall)
	main.size_flags_vertical = SIZE_EXPAND_FILL
	var note := K.words(state.note, {size = 13.5, mid = true})
	note.name = "Note"
	note.custom_minimum_size.y = Iron.px(13.5) * 1.35
	var all := K.col([head, main, places(tall) if state.places else null, note], 9 if tall else 5)
	var m := K.inset(all, [10, 6, 10, 4])
	m.mouse_filter = MOUSE_FILTER_STOP
	whole(m)


# ---------- the skills, and the one looked at ----------
func skills(tall: bool) -> Control:
	var cards: Array = state.grid.map(func(s: Dictionary) -> Control: return skill_card(s, tall))
	var grid: Container = K.grid(cards, 1, 8, 3) if tall else K.grid(cards, maxf(66 * Iron.ts, 0.175 * 0.62 * size.x), 5)
	var left := K.scroll(K.inset(grid, [0, 0, 6, 0]))
	left.name = "Skills"
	K.grow(left, 1.65, true)
	var right := K.col([K.grow(looked_at(), 1, true)] + ([beside()] if tall else []), 8)
	K.grow(right, 1, true)
	return K.row([left, right], 8)


func skill_card(s: Dictionary, tall: bool) -> Control:
	var art := K.pic(s.pic, 62 if tall else 40)
	if s.shut:
		art.modulate = Color(0.45, 0.45, 0.45, 0.7)
	var inside := [K.mid(art), K.words(s.name, {kind = "bold", size = 14.5 if tall else 10.5, mid = true, col = Iron.MUTE if s.shut else Iron.INK})]
	if tall:
		inside.append(K.words(s.job + ("\n" + s.pace if s.pace else ""), {size = 12.5, mid = true, col = Iron.MUTE}))
	if s.at:
		inside.append(K.words(s.at, {size = 12.5 if tall else 11, mid = true, col = Iron.NUM}))
	var b := K.card(K.col(inside, 5 if tall else 2), asks("skill", {id = s.id}), "on" if s.on else "btn", [4, 8, 4, 8] if tall else [2, 4, 2, 4], s.on)
	b.tooltip_text = s.name
	b.custom_minimum_size.y = 44
	if tall:
		b.size_flags_vertical = SIZE_EXPAND_FILL
	if s.n:
		b.add_child(number(s.n))
	return b


# Which place it stands in: a small plate in the corner.
func number(n: int) -> Control:
	var l := K.words(str(n), {kind = "bold", size = 11, mid = true, wrap = false, col = Iron.GO_INK})
	l.add_theme_font_size_override("font_size", 11)
	var plate := StyleBoxFlat.new()
	plate.bg_color = Iron.TRIM
	plate.set_corner_radius_all(3)
	l.add_theme_stylebox_override("normal", plate)
	l.custom_minimum_size = Vector2(16, 15)
	l.position = Vector2(2, 2)
	l.set_meta("over", true)
	return l


func chips(list: Array) -> Control:
	return K.flow(list.map(chip), 4)


func chip(f: String) -> Control:
	var p := K.panel("chip", K.words(f, {size = 12, wrap = false}), [7, 1])
	p.size_flags_horizontal = SIZE_SHRINK_BEGIN
	return p


func section(inside: Array) -> PanelContainer:
	return K.panel("plate", K.col(inside, 4), [10, 7])


func looked_at() -> Control:
	var s: Dictionary = state.skill
	if s.is_empty():
		return section([])
	var said: Array = [K.title(s.name, 17), chips(s.facts), K.words(s.text, {size = 13.5})]
	if s.has("shield"):
		said.append(K.words(s.shield.t, {size = 12.5, col = Iron.BAD if s.shield.warn else Iron.MUTE}))
	if s.has("mast"):
		said.append(K.rich("[color=#%s][b]%s:[/b] %s[/color]" % [Iron.ON_INK.to_html(false), K.plain(s.mast.n), K.plain(s.mast.d)], {size = 13.5}))
	var words := K.scroll(K.inset(K.col(said, 4), [0, 0, 6, 0]))
	words.name = "Skill"
	var foot: Array = []
	if s.how:
		foot.append(K.words(s.how, {size = 13.5, col = Iron.MUTE}))
	if s.button:
		var b: Dictionary = s.button
		foot.append(K.button(b.t, asks("do", {what = b.what}), {kind = "go" if b.go else "btn", off = b.off, size = 13.5, low = 44}))
	var p := K.panel("plate", K.col([words] + foot, 6), [10, 7])
	p.size_flags_vertical = SIZE_EXPAND_FILL
	return p


func beside() -> Control:
	var b: Dictionary = state.beside
	var said := [K.title(b.passive.n, 17), K.words(b.passive.d, {size = 13.5}), K.gap(4), K.title(b.mastery.n, 17), K.words(b.mastery.d, {size = 13.5})]
	if b.asleep:
		said.append(K.words(b.asleep, {size = 12.5, col = Iron.BAD}))
	var s := K.scroll(K.inset(K.col(said, 4), [0, 0, 6, 0]))
	s.name = "Beside"
	var p := K.panel("plate", s, [10, 7])
	p.size_flags_vertical = SIZE_EXPAND_FILL
	return p


# ---------- the six places ----------
func places(tall: bool) -> Control:
	var wide := 76.0 if tall else 58.0
	var all: Array = state.places.map(
		func(p: Dictionary) -> Control:
			var art: Control = K.pic(p.pic, wide - 14) if p.pic else K.gap(wide - 14, wide - 14)
			var b := K.card(K.mid(art), asks("place", {n = p.n}), "on" if p.here or p.sel else "btn", 3, p.here or p.sel or p.glow)
			b.custom_minimum_size = Vector2(wide, wide)
			b.size_flags_horizontal = SIZE_SHRINK_CENTER
			b.disabled = p.off
			b.tooltip_text = p.name
			b.name = "Place%d" % p.n
			if p.off and not p.pic:
				b.modulate.a = 0.55
			b.add_child(number(p.n))
			if p.tag:
				var l := K.words(p.tag, {kind = "bold", size = 11, mid = true, wrap = false, col = Iron.GO_INK if p.here else Iron.ON_INK})
				l.add_theme_font_size_override("font_size", 11)
				var plate := StyleBoxFlat.new()
				plate.bg_color = Iron.RING if p.here else Color("120d05e0")
				l.add_theme_stylebox_override("normal", plate)
				l.set_anchors_and_offsets_preset(PRESET_BOTTOM_WIDE)
				l.offset_top = -15
				l.set_meta("over", true)
				b.add_child(l)
			return b
	)
	var r := K.row(all, 7)
	r.alignment = BoxContainer.ALIGNMENT_CENTER
	r.name = "Places"
	return r


# ---------- the passive and the masteries ----------
func passives() -> Control:
	var p: Dictionary = state.passive
	var said := [K.title(p.n, 17), chips(p.facts), K.words(p.d, {size = 13.5})]
	if p.next:
		said.append(K.words(p.next, {size = 12.5, col = Iron.MUTE}))
	said.append(K.words(p.weak, {size = 12.5, col = Iron.MUTE}))
	var left := K.scroll(K.inset(section(said), [0, 0, 6, 0]))
	left.name = "Passive"
	K.grow(left, 1, true)
	var m: Dictionary = state.mastery
	var cards: Array = [K.title(m.title, 17), K.words(m.note, {size = 12.5, col = Iron.BAD if m.warn else Iron.MUTE})]
	for c: Dictionary in m.cards:
		var top := K.row([K.words(c.n, {kind = "bold", size = 13.5, wrap = false, col = Iron.ON_INK if c.on else Iron.INK}), K.words(c.needs, {size = 12, col = Iron.MUTE})], 8)
		if c.tag:
			top.add_child(K.words(c.tag, {kind = "bold", size = 12, wrap = false, col = Iron.NUM}))
		var b := K.card(K.col([top, K.words(c.d, {size = 13.5})], 1), asks("mastery", {id = c.id}), "on" if c.on else "btn", [10, 6], c.on)
		b.disabled = c.off
		b.custom_minimum_size.y = 44
		b.tooltip_text = c.n
		if c.off and not c.on:
			b.modulate.a = 0.7
		cards.append(b)
		if c.restore:
			cards.append(K.button(c.restore.t, asks("restore", {id = c.restore.id}), {size = 13.5, low = 44}))
	var right := K.scroll(K.inset(section(cards), [0, 0, 6, 0]))
	right.name = "Masteries"
	K.grow(right, 1.5, true)
	return K.row([left, right], 8)


# ---------- the three paths ----------
func ways() -> Control:
	var all: Array = state.ways.map(
		func(w: Dictionary) -> Control:
			var pics := K.row(w.pics.map(func(p: String) -> Control: return K.pic(p, 30)), 3)
			pics.size_flags_horizontal = SIZE_SHRINK_BEGIN
			var said := K.col([K.title(w.n, 17), pics, K.words(w.d, {size = 13.5}), K.rich(w.passive, {size = 12.5, col = Iron.MUTE}), K.words(w.gear, {size = 12.5, col = Iron.MUTE})], 4)
			var s := K.scroll(K.inset(said, [0, 0, 6, 0]))
			s.name = "Way_" + w.id
			var foot: Control = (
				K.words(w.mine, {size = 13.5, col = Iron.MUTE}) if w.mine
				else K.button(w.take.t, asks("path", {id = w.id}), {kind = "go", off = w.take.off, size = 13.5, low = 44, wrap = true})
			)
			var p := K.panel("on" if w.mine else "plate", K.col([s, foot], 6), [10, 7])
			K.grow(p, 1, true)
			return p
	)
	return K.row(all, 8)
