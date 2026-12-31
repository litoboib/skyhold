## What the battles are painted with, and what the town shows only at times (lamplight, rain), is made ready while the town
## stands: one shader in a picture, behind the start screen or while the champion stands still. Else a phone does it all in
## the one picture a battle opens with, or in the first step into the street, and stands still for it.
## battle_shaders.json says which the town does not know of by itself; tools/godot-check/scenes/enter.gd writes it (write=1),
## and fails when one is missing.
class_name Beforehand
extends Node

const LIST := "res://scenes/paint/battle_shaders.json"
const STILL := 0.5  ## so long, in seconds, has the town's camera not moved

static var _left: Array = [null]  # (null: the list has not been read)
static var known := {}  ## what has been made ready, or will be
static var _kinds := false  # every monster's light body is worked out
var _town: Node3D
var _was := Vector3.INF
var _for := 0.0
var _stage: SubViewport  # so small that nobody sees it: what is painted here once is ready
var _one := MeshInstance3D.new()
var _many := MultiMeshInstance3D.new()
var _flat := ColorRect.new()
var _sheet := MeshInstance2D.new()  # a flat shader on a mesh (the battle's dark edges, the rain) is another kind to a phone


func _init(town: Node3D) -> void:
	_town = town


## Whether all is made ready.
static func done() -> bool:
	return _left.is_empty() and _kinds


func _process(dt: float) -> void:
	if done():
		queue_free()
		return
	if not _town.light.shadows:
		return  # (a battle or a room has the light: nothing may hold those up)
	var at: Vector3 = _town.camera.global_position
	_for = _for + dt if at == _was else 0.0
	_was = at
	if not _town.is_visible_in_tree() or _for > STILL:
		_step()


# The next one. (Making a shader is not enough: the engine builds what the phone runs as it first draws with it, once for a
# thing alone and once for many of a kind.)
func _step() -> void:
	if _left == [null]:
		# (Before the battles' own: what the town has but may not have shown yet, as its lamplight and its rain.)
		_left = Paint.all()
		for one: String in JSON.parse_string(FileAccess.get_file_as_string(LIST)):
			if one not in _left:
				_left.append(one)
		for one: String in _left:
			known[one] = true
		_set_up()
		return
	if not _left:
		Effects.sheet()
		_kinds = not Fighters.ready_kind()
		return
	if not _stage:
		_set_up()
	var code: String = _left.pop_front()
	var paint := ShaderMaterial.new()
	paint.shader = Paint.file(code) if code.begins_with("res://") else Paint.written(code)
	var flat := paint.shader.get_mode() == Shader.MODE_CANVAS_ITEM
	_flat.visible = flat
	_sheet.visible = flat
	_one.visible = not flat
	_many.visible = not flat
	if flat:
		_flat.material = paint
		_sheet.material = paint
	else:
		_one.material_override = paint
		_many.material_override = paint
	_stage.render_target_update_mode = SubViewport.UPDATE_ONCE


func _set_up() -> void:
	_stage = SubViewport.new()
	_stage.size = Vector2i(8, 8)
	_stage.own_world_3d = true
	_stage.render_target_update_mode = SubViewport.UPDATE_DISABLED
	var camera := Camera3D.new()
	camera.position.z = 3
	_stage.add_child(camera)
	var shape := Shapes.new()
	shape.add(Shapes.ball(1, 5, 3), Color.WHITE)
	_one.mesh = shape.mesh()
	var crowd := MultiMesh.new()
	crowd.transform_format = MultiMesh.TRANSFORM_3D
	crowd.use_colors = true
	crowd.use_custom_data = true
	crowd.mesh = _one.mesh
	crowd.instance_count = 2
	for i in 2:
		crowd.set_instance_transform(i, Transform3D.IDENTITY)
	_many.multimesh = crowd
	for m: GeometryInstance3D in [_one, _many]:
		m.custom_aabb = AABB(-Vector3.ONE * 50, Vector3.ONE * 100)  # (never left out, wherever its shader puts it)
		_stage.add_child(m)
	_flat.size = Vector2(8, 8)
	_stage.add_child(_flat)
	var all := []
	all.resize(Mesh.ARRAY_MAX)
	all[Mesh.ARRAY_VERTEX] = PackedVector2Array([Vector2(0, 0), Vector2(8, 0), Vector2(8, 8)])
	all[Mesh.ARRAY_TEX_UV] = PackedVector2Array([Vector2(0, 0), Vector2(1, 0), Vector2(1, 1)])
	all[Mesh.ARRAY_COLOR] = PackedColorArray([Color.WHITE, Color.WHITE, Color.WHITE])
	all[Mesh.ARRAY_INDEX] = PackedInt32Array([0, 1, 2])
	var three := ArrayMesh.new()
	three.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, all)
	_sheet.mesh = three
	_stage.add_child(_sheet)
	add_child(_stage)
