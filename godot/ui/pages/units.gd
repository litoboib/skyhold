# Every champion as a tall card, the party first (js/unitsview.js, gridHtml).
# state: { cards: [ look/card.gd, with lit: "from" or "to" while two are being swapped ], count, make: the
#   button to make your hero, if there is none, swap: what to tap while swapping, fallen: [ words ],
#   legends: [ { name, title, own, gone, text } ], open: whether their list is }
# Asks "card" { i }, "hero", "swap_off", "legends".
extends "res://ui/pages/frame.gd"

const Card := preload("res://ui/look/card.gd")


func inside(room: Control) -> void:
	var out: Array = []
	if state.get("make"):
		out.append(K.go(state.make, asks("hero"), {low = 48}))
	var cards: Array = []
	for i: int in state.cards.size():
		var c: Dictionary = state.cards[i]
		cards.append(Card.make(c, asks("card", {i = i}), {from = Iron.RING, to = Color("7fd4ff")}.get(c.get("lit", ""))))
	var slab: Array = [K.row([K.title(t("lobby.champions")), K.mute(state.count, {right = true, size = 12})]), K.rule()]
	if state.get("swap"):
		slab.append(K.row([K.words(state.swap), K.button(t("units.cancelSwap"), asks("swap_off"), {fill = false, size = 13})]))
	slab.append(K.grid(cards, 90, 8))
	out.append(K.panel("slab", K.col(slab, 7), 10))
	if state.get("fallen"):
		out.append(K.title(t("units.fallen")))
		out.append(K.mute("\n".join(state.fallen)))
	if state.get("legends"):
		out.append(K.button(("▾ " if state.get("open") else "▸ ") + t("units.codex"), asks("legends"), {}))
		if state.get("open"):
			for l: Dictionary in state.legends:
				out.append(K.panel("plate", K.col([K.title(l.name), K.mute(l.title), K.rich(l.text, {size = 13})], 4)))
	scrolled(room, out)
