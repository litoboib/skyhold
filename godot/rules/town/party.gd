extends RefCounted
## MOVED: the party's layout is in rules/battle/tactics.gd, how far it is sent in rules/battle/tripodds.gd (js/tactics.js, js/farstart.js). Only one-line forwards for the screens are left here;
## this file goes when they call the other themselves.

const Tactics = preload("res://rules/battle/tactics.gd")
const TripOdds = preload("res://rules/battle/tripodds.gd")

## moved: Tactics.FORMATIONS and Tactics.PRIORITIES of rules/battle/tactics.gd
const FORMATIONS = Tactics.FORMATIONS
const PRIORITIES = Tactics.PRIORITIES


## moved: call rules/battle/tactics.gd
static func party_plan(s: Dictionary) -> Dictionary:
	return Tactics.party_plan(s)


## moved: call rules/battle/tripodds.gd
static func far_start(s: Dictionary) -> Dictionary:
	return TripOdds.far_start(s)
