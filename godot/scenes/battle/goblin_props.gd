## What stands on the goblin town's closed ground (js/goblinprops.js; the owner's models): burnt corners of houses, hide
## tents, and yards with a cooking pot, stolen goods and a banner behind a barricade. Each takes the place of one ruined
## house of the map and fills it, so that what stops a champion is what is seen there. And the warchief's throne before the
## town hall. Only to be seen: what is solid, and where, is rules/battle/townwalls.gd's.
class_name GoblinProps
extends Node3D

const POT := Vector2(-0.2, 0.12)  ## a yard's cooking pot
const TALL := {throne = 2.3, banner = 2.9, drum = 0.9}

var _battle: BattleView
var _made := {}  # by name: [mesh, where it is in the model, paint]


func _init(of: BattleView) -> void:
	_battle = of
	var m: Dictionary = Fray.R.map
	var homes := _homes(m.houses)
	for i in homes.size():
		_home(m.houses[i], homes[i], i)
	# The warchief's throne before the town hall, between his banners and his drums.
	for o: Dictionary in Fray.list(m, "solid"):
		var turned: float = o.x / 75 if o.what == "drum" else 0.0
		if o.what != "hall":
			_put("greatbanner" if o.what == "banner" else o.what, o.merged({rot = 0.0}), 0, 0, Vector3.ONE * float(TALL[o.what]), turned)


## Whether this battle has them.
static func here() -> bool:
	return Fray.R.mode != "defense" and not Fray.R.get("mist") and Fray.list(Fray.R.map, "houses").size() > 0


# What each house of the map is: {kind, dx, dy}. One that stands into another is a heap of goods at its far end.
static func _homes(houses: Array) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	var alone := 0
	for i in houses.size():
		var h: Dictionary = houses[i]
		var into: Variant = null
		for j in i:
			var o: Dictionary = houses[j]
			if absf(o.x - h.x) < (o.w + h.w) / 2.2 and absf(o.y - h.y) < (o.h + h.h) / 2.2:
				into = o
				break
		if into:
			out.append({kind = "heap", dx = signf(h.x - into.x), dy = signf(h.y - into.y)})
			continue
		out.append({kind = ["ruin", "tent", "ruin", "yard"][alone % 4]})
		alone += 1
	return out


# Where a spot of house h lies on the map, u and v from -0.5 to 0.5 across and down it.
static func _spot(h: Dictionary, u: float, v: float) -> Vector2:
	return Vector2(h.x, h.y) + Vector2(u * h.w, v * h.h).rotated(h.rot)


static func _within(h: Dictionary, f: Dictionary) -> bool:
	var p := (Vector2(f.x, f.y) - Vector2(h.x, h.y)).rotated(-h.rot)
	return absf(p.x) <= h.w / 2 and absf(p.y) <= h.h / 2


## The map's fires (two to a house, in the houses' order), moved to where they suit what stands there: under a yard's
## pot, and at the corners of a tent. Copies: the map stays as it is.
static func fires(m: Dictionary) -> Array:
	var all := Fray.list(m, "fires")
	var houses := Fray.list(m, "houses")
	if not houses or all.size() != houses.size() * 2:
		return all
	var homes := _homes(houses)
	var out := []
	for i in all.size():
		var f: Dictionary = all[i]
		var h: Dictionary = houses[i >> 1]
		var kind: String = homes[i >> 1].kind
		# (A burnt house keeps its own, unless one has strayed off its ground.)
		if kind != "ruin" or not _within(h, f):
			var at := _spot(h, -0.44 if i % 2 == 0 else 0.44, 0.42)
			if kind == "yard" and i % 2 == 0:
				at = _spot(h, POT.x, POT.y)
			f = f.merged({x = at.x, y = at.y}, true)
		out.append(f)
	return out


func _home(h: Dictionary, home: Dictionary, i: int) -> void:
	var w: float = h.w * Fray.S
	var d: float = h.h * Fray.S
	match home.kind:
		"ruin":
			# (No taller: a goblin behind it must still be seen.)
			_put("ruin", h, 0, 0, Vector3(w, minf(w, 1.9), d / 0.8))
			if i % 3 == 0:
				_put("banner", h, -0.42, 0.42, Vector3.ONE * 1.7)
			else:
				_put("loot", h, -0.12, 0.2, Vector3.ONE * 0.9, i)
		"tent":
			_put("tent", h, 0, 0, Vector3(w, 3, d / 0.94))
		"yard":
			_put("barricade", h, 0, -0.42, Vector3(w, w * 0.8, w * 0.8), PI)
			_put("campfire", h, POT.x, POT.y, Vector3.ONE * 1.15)
			_put("loot", h, 0.27, 0, Vector3.ONE * 1.1)
			_put("banner", h, 0.44, -0.3, Vector3.ONE * 1.8)
		_:
			_put("loot", h, home.dx * 0.22, home.dy * 0.2, Vector3.ONE * 1.2, i)


# One prop on house h: at (u, v) of it, so wide, tall and deep, turned.
func _put(what: String, h: Dictionary, u: float, v: float, size: Vector3, turn := 0.0) -> void:
	if not _made.has(what):
		var p: Array = Models.parts(Models.at("goblin-" + what))[0]
		var rig: Dictionary = Models.rigs()["goblin-" + what]
		var foot := Transform3D(Basis.IDENTITY, -Vector3(rig.cx, rig.y0, rig.cz))
		_made[what] = [p[0], foot * (p[1] as Transform3D), Paint.make({picture = p[2], fogged = true, hole = true})]
	var own: Array = _made[what]
	var at := _spot(h, u, v) * Fray.S
	var place := Transform3D(Basis(Vector3.UP, turn - h.rot) * Basis.from_scale(size), Vector3(at.x, 0, at.y))
	_battle.thing(own[0], own[2], self, place * (own[1] as Transform3D))
