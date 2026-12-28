## A piece of gear that has a model of its own, large, on nothing (figItem in js/fig3d.js). It fills the place it is given
## and is drawn only when something about it changes: standing still or hidden, it costs nothing.
class_name ItemView
extends TextureRect

const FROM := -0.35  ## how far it is turned when it is first shown
const OPEN := 24.0  ## how wide the eye sees, up and down
const MOST := 2048

var _view := SubViewport.new()
var _eye := Camera3D.new()
var _thing := Node3D.new()
var _size := Vector3.ONE
var _shows := ""


func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE  # (whose page it is on has the finger)
	expand_mode = EXPAND_IGNORE_SIZE
	stretch_mode = STRETCH_SCALE
	_view.own_world_3d = true
	_view.transparent_bg = true
	_view.msaa_3d = Viewport.MSAA_4X
	_view.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(_view)
	_eye.fov = OPEN
	_view.add_child(_eye)
	_view.add_child(_thing)
	texture = _view.get_texture()
	resized.connect(_draw_anew)
	visibility_changed.connect(_draw_anew)


func _ready() -> void:
	_draw_anew()


## Shows it. False (and nothing is shown) if it has no model of its own.
func put(item: Dictionary) -> bool:
	var how := Dress.own({eq = {main = item}}, "main")
	var kind := String(item.b) if how else ""
	if kind == _shows:
		return kind != ""
	_shows = kind
	for old in _thing.get_children():
		_thing.remove_child(old)
		old.queue_free()
	if how:
		_build(how)
	_thing.rotation.y = FROM
	_draw_anew()
	return kind != ""


## Turns it so far about its own height (in radians).
func turn(by: float) -> void:
	_thing.rotation.y += by
	_draw_anew()


func _build(how: Dictionary) -> void:
	var way := Transform3D(Basis(Vector3.UP, how.get("show", 0.0) * PI / 2), Vector3.ZERO)
	var box := AABB()
	var parts := OwnArms.model(how, false) + OwnArms.thread(how)
	for p: Array in parts:
		var at := way * (p[1] as Transform3D)
		var fills := at * (p[0] as Mesh).get_aabb()
		box = box.merge(fills) if box.size else fills
	_size = box.size
	for p: Array in parts:
		var m := MeshInstance3D.new()
		m.mesh = p[0]
		m.transform = Transform3D(Basis.IDENTITY, -box.get_center()) * way * (p[1] as Transform3D)
		var paint := ShaderMaterial.new()
		paint.shader = preload("res://scenes/figures/item.gdshader")
		paint.set_shader_parameter("pictured", p[2] != null)
		paint.set_shader_parameter("picture", p[2])
		m.material_override = paint
		_thing.add_child(m)


func _draw_anew() -> void:
	if not is_inside_tree() or not is_visible_in_tree() or size.x < 1 or size.y < 1:
		return
	# (As fine as the screen, however the page is scaled.)
	var fine := size * (get_viewport().get_screen_transform() * get_global_transform_with_canvas()).get_scale()
	_view.size = Vector2i((fine * minf(1, MOST / maxf(fine.x, fine.y))).ceil().max(Vector2.ONE * 2))
	# (Turned about, it needs room for its widest side.)
	var wide := maxf(_size.x, _size.z)
	var far := maxf(_size.y, wide / size.aspect()) * 0.57 / tan(deg_to_rad(OPEN / 2))
	_eye.look_at_from_position(Vector3(0, far * 0.06, far + wide / 2), Vector3.ZERO)
	_view.render_target_update_mode = SubViewport.UPDATE_ONCE
