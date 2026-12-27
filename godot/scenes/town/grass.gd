## The grass and wildflowers along Stonebridge's walls (js/square3dclutter.js): two crowds of clumps, the plain and those
## in flower, each drawn in one go. The town is looked at in squares; those in view are handed over whole.
class_name Grass
extends Node3D

const STRIDE := 16  ## numbers for each clump: where it stands (3 rows of 4) and its colour
const REACH := 4.55  ## a square's middle to the tips of its furthest clumps

var _kinds: Array[Dictionary] = []


func _init(town: Town) -> void:
	var clumps := FileAccess.get_file_as_bytes(Models.MADE + town.place + "/grass.bin").to_float32_array()
	for part in Models.parts(town.model("grass")):
		var many := MultiMesh.new()
		many.transform_format = MultiMesh.TRANSFORM_3D
		many.use_colors = true
		many.mesh = part[0]
		many.custom_aabb = AABB(Vector3.ONE * -200, Vector3.ONE * 400)
		var node := MultiMeshInstance3D.new()
		node.multimesh = many
		node.material_override = Models.paint(part, town.data.notes.grass[part[4]])
		node.layers = Paint.MAIN
		add_child(node)
		var squares: Array[Dictionary] = []
		for c: Array in town.data.green[(part[4] as String).rsplit("-", true, 1)[0]]:
			squares.append({at = Vector3(c[0], c[1], c[2]), many = int(c[4]), clumps = _placed(clumps, int(c[3]), int(c[4]))})
		_kinds.append({many = many, node = node, squares = squares, was = PackedInt32Array([-1])})


func _placed(all: PackedFloat32Array, from: int, count: int) -> PackedFloat32Array:
	var out := PackedFloat32Array()
	for i in range(from * 9, (from + count) * 9, 9):
		var size := all[i + 3]
		var c := cos(all[i + 5]) * size
		var s := sin(all[i + 5]) * size
		out.append_array([c, 0, s, all[i], 0, all[i + 4], 0, all[i + 1], -s, 0, c, all[i + 2], all[i + 6], all[i + 7], all[i + 8], 1])
	return out


## planes: the camera's. Pulled right out, bit by bit fewer are drawn: they lie closer together in the picture, and there
## are far more in it.
func draw(planes: Array[Plane], zoom: float) -> void:
	var share := 0.5 if Quality.sparse() else ceilf(8 * minf(1, pow(1.8 / zoom, 2))) / 8
	for k in _kinds:
		var now := PackedInt32Array([int(share * 8)])
		for i: int in k.squares.size():
			var at: Vector3 = k.squares[i].at
			if planes.all(func(p: Plane) -> bool: return p.distance_to(at) <= REACH):
				now.append(i)
		if now == k.was:
			continue
		k.was = now
		var out := PackedFloat32Array()
		for n in range(1, now.size()):
			var q: Dictionary = k.squares[now[n]]
			out.append_array((q.clumps as PackedFloat32Array).slice(0, ceili(q.many * share) * STRIDE))
		(k.node as Node3D).visible = not out.is_empty()
		if out:
			(k.many as MultiMesh).instance_count = out.size() / STRIDE
			(k.many as MultiMesh).buffer = out
