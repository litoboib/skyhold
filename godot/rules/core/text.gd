## The game's wording (js/text.js): t("raid.fell", {name = "Aria"}). An unknown key shows as itself.
extends RefCounted

const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")

static var TEXT: Dictionary = Tables.of("text").TEXT


static func t(key: String, vars := {}) -> String:
	if not TEXT.has(key):
		return key
	var s: String = TEXT[key]
	for k: String in vars:
		s = s.replace("{" + k + "}", Num.shown(vars[k]))
	return s


## toLowerCase, joined lists and the like are Godot's own: to_lower(), ", ".join(list).
static func joined(list: Array, by := ", ") -> String:
	return by.join(PackedStringArray(list))
