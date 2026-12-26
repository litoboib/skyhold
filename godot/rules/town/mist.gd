extends RefCounted
## MOVED: packing for the Mist is in rules/battle/mist.gd and rules/battle/pack.gd (js/mist.js, js/pack.js). Only one-line forwards for the screens are left here;
## this file goes when they call the other themselves.

const Mist = preload("res://rules/battle/mist.gd")
const Pack = preload("res://rules/battle/pack.gd")

## moved: call Mist.tower_cost().wood of rules/battle/mist.gd
static var TOWER_WOOD: float = Mist.tower_cost().wood


## moved: call rules/battle/mist.gd
static func expedition_plan(size: float, options: Dictionary = {}) -> Dictionary:
	return Mist.expedition_plan(int(size), options)


## moved: call rules/battle/mist.gd
static func shortage(s: Dictionary, p: Dictionary) -> String:
	return Mist.shortage(s, p)


## moved: call rules/battle/mist.gd
static func can_build_tower(s: Dictionary) -> bool:
	return Mist.can_build_tower(s)


## moved: call rules/battle/mist.gd
static func span(hours: float) -> String:
	return Mist.span(hours)


## moved: call Pack.measure(s.champs, p) of rules/battle/pack.gd
static func preview_load(s: Dictionary, p: Dictionary) -> Dictionary:
	return Pack.measure(s.champs, p)
