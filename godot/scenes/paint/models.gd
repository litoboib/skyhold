## Reads the models that godot/assets/bake/ makes, and gives them the game's paints.
class_name Models

const MADE := "res://assets/made/"
const OF_TOWN := ["buildings", "props", "characters"]
const SHARED := ["props", "champions", "monsters", "gear"]

static var _rigs := {}


## The file of a model by its name: a town's own if it has one, else the one all share (godot/assets/README.md).
static func at(called: String, town := "") -> String:
	var folders := []
	if town:
		folders = OF_TOWN.map(func(f: String) -> String: return town + "/" + f)
	for folder: String in folders + SHARED.map(func(f: String) -> String: return "shared/" + f):
		var path := "%s/%s.glb" % [folder, called]
		if ResourceLoader.exists(MADE + path):
			return path
	push_error("No model is called %s (godot/assets/README.md)" % called)
	return ""


static func json(path: String) -> Dictionary:
	return JSON.parse_string(FileAccess.get_file_as_string(MADE + path))


## The sizes and moves of the models champions have of their own.
static func rigs() -> Dictionary:
	if _rigs.is_empty():
		_rigs = json("shared/champions/rigs.json")
	return _rigs


## What a model is made of: [mesh, where it is in the model, its picture, its windows' picture, its name].
static func parts(path: String) -> Array[Array]:
	var scene := (load(MADE + path) as PackedScene).instantiate() as Node3D
	var out: Array[Array] = []
	_gather(scene, Transform3D.IDENTITY, out)
	scene.free()
	return out


static func _gather(node: Node, up: Transform3D, out: Array[Array]) -> void:
	var here := up * (node as Node3D).transform if node is Node3D else up
	if node is MeshInstance3D:
		var mesh: Mesh = node.mesh
		var m := mesh.surface_get_material(0) as BaseMaterial3D
		out.append([mesh, here, m.albedo_texture if m else null, m.emission_texture if m else null, String(node.name)])
	for child in node.get_children():
		_gather(child, here, out)


## The paint a thing baked out of today's game had there (note: what bake.js wrote down about it).
static func paint(part: Array, note: Dictionary, more := {}) -> ShaderMaterial:
	var p: Dictionary = note.paint
	var c: Array = p.color
	var what := {
		tint = Vector4(c[0], c[1], c[2], p.opacity),
		picture = part[2],
		panes = part[3],
		corners = p.vertexColors,
		plain = p.kind == "Basic",
		both = p.twoSided,
		cut = p.alphaTest,
		through = p.transparent,
		add = p.add,
		dots = p.kind == "Points",
		size = p.get("size", 0.0),
		crisp = p.get("crisp", false),
		raw = p.get("raw", false),
		open = not note.take and p.kind == "Lambert",
		order = clampi(roundi(note.order), -100, 100) if p.transparent else 0,
	}
	var glow: Variant = p.get("glow")
	if glow and (glow[0] or glow[1] or glow[2]):
		what.glow = Vector3(glow[0], glow[1], glow[2])
	what.merge(more, true)
	return Paint.make(what)
