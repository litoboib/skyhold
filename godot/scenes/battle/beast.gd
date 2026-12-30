## A four-legged beast (js/beast3d.js): wolves, hounds, hyenas and the hart. Its shape comes out of today's game
## (assets/bake/battle.js); here it trots, bites, flinches and falls on its side.
class_name Beast
extends Node3D

enum {BODY, NECK, HEAD, JAW, TAIL, LEG, SHIN = 9}
const STRIDE := 6.8  ## how far a trot goes on for each 3D unit walked, so that no paw slides
const SWIFTEST := 20.0
const SWING := 0.52
const BITE := 0.34
const DROP := 0.42
const SIDES := [-1, 1, -1, 1]  ## which way each leg stands out: fore left, fore right, hind left, hind right

static var _all := {}
static var _made := {}
var paint: ShaderMaterial
var glow := Vector3.ZERO  ## embers in its coat
var fx: Fx
var _was := []
var low := 0.0
var fall := 0.0
var _shape: Dictionary
var _bones := Skeleton3D.new()
var _trot := 0.0
var _run := 0.0
var _side := 1.0
var _joints: Array[Vector3] = []


func _init(shape: String) -> void:
	if _all.is_empty():
		_all = Models.json("shared/monsters/beasts.json")
	_shape = _all.all[shape]
	add_child(_bones)
	for i: int in _all.parents.size():
		var j: Array = _shape.joints[i]
		_joints.append(Vector3(j[0], j[1], j[2]))
		_bones.add_bone(str(i))
		var on := int(_all.parents[i])
		if on >= 0:
			_bones.set_bone_parent(i, on)
		_bones.set_bone_rest(i, Transform3D(Basis.IDENTITY, _joints[i] - (_joints[on] if on >= 0 else Vector3.ZERO)))
	_bones.reset_bone_poses()
	var mesh := _mesh(shape)
	paint = Paint.make({corners = true, open = true, glow = Vector3.ONE * 1e-6})
	for layer: int in [Paint.MAIN, Paint.SHADE]:
		var m := MeshInstance3D.new()
		m.mesh = mesh
		m.skin = _made[shape][1]
		m.layers = layer
		m.material_override = paint if layer == Paint.MAIN else Paint.shade()
		_bones.add_child(m)
		m.skeleton = m.get_path_to(_bones)
		m.custom_aabb = AABB(Vector3(-1.2, -0.3, -1.2), Vector3(2.4, 1.8, 2.4))
	if _shape.glow:
		glow = Vector3(_shape.glow[0], _shape.glow[1], _shape.glow[2])


func _mesh(shape: String) -> ArrayMesh:
	if _made.has(shape):
		return _made[shape][0]
	var raw := func(k: String) -> PackedByteArray: return Marshalls.base64_to_raw(_shape[k])
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = _threes(raw.call("spots").to_float32_array())
	a[Mesh.ARRAY_NORMAL] = _threes(raw.call("faces").to_float32_array())
	var c: PackedFloat32Array = raw.call("colors").to_float32_array()
	var hues := PackedColorArray()
	for i in range(0, c.size(), 3):
		hues.append(Color(c[i], c[i + 1], c[i + 2]))
	a[Mesh.ARRAY_COLOR] = hues
	a[Mesh.ARRAY_BONES] = raw.call("bones").to_int32_array()
	a[Mesh.ARRAY_WEIGHTS] = raw.call("weights").to_float32_array()
	var index: PackedInt32Array = raw.call("index").to_int32_array()
	for i in range(0, index.size(), 3):
		var k := index[i + 1]
		index[i + 1] = index[i + 2]
		index[i + 2] = k
	a[Mesh.ARRAY_INDEX] = index
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	var skin := Skin.new()
	for i in _joints.size():
		skin.add_bind(i, Transform3D(Basis.IDENTITY, -_joints[i]))
	_made[shape] = [mesh, skin]
	return mesh


static func _threes(a: PackedFloat32Array) -> PackedVector3Array:
	var out := PackedVector3Array()
	for i in range(0, a.size(), 3):
		out.append(Vector3(a[i], a[i + 1], a[i + 2]))
	return out


static func size_of(shape: String) -> float:
	return _all.all[shape].size if _all else 1.0


## Moves its limbs to match monster o. moved: how far it went, in 3D units; gdt, dt: seconds of the battle and of
## the clock. True once it is down and lies still.
func move(o: Dictionary, size: float, moved: float, dt: float, gdt: float) -> bool:
	var dead := fx.down(o)
	var runs: bool = moved > 0.00125 and not dead
	if runs:
		_trot += minf(moved * STRIDE / size, gdt * SWIFTEST)
	_run = move_toward(_run, 1.0 if runs else 0.0, gdt * 7)
	low = move_toward(low, 1.0 if o.get("aggro") and not dead else 0.0, gdt * 4)
	if dead and not fall and o.get("kbAt") != null:
		# It goes over the way the blow threw it.
		_side = -1.0 if cos(Fray.num(o, "kbA") + rotation.y) > 0 else 1.0
	fall = minf(1, fall + dt / DROP) if dead else 0.0
	var q: float = 1.0 if o.get("lgAt") == null or dead else (Fray.t() - o.lgAt) / BITE
	_pose(q if q >= 0 and q < 1 else 1.0, maxf(0, fx.flinch(o)) * 1.4)
	return fall == 1


func _bend(i: int, x: float, y := 0.0, z := 0.0) -> void:
	_bones.set_bone_pose_rotation(i, Quaternion(Basis.from_euler(Vector3(x, y, z), EULER_ORDER_XYZ)))


## A shape of one colour: 1 black, 2 white, 0 itself again (sweep.gd).
func ink(how: int) -> void:
	if how and not _was:
		_was = [paint.get_shader_parameter("over"), paint.get_shader_parameter("glow")]
	paint.set_shader_parameter("over", Vector4(0, 0, 0, 1) if how else (_was[0] if _was[0] != null else Vector4.ONE))
	paint.set_shader_parameter("glow", (Vector3.ONE * 60 if how == 2 else Vector3.ZERO) if how else _was[1])
	if not how:
		_was = []


# Sets every bone. bite: 0 as it strikes to 1 when that is over. hurt: how hard it was just hit.
func _pose(bite: float, hurt: float) -> void:
	var up := 1 - fall
	var run := _run * up
	var stride := sin(_trot)
	# The jaws open and the head goes back, then both snap shut and forward.
	var open := bite / 0.18 if bite < 0.18 else Fray.unit(1 - (bite - 0.18) / 0.17)
	var snap := 0.0 if bite < 0.18 else Fray.unit((bite - 0.18) / 0.17) * (1 - bite) * 1.4
	var leap := sin(bite * PI)
	var down := pow(fall / 0.72, 2) if fall < 0.72 else 1 - 0.07 * sin((fall - 0.72) / 0.28 * PI)
	# Off its feet: over onto its side, the middle of it where it stood.
	var tip := _side * down * PI / 2
	var over := sin(tip)
	rotation.z = tip
	position = Vector3(over * 0.22 * cos(rotation.y), absf(over) * _shape.wide, -over * 0.22 * sin(rotation.y))
	# Two beats to a stride, a pair of legs each.
	_bones.set_bone_pose_position(BODY, _joints[BODY] + Vector3(0, run * 0.035 * absf(cos(_trot)) - 0.03 * low * up - 0.05 * hurt + 0.06 * leap, 0))
	_bend(BODY, run * 0.035 * sin(_trot * 2) - 0.16 * leap + 0.3 * snap, 0.05 * stride * run)
	_bend(NECK, 0.24 * low * up - 0.4 * open + 0.4 * snap - 0.25 * hurt - 0.05 * run * sin(_trot * 2), -0.16 * _side * fall + 0.25 * hurt)
	_bend(HEAD, -0.12 * low * up - 0.15 * open + 0.1 * snap, -0.05 * _side * fall, 0.2 * hurt - (0.7 if _shape.horned else 0.0) * _side * fall)
	_bend(JAW, 0.75 * open + 0.25 * fall + 0.08 * run)
	_bend(TAIL, -0.45 * run + 0.3 * low * up - 0.3 * leap, 0.12 * stride * run + 0.2 * _side * fall)
	for i in 4:
		var side: float = SIDES[i]
		var hind := i > 1
		# Diagonal pairs: the left fore leg goes with the right hind leg.
		var phase := _trot + (PI if (side < 0) == hind else 0.0)
		var back := 1.0 if hind else -1.0
		var hang := 0.3 if side * _side > 0 else 0.06
		_bend(LEG + i, run * SWING * sin(phase) + leap * (0.35 if hind else -0.55) + fall * back * (0.3 if side > 0 else 0.1), 0, -_side * hang * fall)
		_bend(SHIN + i, run * 0.75 * maxf(0, -cos(phase)) + leap * 0.3 + fall * (0.45 if side > 0 else 0.15) + 0.15 * hurt)
