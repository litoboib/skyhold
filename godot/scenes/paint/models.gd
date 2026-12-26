## Reads the models that godot/assets/bake/ makes, and gives them the game's paints.
class_name Models

const MADE := "res://assets/made/"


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
