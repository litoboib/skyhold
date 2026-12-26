## The furniture of a room, as godot/assets/bake/rooms.js took it out of today's game, joined into few meshes: one
## for each picture it is painted with, its other colours in the corners.
class_name Furniture

static var _data := {}
static var _icons := {}
static var _parts := {}  # name of a piece -> what it is made of


## What rooms.json says: pieces, shells, icons, notes.
static func data() -> Dictionary:
	if _data.is_empty():
		_data = JSON.parse_string(FileAccess.get_file_as_string(Models.MADE + "rooms/rooms.json"))
		for file: String in ["pieces", "shell"]:
			for p in Models.parts("rooms/%s.glb" % file):
				var called: String = p[4]
				p.append(_data.notes[file][called])
				(_parts.get_or_add(called.substr(0, called.rfind("-")), []) as Array).append(p)
	return _data


## The piece q (n, w, h and c, as in the rooms' tables): id, flames, lights. {} if it was never made.
static func piece(q: Dictionary) -> Dictionary:
	var c: Variant = q.get("c")
	return data().pieces.get("%s|%d|%d|%s" % [q.n, q.w, q.h, c if c else ""], {})


## The parts named so: [mesh, where, picture, -, name, note] each.
static func parts(called: String) -> Array:
	data()
	return _parts.get(called, [])


## A small picture (an emoji's), or null.
static func icon(sign: Variant) -> Texture2D:
	if sign and not _icons.has(sign):
		var file: Variant = data().icons.get(sign)
		_icons[sign] = load(Models.MADE + "rooms/%s.png" % file) if file else null
	return _icons.get(sign)


var _by := {}
var _thrown := PackedVector3Array()


## Adds a part, moved by at. color: in place of its own.
func add(part: Array, at: Transform3D, color: Variant = null) -> void:
	var note: Dictionary = part[5]
	var paint: Dictionary = note.paint
	var glow: Array = paint.glow
	var key := "%s %s %s %s %s" % [(part[2] as Texture2D).get_rid() if part[2] else "", paint.crisp, paint.twoSided, glow, note.take]
	if not _by.has(key):
		var how := {corners = true, crisp = paint.crisp, both = paint.twoSided, open = not note.take}
		if part[2]:
			how.picture = part[2]
		if glow[0] or glow[1] or glow[2]:
			how.glow = Vector3(glow[0], glow[1], glow[2])
		_by[key] = {how = how, spots = PackedVector3Array(), faces = PackedVector3Array(), uvs = PackedVector2Array(), colors = PackedColorArray(), index = PackedInt32Array()}
	var b: Dictionary = _by[key]
	var here := at * (part[1] as Transform3D)
	var way := here.basis.inverse().transposed()
	var a := (part[0] as Mesh).surface_get_arrays(0)
	var from: int = b.spots.size()
	var c: Array = color if color else paint.color
	var hue := Color(c[0], c[1], c[2])
	for v: Vector3 in a[Mesh.ARRAY_VERTEX]:
		b.spots.append(here * v)
		b.colors.append(hue)
	for v: Vector3 in a[Mesh.ARRAY_NORMAL]:
		b.faces.append((way * v).normalized())
	if part[2]:
		b.uvs.append_array(a[Mesh.ARRAY_TEX_UV])
	for i: int in a[Mesh.ARRAY_INDEX]:
		b.index.append(from + i)
		if note.cast:
			_thrown.append(b.spots[from + i])


## Puts all of it under `to`, with one shape that throws its shadow.
func done(to: Node3D) -> void:
	for b: Dictionary in _by.values():
		var a := []
		a.resize(Mesh.ARRAY_MAX)
		a[Mesh.ARRAY_VERTEX] = b.spots
		a[Mesh.ARRAY_NORMAL] = b.faces
		a[Mesh.ARRAY_COLOR] = b.colors
		if b.uvs:
			a[Mesh.ARRAY_TEX_UV] = b.uvs
		a[Mesh.ARRAY_INDEX] = b.index
		to.add_child(_thing(a, Paint.make(b.how), Paint.MAIN))
	if _thrown:
		var a := []
		a.resize(Mesh.ARRAY_MAX)
		a[Mesh.ARRAY_VERTEX] = _thrown
		to.add_child(_thing(a, Paint.shade(), Paint.SHADE))


func _thing(a: Array, paint: Material, layer: int) -> MeshInstance3D:
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.material_override = paint
	m.layers = layer
	return m
