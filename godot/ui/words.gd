# The game's wording, by key, as t() in js/text.js. The table itself is made from that file
# (tools/godot-check/ui/words.mjs), so the wording stays in one place while both games live.
const TEXT := preload("res://ui/made/words.gd").TEXT
const Own := preload("res://ui/own.gd")


## A line of wording with its {name} parts filled in. An unknown key shows as itself.
static func t(key: String, parts := {}) -> String:
	var line: String = TEXT.get(key, Own.TEXT.get(key, key))
	if parts.is_empty() or not line.contains("{"):
		return line
	# (Cut at the marks and filled once: what a player's name holds is never read as a mark.)
	var out := ""
	var from := 0
	while true:
		var a := line.find("{", from)
		var b := line.find("}", a) if a >= 0 else -1
		if b < 0:
			return out + line.substr(from)
		var name := line.substr(a + 1, b - a - 1)
		out += line.substr(from, a - from)
		out += say(parts[name]) if parts.has(name) else line.substr(a, b - a + 1)
		from = b + 1
	return out


## The same for a count: "soldOne" for 1 of them and "sold" for any other number, as the table has them.
static func count(key: String, n: int, parts := {}) -> String:
	var all := parts.duplicate()
	all["n"] = n
	return t(key + "One" if n == 1 and TEXT.has(key + "One") else key, all)


## A number as today's game writes it: whole ones without a point.
static func say(v: Variant) -> String:
	if v is float:
		return str(int(v)) if v == floorf(v) and absf(v) < 1e15 else String.num(v, 6).rstrip("0")
	return str(v)
