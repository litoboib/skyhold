## Small moving things made of coloured blocks (animals, people far from your story), all of a kind in one go:
## begin(), stand() for each of them and piece() for each block of it, then done().
class_name Pieces
extends MultiMeshInstance3D

var _root := Transform3D.IDENTITY
var _spots: Array[Transform3D] = []
var _hues := PackedColorArray()


func _init(shape: Array, most: int) -> void:
	var s := Shapes.new()
	s.add(shape, Color.WHITE)
	multimesh = MultiMesh.new()
	multimesh.transform_format = MultiMesh.TRANSFORM_3D
	multimesh.use_colors = true
	multimesh.mesh = s.mesh()
	multimesh.instance_count = most
	multimesh.visible_instance_count = 0
	multimesh.custom_aabb = AABB(Vector3.ONE * -200, Vector3.ONE * 400)
	material_override = Paint.make({corners = true})
	layers = Paint.MAIN


func begin() -> void:
	_spots.clear()
	_hues.clear()


func stand(at: Transform3D) -> void:
	_root = at


func piece(hex: int, at: Vector3, size: Vector3, pitch := 0.0, roll := 0.0) -> void:
	var turn := Basis(Vector3.RIGHT, pitch) * Basis(Vector3.BACK, roll) if pitch or roll else Basis.IDENTITY
	_spots.append(_root * Transform3D(turn * Basis.from_scale(size), at))
	_hues.append(Shapes.hue(hex))


func done() -> void:
	var n := mini(_spots.size(), multimesh.instance_count)
	multimesh.visible_instance_count = n
	visible = n > 0
	for i in n:
		multimesh.set_instance_transform(i, _spots[i])
		multimesh.set_instance_color(i, _hues[i])
