extends RefCounted
## The shopkeepers of Stonebridge (js/square3dkeepers.js) and Orrin the baker (js/doorstopview.js): who stands in which
## building and where, and what they are called and say. A place here is one of townplaces.gd's places(), with
## `model` from its place_spots() beside it (the building it is in).

const D = preload("data.gd")
const Block = preload("stonebridgeblock.gd")
const J = preload("js.gd")
const Places = preload("townplaces.gd")
const SB = preload("stonebridge.gd")
const St = preload("state.gd")
const Words = preload("res://rules/core/text.gd")

## at: the building they stand in. spot: where in it, across and along its open front, as parts of its half width
## and half depth (0, 0 its middle; 0, 1 its front edge). greet: how near your champion must come. name, title,
## stand: a spot of their own out of doors, [x, z, yaw], for one with no building (at: ""), or who keeps one
## from beside it; hours: from when to when they are
## there (else always). line (when you talk to them), says (as you pass): keys of the wording; busy: line when their building has
## workers; forge: both when it is the Forge. model: their own body, tall: its height as a share of your champion's; look: one drawn as a townsperson.
const KEEPERS := [
	{
		"model": "npc-guild-master", "brightness": 2.25, "at": "explorers-guild", "spot": [-0.44, 1.13], "greet": 4.0,
		"name": "sq.name.guild", "title": "sq.title.guild", "line": "sq.keeper.guild", "says": "sq.call.guild",
		"idle": "idle", "hello": "agree",
	},
	{
		"model": "npc-blacksmith", "brightness": 2.25, "at": "blacksmith", "spot": [-0.35, 0.72], "greet": 4.0,
		"name": "sq.name.smith", "title": "sq.title.smith", "line": "sq.keeper.smith", "says": "sq.call.smith",
		"busy": "sq.keeper.smith.busy", "forge": {"line": "sq.keeper.smith.forge", "says": "sq.call.smith.forge"},
		"idle": "idle", "hello": "agree",
	},
	{
		"model": "npc-enchanter", "brightness": 3.0, "tall": 1.1, "at": "enchanter", "stand": [-34.6, 14.3, 0.4], "greet": 4.0,
		"title": "sq.title.enchanter", "line": "sq.keeper.enchanter", "says": "sq.call.enchanter",
		"idle": "Idle_3", "hello": "Big_Wave_Hello",
	},
	{
		"model": "npc-merchant", "brightness": 2.0, "at": "", "stand": [2.45 + 1.035 * sin(-2.806), 12.6 + 1.035 * cos(-2.806), -2.806 + PI],
		"hours": [7.0, 18.0], "greet": 4.0, "title": "sq.title.merchant", "idle": "Idle_4", "hello": "Wave_One_Hand",
	},
	{
		"look": {"role": "damage", "col": "#a65a48", "look": {"frame": 2.0, "cut": 3.0, "hair": 4.0, "skin": 1.0}},
		"at": "budget-inn", "spot": [0.3, 1.12], "greet": 4.0,
		"name": "sq.name.inn", "title": "sq.title.inn", "line": "sq.keeper.inn", "says": "sq.call.inn",
		"idle": "idle", "hello": "idle",
	},
]
## Orrin, on the square while Moments.doorstop_lines() has something for him to say.
const BAKER := {
	"look": {"role": "tank", "col": "#d9c9a3", "look": {"frame": 1.0, "cut": 1.0, "hair": 5.0, "skin": 0.0}},
	"name": "sq.name.baker", "title": "sq.title.baker", "greet": 3.0,
}
const BAKER_SPOTS := [[150.0, 7.5], [210.0, 7.5], [120.0, 9.0], [240.0, 9.0]]  # bearing and distance from the fountain


## The shopkeeper who speaks for a place, if its building is whole; {} for none.
static func keeper_of(place: Dictionary) -> Dictionary:
	if not place.get("model") or (place.get("p") != null and place.p.hp <= 0):
		return {}
	for k: Dictionary in KEEPERS:
		if k.at == place.model:
			return k
	return {}


## Where shopkeeper k stands, and which way they look: { x, z, yaw }; {} if their building is not in town.
static func keeper_spot(k: Dictionary) -> Dictionary:
	if k.has("stand"):
		return {"x": k.stand[0], "z": k.stand[1], "yaw": k.stand[2]}
	var m: Variant = Places.placed_at(k.at)
	if m == null:
		return {}
	var b: Array = D.PLACES.models[k.at].box
	var x: float = (b[0] + b[3]) / 2 + (b[3] - b[0]) / 2 * k.spot[0]
	var z: float = (b[2] + b[5]) / 2 + (b[5] - b[2]) / 2 * k.spot[1]
	return {
		"x": m[0] * x + m[6] * z + m[9],
		"z": m[2] * x + m[8] * z + m[11],
		"yaw": atan2(m[6], m[8]),
	}


## Whether shopkeeper k is there at this hour of the day.
static func is_there(k: Dictionary, hour: float) -> bool:
	return not k.has("hours") or (hour >= k.hours[0] and hour < k.hours[1])


## What a shopkeeper is called, in words: their own name, and their post.
static func keeper_called(k: Dictionary) -> Dictionary:
	return {"name": Words.t(k.name) if k.get("name") else "", "title": Words.t(k.title)}


## A shopkeeper's words ("line" or "says") in a place. The smith stands in whichever of the smithy and the Forge has
## the building, and only a smithy makes gear.
static func keeper_words(k: Dictionary, what: String, place: Dictionary) -> String:
	# Nothing is built for this workshop yet: they say so.
	if place.get("wait"):
		return Words.t("sbm.wait." + place.key, {"name": D.BLD[place.wait].n})
	var p: Variant = place.get("p")
	var key: String = k[what]
	if p != null and p.k == "forge" and k.has("forge"):
		key = k.forge[what]
	elif p != null and what == "line" and p.get("w") and k.has("busy"):
		key = k.busy
	var with: Dictionary = D.WORKS.gear.duplicate()
	with.now = J.rounded(100 * D.WORKS.forge * St.S.get("b", {}).get("forge", 0.0))
	return Words.t(key, with)


## Where on the square Orrin stands: the first of his spots that is free.
static func baker_spot() -> Array:
	for s: Array in BAKER_SPOTS:
		var p := SB.at(s[0], s[1])
		if not Block.blocked(p[0], p[1]):
			return p
	return [0.0, 8.0]
