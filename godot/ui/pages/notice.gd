# A slab with words, champions or figures on it, and what to answer below: tax day, the report when a
# party is home, the page of a trip under way.
# state: { title, side, small, parts: [ look/parts.gd ], right: [ parts of a second column ], foot: [ taps ], wide, away }
# Asks what its buttons ask, and `away` for a tap beside it.
extends "res://ui/pages/dialog.gd"

const Parts := preload("res://ui/look/parts.gd")


func build() -> void:
	var head: Array = [K.title(state.title, 18, {wrap = not state.get("small", false)})]
	if state.get("small"):
		head[0].size_flags_horizontal = Control.SIZE_FILL
	if state.get("side"):
		head.append(K.mute(state.side, {right = not state.get("small", false)}))
	var inside: Control = K.col(Parts.make(state.parts, ask), 7)
	if state.get("right"):
		inside = K.grid([inside, K.col(Parts.make(state.right, ask), 7)], 250, 14, 2)
	var foot := K.row([], 8)
	foot.alignment = BoxContainer.ALIGNMENT_END
	for b: Dictionary in state.foot:
		foot.add_child(Parts.tap(b, ask, {kind = b.get("kind", "btn"), fill = false, low = 44, wide = 100, wrap = false}))
	slab(K.col([K.row(head), K.rule(), body(K.inset(inside, [0, 0, 6, 0])), K.rule(), foot], 7), state.get("wide", 600), state.get("away", ""))
