extends RefCounted
## MOVED: the condition of gear is in rules/battle/wear.gd (js/wear.js). Only one-line forwards for the screens are left here;
## this file goes when they call the other themselves.

const Wear = preload("res://rules/battle/wear.gd")


## moved: call rules/battle/wear.gd
static func repair_cost(items: Array) -> float:
	return Wear.repair_cost(items)


## moved: call rules/battle/wear.gd
static func town_repair(items: Array) -> bool:
	return Wear.town_repair(items)
