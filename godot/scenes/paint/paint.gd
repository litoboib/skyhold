## The paints everything in 3D wears: one shader for each mix of pieces (thing.gdshaderinc), made once.
class_name Paint

const MAIN := 1  ## the layer the player's camera sees
const SHADE := 2  ## the layer only the sun's camera sees: copies that throw shadows

## While a battle is being made: what is painted takes its light (light.gdshaderinc, NIGHT).
static var night := false
## While a monster is being made: what is painted can fall apart (thing.gdshaderinc, MELTS).
static var melts := false

static var _shaders := {}
static var _files := {}
static var _shade: ShaderMaterial


## what: which pieces it has. picture, panes: textures. corners: colours at the corners. plain: takes no light.
## through: see-through; add: laid over as light. both: seen from both sides. cut: where a picture is cut off.
## roofs: a house's roof colours. dots: points. crisp: the dots of its picture stay sharp. glow: light of its own.
## drifts: its picture moves. raw: shown as it is, without the film curve and the haze.
## open: no shadow falls on it. fogged: dark where the party has not been. hole: opens before the leader.
## ground: a battle's flat ground, `whole` its size (with fogged), `outer` how far it goes on round that.
## joined: several things in one mesh, each with its picture. casts: it throws its own shadow (also on SHADE).
## beside: its picture is this many side by side, and each copy says which is its own.
## worn: a second picture laid over the first, by where it is in town, `worn_wide` across.
## front: nothing stands before it. ghost: see-through, but hides what is behind its own front.
## skin: a monster's, which takes bone and dye.
static func make(what: Dictionary) -> ShaderMaterial:
	var lines: Array[String] = ["shader_type spatial;"]
	var modes: Array[String] = ["unshaded", "fog_disabled"]
	var through: bool = what.get("through", false) or what.get("add", false)
	modes.append("cull_disabled" if what.get("both", false) else "cull_back")
	if what.get("add", false):
		modes.append("blend_add")
	if what.get("front"):
		modes.append("depth_test_disabled")
	if through or what.get("ghost"):
		modes.append("depth_draw_always" if what.get("ghost") else "depth_draw_never")
		lines.append("#define SEE_THROUGH")
	if night:
		lines.append("#define NIGHT")
	if melts:
		lines.append("#define MELTS")
	lines.insert(1, "render_mode %s;" % ", ".join(modes))
	for piece: Array in [
		["picture", "PICTURE"],
		["panes", "PANES"],
		["corners", "CORNERS"],
		["plain", "PLAIN"],
		["both", "BOTH_SIDES"],
		["roofs", "ROOFS"],
		["crisp", "CRISP"],
		["glow", "GLOWS"],
		["drifts", "DRIFTS"],
		["raw", "RAW"],
		["open", "OPEN"],
		["fogged", "FOGGED"],
		["hole", "HOLE"],
		["skin", "SKIN"],
		["ground", "GROUND"],
		["joined", "JOINED"],
		["casts", "CASTS"],
		["worn", "WORN"],
	]:
		if what.get(piece[0]):
			lines.append("#define " + piece[1])
	if what.get("cut", 0.0) > 0.0:
		lines.append("#define CUT %.3f" % what.cut)
	if what.get("beside"):
		lines.append("#define BESIDE %.1f" % what.beside)
	lines.append('#include "res://scenes/paint/%s.gdshaderinc"' % ("dots" if what.get("dots", false) else "thing"))
	var code := "\n".join(lines)
	var m := ShaderMaterial.new()
	m.shader = written(code)
	m.set_shader_parameter("tint", what.get("tint", Vector4.ONE))
	for key: String in ["picture", "panes", "alone", "size", "glow", "dye", "bone", "whole", "outer", "worn", "worn_wide"]:
		if what.get(key):
			m.set_shader_parameter(key, what[key])
	for i: int in what.get("joined", []).size():
		m.set_shader_parameter("picture_%d" % (i + 1), what.joined[i])
	m.render_priority = what.get("order", 0)
	return m


## The shader with this code. (A phone needs a good moment to make one ready, so each is made once and kept.)
static func written(code: String) -> Shader:
	if not _shaders.has(code):
		var s := Shader.new()
		s.code = code
		_shaders[code] = s
	return _shaders[code]


## All that were made so far, by their code or their file.
static func all() -> Array:
	return _shaders.keys() + _files.keys()


## The shader in this file, kept as well.
static func file(path: String) -> Shader:
	if not _files.has(path):
		_files[path] = load(path)
	return _files[path]


## The paint of whatever only throws a shadow.
static func shade() -> ShaderMaterial:
	if not _shade:
		_shade = ShaderMaterial.new()
		_shade.shader = load("res://scenes/paint/shade.gdshader")
	return _shade


## A colour as the tint of a paint.
static func tone(hue: String) -> Vector4:
	var l := Color(hue).srgb_to_linear()
	return Vector4(l.r, l.g, l.b, 1)


## A colour as light, for the shaders (times k).
static func light(c: Color, k := 1.0) -> Vector3:
	var l := c.srgb_to_linear()
	return Vector3(l.r, l.g, l.b) * k
