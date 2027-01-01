# What most pages are made of, one below the other, each told by a small dictionary:
#   { k: "title", t, side: words at its right end, button: a tap }     a heading
#   { k: "words", t (BBCode), mute, bad, mid, size }                    a paragraph
#   { k: "facts", list: [ [number, what it counts] ] }                  numbers in boxes
#   { k: "rows", list: [ { a, b, pic, dim, share } ] }                  a table; share: a thin bar under a
#   { k: "mats", t: what they are for, list: [ { ic, t, share, ok, col } ] }   amounts, as bars
#   { k: "chips", list: [ tap ] }                                       small buttons to choose from
#   { k: "cards", list: [ { c or ic or pic, t, stars, lines, share, col, note, empty, on, + a tap } ], least }
#   { k: "go", list: [ tap ], two: in two columns, beside: narrow enough to stand side by side }                                          what there is to do
#   { k: "many", n, most, what, with }                                  how many at once
#   { k: "people", list: [ { c, t, what, note, button: a tap, bars: [ [words, share, colour] ] } ], look: "none" for no plates }
#   { k: "meter", t, share, note, col }                                 how full something is
#   { k: "fewer", t, less: tap, more: tap }                             − words +
#   { k: "tick", t, on, what, with }                                    a box to tick
#   { k: "colours", list: [ { col, t, on, what, with } ] }                 round spots of colour to choose from
#   { k: "input", t: what is written there, text, most, what, dice: what a throw of the dice asks }   a line to write on
#   { k: "pick", list: [ [value, words] ], at, what }                   a list to choose one from
#   { k: "two", left, right }                                          two columns, where there is room
#   { k: "box", parts, look }                                           some of these on a plate
# tap: { t, what, with, on, off, kind }: a button that asks for `what` with `with`.
const Iron := preload("res://ui/look/iron.gd")
const K := preload("res://ui/kit.gd")
const Round := preload("res://ui/look/round.gd")
const Pick := preload("res://ui/look/pick.gd")
const Words := preload("res://ui/words.gd")


## ask: takes what is asked for and with what.
static func make(parts: Array, ask: Callable) -> Array:
	var out: Array = []
	for p: Dictionary in parts:
		out.append(part(p, ask))
	return out


static func tap(b: Dictionary, ask: Callable, o := {}) -> Button:
	var with: Dictionary = b.get("with", {})
	var made := K.button(b.t, func() -> void: ask.call(b.get("what", ""), with), K.merged({on = b.get("on", false), off = b.get("off", false), wrap = true}, o))
	if b.get("name"):
		made.tooltip_text = b.name
	return made


static func part(p: Dictionary, ask: Callable) -> Control:
	match p.k:
		"title":
			var l := K.title(p.t, p.get("size", 18))
			if p.get("side"):
				l.size_flags_stretch_ratio = 1.4
				return K.row([l, K.mute(p.side, {right = true, size = 12})])
			if p.get("button"):
				return K.row([l, tap(p.button, ask, {fill = false, size = 13, wrap = false})])
			# (A Hardcore town's black pennant before its name.)
			if p.get("hard"):
				return K.row([K.pennant(p.get("size", 18) + 3), l], 8)
			return l
		"words":
			return K.rich(p.t, {size = p.get("size", 13 if p.get("mute") else 14), mid = p.get("mid", false), col = Iron.BAD if p.get("bad") else (Iron.GROUND_MUTE if p.get("mute") else Iron.INK)})
		"facts":
			var out: Array = p.list.map(func(f: Array) -> Control: return K.panel("plate", K.col([K.bold(f[0], {mid = true}), K.words(f[1], {size = 12, mid = true, col = Iron.MUTE})], 2), [6, 8]))
			return K.grid(out, 120 * Iron.ts, 6, maxi(1, p.list.size()))
		"rows":
			return rows(p)
		"mats":
			var out: Array = [K.words(p.t, {size = 12.5, col = Iron.MUTE}), K.rule()] if p.get("t") else []
			for m: Dictionary in p.list:
				var ic := K.words(m.ic, {size = 15, wrap = false, mid = true})
				ic.custom_minimum_size.x = 24 * Iron.ts
				var col: Color = Color(m.col).darkened(0.45) if m.get("col") else (Color("25593a") if m.get("ok") else Color("46566e"))
				out.append(K.row([ic, K.bar(m.share, col, m.t)], 5))
			return K.col(out, 5)
		"chips":
			return K.flow(p.list.map(func(b: Dictionary) -> Control: return tap(b, ask, {kind = "choice", fill = false, size = 13, wrap = false})), 6)
		"cards":
			return K.grid(p.list.map(func(c: Dictionary) -> Control: return card(c, ask)), maxf(p.get("least", 100) * lerpf(1, Iron.ts, 0.7), longest(p.list) + 18), 6)
		"go":
			# (What matters fills the line; the rest are as wide as their words.)
			var plain: bool = not p.get("two") and p.list.all(func(b: Dictionary) -> bool: return b.get("kind", "go") == "btn")
			var made: Array = p.list.map(func(b: Dictionary) -> Control:
				var long: bool = b.t.length() > 30 and not p.get("two")
				var made := tap(b, ask, {kind = b.get("kind", "go"), low = 42, fill = long or not plain, wrap = long or not plain})
				if long:
					made.custom_minimum_size.x = 260 * Iron.ts
				return made)
			return K.flow(made, 8) if plain else K.grid(made, (110 if p.get("beside") else 130) * Iron.ts, 8, 2 if p.get("two") else p.list.size())
		"many":
			return many(p, ask)
		"people":
			return K.col(p.list.map(func(q: Dictionary) -> Control: return person(q, p, ask)), 6)
		"meter":
			return K.panel("inner", K.col([K.words(p.t, {size = 13}), K.bar(p.share, Color(p.get("col", "83d5c2")), "", 8), K.mute(p.get("note", ""))], 4), 8)
		"fewer":
			var o := {wide = 46, fill = false, size = 18 / Iron.ts, wrap = false}
			return K.row([tap(p.less, ask, o), K.bold(p.t, {mid = true}), tap(p.more, ask, o)])
		"tick":
			return tap(K.merged(p, {t = ("✓  " if p.get("on") else "") + p.t}), ask, {kind = "choice", size = 13})
		"pick":
			return Pick.make(p.list, p.at, func(v: Variant) -> void: ask.call(p.what, K.merged(p.get("with", {}), {v = v})))
		"colours":
			return K.flow(p.list.map(func(q: Dictionary) -> Control: return swatch(q, ask)), 5)
		"input":
			return input(p, ask)
		"two":
			return K.grid([K.col(make(p.left, ask), 7), K.col(make(p.right, ask), 7)], 300 * Iron.ts, 10, 2)
		"box":
			var look: String = p.get("look", "slab")
			return K.panel(look, K.col(make(p.parts, ask), 7), [13, 12] if look == "slab" else 10)
	return K.gap(1)


static func person(q: Dictionary, p: Dictionary, ask: Callable) -> Control:
	var face := Round.make(q.c, 42)
	var said := K.col([K.bold(q.t, {col = Iron.NUM})], 0)
	if q.get("what"):
		said.add_child(K.words(q.what, {size = 13, col = Iron.BAD}))
	if q.get("note"):
		said.add_child(K.words(q.note, {size = 12, col = Iron.MUTE}))
	for b: Array in q.get("bars", []):
		var l := K.words(b[0], {size = 11, wrap = false, col = Iron.MUTE})
		l.custom_minimum_size.x = 48 * Iron.ts
		var line := K.bar(b[1], Color(b[2]), "", 7)
		line.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		l.size_flags_horizontal = Control.SIZE_FILL
		said.add_child(K.row([l, line], 6))
	var stars := K.words("★".repeat(int(q.c.star)), {size = 11, mid = true, wrap = false, col = Iron.STAR})
	var all := K.row([K.col([face, stars], 0, false), said], 10)
	if q.get("button"):
		all.add_child(tap(q.button, ask, {fill = false, wrap = false}))
	return all if p.get("look") == "none" else K.panel(p.get("look", "plate"), all, 8)


static func rows(p: Dictionary) -> Control:
	var out: Array = []
	for r: Dictionary in p.list:
		if out.size():
			out.append(K.rule())
		var a := K.col([K.words(r.a, {size = 13, col = Iron.MUTE if r.get("b") else Iron.INK})], 3)
		if r.has("share"):
			a.add_child(K.bar(r.share, Iron.TRIM, "", 6))
		var line: Array = [a]
		if r.get("pic"):
			line.push_front(K.pic(r.pic, 24))
		if r.get("b"):
			var b := K.rich(r.b, {size = 13})
			# (Long words get most of the room, a number little.)
			a.size_flags_stretch_ratio = 0.62 if r.b.length() > 40 else (0.9 if r.b.length() > 12 else 2.4)
			if r.b.length() <= 40:
				b.text = "[right][b]%s[/b][/right]" % r.b
			line.append(b)
		var row := K.row(line, 8)
		row.modulate.a = 0.6 if r.get("dim") else 1.0
		out.append(row)
	return K.col(out, 5)


## The longest word over these cards, in points: a card is at least so wide, or it would be broken in two.
static func longest(cards: Array) -> float:
	var out := 0.0
	for c: Dictionary in cards:
		for word: String in str(c.get("t", "")).split(" "):
			out = maxf(out, Iron.font("bold").get_string_size(word, HORIZONTAL_ALIGNMENT_LEFT, -1, Iron.px(13)).x)
	return out


static func card(c: Dictionary, ask: Callable) -> Control:
	var inside: Array = []
	if c.get("c"):
		inside.append(K.mid(Round.make(c.c, 38)))
	elif c.get("pic"):
		inside.append(K.mid(K.pic(c.pic, c.get("high", 34))))
	elif c.get("ic"):
		inside.append(K.words(c.ic, {size = 24, mid = true, wrap = false}))
	if c.get("t"):
		inside.append(K.bold(c.t, {size = 13, mid = true}))
	if c.get("stars"):
		inside.append(K.words("★".repeat(c.stars), {size = 12, mid = true, wrap = false, col = Iron.STAR}))
	if c.has("share"):
		inside.append(K.bar(c.share, Color(c.get("col", "7fb24d")), "", 5))
	for l: String in c.get("lines", []):
		inside.append(K.words(l, {size = 11.5, mid = true, col = Iron.MUTE}))
	var held := K.col(inside, 3)
	held.alignment = BoxContainer.ALIGNMENT_CENTER
	if not c.get("what"):
		return K.panel("empty" if c.get("empty") else "plate", held, 7)
	var with: Dictionary = c.get("with", {})
	var b := K.card(held, func() -> void: ask.call(c.what, with), "on" if c.get("on") else ("off" if c.get("off") else "btn"), 7)
	b.disabled = c.get("off", false)
	return b


## A round spot of colour to choose.
static func swatch(q: Dictionary, ask: Callable) -> Button:
	var with: Dictionary = q.get("with", {})
	var b := K.button("", func() -> void: ask.call(q.what, with), {kind = "bare", fill = false, wide = 42, low = 42, name = q.t})
	var s := Panel.new()
	s.add_theme_stylebox_override("panel", Iron.box({top = Color(q.col), low = Color(q.col), edge = Iron.RING if q.get("on") else Color("5a5348"), wide = 3.0 if q.get("on") else 1.0, round = 18.0}))
	s.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(s)
	s.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT, Control.PRESET_MODE_MINSIZE, 3)
	return b


## Asks `what` with { t } at every letter.
static func input(p: Dictionary, ask: Callable) -> Control:
	var line := LineEdit.new()
	line.text = p.text
	line.max_length = int(p.get("most", 0))
	line.tooltip_text = p.t
	line.custom_minimum_size.y = 44
	line.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	line.text_changed.connect(func(to: String) -> void: ask.call(p.what, {t = to}))
	if not p.get("dice"):
		return line
	return K.row([line, K.button("🎲", func() -> void: ask.call(p.dice, {}), {fill = false, wide = 46, low = 44, name = Words.t("hero.random")})], 6)


## − a number +, and the most there can be. Asks `what` with { n } added.
static func many(p: Dictionary, ask: Callable) -> Control:
	var to := func(n: int) -> Callable: return func() -> void: ask.call(p.what, K.merged(p.get("with", {}), {n = n}))
	return K.row(
		[
			K.button("−", to.call(p.n - 1), {kind = "go", size = 18 / Iron.ts, fill = false, wide = 46, low = 44, off = p.n <= 1, name = Words.t("inv.fewer")}),
			K.grow(K.bold(str(int(p.n)), {size = 18, mid = true, wrap = false})),
			K.button("+", to.call(p.n + 1), {kind = "go", size = 18 / Iron.ts, fill = false, wide = 46, low = 44, off = p.n >= p.most, name = Words.t("inv.more")}),
			K.button(Words.t("inv.most", {n = p.most}), to.call(p.most), {kind = "go", size = 13, fill = false, low = 44, off = p.n >= p.most})
		],
		4
	)
