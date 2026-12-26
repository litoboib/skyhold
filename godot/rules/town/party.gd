extends RefCounted
## The party's layout (js/tactics.js) and how far out it is sent when the player has not said
## (js/farstart.js).

const FORMATIONS := ["ranks", "wedge", "arc"]
const PRIORITIES := ["assist", "finish", "guard"]


## The formation and priority a town has chosen.
static func party_plan(s: Dictionary) -> Dictionary:
	return {
		"formation": s.formation if FORMATIONS.has(s.get("formation")) else FORMATIONS[0],
		"priority": s.priority if PRIORITIES.has(s.get("priority")) else PRIORITIES[0],
	}


## Where a party's trip starts out for, and why it is not the far edge ("" when it is): only halfway
## while the town has yet to bring a trip home, and whenever nobody going has more than 1 star. Far
## out is where parties die, so it is the player who sends the new and the weak there.
static func far_start(s: Dictionary) -> Dictionary:
	if not s.get("tripsHome", 0.0):
		return {"far": "half", "why": "first"}
	if s.champs.size() and s.champs.all(func(c): return c.star <= 1):
		return {"far": "half", "why": "weak"}
	return {"far": "far", "why": ""}
