extends RefCounted
## MOVED: the notice board is in rules/battle/contracts.gd (js/contracts.js). Only one-line forwards for the screens are left here;
## this file goes when they call the other themselves.

const Contracts = preload("res://rules/battle/contracts.gd")


## moved: call rules/battle/contracts.gd
static func board(s: Dictionary, region: String) -> Array:
	return Contracts.board(s, region)
