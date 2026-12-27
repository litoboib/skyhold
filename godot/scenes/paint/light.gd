## The light of one place: the sun with its shadow, the sky, the haze and the nearest small lights, handed to
## every paint at once (light.gdshaderinc). Also the camera's background.
class_name Light
extends Node3D

const DEEP := 70.0  ## how far the sun's camera sees (as in shade.gdshader)

var across := 36.0:  ## how much ground the shadow picture covers
	set(much):
		across = much
		_cam.size = much
static var _told := {}
static var _names: Array[Array] = []
var env := Environment.new()
var finest := 1024:  ## how many dots wide the shadow picture is at the highest quality
	set(dots):
		finest = dots
		renew_quality()
## Whether there should be shadows. (There are none all the same where the quality is Low.)
var shadows := true:
	set(on):
		shadows = on
		renew_quality()
var _dots := 1024  # how wide it is now (0: there are no shadows)
var _view := SubViewport.new()
var _cam := Camera3D.new()
var _back := Transform3D.IDENTITY
var _way := Vector3.UP


func _init() -> void:
	env.background_mode = Environment.BG_COLOR
	var world := WorldEnvironment.new()
	world.environment = env
	add_child(world)
	_view.msaa_3d = Viewport.MSAA_DISABLED
	_view.positional_shadow_atlas_size = 0
	_view.gui_disable_input = true
	add_child(_view)
	_cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	_cam.size = across
	_cam.near = 1.0
	_cam.far = DEEP
	_cam.cull_mask = Paint.SHADE
	var none := Environment.new()
	none.background_mode = Environment.BG_COLOR
	none.background_color = Color.WHITE
	_cam.environment = none
	_view.add_child(_cam)


func _ready() -> void:
	tell(&"shade_map", _view.get_texture())
	add_to_group("quality")
	renew_quality()


func renew_quality() -> void:
	var had := _dots
	_dots = Quality.shadow(finest) if shadows else 0
	_view.render_target_update_mode = SubViewport.UPDATE_ALWAYS if _dots else SubViewport.UPDATE_DISABLED
	# (without shadows the last picture of them is let go too)
	_view.size = Vector2i.ONE * maxi(_dots, 2)
	if had and not _dots:
		tell(&"shade_at", Projection(Vector4.ZERO, Vector4.ZERO, Vector4.ZERO, Vector4(9, 9, 9, 1)))


## Hands every paint a value at once. (Only what changed: each is a call into the engine.)
static func tell(what: StringName, value: Variant) -> void:
	if value is Object:
		_told.erase(what)
	elif _told.get(what) == value:
		return
	else:
		_told[what] = value
	RenderingServer.global_shader_parameter_set(what, value)


## The sky's colour, the light from it and off the ground, and the sun's.
func sky(back: Color, from_sky: Vector3, from_floor: Vector3, sun: Vector3) -> void:
	env.background_color = back
	tell(&"haze_color", Vector3(back.r, back.g, back.b))
	tell(&"sky_light", from_sky)
	tell(&"floor_light", from_floor)
	tell(&"sun_light", sun)


func haze(from: float, deep: float) -> void:
	tell(&"haze", Vector4(from, deep, 0, 0))


## The i-th small light: where, how far it reaches, its light and how fast it falls off.
func lamp(i: int, at: Vector3, reach: float, hue: Vector3, falls := 2.0) -> void:
	while _names.size() <= i:
		_names.append([StringName("lamp_at_%d" % _names.size()), StringName("lamp_hue_%d" % _names.size())])
	tell(_names[i][0], Vector4(at.x, at.y, at.z, reach))
	tell(_names[i][1], Vector4(hue.x, hue.y, hue.z, falls))


## The sun stands at `from` from where the camera looks. The shadow picture moves by whole dots, so that the
## edges of shadows stand still while you walk.
func sun(look: Vector3, from: Vector3) -> void:
	_way = from.normalized()
	tell(&"sun_way", _way)
	if not _dots:
		return
	var turn := Basis.looking_at(-from)
	var dot := across / _dots
	var p := turn.inverse() * (look + from)
	p.x = roundf(p.x / dot) * dot
	p.y = roundf(p.y / dot) * dot
	_cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	_cam.global_transform = Transform3D(turn, turn * p)
	_back = _cam.global_transform.affine_inverse()
	var fit := Projection(
		Vector4(1 / across, 0, 0, 0), Vector4(0, -1 / across, 0, 0), Vector4(0, 0, -1 / DEEP, 0), Vector4(0.5, 0.5, 0, 1)
	)
	tell(&"shade_at", fit * Projection(_back))


## The light from above on a battle's party, which throws the shadows: from where, at what, how wide its cone is
## (the angle from its middle to its edge), how much of that is soft, and how far it reaches.
func spot(from: Vector3, to: Vector3, hue: Vector3, wide: float, soft: float, reach: float) -> void:
	var way := (from - to).normalized()
	tell(&"spot_at", Vector4(from.x, from.y, from.z, reach))
	tell(&"spot_way", Vector4(way.x, way.y, way.z, cos(wide)))
	tell(&"spot_hue", Vector4(hue.x, hue.y, hue.z, cos(wide * (1 - soft))))
	if not _dots or not hue:
		return
	_cam.projection = Camera3D.PROJECTION_PERSPECTIVE
	_cam.fov = rad_to_deg(wide) * 2
	_cam.global_transform = Transform3D(Basis.looking_at(-way), from)
	_back = _cam.global_transform.affine_inverse()
	var k := 0.5 / tan(wide)
	var fit := Projection(Vector4(k, 0, 0, 0), Vector4(0, -k, 0, 0), Vector4(-0.5, -0.5, -1 / DEEP, -1), Vector4.ZERO)
	tell(&"shade_at", fit * Projection(_back))


## A light without a shadow, from far away.
func rim(way: Vector3, hue: Vector3) -> void:
	tell(&"sun_way", way.normalized())
	tell(&"sun_light", hue)


## How many of the small lights burn, and whether the sun (or else the spot) throws the shadows.
func burning(lamps: int, day: bool) -> void:
	tell(&"night", Vector4(lamps, 1 if day else 0, 0, 0))


## Whether a ball's shadow may be seen: it is in the shadow picture, and on its way down to the ground it does not
## stay beyond one side of the view (planes: the camera's).
func shades(ball: Vector3, r: float, planes: Array[Plane]) -> bool:
	if not _dots:
		return false
	var p := _back * ball
	if absf(p.x) > across / 2 + r or absf(p.y) > across / 2 + r:
		return false
	var ends := ball - _way * maxf(0, (ball.y + r + 1) / _way.y)
	for side in planes:
		if side.distance_to(ball) > r and side.distance_to(ends) > r:
			return false
	return true
