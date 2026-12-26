## TRIAL: walk Stonebridge by thumb, with a count of what it costs. The real screens and stick are ui/'s; this
## goes when they are here. For the helpers: --  at=x,z hour=night turn=0.5 zoom=1.62 shot=file.png
extends Node3D

const SPEED := 4.5
const STICK := 60.0

var town := Town.new()
var hero := Figure.new()
var at := Vector2(0, 11)
var thumb := -1
var thumb_from := Vector2.ZERO
var push := Vector2.ZERO
var knob := Panel.new()
var label := Label.new()
var asked := {}
var times: Array[float] = []
var told := 0.5
var began := Time.get_ticks_msec()


func _ready() -> void:
	for a in OS.get_cmdline_user_args() + _query():
		var p := a.split("=")
		if p.size() == 2:
			asked[p[0]] = p[1]
	add_child(town)
	hero.setup(asked.get("who", "tank-meshy"), town.data.rigs[asked.get("who", "tank-meshy")])
	add_child(hero)
	if asked.has("at"):
		var p: PackedFloat64Array = (asked.at as String).split_floats(",")
		at = Vector2(p[0], p[1])
	town.look = Vector3(at.x, town.ground.height(at.x, at.y), at.y)
	town.turn = float(asked.get("turn", "0"))
	town.zoom = float(asked.get("zoom", "1.62"))
	town.hour(asked.get("hour", "day"))
	town.light.shadows = asked.get("shadows", "1") == "1"
	screen()
	print("built in %d ms" % (Time.get_ticks_msec() - began))
	if asked.has("shot"):
		shoot()


func _query() -> PackedStringArray:
	if not OS.has_feature("web"):
		return []
	return String(JavaScriptBridge.eval("location.search.slice(1)")).split("&")


func shoot() -> void:
	label.visible = asked.has("label")
	for i in 12:
		await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(asked.shot)
	print(numbers())
	get_tree().quit()


func numbers() -> String:
	return "%d draws, %d thousand triangles in models, %d MB of pictures, %d MB of shapes" % [
		Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME),
		roundi(town.triangles() / 1000.0),
		roundi(Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED) / 1048576),
		roundi(Performance.get_monitor(Performance.RENDER_BUFFER_MEM_USED) / 1048576),
	]


func screen() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	label.position = Vector2(14, 8)
	label.add_theme_font_size_override("font_size", 13)
	label.add_theme_color_override("font_outline_color", Color.BLACK)
	label.add_theme_constant_override("outline_size", 5)
	layer.add_child(label)
	var ring := StyleBoxFlat.new()
	ring.bg_color = Color(1, 1, 1, 0.12)
	ring.border_color = Color(1, 1, 1, 0.4)
	ring.set_border_width_all(2)
	ring.set_corner_radius_all(int(STICK))
	knob.add_theme_stylebox_override("panel", ring)
	knob.size = Vector2.ONE * STICK * 2
	knob.mouse_filter = Control.MOUSE_FILTER_IGNORE
	knob.visible = false
	layer.add_child(knob)
	var box := HBoxContainer.new()
	layer.add_child(box)
	box.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT, Control.PRESET_MODE_MINSIZE, 10)
	box.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	box.visible = not asked.has("shot")
	for what: Array in [["Hour", next_hour], ["Shadows", flip_shadows], ["Sharpness", flip_sharp]]:
		var b := Button.new()
		b.text = what[0]
		b.custom_minimum_size = Vector2(84, 44)
		b.focus_mode = Control.FOCUS_NONE
		b.pressed.connect(what[1])
		box.add_child(b)


func next_hour() -> void:
	var all := ["day", "dusk", "night", "dawn"]
	town.hour(all[(all.find(town.phase) + 1) % 4])


func flip_shadows() -> void:
	town.light.shadows = not town.light.shadows
	times.clear()


func flip_sharp() -> void:
	var v := get_viewport()
	v.scaling_3d_scale = {1.0: 0.75, 0.75: 0.5}.get(v.scaling_3d_scale, 1.0)
	times.clear()


func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		if e.pressed and thumb < 0:
			thumb = e.index
			thumb_from = e.position
			knob.position = e.position - Vector2.ONE * STICK
			knob.visible = true
		elif not e.pressed and e.index == thumb:
			thumb = -1
			push = Vector2.ZERO
			knob.visible = false
	elif e is InputEventScreenDrag and e.index == thumb:
		push = ((e.position - thumb_from) / STICK).limit_length(1)


func _process(dt: float) -> void:
	var way := push
	var keys := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	if keys:
		way = keys
	if asked.has("run"):
		way = Vector2.from_angle(Time.get_ticks_msec() / 2500.0)
	var moving := way.length() > 0.15
	if moving:
		way = way.rotated(-town.turn)
		at = town.ground.walk(at, way * SPEED * minf(dt, 0.1))
		hero.face(atan2(way.x, way.y), dt)
	hero.pace("run" if moving else "idle")
	hero.position = Vector3(at.x, town.ground.height(at.x, at.y), at.y)
	town.follow(at.x, at.y, dt)
	count(dt)


func count(dt: float) -> void:
	times.append(dt)
	if times.size() > 240:
		times.pop_front()
	told -= dt
	if told > 0 or times.size() < 20:
		return
	told = 1.0
	var sorted := times.duplicate()
	sorted.sort()
	var sum := 0.0
	for t in times:
		sum += t
	label.text = "%d pictures a second, slowest 1 in 20: %d ms\n%s\nshadows %s, sharpness %d%%, %s" % [
		roundi(times.size() / sum),
		roundi(sorted[int(sorted.size() * 0.95)] * 1000),
		numbers(),
		"on" if town.light.shadows else "off",
		roundi(get_viewport().scaling_3d_scale * 100),
		town.phase,
	]
	if asked.has("tell"):
		print(label.text.replace("\n", " | "))
