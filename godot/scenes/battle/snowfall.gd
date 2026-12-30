## Snow over the Frozen Reach (d3Snow in js/delve3dpaint.js): soft round points that the graphics chip moves by
## itself, in a box round where the camera looks.
class_name Snowfall
extends MeshInstance3D

const MANY := 300
const FEW := 140  ## (where the quality is Low)
const BOX := Vector3(24, 5, 17)

var _battle: BattleView
var _left := 0.0
var _t := 0.0


func _init(of: BattleView, left: float) -> void:
	_battle = of
	_left = left
	layers = Paint.MAIN
	var m := ShaderMaterial.new()
	m.shader = Paint.file("res://scenes/battle/snowfall.gdshader")
	m.set_shader_parameter("left", left)
	material_override = m
	add_to_group("quality")
	renew_quality()


func renew_quality() -> void:
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	var spots := PackedVector3Array()
	var own := PackedFloat32Array()
	for i in FEW if Quality.sparse() else MANY:
		spots.append(Vector3(randf(), randf(), randf()) * BOX)
		own.append_array([0.45 + randf() ** 2, 0.4 + randf() * 0.55, randf() * 7, 0])
	a[Mesh.ARRAY_VERTEX] = spots
	a[Mesh.ARRAY_CUSTOM0] = own
	var points := ArrayMesh.new()
	points.add_surface_from_arrays(Mesh.PRIMITIVE_POINTS, a, [], {}, Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)
	points.custom_aabb = AABB(Vector3.ONE * -300, Vector3.ONE * 600)
	mesh = points


func _process(dt: float) -> void:
	if Fray.num(Fray.R, "speed", 1):
		_t += dt
	visible = Fray.moves and _battle.look.x + BOX.x / 2 > _left
	material_override.set_shader_parameter("t", _t)
	material_override.set_shader_parameter("look", _battle.look)
