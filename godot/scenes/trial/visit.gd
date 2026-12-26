## TRIAL: the rooms inside the buildings, with the people in them as they moved in today's game
## (tools/godot-check/scenes/rooms.js), until the rules are here. A tap shows what a finger would choose.
## For the helpers: --  room=forge shot=file.png hour=night tell
class_name Visit
extends Node3D

const HOURS := ["day", "dusk", "night"]

static var which := 0

var room := Room.new()
var asked := Asked.all()
var tape: Tape
var _visits: Array
var _every := 0.05
var _t := 0.0
var _label := Label.new()
var _times: Array[float] = []
var _last := Time.get_ticks_usec()
var _rigs: Dictionary


static func open(from: Node) -> void:
	from.get_node("/root/Main").show_place(load("res://scenes/trial/visit.tscn"))


func _ready() -> void:
	var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(Models.MADE + "rooms/visits.json"))
	_visits = data.visits
	_every = data.every
	_rigs = JSON.parse_string(FileAccess.get_file_as_string(Models.MADE + "town/town.json")).rigs
	add_child(room)
	room.hour = asked.get("hour", "day")
	room.light.shadows = asked.get("shadows", "1") == "1"
	var layer := CanvasLayer.new()
	layer.layer = 5
	add_child(layer)
	_label.position = Vector2(14, 58)
	_label.add_theme_font_size_override("font_size", 13)
	_label.add_theme_color_override("font_outline_color", Color.BLACK)
	_label.add_theme_constant_override("outline_size", 5)
	layer.add_child(_label)
	var box := HBoxContainer.new()
	box.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT, Control.PRESET_MODE_MINSIZE, 12)
	box.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	box.visible = not asked.has("shot")
	_label.visible = box.visible
	Asked.buttons(box, [
		["Town", func() -> void: get_node("/root/Main").show_place(load("res://scenes/trial/walk.tscn"))],
		["Next room", func() -> void:
			which = (which + 1) % _visits.size()
			_enter()],
		["Hour", func() -> void: room.hour = HOURS[(HOURS.find(room.hour) + 1) % 3]],
		["Shadows", func() -> void: room.light.shadows = not room.light.shadows],
	])
	layer.add_child(box)
	get_viewport().scaling_3d_scale = float(asked.get("sharp", "1"))
	get_viewport().msaa_3d = int(asked.get("smooth", "1")) as Viewport.MSAA
	for i in _visits.size():
		if _visits[i].name == asked.get("room"):
			which = i
	_enter()
	if asked.has("shot"):
		_shoot()


func _enter() -> void:
	var v: Dictionary = _visits[which]
	tape = Tape.new(v)
	tape.restart()
	tape.next()
	room.top = v.free[0]
	room.below = v.free[1]
	room.right = v.free[2]
	room.show_room(tape.root, _rigs)
	_t = 0


func _process(dt: float) -> void:
	if asked.has("shot"):
		return
	# (by the clock on the wall: dt never says more than an eighth of a second)
	var now := Time.get_ticks_usec()
	_times.append((now - _last) / 1e6)
	_last = now
	dt = minf(dt, 0.1)
	_t += dt
	while _t >= _every:
		_t -= _every
		if not tape.next():
			_enter()
	tape.between(_t / _every)
	room.step(dt)
	if _times.size() >= 40:
		_label.text = "%s: %d pictures a second\n%d draws, %.1f thousand triangles, %d MB of pictures, %d MB of shapes" % [
			_visits[which].name, roundi(_times.size() / _times.reduce(func(a: float, b: float) -> float: return a + b)),
			Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME) / 1000,
			Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED) / 1048576, Performance.get_monitor(Performance.RENDER_BUFFER_MEM_USED) / 1048576,
		]
		_times.clear()
		if asked.has("tell"):
			print(_label.text.replace("\n", " | "))


func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.pressed:
		var at := room.pick(e.position)
		if at == Vector2.INF:
			return
		tape.root.sel = null
		tape.root.tap = {x = at.x, y = at.y, t = 0.5}
		for q: Dictionary in tape.root.room.props:
			if Rect2(q.x, q.y, q.w, q.h).has_point(at):
				tape.root.sel = {q = q}


# Pictures of the first moment of each room asked for (room=all: every one), as today's were taken.
func _shoot() -> void:
	RenderingServer.render_loop_enabled = false
	for i in _visits.size():
		if asked.get("room", "all") not in ["all", _visits[i].name]:
			continue
		which = i
		_enter()
		tape.next()
		for j in 12:
			room.step(0.05)
		room.step(0)
		RenderingServer.render_loop_enabled = true
		for j in 3:
			await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(String(asked.shot).replace("%", _visits[i].name))
		print("%s: %d draws, %.1f thousand triangles" % [_visits[i].name, Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME) / 1000])
		RenderingServer.render_loop_enabled = false
	get_tree().quit()
