## Small skinned copies of the five ordinary goblins. The bake keeps the original
## corners, so even a texture seam has the same UV and skin as on the full figure.
class_name CrowdMesh

static var _cache := {}


## Whether this kind has them.
static func has(kind: String) -> bool:
	return kind != "" and FileAccess.file_exists(_path(kind))


## Whether they have been worked out already.
static func ready(kind: String) -> bool:
	return _cache.has(kind)


static func _path(kind: String) -> String:
	return Models.MADE + "shared/monsters/" + kind + "-crowd.bin"


static func load_for(kind: String, source: Mesh) -> Array:
	if _cache.has(kind):
		return _cache[kind]
	if not has(kind):
		return []
	var path := _path(kind)
	var a := source.surface_get_arrays(0)
	var by_point := {}
	for i in a[Mesh.ARRAY_VERTEX].size():
		var seams: Dictionary = by_point.get_or_add(a[Mesh.ARRAY_VERTEX][i], {})
		seams[a[Mesh.ARRAY_TEX_UV][i]] = i
	var file := FileAccess.open(path, FileAccess.READ)
	var copies := []
	while file.get_position() < file.get_length():
		var mesh := _read(file, a, by_point)
		if not mesh:
			push_warning("Crowd mesh no longer matches " + kind + ". Bake again.")
			_cache[kind] = []
			return []
		copies.append(mesh)
	if copies.size() != 2:
		return []
	_cache[kind] = copies
	return copies


static func _read(file: FileAccess, a: Array, by_point: Dictionary) -> ArrayMesh:
	var count := file.get_32()
	var corners := file.get_32()
	var positions := PackedVector3Array()
	var normals := PackedVector3Array()
	var uvs := PackedVector2Array()
	var bones := PackedInt32Array()
	var weights := PackedFloat32Array()
	for n in count:
		var at := Vector3(file.get_float(), file.get_float(), file.get_float())
		var uv := Vector2(file.get_float(), file.get_float())
		var i: int = by_point.get(at, {}).get(uv, -1)
		if i < 0:
			return null
		positions.append(at)
		normals.append(a[Mesh.ARRAY_NORMAL][i])
		uvs.append(uv)
		for j in range(i * 4, i * 4 + 4):
			bones.append(a[Mesh.ARRAY_BONES][j])
			weights.append(a[Mesh.ARRAY_WEIGHTS][j])
	var index := PackedInt32Array()
	for i in corners:
		index.append(file.get_16())
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = positions
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	arrays[Mesh.ARRAY_BONES] = bones
	arrays[Mesh.ARRAY_WEIGHTS] = weights
	arrays[Mesh.ARRAY_INDEX] = index
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return mesh
