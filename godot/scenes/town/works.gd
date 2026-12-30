## What changes in the town with what its people do (js/square3dworks.js, js/square3dnight.js): what they built or
## celebrate on the square, what lies before the six homes of the Inn Quarter, and the light at the doors by night.
## Each is one thing to draw, made again only when something of it changes.
class_name Works
extends Node3D

const HOMES := 6
const LATE := 0.3  ## the share of homes still lit from 11 at night until 5
const EVENING := 0.85  ## and before that

var town: Town
var pools: ShaderMaterial  ## the light on the ground
var built: Array = []  ## of road, garden, fountain, banner, festival and vigil
var fronts := ""  ## how many live in each home of the quarter ("201000"); empty while it is not open
var dark: Array = []  ## the models whose place lies in ruins: nobody is in
var _parts := {}
var _light := {}
var _square: MeshInstance3D
var _steps: MeshInstance3D
var _shade: MeshInstance3D
var _ground: MeshInstance3D
var _shown := ["-", "-", "-"]


func _init(of: Town) -> void:
	town = of
	var notes: Dictionary = town.data.notes
	for part in Models.parts(town.model("works")):
		_parts[_called(part)] = part
	for part in Models.parts(town.model("pools")):
		_light[_called(part)] = part
	_square = _node(Models.paint(_parts.road, notes.works[_parts.road[4]]))
	_steps = _node(Models.paint(_parts["step-0-0"], notes.works[_parts["step-0-0"][4]]))
	_shade = _node(Paint.shade())
	_shade.layers = Paint.SHADE
	pools = Models.paint(_light.rest, notes.pools[_light.rest[4]])
	_ground = _node(pools)


# (bake.js numbers all it writes down)
static func _called(part: Array) -> String:
	return (part[4] as String).substr(0, (part[4] as String).rfind("-"))


func _node(paint: Material) -> MeshInstance3D:
	return town.thing(null, paint, Transform3D.IDENTITY, false, self)


## Whether a home has its shutters nailed up: the end ones do while nobody is in.
static func boarded(i: int, who: String) -> bool:
	return i in [0, 5] and (who == "" or who[i] == "0")


## Whether there is light in the i-th home, which goes dark at its own hour (bed: 0 to 1).
func lit(i: int, bed: float) -> bool:
	var up := bed < (LATE if town.late else EVENING)
	if fronts:
		return fronts[i] != "0" and (not town.late or up)
	return up and not boarded(i, fronts)


## Whether there is light in anything else that has windows.
func lit_place(kind: String, bed: float) -> bool:
	return kind not in dark and (not kind.begins_with("house") or bed < (LATE if town.late else EVENING))


## beds: when each of the six goes dark.
func renew(beds: Array) -> void:
	var square := built.duplicate()
	square.sort()
	if str(square) != _shown[0]:
		_shown[0] = str(square)
		_square.mesh = _joined(_parts, square)
	if fronts != _shown[1]:
		_shown[1] = fronts
		var names := range(HOMES).map(func(i: int) -> String: return "step-%d-%s" % [i, fronts[i] if fronts else "x"])
		_steps.mesh = _joined(_parts, names)
		_shade.mesh = _steps.mesh
	var lights := _light.keys().filter(func(n: String) -> bool: return n == "rest" or (n.begins_with("door-") and n.substr(5) not in dark))
	for i in HOMES:
		if lit(i, beds[i]):
			lights.append("home-%d" % i)
	if str(lights) != _shown[2]:
		_shown[2] = str(lights)
		_ground.mesh = _joined(_light, lights)


## The light on the ground is only drawn while there is some.
func shine(on: bool) -> void:
	_ground.visible = on


static func _joined(from: Dictionary, names: Array) -> Mesh:
	if names.is_empty():
		return null
	var all := SurfaceTool.new()
	for n: String in names:
		if from.has(n):
			all.append_from(from[n][0], 0, from[n][1])
	return all.commit()
