## TRIAL: walk Stonebridge by thumb, with a count of what it costs. The real screens and stick are ui/'s; this
## goes when they are here. For the helpers: --  at=x,z hour=night turn=0.5 zoom=0.92 shot=file.png
extends Node3D

const SPEED := 4.5
const STICK := 60.0

var town := Town.new()
var hero := Figure.new()
var at := Vector2(0, 11)
var thumb := -1
var thumb_from := Vector2.ZERO
var push := Vector2.ZERO
var sky := "clear"
var knob := Panel.new()
var label := Label.new()
var asked := Asked.all()
var times: Array[float] = []
var sums := 0.0  # how long this program's own sums took, in milliseconds
var summed := 0
var last := Time.get_ticks_usec()
var told := 0.5
var record := {}  # a minute of townspeople from today's game (tools/godot-check/scenes/townfolk.js)
var began := Time.get_ticks_msec()


func _ready() -> void:
	add_child(town)
	add_child(hero)
	var who: String = asked.get("who", "tank-meshy")
	var c := {name = "Trial", role = "tank", hero = true, col = "#8a5a3a", eq = {main = {k = "sword", b = "sword"}, off = {k = "shield"}}}
	if town.data.rigs.has(who):
		c.model = who
	elif who.contains(":"):  # role:class:weapon
		var w := who.split(":")
		c = {name = who, role = w[0], cls = w[1], eq = {main = {b = w[2]}}}
	hero.setup(c, town.data.rigs)
	var ring := Shapes.new()
	ring.add(ring_shape(), Color.WHITE)
	var gold := Paint.light(Color("ffd34d"))
	var circle := town.thing(ring.mesh(), Paint.make({plain = true, through = true, both = true, tint = Vector4(gold.x, gold.y, gold.z, 0.8)}), Transform3D.IDENTITY, false, hero)
	circle.position.y = 0.02
	if asked.has("at"):
		var p: PackedFloat64Array = (asked.at as String).split_floats(",")
		at = Vector2(p[0], p[1])
	town.look = Vector3(at.x, town.ground.height(at.x, at.y), at.y)
	town.turn = float(asked.get("turn", "0"))
	town.zoom = float(asked.get("zoom", "0.92"))
	town.hour(asked.get("hour", "day"), asked.get("weather", "clear"), asked.has("late"))
	if asked.has("thick"):
		town.fall.thick = int(asked.thick)
	town.show_works(asked.works.split(",") if asked.has("works") else [], asked.get("fronts", ""), asked.dark.split(",") if asked.has("dark") else [])
	town.light.shadows = asked.get("shadows", "1") == "1"
	var file := Models.MADE + "town/folk.json"
	if FileAccess.file_exists(file) and asked.get("folk", "1") == "1":
		record = JSON.parse_string(FileAccess.get_file_as_string(file))
	get_viewport().scaling_3d_scale = float(asked.get("sharp", "1"))
	get_viewport().msaa_3d = int(asked.get("smooth", "1")) as Viewport.MSAA
	if asked.has("lots"):
		town.lots.show_lots(asked.lots.split(","))
	screen()
	print("built in %d ms" % (Time.get_ticks_msec() - began))
	if asked.has("shot"):
		shoot()
	if asked.has("time"):
		clock_parts()


# How long each part of the town takes for one picture, while walking: --  time
func clock_parts() -> void:
	var sums := {}
	for i in 400:
		people()
		at = town.ground.walk(at, Vector2.from_angle(i / 60.0) * SPEED / 60)
		var t := Time.get_ticks_usec()
		town.follow(at.x, at.y, 1.0 / 60)
		sums.all = sums.get("all", 0) + Time.get_ticks_usec() - t
		for part: String in ["air", "lots", "folk", "animals", "residents", "trades"]:
			t = Time.get_ticks_usec()
			town.get(part).step(1.0 / 60)
			sums[part] = sums.get(part, 0) + Time.get_ticks_usec() - t
	for part: String in sums:
		print("%s %.2f ms" % [part, sums[part] / 400000.0])
	get_tree().quit()


func ring_shape() -> Array:
	var p := PackedVector3Array()
	var n := PackedVector3Array()
	var t := PackedInt32Array()
	for i in 25:
		var v := Vector3(cos(TAU * i / 24), 0, sin(TAU * i / 24))
		p.append_array([v * 0.26, v * 0.33])
		n.append_array([Vector3.UP, Vector3.UP])
		if i:
			t.append_array([i * 2, i * 2 - 1, i * 2 - 2, i * 2, i * 2 + 1, i * 2 - 1])
	return [p, n, t]



func shoot() -> void:
	label.visible = asked.has("label") or (OS.has_feature("web") and not asked.has("shot"))
	# Only the last pictures are drawn, which is much quicker on a computer without a graphics chip. This needs
	# --fixed-fps 60, and must go if the scene ever gets GPU particles.
	RenderingServer.render_loop_enabled = false
	for i in int(asked.get("wait", "12")):
		await get_tree().process_frame
	RenderingServer.render_loop_enabled = true
	for i in 5:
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
	label.position = Vector2(14, 108)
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
	var rows := [
		[
			["Battle", Fight.open.bind(self, "fight")], ["Mist", Fight.open.bind(self, "mist")], ["Halls", Fight.open.bind(self, "halls4")],
			["Defense", Fight.open.bind(self, "defense")], ["Rooms", Visit.open.bind(self)],
		],
		[["Hour", next_hour], ["Weather", next_weather], ["Festival", next_works], ["Shadows", flip_shadows], ["Sharpness", flip_sharp]],
	]
	for i in rows.size():
		var box := HBoxContainer.new()
		layer.add_child(box)
		box.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT, Control.PRESET_MODE_MINSIZE, 10)
		box.grow_horizontal = Control.GROW_DIRECTION_BEGIN
		box.position.y = 10 + 50 * i
		box.visible = not asked.has("shot")
		Asked.buttons(box, rows[i])


func next_hour() -> void:
	var all := ["day", "dusk", "night", "dawn"]
	town.hour(all[(all.find(town.phase) + 1) % 4])


func next_weather() -> void:
	var all := ["clear", "rain", "more rain", "snow", "more snow", "fog"]
	sky = all[(all.find(sky) + 1) % all.size()]
	town.fall.thick = Fall.MOST if sky.begins_with("more") else 1
	town.hour(town.phase, sky.trim_prefix("more "))


# Nothing, all that can be built with a festival on, a vigil.
func next_works() -> void:
	var n: int = {0: 1, 6: 2}.get(town.works.built.size(), 0)
	town.show_works([[], ["road", "garden", "fountain", "banner", "festival", ""], ["vigil"]][n], ["", "212012", "111111"][n])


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


# Where the townspeople of the record are now. It runs to its end and back again.
func people() -> void:
	if asked.has("line"):  # some people side by side, to compare with today's game: line=<file>,<which row>
		var row: Array = JSON.parse_string(FileAccess.get_file_as_string(asked.line.split(",")[0]))[int(asked.line.split(",")[1])]
		var all := []
		for i in row.size():
			var x := at.x - 2 + i * 0.8
			all.append({id = i, c = row[i], x = x, z = at.y + 0.35, moves = false, face = [x, 30]})
		town.folk.show_people(all)
		return
	if not record:
		return
	var steps: int = record.people[0].steps.size()
	var t := fposmod(town.time / float(record.every), steps * 2 - 2)
	if t > steps - 1:
		t = steps * 2 - 2 - t
	var i := mini(int(t), steps - 2)
	var out := []
	for p: Dictionary in record.people:
		var a: Array = p.steps[i]
		var b: Array = p.steps[i + 1]
		out.append({
			id = p.id, c = p.c, x = lerpf(a[0], b[0], t - i), z = lerpf(a[1], b[1], t - i), moves = a[2] == 1, pose = a[3],
			face = a[4] if a[4] is Array else null, duty = a[5]
		})
	town.folk.show_people(out)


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
	var began_sums := Time.get_ticks_usec()
	hero.pace("run" if moving else "idle")
	hero.move(dt)
	hero.position = Vector3(at.x, town.ground.height(at.x, at.y), at.y)
	people()
	town.follow(at.x, at.y, dt)
	sums += (Time.get_ticks_usec() - began_sums) / 1000.0
	summed += 1
	count()


func count() -> void:
	# (by the clock on the wall: a picture's own dt never says more than an eighth of a second)
	var now := Time.get_ticks_usec()
	var dt := (now - last) / 1e6
	last = now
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
	label.text = "%d pictures a second, slowest 1 in 20: %d ms, sums %.1f ms\n%s\nshadows %s, sharpness %d%%, %d x %d dots, %s, %s" % [
		roundi(times.size() / sum),
		roundi(sorted[int(sorted.size() * 0.95)] * 1000),
		sums / summed,
		numbers(),
		"on" if town.light.shadows else "off",
		roundi(get_viewport().scaling_3d_scale * 100),
		get_window().size.x,
		get_window().size.y,
		town.phase,
		sky,
	]
	sums = 0
	summed = 0
	if asked.has("tell"):
		print(label.text.replace("\n", " | "))
