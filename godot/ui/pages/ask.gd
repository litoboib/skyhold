# The question before something that cannot be undone (js/ask.js).
# state: { title, text, yes, no }. Asks "yes" or "no".
extends "res://ui/pages/dialog.gd"


func build() -> void:
	slab(
		K.col(
			[
				K.title(state.title, 20),
				body(K.words(state.text)),
				K.gap(2),
				K.row([K.button(state.no, asks("no"), {low = 48, wrap = true}), K.button(state.yes, asks("yes"), {kind = "stop", low = 48, wrap = true})], 28),
			]
		),
		440,
		"no",
		"slab",
		[18, 16]
	)
