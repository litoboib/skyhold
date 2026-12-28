## All the copies of one model in town, drawn in one go: each picture holds only the copies in view, and the
## shadow picture only those whose shadow may fall into it. One that must be seen through is drawn by itself.
class_name Crowd
extends Node3D

const FADED := 0.18  ## how much is left of a thing between you and the camera

var litter := false  ## little and many: every other one is left out where the quality is Low
var _parts: Array[Dictionary] = []  # mesh, where it is in the model, its two crowds, its see-through paint
var _spots: Array[Transform3D] = []
var _balls := PackedVector3Array()
var _reach := PackedFloat32Array()
var _lit := PackedFloat32Array()  # how bright each copy's windows are
var _boxes: Array[AABB] = []
var _hidden := {}  # copy -> its see-through things
var _fades := false
var _shadeless := false  # its shadow goes too while it is seen through
var _throws := true  # whether it throws a shadow at all
var _leans := {}  # copy -> what it leans on: [crowd, which copy], or a wall of the town's
var _nodes := {}  # each crowd's node
var _now := PackedInt32Array()
var _thrown := PackedInt32Array()
var _relit := false  # the windows of one that is drawn have changed: they are all handed over again


## parts: what the model is made of ([mesh, where, paint, see-through paint]); spots: where its copies stand.
func setup(parts: Array, spots: Array[Transform3D], fades: bool, shadeless := false, throws := true) -> void:
	_spots = spots
	_shadeless = shadeless
	_throws = throws
	_fades = fades
	_lit.resize(spots.size())
	var whole := AABB()
	for p: Array in parts:
		var box: AABB = (p[1] as Transform3D) * (p[0] as Mesh).get_aabb()
		whole = box if _parts.is_empty() else whole.merge(box)
		_parts.append(
			{mesh = p[0], at = p[1], through = p[3], seen = _many(p[0], p[2], Paint.MAIN), cast = _many(p[0], Paint.shade(), Paint.SHADE)}
		)
	for at in spots:
		var box := at * whole
		_boxes.append(box)
		_balls.append(box.get_center())
		_reach.append(box.size.length() / 2)


func _many(mesh: Mesh, paint: Material, layer: int) -> MultiMesh:
	var many := MultiMesh.new()
	many.transform_format = MultiMesh.TRANSFORM_3D
	many.use_custom_data = layer == Paint.MAIN
	many.mesh = mesh
	many.instance_count = _spots.size()
	many.visible_instance_count = 0
	# (which copies are in view is worked out here, not by Godot)
	many.custom_aabb = AABB(Vector3.ONE * -200, Vector3.ONE * 400)
	var node := MultiMeshInstance3D.new()
	node.multimesh = many
	node.material_override = paint
	node.layers = layer
	node.visible = false
	add_child(node)
	_nodes[many] = node
	return many


## How many triangles are drawn now, the shadow picture's included. (Godot's own count takes in the copies left out.)
func triangles() -> int:
	var n := 0
	for part in _parts:
		n += (part.mesh as Mesh).get_faces().size() / 3 * (_now.size() + _thrown.size())
	return n


func windows(copy: int, how: float) -> void:
	if _lit[copy] != how:
		_lit[copy] = how
		_relit = _relit or _now.has(copy)
		for i in _hidden.get(copy, []):
			((i as GeometryInstance3D).material_override as ShaderMaterial).set_shader_parameter("alone", how)


func size() -> int:
	return _spots.size()


func spot(copy: int) -> Vector3:
	return _spots[copy].origin


## The view widened toward the sun: what stands wholly outside it throws no shadow into the view, down to 1 below the
## ground (as Light.shades). A side the sun comes in over leans until it lies along the light.
static func shadow_planes(planes: Array[Plane], sun: Vector3) -> Array[Plane]:
	var out: Array[Plane] = []
	for p in planes:
		var slope := p.normal.dot(sun) / sun.y
		if slope <= 0:
			out.append(p)
			continue
		var n := p.normal - Vector3.UP * slope
		if not n.is_zero_approx():
			out.append(Plane(n.normalized(), (p.d + slope) / n.length()))
	return out


static func _inside(box: AABB, planes: Array[Plane]) -> bool:
	for p in planes:
		if p.distance_to(box.get_support(-p.normal)) > 0:
			return false
	return true


## Which copies to draw: planes are the camera's; light says what the shadow picture holds; shade: shadow_planes().
func draw(planes: Array[Plane], light: Light, shade: Array[Plane]) -> void:
	var now := PackedInt32Array()
	var thrown := PackedInt32Array()
	for i in range(0, _spots.size(), 2 if litter and Quality.sparse() else 1):
		if _leans.has(i) and _gone(_leans[i]):
			continue
		var at := _balls[i]
		var r := _reach[i]
		if _throws and not (_shadeless and _hidden.has(i)) and light.shades(at, r, planes):
			if _boxes[i].position.y < -1 or _inside(_boxes[i], shade):
				thrown.append(i)
		if _hidden.has(i):
			continue
		var seen := true
		for p in planes:
			if p.distance_to(at) > r:
				seen = false
				break
		if seen:
			now.append(i)
	if now != _now or _relit:
		_now = now
		_relit = false
		for part in _parts:
			_fill(part.seen, now, part.at, true)
	if thrown != _thrown:
		_thrown = thrown
		for part in _parts:
			_fill(part.cast, thrown, part.at, false)


func _fill(many: MultiMesh, which: PackedInt32Array, at: Transform3D, lit: bool) -> void:
	many.visible_instance_count = which.size()
	(_nodes[many] as Node3D).visible = which.size() > 0
	for k in which.size():
		many.set_instance_transform(k, _spots[which[k]] * at)
		if lit:
			many.set_instance_custom_data(k, Color(_lit[which[k]], 0, 0, 0))


## Finds what each copy hangs on or leans against, among the other crowds and the town's walls: it goes when that is
## seen through, or it would float.
func lean(crowds: Array, walls: Array[Dictionary]) -> void:
	for i in _balls.size():
		var best := 1.0
		for w in walls:
			var far := _off((w.node as Node3D).transform * (w.box as AABB), _balls[i])
			if far < best:
				best = far
				_leans[i] = w
		for c: Crowd in crowds:
			for k in c._boxes.size() if c._fades else 0:
				var far := _off(c._boxes[k], _balls[i])
				if far < best:
					best = far
					_leans[i] = [c, k]


static func _gone(on: Variant) -> bool:
	return on[0]._hidden.has(on[1]) if on is Array else on.hidden


static func _off(box: AABB, p: Vector3) -> float:
	return p.distance_to(p.clamp(box.position, box.end))


## Whether a box stands between the champion and the camera. (Not with both inside it, beside a large hall: as today's.)
static func between(box: AABB, eye: Vector3, from: Vector3) -> bool:
	return box.intersects_segment(eye, from) != null and not (box.has_point(eye) and box.has_point(from))


## Copies that stand between the champion (eye) and the camera are seen through.
func clear_sight(eye: Vector3, from: Vector3) -> void:
	if not _fades:
		return
	for i in _boxes.size():
		var hide := between(_boxes[i], eye, from)
		if hide == _hidden.has(i):
			continue
		if hide:
			var things := []
			for part in _parts:
				var m := MeshInstance3D.new()
				m.mesh = part.mesh
				m.material_override = (part.through as Material).duplicate()
				(m.material_override as ShaderMaterial).set_shader_parameter("alone", _lit[i])
				m.transform = _spots[i] * (part.at as Transform3D)
				m.layers = Paint.MAIN
				add_child(m)
				things.append(m)
			_hidden[i] = things
		else:
			for m: Node in _hidden[i]:
				m.queue_free()
			_hidden.erase(i)
