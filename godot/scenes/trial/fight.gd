## TRIAL: a fight on dungeon level 1, written down from today's game (tools/godot-check/scenes/battle.js) and shown
## again and again, until the rules' own battles are here. For the helpers: --  fight at=150 shot=file.png
## (file=mist: a trip into the Mist, by mist.js beside it; file=marks at=3: the pages of marks.js)
class_name Fight
extends Node3D

static var record := "fight"  ## which one is shown: the goblin town, or "mist"

var battle := Battle.new()
var asked := Asked.all()
var tape: Tape
var _every := 1.0 / 15
var _t := 0.0
var label := Label.new()
var _times: Array[float] = []


func _ready() -> void:
	record = asked.get("file", record)
	var file := FileAccess.get_file_as_string(Models.MADE + "battle/%s.json" % record)
	var data: Dictionary = JSON.parse_string(file)
	_every = data.every
	tape = Tape.new(data)
	add_child(battle)
	var layer := CanvasLayer.new()
	layer.layer = 5
	add_child(layer)
	label.position = Vector2(14, 8)
	label.add_theme_font_size_override("font_size", 13)
	label.add_theme_color_override("font_outline_color", Color.BLACK)
	label.add_theme_constant_override("outline_size", 5)
	layer.add_child(label)
	var box := HBoxContainer.new()
	box.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT, Control.PRESET_MODE_MINSIZE, 12)
	box.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	box.visible = not asked.has("shot")
	Asked.buttons(box, [
		["Town", func() -> void: get_node("/root/Main").show_place(load("res://scenes/trial/walk.tscn"))],
		["Battle", open.bind(self, "fight")],
		["Mist", open.bind(self, "mist")],
		["Rooms", Visit.open.bind(self)],
		["Again", _restart],
		["Shadows", func() -> void: battle.light.shadows = not battle.light.shadows],
		["Sharpness", func() -> void:
			var v := get_viewport()
			v.scaling_3d_scale = {1.0: 0.75, 0.75: 0.5}.get(v.scaling_3d_scale, 1.0)],
	])
	layer.add_child(box)
	get_viewport().scaling_3d_scale = float(asked.get("sharp", "1"))
	get_viewport().msaa_3d = int(asked.get("smooth", "1")) as Viewport.MSAA
	battle.light.shadows = asked.get("shadows", "1") == "1"
	_restart()
	if asked.has("shot"):
		_shoot()
	elif asked.has("time"):
		_clock()


## Shows one of the records instead of what is on the screen.
static func open(from: Node, which: String) -> void:
	record = which
	from.get_node("/root/Main").show_place(load("res://scenes/trial/fight.tscn"))


func _restart() -> void:
	tape.restart()
	if asked.has("usual"):  # everyone in the usual body
		for u: Dictionary in tape.root.units:
			u.c.look = {frame = int(asked.usual)}
	_t = 0
	battle.show_battle(tape.root)
	_next()


# The next moment of the record.
func _next() -> void:
	tape.next()
	for h: Array in tape.heard:
		battle.heard(h[0], h.slice(1))
	tape.root.speed = 1
	battle.over.near = _near()


# A closed chest close to the leader (what the rules will tell ui/, and ui/ the battle).
func _near() -> Dictionary:
	var R := tape.root
	for c: Dictionary in R.map.chests:
		if R.get("lead") and not c.get("open") and Fray.apart(c, R.lead) < 90 and Fray.seen(c):
			return {x = c.x, y = c.y, r = 16, name = "Treasure chest"}
	return {}


func _process(dt: float) -> void:
	if asked.has("shot") or asked.has("time"):
		return
	dt = minf(dt, 0.1)
	_t += dt
	while _t >= _every:
		_t -= _every
		if tape.n + 1 >= tape.size():
			return _restart()
		_next()
	tape.between(_t / _every)
	battle.step(dt)
	_times.append(dt)
	if _times.size() >= 60:
		label.text = "%d pictures a second\n%s" % [roundi(_times.size() / _times.reduce(func(a: float, b: float) -> float: return a + b)), numbers()]
		_times.clear()
		if asked.has("tell"):
			print(label.text.replace("\n", " | "))


func numbers() -> String:
	return "%d draws, %d thousand triangles, %d MB of pictures, %d MB of shapes" % [
		Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME),
		roundi(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME) / 1000),
		roundi(Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED) / 1048576),
		roundi(Performance.get_monitor(Performance.RENDER_BUFFER_MEM_USED) / 1048576),
	]


# Pictures of the moments at=20,150,...: the fight runs up to each as it would be seen.
func _shoot() -> void:
	RenderingServer.render_loop_enabled = false
	for at: String in String(asked.get("at", "20")).split(","):
		while tape.n < int(at):
			_next()
			# (the fallen of the last page come to rest)
			for i in 60 if record == "marks" and tape.n == 9 else ceili(_every / 0.07):
				battle.step(minf(_every, 0.05))
			if tape.n % 10 == 0:
				await get_tree().process_frame
		battle.step(0, true)
		battle.over.visible = not asked.has("bare")
		RenderingServer.render_loop_enabled = true
		for i in 3:
			await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(String(asked.shot).replace("%", at))
		print(at, ": ", numbers())
		RenderingServer.render_loop_enabled = false
	get_tree().quit()


# How long each part takes for one picture: --  fight time
func _clock() -> void:
	RenderingServer.render_loop_enabled = false
	var sums := {}
	var n := 0
	while tape.n + 1 < tape.size():
		_next()
		for i in 4:
			n += 1
			var t := Time.get_ticks_usec()
			battle.step(_every / 4)
			sums.all = sums.get("all", 0) + Time.get_ticks_usec() - t
			for part: Array in [["light", battle._light.bind(battle.look)], ["props", battle.props.step.bind(0.0)], ["fighters", battle.fighters.step.bind(0.0, 0.0)], ["floor", battle.marks.step]]:
				t = Time.get_ticks_usec()
				part[1].call()
				sums[part[0]] = sums.get(part[0], 0) + Time.get_ticks_usec() - t
	for part: String in sums:
		print("%s %.2f ms" % [part, sums[part] / 1000.0 / n])
	get_tree().quit()
