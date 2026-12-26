## A champion with a model of their own: stands, walks and runs, and throws a shadow.
class_name Figure
extends Node3D

var yaw := 0.0
var _player: AnimationPlayer
var _clips: Dictionary
var _now := ""


func setup(kind: String, rig: Dictionary) -> void:
	_clips = rig.clips
	var body := (load(Models.MADE + "models/%s.glb" % kind) as PackedScene).instantiate() as Node3D
	add_child(body)
	body.scale = Vector3.ONE * float(rig.s)
	body.position = -Vector3(rig.cx, rig.y0, rig.cz) * float(rig.s)
	for m: MeshInstance3D in body.find_children("*", "MeshInstance3D", true, false):
		var paint := m.mesh.surface_get_material(0) as BaseMaterial3D
		m.material_override = Paint.make({picture = paint.albedo_texture})
		m.layers = Paint.MAIN
		var s := m.duplicate() as MeshInstance3D
		s.material_override = Paint.shade()
		s.layers = Paint.SHADE
		m.get_parent().add_child(s)
	_player = body.find_children("*", "AnimationPlayer", true, false)[0]
	for clip in _player.get_animation_list():
		_in_place(_player.get_animation(clip))
	pace("idle")


# Champions move under the game's control: the hips keep their height but not any drift over the ground.
static func _in_place(a: Animation) -> void:
	if a.has_meta("in_place"):
		return
	a.set_meta("in_place", true)
	for t in a.get_track_count():
		if a.track_get_type(t) != Animation.TYPE_POSITION_3D or not String(a.track_get_path(t)).to_lower().contains("hips"):
			continue
		var first: Vector3 = a.track_get_key_value(t, 0)
		for k in a.track_get_key_count(t):
			var v: Vector3 = a.track_get_key_value(t, k)
			a.track_set_key_value(t, k, Vector3(first.x, v.y, first.z))


## idle, walk, run, attack, shoot, heal or death.
func pace(what: String) -> void:
	if what == _now:
		return
	_now = what
	var clip: String = _clips[what]
	_player.get_animation(clip).loop_mode = Animation.LOOP_LINEAR if what in ["idle", "walk", "run"] else Animation.LOOP_NONE
	_player.play(clip, 0.15)


func face(to: float, dt: float) -> void:
	yaw = lerp_angle(yaw, to, minf(1, dt * 12))
	rotation.y = yaw
