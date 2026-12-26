# Who goes, and how they walk and fight (js/lobbymenu.js, partyHtml).
# state: { count, plans: [ { t, note, list: [ { t, on, dots: [ [x, y] ], what, with } ] } ], party: [ card.gd, with hurt ],
#   free: empty places, reserve: [ card.gd ], swaps: whether anyone is there to swap with }
# Asks "card" { i }, "swap" { i }, "add", and what the plans ask. (i counts the party, then the reserve.)
extends "res://ui/pages/frame.gd"

const Card := preload("res://ui/look/card.gd")


func inside(room: Control) -> void:
	var out: Array = [K.row([K.title(t("units.party")), K.mute(state.count, {right = true, size = 12})]), K.rule()]
	for p: Dictionary in state.plans:
		out.append(K.bold(p.t.to_upper(), {size = 12, col = Iron.TITLE}))
		var row := K.row([], 6)
		for q: Dictionary in p.list:
			var inside_it := K.col([dots(q.dots)] if q.get("dots") else [], 2)
			inside_it.alignment = BoxContainer.ALIGNMENT_CENTER
			inside_it.add_child(K.bold(q.t, {mid = true, col = Iron.ON_INK if q.get("on") else Iron.INK}))
			row.add_child(K.card(inside_it, asks(q.what, q.with), "on" if q.get("on") else "btn", 5))
		out.append(row)
		out.append(K.mute(p.note))
	var slots := HFlowContainer.new()
	slots.alignment = FlowContainer.ALIGNMENT_CENTER
	slots.add_theme_constant_override("h_separation", 8)
	slots.add_theme_constant_override("v_separation", 10)
	slots.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for i: int in state.party.size():
		var c: Dictionary = state.party[i]
		var both := K.row([K.button("ⓘ", asks("card", {i = i}), {size = 18, name = t("lobby.info", {name = c.c.name})}), K.button("⇄", asks("swap", {i = i}), {size = 18, off = not state.swaps, name = t("lobby.swap", {name = c.c.name})})], 0)
		var one := K.col([K.words(c.hurt, {size = 12})] if c.get("hurt") else [], 0, false)
		one.add_child(Card.make(c, asks("card", {i = i})))
		one.add_child(both)
		one.custom_minimum_size.x = 130
		slots.add_child(one)
	for i: int in state.get("free", 0):
		var b := K.card(K.words("＋", {size = 32, mid = true, wrap = false}), asks("add"), "empty")
		b.tooltip_text = t("units.empty")
		b.custom_minimum_size = Vector2(130, 216)
		slots.add_child(b)
	out.append(slots)
	out.append(K.title(t("units.reserve")))
	out.append(K.rule())
	var cards: Array = []
	for i: int in state.reserve.size():
		cards.append(Card.make(state.reserve[i], asks("card", {i = state.party.size() + i})))
	out.append(K.grid(cards, 90, 8) if cards else K.mute(t("units.noReserve")))
	out.append(K.mute(t("lobby.partyHow")))
	scrolled(room, [K.panel("slab", K.col(out, 7), 10)])


func dots(list: Array) -> Control:
	var c := Control.new()
	c.custom_minimum_size.y = 29
	c.draw.connect(
		func() -> void:
			for d: Array in list:
				c.draw_circle(Vector2(c.size.x / 2 + d[0], d[1]), 3.5, Iron.ON_INK, true, -1, true)
	)
	return c
