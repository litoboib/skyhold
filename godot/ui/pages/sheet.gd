# A page made of parts only (look/parts.gd): the inn, the summoning hall, the jobs, the defenses and the like.
# state: { parts: [ ... ], foot: [ parts that stay at the bottom ] }. Asks what they ask.
extends "res://ui/pages/frame.gd"

const Parts := preload("res://ui/look/parts.gd")


func inside(room: Control) -> void:
	var foot: Control = null
	if state.get("foot"):
		foot = K.panel("glass", K.col(Parts.make(state.foot, ask), 6), 8)
	scrolled(room, Parts.make(state.parts, ask), foot)
