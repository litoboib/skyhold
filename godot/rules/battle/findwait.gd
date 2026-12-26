## What becomes of a party's question while nobody answers it (js/findwait.js): a fight puts it aside until it is over,
## and after a short while the party takes the careful answer by itself. The numbers are in js/findkinds.js.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Tables := preload("res://rules/core/tables.gd")


## Puts the open question aside when a fight begins (r.mist.held), and asks it again, with the whole wait before them, once
## the fight is over. True when either happened at this step.
static func hold_ask(r: F.Battle, fight: bool) -> bool:
	var m: Dictionary = r.mist
	if fight and m.get("ask"):
		m.held = m.ask
		m.ask = null
		return true
	if fight or not m.get("held"):
		return false
	m.ask = m.held
	m.ask.until = r.t + Tables.of("findkinds").ASK.wait * m.hour
	# (A player who led them off in the fight is not told that they have walked away from it.)
	if not m.auto:
		m.ask.from = {x = r.lead.x, y = r.lead.y}
	m.held = null
	m.think = 0.0
	return true


## The answer they take by themselves: never a dangerous one, nor one that cannot be done, nor one that gives away what is
## theirs. '' when there is none: then they walk on.
static func own_way(kind: String, answers: Array) -> String:
	var can := []
	for a: Dictionary in answers:
		if not a.danger and not a.off:
			can.append(a.k)
	if kind == "job":
		return can[0] if can else ""
	for k: String in Tables.of("findkinds").OWNWAY.get(kind, []):
		if can.has(k):
			return k
	return ""
