# The start screen's backdrop: the drawing of Stonebridge at dusk held to the lower right corner, as
# large as fills the screen, with mist drifting over it.
extends Control

const Art := preload("res://ui/art.gd")
const WIDE := 1000.0 / 568.0
var drift := true
var mist := GradientTexture2D.new()
var time := 0.0


func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	clip_contents = true
	var g := Gradient.new()
	g.set_color(0, Color("a9c3d0", 0.32))
	g.set_color(1, Color("a9c3d0", 0))
	mist.gradient = g
	mist.fill = GradientTexture2D.FILL_RADIAL
	mist.fill_from = Vector2(0.5, 0.5)
	mist.fill_to = Vector2(1, 0.5)
	mist.width = 128
	mist.height = 128


func _process(by: float) -> void:
	if drift:
		time += by
		queue_redraw()


func _draw() -> void:
	var high := maxf(size.y, size.x / WIDE)
	draw_texture_rect(Art.get_pic("lobby", high), Rect2(size - Vector2(high * WIDE, high), Vector2(high * WIDE, high)), false)
	for k in 2:
		var tall := size.y * 0.34
		var top := size.y - (40.0 if k == 0 else 20.0) - tall
		var full := size.x * 1.6
		var way := sin(time * TAU / (92.0 if k == 0 else 142.0) - PI / 2) * (1 if k == 0 else -1)
		var left := -size.x * 0.3 + way * 0.09 * full
		# left, top, width and height of each cloud, as shares of the band
		for c: Array in [[0.0, 0.12, 0.46, 0.8], [0.208, 0.27, 0.6, 0.7], [0.6, 0.12, 0.4, 0.7]]:
			draw_texture_rect(mist, Rect2(left + c[0] * full, top + c[1] * tall, c[2] * full, c[3] * tall), false)
