## Rain and snow falling over the town (js/square3dfall.js): scattered in a box round where the camera looks, moved by
## the graphics chip itself; one that leaves the box comes in again on the other side. Only to be seen.
class_name Fall
extends Node3D

const BOX := Vector3(30, 11, 24)
## how many (few: on a weak phone), how they go a second, how much they sway, their size, how wide for their height
const KINDS := {
	snow = {n = 420, few = 180, run = Vector3(0.3, -1.1, 0.05), sway = 0.35, size = 0.2, wide = 1.0, color = "f4fbff", a = 0.8},
	rain = {n = 520, few = 220, run = Vector3(1.6, -13, 0.05), sway = 0.0, size = 0.75, wide = 0.07, color = "b9cde0", a = 0.5},
}

const MOST := 6

static var sparse := false  ## the picture is set to Low: fewer of them (before the town is made)
var thick := 1  ## so many times as much falls as today (up to MOST): for the owner to compare
var _all := {}
var _time := 0.0


func _init() -> void:
	for kind: String in KINDS:
		var k: Dictionary = KINDS[kind]
		var paint := ShaderMaterial.new()
		paint.shader = load("res://scenes/town/fall.gdshader")
		paint.render_priority = 5
		for what: String in ["run", "sway", "size", "wide"]:
			paint.set_shader_parameter(what, k[what])
		var node := MeshInstance3D.new()
		node.mesh = _scattered(MOST * (k.few if sparse else k.n))
		node.material_override = paint
		node.layers = Paint.MAIN
		node.visible = false
		add_child(node)
		_all[kind] = node


static func _scattered(n: int) -> ArrayMesh:
	var spots := PackedVector3Array()
	var corners := PackedVector2Array()
	var own := PackedFloat32Array()
	var index := PackedInt32Array()
	for i in n:
		var at := Vector3(randf(), randf(), randf()) * BOX
		var mine := [0.5 + randf() ** 2, 0.7 + randf() * 0.6, randf() * 7, 0]
		for corner: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]:
			spots.append(at)
			corners.append(corner)
			own.append_array(mine)
		for k: int in [0, 1, 2, 0, 2, 3]:
			index.append(i * 4 + k)
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = spots
	a[Mesh.ARRAY_TEX_UV] = corners
	a[Mesh.ARRAY_CUSTOM0] = own
	a[Mesh.ARRAY_INDEX] = index
	var out := ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)
	out.custom_aabb = AABB(Vector3.ONE * -300, Vector3.ONE * 600)
	return out


## dim: how much light there is by day (1) and by night; blue: how much bluer the night is.
func hour(dim: float, blue: float) -> void:
	for kind: String in _all:
		var c := Color(KINDS[kind].color as String).srgb_to_linear()
		(_all[kind].material_override as ShaderMaterial).set_shader_parameter("tint", Vector4(c.r * dim, c.g * dim, c.b * dim * blue, KINDS[kind].a))


func step(dt: float, weather: String, look: Vector3) -> void:
	_time = fposmod(_time + dt, 3600)
	for kind: String in _all:
		var node: MeshInstance3D = _all[kind]
		node.visible = Fray.moves and (weather == "snow" if kind == "snow" else weather in ["rain", "storm"])
		if node.visible:
			node.material_override.set_shader_parameter("t", _time)
			node.material_override.set_shader_parameter("look", look)
			node.material_override.set_shader_parameter("many", mini(thick, MOST) * (KINDS[kind].few if sparse else KINDS[kind].n))
