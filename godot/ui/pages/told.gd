# How something ended, in words, and the way on (a battle won or lost, a trip come home).
# state: { title, text, button, extra: [ [name, value], ... ] }. Asks "close".
extends "res://ui/pages/dialog.gd"


func build() -> void:
	var said: Array = [K.words(state.text)]
	for r: Array in state.get("extra", []):
		said.append(K.row([K.mute(r[0]), K.bold(str(r[1]), {right = true})]))
	slab(K.col([K.title(state.title, 22), body(K.inset(K.col(said), [0, 0, 8, 0])), K.go(state.button, asks("close"), {low = 48, size = 16})]), 820)
