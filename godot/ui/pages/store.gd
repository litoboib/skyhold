# The skin store (js/store.js).
# state: { purse, kinds: [ { k, t, on } ], list: [ { k, ic, col, t, sub, buy: the button's words, off, sure: asked once } ], note }
# Asks "kind" { k }, "buy" { k }.
extends "res://ui/pages/frame.gd"


func inside(room: Control) -> void:
	var purse := K.panel("plate", K.bold(state.purse, {wrap = false}), [10, 6])
	purse.size_flags_horizontal = Control.SIZE_SHRINK_END
	var kinds: Array = state.kinds.map(func(q: Dictionary) -> Control: return K.button(q.t, asks("kind", {k = q.k}), {kind = "choice", on = q.get("on", false), fill = false, size = 13}))
	var out: Array = state.list.map(
		func(s: Dictionary) -> Control:
			var sign := K.words(s.ic, {size = 26 / Iron.ts, mid = true, wrap = false})
			sign.set_meta("small", true)
			var round := K.panel("plate", sign, 0)
			round.add_theme_stylebox_override("panel", Iron.box({top = Color(s.col), low = Color(s.col), edge = Color(1, 1, 1, 0.4), wide = 2.0, round = 27.0}))
			round.custom_minimum_size = Vector2(54, 54)
			round.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
			return K.panel("plate", K.col([round, K.bold(s.t, {mid = true, size = 15}), K.mute(s.sub, {mid = true, size = 12}), K.button(s.buy, asks("buy", {k = s.k}), {kind = "stop" if s.get("sure") else "go", off = s.get("off", false), size = 13})], 4), 8)
	)
	scrolled(room, [K.row([K.title(t("store.title")), purse]), K.flow(kinds, 6), K.grid(out, 200, 8), K.mute(state.note)])
