## The eight building lots and what stands on them, their shutters, and the dungeon portal
## (js/square3dlots.js, square3dshutters.js, square3dportal.js).
class_name Lots
extends Node3D

const SHOPS := ["workshop", "forge", "smithy", "apoth"]  ## those that close their shutters at night
const WALLS := Vector2(4.5, 3.7)  ## how wide and deep a house on a lot is: the lot less its margin

var town: Town
var _built: Array[String] = []
var _on: Array[Dictionary] = []  # what stands on each lot now
var _parts := {}
var _leaves := MultiMesh.new()
var _shut := -1.0
var _swirl: MeshInstance3D
var _turned := 0.0
var _shadows := MeshInstance3D.new()  # of all that stands on them, thrown in one go
var _middle := Vector3(0, (0.44575 + 0.035) * 3.2, -0.014 * 3.2)


func _init(of: Town) -> void:
	town = of
	for part in Models.parts("town/lots.glb"):
		var called := String(part[4]).split("-")
		var pane := called[1] == "panes"
		(_parts.get_or_add(called[0], []) as Array).append({part = part, note = town.data.notes.lots[part[4]], pane = pane})
	for i in town.data.lots.size():
		_built.append("")
		_on.append({})
	_shadows.material_override = Paint.shade()
	_shadows.layers = Paint.SHADE
	add_child(_shadows)
	_gate()
	var leaf := Models.parts("town/shutter.glb")[0]
	_leaves.transform_format = MultiMesh.TRANSFORM_3D
	_leaves.mesh = leaf[0]
	_leaves.instance_count = town.data.lots.size() * 8
	_leaves.visible_instance_count = 0
	var node := MultiMeshInstance3D.new()
	node.multimesh = _leaves
	node.material_override = Models.paint(leaf, town.data.notes.shutter[leaf[4]])
	node.layers = Paint.MAIN
	add_child(node)


func _gate() -> void:
	var p: Array = town.data.portal
	var gate := Node3D.new()
	gate.transform = Transform3D(Basis(Vector3.UP, p[3]), Vector3(p[0], p[1], p[2]))
	add_child(gate)
	for part in Models.parts("town/portal.glb"):
		var note: Dictionary = town.data.notes.portal[part[4]]
		var m := town.thing(part[0], Models.paint(part, note), part[1], note.cast, gate)
		if String(part[4]).begins_with("swirl"):
			_swirl = m


## What is on each lot, in order: "empty" (a sign and a survey board), "bare" (its building stands elsewhere in
## town), "wreck", or what kind of building (forge, workshop, farm, garden, quarry, smithy, apoth, watch,
## memorial, tower, barracks).
func show_lots(what: Array) -> void:
	var anew := false
	for i in _built.size():
		if what[i] == _built[i]:
			continue
		_built[i] = what[i]
		for m: Node in _on[i].get("nodes", []):
			m.queue_free()
		_on[i] = _build(town.data.lots[i], what[i])
		anew = true
	if anew:
		var casts := []
		for h in _on:
			casts.append_array(h.casts)
		_shadows.mesh = Shapes.joined(casts)
	_shut = -1.0
	hour()


func _build(lot: Array, what: String) -> Dictionary:
	var at := Transform3D(Basis(Vector3.UP, lot[2]), Vector3(lot[0], town.ground.height(lot[0], lot[1]), lot[1]))
	var now := {nodes = [], panes = [], walls = [], casts = [], hidden = false, at = at, high = 1.4 if what == "wreck" else 5.65}
	var ground := what if what == "empty" else "bare"
	for p: Dictionary in _parts[ground]:
		now.nodes.append(town.thing(p.part[0], Models.paint(p.part, p.note), at, false, self))
		if p.note.cast:
			now.casts.append([p.part[0], at])
	if what == ground:
		return now
	for p: Dictionary in _parts[what]:
		var more := {glow = Vector3.ONE * 0.001} if p.pane and not p.part[3] else {}
		var solid := Models.paint(p.part, p.note, more)
		var t: Vector4 = solid.get_shader_parameter("tint")
		more.merge({through = true, tint = Vector4(t.x, t.y, t.z, Crowd.FADED)})
		var m := town.thing(p.part[0], solid, at, false, self)
		if p.note.cast:
			now.casts.append([p.part[0], at])
		var through := Models.paint(p.part, p.note, more)
		now.nodes.append(m)
		now.walls.append([m, solid, through])
		if p.pane:
			now.panes.append_array([solid, through])
	return now


func hour() -> void:
	var glow := Paint.light(Color("ffac52"), 1.6 * float(town.HOURS[town.phase][8]))
	for h in _on:
		for p: ShaderMaterial in h.get("panes", []):
			p.set_shader_parameter("glow", glow)
			p.set_shader_parameter("alone", 1.6 * float(town.HOURS[town.phase][8]))


## Houses between the champion (eye) and the camera are seen through.
func clear_sight(eye: Vector3, from: Vector3) -> void:
	for h in _on:
		if not h.get("walls"):
			continue
		var back := (h.at as Transform3D).affine_inverse()
		var box := AABB(Vector3(-WALLS.x / 2 - 0.1, 0, -WALLS.y / 2 - 0.1), Vector3(WALLS.x + 0.2, h.high, WALLS.y + 0.2))
		var hide := box.intersects_segment(back * eye, back * from) != null
		if hide == h.hidden:
			continue
		h.hidden = hide
		_shut = -1.0
		for w: Array in h.walls:
			(w[0] as MeshInstance3D).material_override = w[2] if hide else w[1]


func step(dt: float) -> void:
	_turned += dt * 0.42
	_swirl.transform = Transform3D(Basis.IDENTITY, _middle) * Transform3D(Basis(Vector3.BACK, _turned), Vector3.ZERO) * Transform3D(Basis.IDENTITY, -_middle)
	(_swirl.material_override as ShaderMaterial).set_shader_parameter("tint", Vector4(1, 1, 1, 0.92 + sin(_turned * 4) * 0.08))
	var want := 1.0 if town.phase == "night" else 0.0
	if _shut == want:
		return
	_shut = want if _shut < 0 else move_toward(_shut, want, dt * 0.8)
	_fold()


# Each pair folds out at the middle hinge.
func _fold() -> void:
	var angle := 1.34 * (1 - _shut * _shut * (3 - 2 * _shut))
	var run := 0.17 * cos(angle)
	var rise := 0.17 * sin(angle)
	var n := 0
	for i in _on.size():
		if _built[i] not in SHOPS or _on[i].hidden:
			continue
		for side: int in [-1, 1]:
			for jamb: int in [-1, 1]:
				for half in 2:
					var turn := Basis(Vector3.UP, jamb * (-angle if half else angle))
					var at := Vector3(
						side * WALLS.x / 2 * 0.64 + jamb * (0.35 - (half + 0.5) * run), 1.5, WALLS.y / 2 + 0.1 + 0.025 + rise / 2
					)
					_leaves.set_instance_transform(n, (_on[i].at as Transform3D) * Transform3D(turn, at))
					n += 1
	_leaves.visible_instance_count = n
