## What moves in the air of the town: smoke from the chimneys nearest you, the fountain's water, the mist round
## the wall, the signs over the market stalls (js/square3dsmoke.js, square3dlife.js, square3dmist.js, square3dnight.js).
class_name Air
extends Node3D

const CHIMNEY := {
	"house-a": Vector3(-0.07, 0.94, -0.3),
	"house-b": Vector3(0.78, 0.72, 0.03),
	"house-c": Vector3(-0.53, 0.94, 0.15),
	"house-e": Vector3(-0.11, 0.94, -0.62),
	"inn": Vector3(0.69, 0.8, 0.01),
	"budget-inn": Vector3(-0.64, 0.86, -0.12),
	"tavern": Vector3(0.58, 0.64, 0),
	"blacksmith": Vector3(0.88, 0.73, 0.42),
}
const LIT := {dawn = 0.8, day = 0.7, dusk = 0.9, night = 0.5}  ## the share of homes with a fire
const TINT := {dawn = 0xd6c3bb, day = 0xd9d6cf, dusk = 0xd3ab92, night = 0x66718c}
const BASIN := 0.65  ## how large the fountain stands, next to the size its water is drawn for (js/square3dlife.js)
const FIRES := 10
const PUFFS := 6

var town: Town
var forge_lit := false  ## a smithy or forge works in the Blacksmith's building (the rules say)
var _time := 0.0
var _fires: Array[Dictionary] = []
var _puffs := MultiMesh.new()
var _smoke: ShaderMaterial
var _chosen_at := Vector3.INF
var _water: Array[ShaderMaterial] = []
var _fountain: Array[Node3D] = []
var _mist: Array[Dictionary] = []
var _signs: Array[Dictionary] = []


func _init(of: Town, glow: Texture2D) -> void:
	town = of
	_chimneys()
	_fall(glow)
	for part in Models.parts(town.model("mist")):
		var note: Dictionary = town.data.notes.mist[part[4]]
		var paint := Models.paint(part, note, {drifts = true})
		var bank := String(part[4]).begins_with("Drifting")
		_mist.append({node = town.thing(part[0], paint, part[1], false, self), paint = paint, bank = bank})
	for part in Models.parts(town.model("signs")):
		var many := MultiMesh.new()
		many.transform_format = MultiMesh.TRANSFORM_3D
		many.use_custom_data = true
		many.mesh = part[0]
		var spots: Array[Transform3D] = []
		for m: Array in town.data.boards.at:
			var t := Vector3(m[12], m[13], m[14])
			var basis := Basis(Vector3(m[0], m[1], m[2]), Vector3(m[4], m[5], m[6]), Vector3(m[8], m[9], m[10]))
			spots.append(Transform3D(basis.orthonormalized(), t))
		many.instance_count = spots.size()
		# (All the emblems are one picture, side by side.)
		for i in spots.size():
			many.set_instance_custom_data(i, Color(town.data.boards.trade[i], 0, 0, 0))
		var node := MultiMeshInstance3D.new()
		node.multimesh = many
		node.material_override = Models.paint(part, town.data.notes.signs[part[4]], {beside = town.data.boards.trades})
		node.layers = Paint.MAIN
		add_child(node)
		_signs.append({many = many, spots = spots})


func _chimneys() -> void:
	for kind: String in CHIMNEY:
		for m: Array in town.data.placed.get(kind, []):
			var at := Transform3D(Vector3(m[0], m[1], m[2]), Vector3(m[3], m[4], m[5]), Vector3(m[6], m[7], m[8]), Vector3(m[9], m[10], m[11])) * (CHIMNEY[kind] as Vector3)
			_fires.append({at = at, kind = kind, own = fposmod(sin(at.x * 78.233 + at.z * 12.9898) * 43758.5453, 1)})
	_puffs.transform_format = MultiMesh.TRANSFORM_3D
	_puffs.use_custom_data = true
	var quad := QuadMesh.new()
	quad.size = Vector2(2, 2)
	_puffs.mesh = quad
	_puffs.instance_count = FIRES * PUFFS
	_puffs.custom_aabb = AABB(Vector3.ONE * -200, Vector3.ONE * 400)
	_smoke = ShaderMaterial.new()
	_smoke.shader = Paint.file("res://scenes/town/smoke.gdshader")
	_smoke.render_priority = 2
	var node := MultiMeshInstance3D.new()
	node.multimesh = _puffs
	node.material_override = _smoke
	node.layers = Paint.MAIN
	add_child(node)


# The streams (a point for each drop) and the rings where they land. The shaders move both.
func _fall(glow: Texture2D) -> void:
	var drops := PackedVector3Array()
	var rings := PackedVector3Array()
	var index := PackedInt32Array()
	for i in 8:
		for j in 58:
			drops.append(Vector3(i, j, 0))
		for row in 2:
			for j in 33:
				var a := TAU * j / 32
				rings.append(Vector3(cos(a) * (1.0 if row else 0.93), i, sin(a) * (1.0 if row else 0.93)))
		for j in 32:
			var a := i * 66 + j
			index.append_array([a, a + 33, a + 1, a + 33, a + 34, a + 1])
	for kind: Array in [["drops", drops, Mesh.PRIMITIVE_POINTS], ["rings", rings, Mesh.PRIMITIVE_TRIANGLES]]:
		var a := []
		a.resize(Mesh.ARRAY_MAX)
		a[Mesh.ARRAY_VERTEX] = kind[1]
		if kind[0] == "rings":
			a[Mesh.ARRAY_INDEX] = index
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(kind[2], a)
		mesh.custom_aabb = AABB(Vector3(-3.5, 1.5, -3.5), Vector3(7, 5, 7))
		var paint := ShaderMaterial.new()
		paint.shader = Paint.file("res://scenes/town/%s.gdshader" % kind[0])
		if kind[0] == "drops":
			paint.set_shader_parameter("picture", glow)
		_water.append(paint)
		_fountain.append(town.thing(mesh, paint, Transform3D(Basis.from_scale(Vector3.ONE * BASIN), Vector3.ZERO), false, self))


func hour() -> void:
	_chosen_at = Vector3.INF
	var c := Shapes.hue(TINT[town.phase])
	_smoke.set_shader_parameter("tint", Vector3(c.r, c.g, c.b))
	var back := town.light.env.background_color.srgb_to_linear()
	for m in _mist:
		var k := 2.4 if m.bank else 1.0
		var t: Vector4 = (m.paint as ShaderMaterial).get_shader_parameter("tint")
		(m.paint as ShaderMaterial).set_shader_parameter("tint", Vector4(back.r * k * 0.74, back.g * k * 0.8, back.b * k * 0.6, t.w))
	for i in 2:
		var w: Color = Color("c3faff" if i == 0 else "b9ffff").srgb_to_linear()
		var k: float = town.HOURS[town.phase][7]
		_water[i].set_shader_parameter("tint", Vector3(w.r, w.g, w.b * (1.35 if town.phase == "night" else 1.0)) * k)


func step(dt: float) -> void:
	_time += dt
	_smoke.set_shader_parameter("time", _time)
	if _chosen_at.distance_to(town.hero) > 1.5:
		_choose()
	for w in _water:
		w.set_shader_parameter("time", _time)
	var near_edge: bool = town.data.edge - 1 - Vector2(town.hero.x, town.hero.z).length() < 24
	for m in _mist:
		(m.node as Node3D).visible = near_edge
		(m.paint as ShaderMaterial).set_shader_parameter("drift", Vector2(_time * (0.004 if m.bank else 0.007), 0))
	# A sign in the way of the camera is taken out of sight.
	var eye := town.hero + Vector3.UP
	var to := town.camera.position
	for s in _signs:
		for i: int in s.spots.size():
			var at: Transform3D = s.spots[i]
			var mid := at.origin - Vector3.UP * 0.41
			var show := mid.distance_to(Geometry3D.get_closest_point_to_segment(mid, eye, to)) > 1.05
			var swing := 0.095 * sin(_time * 2.3 + at.origin.x * 0.7 + at.origin.z * 0.4) + 0.035 * sin(_time * 4 + at.origin.z)
			at.basis = at.basis * Basis(Vector3.RIGHT, swing)
			(s.many as MultiMesh).set_instance_transform(i, at if show else Transform3D(Basis.from_scale(Vector3.ONE * 0.0001), at.origin))


# The fires nearest you that burn at this hour, ten at most.
func _choose() -> void:
	_chosen_at = town.hero
	var near: Array[Dictionary] = []
	for f in _fires:
		var kind: String = f.kind
		var lit: bool = f.own < LIT[town.phase] if kind.begins_with("house") else (kind != "blacksmith" or forge_lit)
		if lit and Vector2(f.at.x - town.hero.x, f.at.z - town.hero.z).length_squared() < 1200:
			near.append(f)
	near.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.at.distance_squared_to(town.hero) < b.at.distance_squared_to(town.hero))
	near.resize(mini(near.size(), FIRES))
	_puffs.visible_instance_count = near.size() * PUFFS
	for i in near.size():
		for j in PUFFS:
			_puffs.set_instance_transform(i * PUFFS + j, Transform3D(Basis.IDENTITY, near[i].at))
			_puffs.set_instance_custom_data(i * PUFFS + j, Color(near[i].own, float(j) / PUFFS, 0, 0))
