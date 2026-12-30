## A warm glow round torches and spells by night, laid over all that stands there. Drawn with the 3D picture and not with
## the bars: that has fewer dots than the screen, and beside many fires the glows cover it more than once.
class_name Glows
extends MultiMeshInstance3D

const MOST := 64
const SIDES := 48
const BRIGHT := 0.24  ## in the middle

var _battle: BattleView


func _init(of: BattleView) -> void:
	_battle = of
	var round := SurfaceTool.new()
	round.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in SIDES:
		for p: Vector2 in [Vector2.ZERO, Vector2.from_angle(-TAU * i / SIDES), Vector2.from_angle(-TAU * (i + 1) / SIDES)]:
			round.set_color(Color(1, 1, 1, 0 if p else BRIGHT))
			round.add_vertex(Vector3(p.x, p.y, 0))
	round.index()
	multimesh = MultiMesh.new()
	multimesh.transform_format = MultiMesh.TRANSFORM_3D
	multimesh.use_colors = true
	multimesh.mesh = round.commit()
	multimesh.instance_count = MOST
	multimesh.visible_instance_count = 0
	multimesh.custom_aabb = AABB(Vector3.ONE * -300, Vector3.ONE * 600)
	material_override = Paint.make({corners = true, plain = true, raw = true, through = true, front = true, order = 100})
	layers = Paint.MAIN


func step() -> void:
	var n := 0
	for f in _battle.shown_lights:
		n = _glow(n, f.x, f.y + 10, 1.1, 70, Pen.hue("#ff8c32"))
	for f: Dictionary in Fray.R.fx:
		if f.get("own"):
			continue
		if f.k in ["bolt", "beam"]:
			n = _glow(n, f.x2, f.y2, 0.8, 34, Pen.hue("#7dffa8" if f.k == "beam" else "#96b4ff"))
		elif f.k == "sweep":
			n = _glow(n, f.x, f.y, 0.4, f.r, Pen.hue("#e6ff8c"))
	multimesh.visible_instance_count = n
	layers = Paint.MAIN if n else 0  # (else none of them is still handed to the graphics card)


# One of them, facing the camera, if it is in view: how many there are now.
func _glow(n: int, x: float, y: float, h: float, r: float, hue: Color) -> int:
	var at := Vector3(x * Fray.S, h, y * Fray.S)
	if n == MOST or not _battle.sees(at, r * Fray.S):
		return n
	multimesh.set_instance_transform(n, Transform3D(_battle.camera.global_basis * (r * Fray.S), at))
	multimesh.set_instance_color(n, hue.srgb_to_linear())
	return n + 1
