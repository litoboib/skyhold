# The same moves as survey.gd, seen larger and with all that goes on round them: to judge the effects, or for a film.
#   ... -s ../tools/godot-check/design/film.gd --resolution 2532x1170 ... -- size=2532x1170 shots=<folder> who=tank,archer
#     moves=tank/blow,archer/volley   which of them (else every skill)
#     quality=medium   as the settings have it (else as on High)
#     crop=600x472   how large the pictures are     at=0.05,0.2,0.5   when they are taken (else every second picture of 1 s)
extends "survey.gd"

var large := Vector2(600, 472)


func play() -> void:
	if asked.has("quality"):
		Quality.adapts = false
		Quality.set_level(asked.quality)
	if asked.has("crop"):
		var c := str(asked.crop).split("x")
		large = Vector2(float(c[0]), float(c[1]))
	await super()


func _move(called: String, times: Array, go: Callable, each := Callable(), settle := 0.7) -> void:
	var what := called.get_slice("/", 1)
	var skills: Array = SKILLS.get(called.get_slice("/", 0), []).map(func(id: String) -> String: return id.substr(2).to_lower().replace(" ", ""))
	if not called in str(asked.moves).split(",") if asked.has("moves") else not what in skills:
		return
	var all: Array = range(0, 60, 2).map(func(i: int) -> float: return (i + 0.5) / 60)
	if asked.has("at"):
		all = Array(str(asked.at).split(",")).map(func(t: String) -> float: return float(t))
	if what == "grace":  # (a long prayer first)
		all = all.map(func(t: float) -> float: return t + float(asked.get("prayer", 1.5)))
	# (What the one before left in the air is gone.)
	view.effects.alive.clear()
	R.zones.clear()
	R.laid.clear()
	R.fx.clear()
	await super(called, all, go, each, minf(settle, 1.5))


func _go(_called: String, _speed: float) -> void:
	pass


func _shoot(called: String) -> void:
	RenderingServer.render_loop_enabled = true
	await RenderingServer.frame_post_draw
	RenderingServer.render_loop_enabled = false
	var pic := root.get_texture().get_image()
	var scale := pic.get_size().y / root.get_visible_rect().size.y
	var at: Vector2 = view.screen(me.x, 0.6, me.y) * scale + Vector2(70, 0) * large.x / 600
	var from := (at - large / 2).clamp(Vector2.ZERO, Vector2(pic.get_size()) - large)
	pic.get_region(Rect2i(Vector2i(from), Vector2i(large))).save_png("%s/%s.png" % [asked.shots, called])
