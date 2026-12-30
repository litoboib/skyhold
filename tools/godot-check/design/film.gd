# The same moves as survey.gd, but every second picture of the ones asked for, twice as large: for a film before and after.
#   ... -s ../tools/godot-check/design/film.gd --resolution 2532x1170 ... -- size=2532x1170 shots=<folder> who=tank,archer
#     moves=tank/blow,archer/volley
extends "survey.gd"

const LARGE := Vector2(600, 472)


func _move(called: String, times: Array, go: Callable, each := Callable(), settle := 0.7) -> void:
	if not called in str(asked.moves).split(","):
		return
	var all := range(0, 60, 2).map(func(i: int) -> float: return (i + 0.5) / 60)
	await super(called, all, go, each, settle)


func _go(_called: String, _speed: float) -> void:
	pass


func _shoot(called: String) -> void:
	RenderingServer.render_loop_enabled = true
	await RenderingServer.frame_post_draw
	RenderingServer.render_loop_enabled = false
	var pic := root.get_texture().get_image()
	var scale := pic.get_size().y / root.get_visible_rect().size.y
	var at: Vector2 = view.screen(me.x, 0.6, me.y) * scale + Vector2(70, 0)
	var from := (at - LARGE / 2).clamp(Vector2.ZERO, Vector2(pic.get_size()) - LARGE)
	pic.get_region(Rect2i(Vector2i(from), Vector2i(LARGE))).save_png("%s/%s.png" % [asked.shots, called])
