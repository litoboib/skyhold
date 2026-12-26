## Joins many pieces of the building kit into few meshes, one for each paint (t3Batch in js/town3dkit.js).
class_name Batch

const LEAVES := "tree"  ## a tree is a cut-out picture, seen from both sides, with a little light of its own
const TILES := "roof"  ## the kit's roof tiles: they take a colour of their own

static var _kit := {}
var _by := {}


static func kit() -> Dictionary:
	if _kit.is_empty():
		for p in Models.parts(Models.at("kit")):
			var called: String = p[4]
			(_kit.get_or_add(called.substr(0, called.rfind("-")), []) as Array).append(p)
	return _kit


## The piece `what` at a spot, turned r quarter turns. tint: the colour of its roof tiles (as "#rrggbb").
func add(what: String, x: float, y: float, z: float, r := 0, size := Vector3.ONE, tint := "") -> void:
	put(what, Transform3D(Basis(Vector3.UP, r * PI / 2) * Basis.from_scale(size), Vector3(x, y, z)), tint)


func put(what: String, at: Transform3D, tint := "") -> void:
	for p: Array in kit().get(what, []):
		var tiles := what.begins_with(TILES) and tint != "" and _roof(p)
		var key := str((p[2] as Texture2D).get_rid() if p[2] else RID()) + (tint if tiles else "")
		var leaves := what.begins_with(LEAVES)
		if not _by.has(key):
			_by[key] = {picture = p[2], leaves = leaves, tint = tint if tiles else "", spots = PackedVector3Array(), faces = PackedVector3Array(), uvs = PackedVector2Array(), index = PackedInt32Array()}
		var b: Dictionary = _by[key]
		var here := at * (p[1] as Transform3D)
		var way := here.basis.inverse().transposed()
		var a := (p[0] as Mesh).surface_get_arrays(0)
		var from: int = b.spots.size()
		for v: Vector3 in a[Mesh.ARRAY_VERTEX]:
			b.spots.append(here * v)
		for v: Vector3 in a[Mesh.ARRAY_NORMAL]:
			b.faces.append((way * v).normalized())
		b.uvs.append_array(a[Mesh.ARRAY_TEX_UV])
		for i: int in a[Mesh.ARRAY_INDEX]:
			b.index.append(from + i)


# (The tiles are the piece whose picture is a dark green: bake.js names no materials.)
static var _tiles := {}


static func _roof(p: Array) -> bool:
	var tex: Texture2D = p[2]
	if not _tiles.has(tex):
		var im := tex.get_image()
		if im.is_compressed():
			im.decompress()
		im.resize(1, 1, Image.INTERPOLATE_LANCZOS)
		var c := im.get_pixel(0, 0)
		_tiles[tex] = c.g > c.r
	return _tiles[tex]


## Everything as [mesh, paint] pairs. more: pieces for every paint (Paint.make).
func done(more := {}) -> Array[Array]:
	var out: Array[Array] = []
	for b: Dictionary in _by.values():
		var a := []
		a.resize(Mesh.ARRAY_MAX)
		a[Mesh.ARRAY_VERTEX] = b.spots
		a[Mesh.ARRAY_NORMAL] = b.faces
		a[Mesh.ARRAY_TEX_UV] = b.uvs
		a[Mesh.ARRAY_INDEX] = b.index
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
		var what := {picture = b.picture, crisp = true}
		if b.leaves:
			what.merge({cut = 0.5, both = true, glow = Paint.light(Color.hex(0x2e4220ff))})
		if b.tint:
			var c := Color(b.tint).srgb_to_linear().lerp(Color.WHITE, 0.15) * 1.25
			what.picture = load(Models.MADE + "shared/props/roof-grey.png")
			what.tint = Vector4(c.r, c.g, c.b, 1)
		what.merge(more, true)
		out.append([mesh, Paint.make(what)])
	return out
