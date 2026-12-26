extends RefCounted
## What of the town's life shows on Stonebridge itself (js/square3dworks.js, js/square3dnight.js), as facts for the
## scene: show_works(built(), fronts(), dark()) of scenes/town/town.gd.

const Clock = preload("clock.gd")
const Homes = preload("homes.gd")
const Places = preload("townplaces.gd")
const St = preload("state.gd")


## What the town has built in the square (road, garden, fountain, banner), "festival" on the day of one, and "vigil" while
## it lasts.
static func built() -> Array:
	var j: Dictionary = St.S.get("journal", {})
	var list: Array = j.get("decor", []).duplicate()
	list.sort()
	if j.get("festival") == Clock.day_id():
		list.append("festival")
	if j.get("vigilUntil", 0.0) > Clock.world_now():
		list.append("vigil")
	return list


## How many live in each of the Inn Quarter's homes, two at most, a digit for each home: "201000". "" while it is not open.
static func fronts() -> String:
	if not St.S.get("quarter"):
		return ""
	var homes: Array = St.S.quarter.homes
	var out := ""
	for i in int(Homes.HOMES.count):
		var home: Variant = homes[i] if i < homes.size() else null
		out += str(mini(2, home.who.size() if home else 0))
	return out


## The Stonebridge buildings whose place lies in ruins, the inn too: nobody is in, so they stay dark. (A ruin on a lot has
## no building of its own.)
static func dark() -> Array:
	var spots := Places.place_spots(St.S.plots)
	var out := []
	for i in St.S.plots.size():
		var p: Variant = St.S.plots[i]
		if p != null and p.hp <= 0 and spots.get(str(i), {}).has("model"):
			out.append(spots[str(i)].model)
	if St.S.has("lodge") and St.S.lodge.hp <= 0 and spots.has("lodge"):
		out.append(spots.lodge.model)
	return out
