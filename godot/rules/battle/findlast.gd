## What a find leaves with the party for a while (js/findlast.js): the standing stone's gift, and thick mist about them.
## Asked by the rules for fighting, seeing and being hunted.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Tables := preload("res://rules/core/tables.gd")
static var FINDS: Dictionary = Tables.of("findkinds").FINDS


## How much harder everyone hits: 1 as ever, more while the stone's gift lasts.
static func gift_mul(r: F.Battle) -> float:
	return 1.0 + FINDS.stone.harder if r.mist and r.mist.get("gift", 0.0) > r.t else 1.0


## Whether they walk in thick mist now.
static func in_thick(r: F.Battle) -> bool:
	return r.mist != null and r.mist.get("thick", 0.0) > r.t


## How far they see in it, as a share of what they usually do.
static func sight_mul(r: F.Battle) -> float:
	return FINDS.thick.sight if in_thick(r) else 1.0


## How many times as often hunters come.
static func hunt_mul(r: F.Battle) -> float:
	return FINDS.thick.hunted if in_thick(r) else 1.0


## Whether they feel their way round a bank of thick mist with nobody after them: only then does their time run faster.
static func going_round(r: F.Battle) -> bool:
	return (
		r.mist != null and r.mist.get("round", false)
		and not r.gobs.any(func(g: F.Body) -> bool: return g.aggro and not g.dead)
	)
