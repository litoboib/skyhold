# One champion's page (js/unitsview.js, unitsHtml): their figure and what they are, five tabs below.
# state: { c, max: the last level, role, place, lines: [ more about where they are ], here: in the party,
#   status: [ [sign, name, value] ], tab, tabs: [ [id, name] ], parts: the tab's page (look/parts.gd),
#   gear: the slots of the "gear" tab (look/slot.gd), bag, stash, swap: { t, off }, why, note,
#   pay: the button with which the town pays for them }
# Asks "back", "looks", "tab" { k }, "swap", and what the parts ask.
extends "res://ui/pages/frame.gd"

const Parts := preload("res://ui/look/parts.gd")
const Slot := preload("res://ui/look/slot.gd")


func inside(room: Control) -> void:
	var c: Dictionary = state.c
	var top := K.row([K.button(t("units.back"), asks("back"), {fill = false}), K.gap(), K.button(t("look.title"), asks("looks"), {fill = false})])
	var who := K.row(
		[
			K.rich("[color=#b7ae9b]LV.[/color][font_size=%d][b][color=#ffd47a]%d[/color][/b][/font_size][color=#b7ae9b]/%d[/color]" % [Iron.px(18), c.lv, state.max], {size = 11.5}),
			K.title((str(c.get("crest", "☀️")) + " " if c.get("hero") else "") + c.name, 16, {right = true, col = Iron.INK})
		]
	)
	var side: Array = [K.words("★".repeat(int(c.star)), {right = true, col = Iron.NUM, wrap = false}), K.panel("groove", who, [6, 4])]
	side.append(K.rich("[right]%s[/right]" % state.role, {size = 12, col = Iron.MUTE}))
	side.append(K.words(state.place, {size = 12, right = true, col = Iron.NUM if state.get("here") else Iron.MUTE}))
	for l: String in state.get("lines", []):
		side.append(K.words(l, {size = 12, right = true, col = Iron.BAD}))
	if state.get("pay"):
		side.append(K.button(state.pay.t, asks(state.pay.what, state.pay.with), {off = state.pay.get("off", false)}))
	var rows: Array = [K.panel("groove", K.bold(t("units.status").to_upper(), {size = 12, col = Iron.TITLE}), [6, 3])]
	for s: Array in state.status:
		rows.append(K.inset(K.row([K.words("%s %s" % [s[0], s[1]], {size = 12.5}), K.bold(str(s[2]), {size = 12.5, wrap = false, col = Iron.NUM})], 4), [6, 2]))
		rows.append(K.rule())
	side.append(K.panel("inner", K.col(rows, 0), 0))
	var fig := TextureRect.new()
	fig.texture = Face.tall(c, 250)
	fig.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	fig.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	fig.custom_minimum_size.y = 250
	fig.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var both := K.row([K.grow(fig, 0.44), K.grow(K.col(side, 4), 0.56)])
	# (The tabs stand in one row where they fit.)
	var tabs: Array = state.tabs.map(func(q: Array) -> Control: return K.button(q[1], asks("tab", {k = q[0]}), {kind = "choice", on = state.tab == q[0], size = 13}))
	var below: Array = [K.grid(tabs, 76 * Iron.ts, 5, 5)]
	if state.tab == "gear":
		below.append(K.title(t("inv.equipment")))
		below.append(slots(state.gear, "slot"))
		below.append(K.title(state.bagTitle))
		below.append(slots(state.bag, "bag"))
	below.append_array(Parts.make(state.parts, ask))
	if state.tab == "gear" and state.get("stash"):
		below.append(slots(state.stash, "stash"))
	below.append(K.go(state.swap.t, asks("swap"), {off = state.swap.get("off", false), low = 48}))
	if state.get("why"):
		below.append(K.bold(state.why, {col = Iron.BAD}))
	below.append(K.mute(state.note, {size = 12.5}))
	scrolled(room, [top, K.panel("slab", both, 8), K.panel("slab", K.col(below), 12)])


func slots(list: Array, what: String) -> Control:
	var out: Array = []
	for i: int in list.size():
		out.append(Slot.make(list[i], asks(what, {i = i, k = list[i].get("k", "")}), 58))
	return K.grid(out, 62, 4, 5 if what != "slot" else 99)
