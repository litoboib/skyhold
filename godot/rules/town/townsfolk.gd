extends RefCounted
## Who is out in Stonebridge, what they are there for and where they go by the time of day
## (js/townsfolk.js), as plain facts: a scene draws them, finds their way and walks them. Looks only:
## real work and meals are counted elsewhere (town.gd, lodge.gd), nothing here changes the save, and the
## game's dice are never thrown (chances here are Godot's own randf).

const D = preload("data.gd")
const J = preload("js.gd")
const Num = preload("res://rules/core/num.gd")
const St = preload("state.gd")
const Homes = preload("homes.gd")
const Wander = preload("wander.gd")
const Weather = preload("weather.gd")
const Wild = preload("wildgate.gd")

const SPEED := 1.65  ## units a second (your champion runs at 4.5)
const MOST := 12  ## the most strollers out at once
const NEAR := 2.5  ## your champion hears voices this near someone

## On free walks some champions return to a favourite corner of the square: a bearing and a distance from
## the fountain.
const HAUNTS := {
	"Cheerful": [40.0, 8.5],
	"Kind": [80.0, 8.5],
	"Curious": [112.0, 13.4],
	"Calm": [330.0, 8.0],
	"Loner": [250.0, 17.5],
	"Shy": [225.0, 17.0],
	"Proud": [0.0, 10.0],
	"Brave": [290.0, 10.0],
	"Stubborn": [180.0, 10.0],
	"Hot-headed": [164.0, 9.0],
}


# The i-th of several who keep to one spot: from units to its left or right, the next pair further out.
static func _beside(i: int, from: float) -> float:
	@warning_ignore("integer_division")
	return (-1 if i % 2 else 1) * (from + (i / 2) * 0.9)


## What a champion does in town: r, why they are out ("work", "patrol", "post" or "wander"), and at, the
## place they keep to (a key of townplaces.gd) with side, how far to the side of its door.
static func folk_role(c: Dictionary) -> Dictionary:
	for i in St.S.plots.size():
		var p: Variant = St.S.plots[i]
		var j: int = p.get("w", []).find(c.name) if p != null and p.hp > 0 else -1
		if j >= 0:
			return {"r": "work", "at": str(i), "side": _beside(j, 0.9)}
	var guards: Array = St.S.def.guards
	for i in guards.size():
		if guards[i].n == c.name:
			if guards[i].get("pat", false):
				return {"r": "patrol"}
			return {"r": "post", "at": "portal", "side": _beside(i, 2)}
	return {"r": "wander"}


static func _indoors(c: Dictionary) -> bool:
	return Homes.is_home(c) and (
		c.get("life", {}).get("activity", "") in ["Sleeping", "Resting"])


## Everyone who is out in town now, but for `you`, the champion the player walks as.
static func visible(you: Variant = null) -> Array:
	# At supper the usual strollers go indoors. Residents who have their own home can instead meet their
	# household at the doorstep.
	var hour: float = Weather.wx_now().h
	var out := Wander.strollers()
	if St.S.has("quarter") and hour >= 18 and hour < 22:
		var home := Wander.free_champs().filter(Homes.is_home)
		out = home + J.without(out, home)
	var list := out.filter(func(c): return not _indoors(c)).slice(0, MOST)
	for c in St.all_c():
		var role: String = folk_role(c).r
		if role == "wander" or Wild.is_out(c.name) or (role == "work" and _indoors(c)):
			continue
		if not J.has(list, c):
			list.append(c)
	return J.without(list, [you])


## Where someone with a post or a home is at a phase of the day ("dawn", "day", "dusk", "night"), and
## what they do there. { at: a place, side } or { home: a home's number, side: beside its door }, with
## duty (there) and pose (there); {} for those who go as they please (stroll) or walk a beat (BEAT).
static func schedule(c: Dictionary, phase: String) -> Dictionary:
	var role := folk_role(c)
	var evening := phase == "dusk" or phase == "night"
	var night := phase == "night"
	var rest := {"duty": "resting" if night else "supper", "pose": "Sit" if night else "Eat"}
	if evening and role.r in ["work", "wander"]:
		var i: int = Homes.home_of(c.name)
		if i >= 0:
			var first: bool = St.S.quarter.homes[i].who[0] == c.name
			return {"home": i, "side": -0.48 if first else 0.48}.merged(rest)
	if role.r == "work":
		if evening:
			return {"at": "lodge", "side": _lane(c)}.merged(rest)
		return {"at": role.at, "side": role.side, "duty": "working", "pose": "Work"}
	# (Guards on watch keep it all night.)
	if role.r == "post":
		return {"at": role.at, "side": role.side, "duty": "watch", "pose": ""}
	return {}


# Those who go to the inn for the night do not all stand in one spot before it.
static func _lane(c: Dictionary) -> float:
	return (Num.letters(c.name)[0] % 7 - 3) * 0.6


## The duty shown while someone is on the way to where schedule() says.
static func on_the_way(to: Dictionary) -> String:
	if to.has("home"):
		return "toHome"
	return "toInn" if to.duty in ["supper", "resting"] else "toWork" if to.duty == "working" else to.duty


## A patrol's beat, round and round: from the Town Hall across the square to the Explorers' Guild and
## back. Each a place, or a [bearing, distance].
const BEAT := ["guard", [200.0, 8.0], "wild"]


## Where a stroller m goes next at this phase; m keeps between calls what they did last (start with {}).
## free: the numbers of the market stalls nobody is at. Gives one of
##   { stay: seconds }                       at the inn until the morning muster
##   { at: a place, side, duty, pose }       an errand
##   { stall: a number of free }             a look at a counter (say m.browsed = true once there)
##   { spot: [bearing, distance] }           round a favourite haunt
##   {}                                      anywhere open: open_spot()
static func stroll(m: Dictionary, c: Dictionary, phase: String, free: Array) -> Dictionary:
	# A new part of the day: they change their plans.
	if m.get("phase", "") != phase:
		if m.has("phase"):
			m.errand = false
		m.erase("browsed")
		m.phase = phase
	if phase == "night" and m.get("errand", false):
		return {"stay": 30.0}
	# They start the day with a market visit, then resume training.
	m.errand = (
		false if phase == "day" and not m.has("browsed") else not m.get("errand", false))
	if m.errand:
		var to := "chamber" if phase == "day" else "guard" if phase == "dawn" else "lodge"
		var duty: String = {
			"day": "training", "dawn": "muster", "dusk": "supper", "night": "resting"}[phase]
		var pose: String = {"training": "Work", "supper": "Eat", "resting": "Sit"}.get(duty, "")
		return {"at": to, "side": randf() * 2.8 - 1.4, "duty": duty, "pose": pose}
	if phase == "day" and not m.get("browsed", false) and free.size():
		return {"stall": free[randi() % free.size()]}
	m.browsed = false
	if phase == "day" and HAUNTS.has(c.get("pers", "")):
		var h: Array = HAUNTS[c.pers]
		return {"spot": [h[0] + randf() * 16 - 8, h[1] + randf() * 2 - 1]}
	return {}


## Somewhere open to stroll to, as [bearing, distance]: the square, or out along one of its streets
## (streets: their bearings; square: the square's radius). The scene asks again if something is there.
static func open_spot(streets: Array, square: float) -> Array:
	if randf() < 0.7 or streets.is_empty():
		return [randf() * 360, 5 + randf() * 13.5]
	return [streets[randi() % streets.size()], square + randf() * 14]
