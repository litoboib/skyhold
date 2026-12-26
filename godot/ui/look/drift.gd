# A legend's picture: it slowly drifts nearer and back, and embers glow at its foot (css/anim.css, .splw).
extends Control

## Whether pictures move (the Animations setting): without it this one stands still, faintly lit.
static var moves := true
var pic: Texture2D
var glow := GradientTexture2D.new()
var time := 0.0


func _init(of: Texture2D) -> void:
	pic = of
	mouse_filter = MOUSE_FILTER_IGNORE
	clip_contents = true
	var g := Gradient.new()
	g.set_color(0, Color(1, 0.55, 0.157, 0.3))
	g.set_color(1, Color(1, 0.55, 0.157, 0))
	g.set_offset(1, 0.6)
	glow.gradient = g
	glow.fill = GradientTexture2D.FILL_RADIAL
	glow.fill_from = Vector2(0.5, 1)
	glow.fill_to = Vector2(0.5, -0.42)
	glow.width = 128
	glow.height = 128
	# (Its light is added to the picture's.)
	var lit := TextureRect.new()
	lit.texture = glow
	lit.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	lit.mouse_filter = MOUSE_FILTER_IGNORE
	lit.material = CanvasItemMaterial.new()
	lit.material.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	add_child(lit)


# There and back in twice `long` seconds: 0 to 1, slow at both ends.
func way(long: float) -> float:
	return 0.5 - 0.5 * cos(time / long * PI)


func _process(by: float) -> void:
	if moves and is_visible_in_tree():
		time += by
		queue_redraw()


func _draw() -> void:
	var held := pic.get_size() * minf(size.x / pic.get_width(), size.y / pic.get_height())
	var at := (size - held) / 2
	var near := 1 + 0.05 * way(9)
	var low := Vector2(0, -0.01 * held.y * way(9))
	var from := Vector2(0.5, 0.35) * held
	draw_texture_rect(pic, Rect2(at + (from + low) * 1.0 - from * near, held * near), false)
	var lit: TextureRect = get_child(0)
	lit.position = at
	lit.size = held
	lit.modulate.a = lerpf(0.35, 1, way(2.6)) if moves else 1.0
