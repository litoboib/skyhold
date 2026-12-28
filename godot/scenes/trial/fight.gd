## TRIAL: a fight on dungeon level 1, written down from today's game (tools/godot-check/scenes/battle.js) and shown
## again and again, until the rules' own battles are here. For the helpers: --  fight at=150 shot=file.png
## (file=halls4 or defense: other places, only to be looked at, by halls.js; file=mist: a trip into the Mist, by mist.js; file=marks at=3: the pages of marks.js)
class_name Fight
extends Node3D

static var record := "fight"  ## which one is shown: the goblin town, or "mist"

var battle := BattleView.new()
var asked := Asked.all()
var tape: Tape
var _every := 1.0 / 15
var _t := 0.0
var label := Label.new()
var _times: Array[float] = []
var _last := Time.get_ticks_usec()
var _more := HBoxContainer.new()  # the second row: the effects
var _still := false  # the fight stands still, to show one effect
var _again := 0.0  # until all four are played again, while the test measures them
var _testing := false
var _reading := false
var _few := false  # the test leaves the small lights out
var _sums := 0.0  # how long this program's own sums took, in milliseconds


func _ready() -> void:
	record = asked.get("file", record)
	var file := FileAccess.get_file_as_string(Models.MADE + "trial/%s.json" % record)
	var data: Dictionary = JSON.parse_string(file)
	_every = data.every
	tape = Tape.new(data)
	add_child(battle)
	var layer := CanvasLayer.new()
	layer.layer = 5
	add_child(layer)
	label.position = Vector2(14, 58)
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
		["Weather", _next_sky] if record == "mist" else ["Rooms", Visit.open.bind(self)],
		["Again", _restart],
		["Effects", func() -> void:
			_more.visible = not _more.visible
			label.position.y = 112 if _more.visible else 58],
		["Speed test", _cost],
		["Shadows", func() -> void: battle.light.shadows = not battle.light.shadows],
		["Sharpness", func() -> void:
			var v := get_viewport()
			v.scaling_3d_scale = {1.0: 0.75, 0.75: 0.5}.get(v.scaling_3d_scale, 1.0)],
	])
	layer.add_child(box)
	_more.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT, Control.PRESET_MODE_MINSIZE, 12)
	_more.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	_more.position.y = 62
	_more.visible = false
	Asked.buttons(_more, [
		["On / off", func() -> void: Effects.on = not Effects.on],
		["Slash", _alone.bind("c:sweep")],
		["Bolt", _alone.bind("a:bolt")],
		["Mend", _alone.bind("h:mend")],
		["Fireball", _alone.bind("m:Fireball")],
		["Swing", _alone.bind("a:slash")],
		["All", _alone.bind("")],
		["Fight on", func() -> void: _still = false],
	])
	layer.add_child(_more)
	get_viewport().scaling_3d_scale = float(asked.get("sharp", "1"))
	Asked.levels(asked, get_tree())
	get_viewport().msaa_3d = int(asked.get("smooth", "1")) as Viewport.MSAA
	battle.light.shadows = asked.get("shadows", "1") == "1"
	Fray.moves = asked.get("moves", "1") == "1"  # (Animations off in the settings)
	_restart()
	if asked.has("shot"):
		_shoot()
	elif asked.has("time"):
		_clock()
	elif asked.has("cost"):
		_cost()


## Shows one of the records instead of what is on the screen.
static func open(from: Node, which: String) -> void:
	record = which
	from.get_node("/root/Main").show_place(load("res://scenes/trial/fight.tscn"))


func _restart() -> void:
	_still = false
	tape.restart()
	if asked.has("usual"):  # everyone in the usual body
		for u: Dictionary in tape.root.units:
			u.c.look = {frame = int(asked.usual)}
	_t = 0
	battle.show_battle(tape.root)
	_next()


# Clear, rain, snow.
func _next_sky() -> void:
	asked.sky = {Clear = "Rain", Rain = "Blizzard"}.get(asked.get("sky", "Clear"), "Clear")


# The next moment of the record.
func _next() -> void:
	tape.next()
	for h: Array in tape.heard:
		battle.heard(h[0], h.slice(1))
	tape.root.speed = 1
	if asked.has("sky") and tape.root.get("mist"):
		tape.root.mist.weather = asked.sky
	battle.over.near = _near()


# A closed chest close to the leader (what the rules will tell ui/, and ui/ the battle).
func _near() -> Dictionary:
	var R := tape.root
	for c: Dictionary in Fray.list(R.map, "chests"):
		if R.get("lead") and not c.get("open") and Fray.apart(c, R.lead) < 90 and Fray.seen(c):
			return {x = c.x, y = c.y, r = 16, name = "Treasure chest"}
	return {}


func _process(dt: float) -> void:
	if asked.has("shot") or asked.has("time"):
		return
	if _testing or _reading:
		var from := Time.get_ticks_usec()
		if _again:
			_again -= dt
			if _again <= 0:
				_four()
				_again = 0.8
		battle.step(dt if _again else 0.0)
		_sums = (Time.get_ticks_usec() - from) / 1000.0 + battle.over.took
		if _few:
			battle.light.burning(1, battle.field)
		return
	# (by the clock on the wall: dt never says more than an eighth of a second)
	var now := Time.get_ticks_usec()
	_times.append((now - _last) / 1e6)
	_last = now
	dt = minf(dt, 0.1)
	if _still:
		battle.step(dt)
		return
	if not battle.fx.held(dt):
		_t += dt
	while _t >= _every:
		_t -= _every
		if tape.n + 1 >= tape.size():
			return _restart()
		_next()
		if _every > 2:  # (a place only to be looked at: straight over to the next view)
			battle.look = Vector3.INF
	tape.between(_t / _every)
	var began := Time.get_ticks_usec()
	battle.step(dt)
	_sums += (Time.get_ticks_usec() - began) / 1000.0 + battle.over.took
	if _times.size() >= (8 if asked.has("brief") else 60):
		var v := get_viewport()
		label.text = "%.1f pictures a second, sums %.1f ms\n%s\nshadows %s, effects %s, sharpness %d%%, %d x %d dots" % [
			_times.size() / _times.reduce(func(a: float, b: float) -> float: return a + b), _sums / _times.size(), numbers(),
			"on" if battle.light.shadows else "off", "on" if Effects.on else "off", v.scaling_3d_scale * 100, get_window().size.x, get_window().size.y,
		]
		_times.clear()
		_sums = 0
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
			var figures: Array = battle.fighters.get_children().filter(func(f: Node) -> bool: return f is Fighter and f.visible)
			for part: Array in [
				["light", battle._light.bind(battle.look)],
				["props", battle.props.step.bind(0.0)],
				["fighters", battle.fighters.step.bind(0.0, 0.0)],
				["limbs", func() -> void:
					for f: Fighter in figures:
						if f._figure:
							f._figure._player.advance(0.001)],
				["bones", func() -> void:
					for f: Fighter in figures:
						if f._figure:
							f._figure.bones.force_update_all_bone_transforms()],
				["marks drawn", battle.marks._draw_all.bind(battle.marks._pen)],
				["marks laid", battle.marks._pen.flat.bind(battle.marks.mesh)],
				["effects", battle.effects.step.bind(0.0)],
				["place", battle.place.step.bind(battle.look)],
				["fog", battle._fog],
				["over", battle.over.step.bind(0.0)],
				["bars and numbers", battle.over._draw_face],
			]:
				t = Time.get_ticks_usec()
				part[1].call()
				sums[part[0]] = sums.get(part[0], 0) + Time.get_ticks_usec() - t
	for part: String in sums:
		print("clock: %s %.3f ms" % [part, sums[part] / 1000.0 / n])
	if not OS.has_feature("web"):
		get_tree().quit()


# One effect by itself: the fight goes back to where all three champions stand together, and holds still there.
func _alone(id: String) -> void:
	if record != "fight":
		return
	if not _still or tape.n != 14:
		_restart()
		while tape.n < 14:
			_next()
			battle.step(_every)
		tape.root.fx = []
		tape.root.txt = []
		battle.step(0, true)
	_still = true
	Effects.on = true
	if id:
		_show(id)
	else:
		_four()


func _show(id: String) -> void:
	var R := tape.root
	var by := func(role: String) -> Dictionary: return R.units.filter(func(u: Dictionary) -> bool: return u.c.role == role)[0]
	var tank: Dictionary = by.call("tank")
	var foe := Vector2(tank.x - 40, tank.y - 25)
	match id:
		"c:sweep":
			battle.effects.show_off(id, tank, foe, 70)
		"a:slash":
			battle.effects.play(id, "hit", foe, foe + (foe - Vector2(tank.x, tank.y)))
			battle.effects.play("a:big", "hit", foe, foe + (foe - Vector2(tank.x, tank.y)), 0, null, "#ffe9c0")
		"a:bolt":
			battle.effects.show_off(id, by.call("damage"), foe, 0, null, "#c4553c")
		"h:mend":
			battle.effects.show_off(id, by.call("healer"), Vector2(tank.x, tank.y), 0, tank)
		"m:Fireball":
			battle.effects.show_off(id, by.call("damage"), foe, 45)


func _four() -> void:
	for id: String in ["c:sweep", "a:bolt", "h:mend", "m:Fireball"]:
		_show(id)


# What each part of one picture costs to draw, on this very device: the fight stands still, and each part is left out in
# turn. The table stays on the screen until the next tap. (--  fight cost at=150: from that moment, and printed)
func _cost() -> void:
	if _testing:
		return
	_testing = true
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	while tape.n < int(asked.get("at", "0")):
		_next()
		battle.step(0.05)
	var shadows := battle.light.shadows
	var v := get_viewport()
	var sharp := v.scaling_3d_scale
	var smooth := v.msaa_3d
	var table: Array[String] = ["%d x %d dots" % [get_window().size.x, get_window().size.y]]
	var parts := [
		["everything", func(_on: bool) -> void: pass],
		["shadows", func(on: bool) -> void: battle.light.shadows = on and shadows],
		["small lights", func(on: bool) -> void: _few = not on],
		["marks on the floor", func(on: bool) -> void: battle.marks.off = not on],
		["bars, numbers, glows", func(on: bool) -> void: battle.over._face.visible = on],
		["dark edges", func(on: bool) -> void: battle.over._edges.visible = on],
		["fighters", func(on: bool) -> void: battle.fighters.visible = on],
		["fires and chests", func(on: bool) -> void: battle.props.visible = on],
		["the ground", func(on: bool) -> void: battle.place._grid.visible = on],
		["grass and stones", func(on: bool) -> void: if battle.scenery: battle.scenery.off = not on],
		["ground and ruins", func(on: bool) -> void: battle.place.visible = on],
		["smooth edges", func(on: bool) -> void: v.msaa_3d = smooth if on else Viewport.MSAA_DISABLED],
		["three quarters of the dots", func(on: bool) -> void: v.scaling_3d_scale = sharp if on else sharp / 2],
		["everything", func(_on: bool) -> void: pass],
		["the four effects as well", func(on: bool) -> void: _again = 0.0 if on else 0.01],
	]
	for part: Array in parts:
		part[1].call(false)
		var t := await _drawn()
		part[1].call(true)
		table.append(("with %s: %.1f ms" if part[0] in ["everything", "the four effects as well"] else "without %s: %.1f ms") % [part[0], t])
		label.text = "Speed test: %d of %d\n" % [table.size() - 1, parts.size()] + "\n".join(table)
	table.append("the program's own sums: %.1f ms" % _sums)
	label.text = "Speed test done (tap to go on)\n" + "\n".join(table)
	print("\n".join(table))
	if asked.has("cost"):
		return get_tree().quit()
	_testing = false
	_reading = true


# How long one picture takes now, in milliseconds.
func _drawn() -> float:
	var n := 5 if asked.has("cost") else 25
	for i in 3:
		await get_tree().process_frame
	var t := Time.get_ticks_usec()
	for i in n:
		await get_tree().process_frame
	return (Time.get_ticks_usec() - t) / 1000.0 / n


func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.pressed:
		_reading = false
		_times.clear()
		_sums = 0
		_last = Time.get_ticks_usec()
