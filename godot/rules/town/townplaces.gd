extends RefCounted
## The places of Stonebridge you can walk up to, and where each stands (js/townplaces.js,
## js/stonebridgespots.js): each building, lot and the portal, the outline of a placed model, and the
## spot before each door. A place's key is a plot's number as text ("0") or a name ("lodge").
## Positions are [x, z] as plain numbers.

const D = preload("data.gd")
const J = preload("js.gd")
const St = preload("state.gd")
const Words = preload("res://rules/core/text.gd")

## The small models that stand along the streets (js/stonebridgespots.js, SMALL)...
const SMALL := [
	"bench", "lamp", "lantern-post", "broken-fence", "mossy-stone", "flower-box", "barrel", "trough",
	"flower-bush", "pennants", "crystal-lamp", "picket", "cat-bench", "baskets", "potted-shrub", "wood-shed",
	"goods-cart", "rowing-boat", "rose-gate", "sack", "ladder", "flat-rock", "tall-rock", "milestone",
	"mooring-post",
]

## The Stonebridge building each fixed place is in.
const MOVED := {
	"chamber": "inn",
	"synth": "enchanter",
	"guard": "town-hall",
	"lodge": "budget-inn",
	"wild": "explorers-guild",
}
## Buildings the player builds that have a building of their own in Stonebridge: the first of each such
## kind stands there (at its level); a second stays on its lot.
const OWN := {"smithy": "blacksmith", "forge": "blacksmith", "apoth": "apothecary"}
## Until one of them is built, such a building stands waiting: a place of its own under its model's
## name, which says what to build to put it to work.
const WAITS := {"blacksmith": "smithy", "apothecary": "apoth"}
## The dungeon portal, on the Great Square's west side.
const PORTAL := {"deg": 272.0, "r": 13.5, "turn": -0.8}
## What each fixed place opens, and its room if it has one.
const FIXED := {
	"chamber": {"open": "chamber"},
	"synth": {"open": "synth"},
	"guard": {"open": "guard", "room": "guard"},
	"lodge": {"open": "lodge", "room": "lodge"},
	"wild": {"open": "wild"},
	"portal": {"open": "portal", "portal": 1},
}
## The stalls that trade.
const STALLS := ["fruit", "cloth", "herbs"]
## The things in the square you can walk up to, with a line about each: its picture (e), its wording (n: its name,
## say: the line) and the model that stands for it. The stalls say something else at dawn, dusk and night.
const PROPS := {
	"fountain": {"e": "⛲", "n": "walk.fountain", "say": "prop.fountain.say", "model": "fountain"},
	"board": {"e": "📜", "n": "prop.board", "say": "prop.board.say", "model": "notice-board"},
	"fruit": {"e": "🍎", "n": "prop.fruit", "say": "prop.fruit.say", "model": "market-stall"},
	"cloth": {"e": "🧵", "n": "prop.cloth", "say": "prop.cloth.say", "model": "market-stall-cloth"},
	"herbs": {"e": "🌿", "n": "prop.herbs", "say": "prop.herbs.say", "model": "market-stall-herbs"},
}


## A spot by its bearing (degrees) and distance from the square's middle.
static func at(deg: float, r: float) -> Array:
	var a := deg * PI / 180
	return [sin(a) * r, -cos(a) * r]


## The first placement of a model in the town (its 12 matrix numbers), or null.
static func placed_at(name: String) -> Variant:
	for p in D.PLACES.placed:
		if p[0] == name:
			return p.slice(1)
	return null


## A placed model seen from above: its four corners, its middle, and the way its front faces. m: its 12
## matrix numbers (by columns, the last row left out).
static func outline(name: String, m: Array) -> Dictionary:
	var b: Array = D.PLACES.models[name].box
	var y: float = (b[1] + b[4]) / 2
	# A point in the model's own space, in the town's.
	var pt := func(x: float, z: float) -> Array:
		return [m[0] * x + m[3] * y + m[6] * z + m[9], m[2] * x + m[5] * y + m[8] * z + m[11]]
	var l := sqrt(m[6] * m[6] + m[8] * m[8])
	if not l:
		l = 1
	return {
		"corners": [pt.call(b[0], b[2]), pt.call(b[3], b[2]), pt.call(b[3], b[5]), pt.call(b[0], b[5])],
		"mid": pt.call((b[0] + b[3]) / 2, (b[2] + b[5]) / 2),
		"face": [m[6] / l, m[8] / l],
	}


## Where each place stands, for the plots as built now: { key: { model, m } in a building of its own,
## { lot: [x, z, turn, w, d] } on its lot, at: its middle } }. A plot whose building moved into its own
## Stonebridge building still has its lot, left bare.
static func place_spots(plots: Array) -> Dictionary:
	var out := {}
	for key in MOVED:
		var m: Variant = placed_at(MOVED[key])
		if m != null:
			out[key] = {"model": MOVED[key], "m": m, "at": outline(MOVED[key], m).mid}
	out.portal = {"at": at(PORTAL.deg, PORTAL.r)}
	var taken := []
	for i in mini(plots.size(), D.PLACES.lots.size()):
		var p: Variant = plots[i]
		var lot: Array = D.PLACES.lots[i]
		var own: String = OWN.get(p.k, "") if p != null else ""
		var m: Variant = placed_at(own) if own and not taken.has(own) else null
		if m != null:
			taken.append(own)
			out[str(i)] = {"model": own, "m": m, "lot": lot, "at": outline(own, m).mid}
		else:
			out[str(i)] = {"lot": lot, "at": [lot[0], lot[1]]}
	for model in WAITS:
		var m: Variant = placed_at(model)
		if m != null and not taken.has(model):
			out[model] = {"model": model, "m": m, "at": outline(model, m).mid}
	return out


## Where to stand before a place's front, and the way it faces: { x, z, fx, fz }.
static func place_door(spot: Dictionary) -> Dictionary:
	if spot.has("m"):
		var o := outline(spot.model, spot.m)
		var c: Array = o.corners[2]
		var d: Array = o.corners[3]
		var f: Array = o.face
		return {
			"x": (c[0] + d[0]) / 2 + f[0] * 1.1,
			"z": (c[1] + d[1]) / 2 + f[1] * 1.1,
			"fx": f[0],
			"fz": f[1],
		}
	var x: float = spot.at[0]
	var z: float = spot.at[1]
	var turn: float = spot.lot[2] if spot.has("lot") else atan2(-x, -z) + PORTAL.turn
	# (The portal: in front of its steps.)
	var out: float = spot.lot[4] / 2 + 1.1 if spot.has("lot") else 2.2
	return {
		"x": x + sin(turn) * out, "z": z + cos(turn) * out, "fx": sin(turn), "fz": cos(turn)}


## Every place you can walk up to: built plots, empty lots, the fixed places, and a workshop that stands
## with nothing built for it yet (wait: what to build).
static func places() -> Array:
	var out := []
	for i in St.S.plots.size():
		var p: Variant = St.S.plots[i]
		if p != null:
			out.append({"key": str(i), "p": p, "n": D.BLD[p.k].n, "room": str(i)})
		else:
			out.append({"key": str(i), "n": Words.t("sq.lot"), "empty": 1})
	for k in FIXED:
		var one := {"key": k, "n": Words.t("map." + k)}
		one.merge(FIXED[k])
		out.append(one)
	var spots := place_spots(St.S.plots)
	for k in WAITS:
		if spots.has(k):
			out.append({"key": k, "n": Words.t("sbm." + k), "wait": WAITS[k]})
	return out


## What one of PROPS says at this time of day (Weather.wx_now().phase).
static func prop_says(k: String, phase: String) -> String:
	return Words.t("prop.%s.%s" % [k, phase if phase != "day" and STALLS.has(k) else "say"])


## Where each of them stands: { k (its key in PROPS), n (its name), model, m, x, z (the spot in front of it), fx, fz }.
## A stall may stand in the square more than once.
static func props() -> Array:
	var out := []
	for p: Array in D.PLACES.placed:
		for k: String in PROPS:
			if PROPS[k].model == p[0]:
				var one := {"k": k, "n": Words.t(PROPS[k].n), "model": p[0], "m": p.slice(1)}
				one.merge(place_door(one))
				out.append(one)
	return out


## ...and those that hang overhead: nobody walks into them.
static func hung(model: String) -> bool:
	return model.begins_with("sign-") or model == "wall-lamp"
