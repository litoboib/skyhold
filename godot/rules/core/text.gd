## The game's wording (js/text.js): t("raid.fell", {name = "Aria"}). An unknown key shows as itself.
extends RefCounted

const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")

static var TEXT: Dictionary = Tables.of("text").TEXT


static func t(key: String, vars := {}) -> String:
	if not TEXT.has(key):
		return key
	var s: String = TEXT[key]
	if not vars or not s.contains("{"):
		return s
	# (Cut at its marks and filled once: what a player's name holds is never read as a mark.)
	var out := ""
	var from := 0
	while true:
		var a := s.find("{", from)
		var b := s.find("}", a) if a >= 0 else -1
		if b < 0:
			return out + s.substr(from)
		var k := s.substr(a + 1, b - a - 1)
		out += s.substr(from, a - from) + (Num.shown(vars[k]) if vars.has(k) else s.substr(a, b - a + 1))
		from = b + 1
	return out


## toLowerCase, joined lists and the like are Godot's own: to_lower(), ", ".join(list).
static func joined(list: Array, by := ", ") -> String:
	return by.join(PackedStringArray(list))
