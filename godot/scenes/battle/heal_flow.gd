## The green flow round a champion under a heal over time (js/delve3dflow.js): a swirl turning on the ground and
## soft streaks rising round them.
class_name HealFlow
extends Node3D

static var _swirl: ImageTexture
static var _rise: ImageTexture
var _disc := MeshInstance3D.new()
var _tube := MeshInstance3D.new()


func _init() -> void:
	if not _swirl:
		_swirl = _swirls()
		_rise = _streaks()
	var plane := PlaneMesh.new()
	plane.size = Vector2.ONE * 0.95
	_disc.mesh = plane
	_disc.position.y = 0.03
	var tube := CylinderMesh.new()
	tube.top_radius = 0.3
	tube.bottom_radius = 0.36
	tube.height = 1.15
	tube.radial_segments = 16
	tube.rings = 1
	tube.cap_top = false
	tube.cap_bottom = false
	_tube.mesh = tube
	_tube.position.y = 0.6
	for m: MeshInstance3D in [_disc, _tube]:
		m.layers = Paint.MAIN
		m.material_override = Paint.make({picture = _swirl if m == _disc else _rise, plain = true, add = true, both = true, order = 1, drifts = true})
		add_child(m)


func step(much: float, dt: float) -> void:
	var c := Shapes.hue(0x9dffb8)
	for m: MeshInstance3D in [_disc, _tube]:
		m.material_override.set_shader_parameter("tint", Vector4(c.r, c.g, c.b, 0.55 * much))
	_disc.rotation.y -= dt * 1.1
	_tube.material_override.set_shader_parameter("drift", Vector2(0, fmod(Fray.R.t * 0.45, 1)))


# Three arms curling out from the middle, each a trail of soft dots.
static func _swirls() -> ImageTexture:
	var im := Image.create_empty(128, 128, false, Image.FORMAT_RGBA8)
	im.fill(Color(0.53, 1, 0.66, 0))
	for a in 3:
		for i in 51:
			var t := i * 0.02
			var angle := a * TAU / 3 + t * PI * 1.3
			var at := Vector2(64, 64) + Vector2.from_angle(angle) * (14 + t * 44)
			var s := 3 + t * 5
			for y in range(maxi(0, floori(at.y - s)), mini(128, ceili(at.y + s))):
				for x in range(maxi(0, floori(at.x - s)), mini(128, ceili(at.x + s))):
					var k := 1 - Vector2(x + 0.5, y + 0.5).distance_to(at) / s
					if k <= 0:
						continue
					var c := im.get_pixel(x, y)
					var one := 0.35 * (1 - t * 0.6) * k
					c.a = c.a + one * (1 - c.a)
					im.set_pixel(x, y, c)
	im.generate_mipmaps()
	return ImageTexture.create_from_image(im)


# Thin upright strokes, brightest low down and gone at the top.
static func _streaks() -> ImageTexture:
	var im := Image.create_empty(64, 128, false, Image.FORMAT_RGBA8)
	im.fill(Color(0.588, 1, 0.706, 0))
	for i in 9:
		var x := 3 + i * 7 + ((i * 5) % 3)
		var from := (i * 37) % 128
		var long := 30 + ((i * 13) % 30)
		for k in long:
			var y := (from + k) % 128
			var much := (1 - absf(2.0 * k / long - 1)) * 0.8 * y / 128
			for w in 2:
				im.set_pixel(mini(63, x + w), y, Color(0.588, 1, 0.706, much))
	im.generate_mipmaps()
	return ImageTexture.create_from_image(im)
