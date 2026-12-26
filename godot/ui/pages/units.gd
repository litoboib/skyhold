# Every champion as a tall card, the party first (js/unitsview.js, gridHtml).
# state: { cards: [ look/card.gd, with lit: "from" or "to" while two are being swapped ], count, make: the
#   button to make your hero, if there is none, swap: what to tap while swapping, fallen: [ words ],
#   legends: [ { name, sub: stars, role and title, now: ours, fallen or not yet, text, kit: [ [name, words] ],
#   lines: what they say, note, pic: their picture's file in made/legends } ], open: whether their list is }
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
				out.append(legend(l))
	scrolled(room, out)


func legend(l: Dictionary) -> Control:
	var said: Array = [K.title(l.name), K.rich("%s · [b]%s[/b]" % [l.sub, l.now], {size = 13, col = Iron.MUTE}), K.words(l.text)]
	said.append(K.bold(t("raid.abilities")))
	for k: Array in l.kit:
		said.append(K.rich("•  [b]%s:[/b] %s" % [K.plain(k[0]), K.plain(k[1])]))
	said.append(K.bold(t("units.voice")))
	for x: String in l.lines:
		said.append(K.words("•  " + x))
	if l.get("note"):
		said.append(K.mute(l.note))
	var pic := TextureRect.new()
	pic.texture = load("res://ui/made/legends/" + l.pic)
	pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	pic.mouse_filter = Control.MOUSE_FILTER_IGNORE
	pic.custom_minimum_size.y = minf(size.y * 0.8, 420)
	return K.panel("slab", K.col([pic] + said, 6), 12)
