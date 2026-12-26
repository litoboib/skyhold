## Several meshes that the same bones move, as one: each corner keeps its colour and which picture it wears
## (JOINED in thing.gdshaderinc).
class_name Joined

const PICTURES := 5
const HELD := 8.0

var pictures: Array[Texture2D] = []
var _spots := PackedVector3Array()
var _faces := PackedVector3Array()
var _uvs := PackedVector2Array()
var _own := PackedFloat32Array()
var _bones := PackedInt32Array()
var _weights := PackedFloat32Array()
var _index := PackedInt32Array()


## at: how it lies in the first one's measure. bone: the one it hangs on, if it is not moved by bones itself.
func add(mesh: Mesh, at: Transform3D, picture: Texture2D, tint: Vector4, held: bool, bone := -1) -> void:
	var wears := 0.0
	if picture:
		if picture not in pictures:
			assert(pictures.size() < PICTURES)
			pictures.append(picture)
		wears = pictures.find(picture) + 1.0
	if held:
		wears += HELD
	for s in mesh.get_surface_count():
		var a := mesh.surface_get_arrays(s)
		var from := _spots.size()
		var spots: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var n := spots.size()
		_spots.append_array(at * spots)
		for v: Vector3 in a[Mesh.ARRAY_NORMAL]:
			_faces.append((at.basis * v).normalized())
		if a[Mesh.ARRAY_TEX_UV]:
			_uvs.append_array(a[Mesh.ARRAY_TEX_UV])
		else:
			_uvs.resize(from + n)
		var hues: Variant = null if picture else a[Mesh.ARRAY_COLOR]
		for i in n:
			var c: Color = hues[i] if hues else Color.WHITE
			_own.append_array([tint.x * c.r, tint.y * c.g, tint.z * c.b, wears])
		if bone < 0:
			_bones.append_array(a[Mesh.ARRAY_BONES])
			_weights.append_array(a[Mesh.ARRAY_WEIGHTS])
		else:
			for i in n:
				_bones.append_array([bone, 0, 0, 0])
				_weights.append_array([1.0, 0.0, 0.0, 0.0])
		for i: int in a[Mesh.ARRAY_INDEX]:
			_index.append(from + i)


func mesh() -> ArrayMesh:
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = _spots
	a[Mesh.ARRAY_NORMAL] = _faces
	a[Mesh.ARRAY_TEX_UV] = _uvs
	a[Mesh.ARRAY_CUSTOM0] = _own
	a[Mesh.ARRAY_BONES] = _bones
	a[Mesh.ARRAY_WEIGHTS] = _weights
	a[Mesh.ARRAY_INDEX] = _index
	var out := ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)
	return out
