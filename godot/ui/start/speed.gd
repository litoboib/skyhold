# A trial build's speed test (start.gd): asked for in the settings, begun by a button in the town's streets, or in a battle in
# the goblin town or on the road to it. All stands still while each part of the picture is left out in turn, and a table tells what that saves on this very
# phone: the parts and their names are those of the 3D trial (scenes/trial/fight.gd).
extends CanvasLayer

const STANDS := ["the ground", "ground and ruins", "trees, walls and wheels", "fires and chests", "dark edges"]  # not asked of a fight that goes on

var rounds := 2  # the whole list so often: a phone grows warm, and is not as fast at the end as at the beginning
var settle := 4  # pictures that do not count after a change
var count := 12  # pictures measured for each part, in each round

# A phone shows no more pictures than its screen has (60, 90 or 120 a second), and one that keeps up would tell the same
# time for every part: so each is drawn this many times over before it is shown.
var times := 8
var pictures := 600  # of a fight that goes on
var play: Node  # the game (ui/real/game.gd)
var asked := false  # the settings' button was tapped: the town, or the next battle, offers it
var running := false
var table: Array[String] = []
var opened := ""  ## how long the game took to open, as the start page (start.gd) measured it
var _begin := Button.new()
var _sheet := ColorRect.new()
var _text := Label.new()
var _back := Button.new()


func _init(game: Node) -> void:
	play = game
	layer = 110
	_begin.text = "Start speed test"
	_begin.custom_minimum_size = Vector2(150, 48)
	_begin.visible = false
	add_child(_begin)
	# (Over the whole screen, so that no tap reaches the battle.)
	_sheet.color = Color(0, 0, 0, 0)
	_sheet.set_anchors_preset(Control.PRESET_FULL_RECT)
	_sheet.visible = false
	add_child(_sheet)
	_text.position = Vector2(48, 8)
	_text.add_theme_font_size_override("font_size", 13)
	_text.add_theme_constant_override("line_spacing", 0)
	_sheet.add_child(_text)
	_back.text = "Back to the game"
	_back.custom_minimum_size = Vector2(160, 56)
	_back.pressed.connect(_close)
	_sheet.add_child(_back)


func _ready() -> void:
	_begin.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM, Control.PRESET_MODE_MINSIZE, 8)
	_back.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT, Control.PRESET_MODE_MINSIZE, 24)


func _process(_dt: float) -> void:
	_begin.visible = asked and not running and (_here() or _streets())


# The battle's own touches (ui/hands/) would take the finger before the button had it: heard first, here.
func _input(e: InputEvent) -> void:
	var down := e is InputEventScreenTouch or e is InputEventMouseButton
	if not down or not e.pressed:
		return
	var at: Vector2 = e.position
	if _begin.visible and _begin.get_global_rect().has_point(at):
		get_viewport().set_input_as_handled()
		run()
	elif _back.is_visible_in_tree() and _back.get_global_rect().has_point(at):
		get_viewport().set_input_as_handled()
		_back.pressed.emit()


# In a battle in the goblin town, or on the way to it, that is not over, with nothing lying over it.
func _here() -> bool:
	return play.fights.on() and play.fights.view != null and not play.F.R.mist and play.F.R.mode in ["raid", "road"] and not play.F.R.over and play.stage.over == null


# In the town's streets, with nothing lying over them.
func _streets() -> bool:
	return play.streets != null and play.streets.visible and play.stage.shown[0] == "street" and play.stage.over == null


## moving: the fight goes on meanwhile (bigfight.gd), and what a picture takes is told as the player has it too.
func run(moving := false) -> void:
	var streets := _streets()
	if running or not (streets or _here()):
		return
	running = true
	asked = false
	var R: RefCounted = null if streets else play.F.R
	var view: Node = play.streets.town if streets else play.fights.view
	var speed: float = 1.0 if streets else R.speed
	if streets:
		# (All of the game waits, as under the errors' page: what is measured is the drawing.)
		play.let_all_go()
		play.process_mode = Node.PROCESS_MODE_DISABLED
	elif not moving:
		R.speed = 0.0
	var hands: Node = play.stage.page.get("hands")
	if hands:
		hands.set_active(false)
	# (It holds Low to 30 pictures a second, and steps Auto down.)
	var watch: Node = Quality._node
	if watch:
		watch.set_process(false)
	var most := Engine.max_fps
	Engine.max_fps = 0
	var v := get_viewport()
	var sync := DisplayServer.window_get_vsync_mode()
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	_text.text = "Speed test ..."
	_sheet.visible = true
	_back.visible = false
	var shown := await _drawn(1)
	var smooth := v.msaa_3d
	var sharp := v.scaling_3d_scale
	var parts := _town(view) if streets else _battle(view)
	var real: Array[float] = []
	if moving:
		real = await _as_it_is()
	parts.append_array([
		["buttons and portraits", func(on: bool) -> void: play.stage.visible = on],
		["smooth edges", func(on: bool) -> void: v.msaa_3d = smooth if on else Viewport.MSAA_DISABLED],
		["three quarters of the dots", func(on: bool) -> void: v.scaling_3d_scale = sharp if on else sharp / 2],
	])
	# (Everything is measured before each part and after it: a phone changes its own pace as it goes, and grows warm.)
	var took: Array[float] = []
	took.resize(parts.size())
	took.fill(0.0)
	var all: Array[float] = []
	if moving:
		parts = parts.filter(func(p: Array) -> bool: return not p[0] in STANDS)
		for i in parts.size():
			_text.text = "Speed test: %d of %d" % [i + 1, parts.size()]
			took[i] = await _in_turn(parts[i][1], all, view)
	for n in 0 if moving else rounds:
		all.append(await _drawn(times))
		for i in parts.size():
			_text.text = "Speed test: round %d of %d, %d of %d" % [n + 1, rounds, i + 1, parts.size()]
			parts[i][1].call(false)
			var without := await _drawn(times)
			if not is_instance_valid(view):
				break
			parts[i][1].call(true)
			all.append(await _drawn(times))
			took[i] += (without - (all[-1] + all[-2]) / 2) / rounds
	DisplayServer.window_set_vsync_mode(sync)
	Engine.max_fps = most
	if watch:
		watch.rest()
		watch.set_process(true)
	if hands and is_instance_valid(hands):
		hands.set_active(true)
	table = [
		"SPEED TEST, trial %s, %s" % [ProjectSettings.get_setting("application/config/version", "?"), OS.get_model_name()],
		"%s, %d x %d dots, 3D at %.3f, %d pictures a second" % [Quality.level(), get_window().size.x, get_window().size.y, sharp, roundi(1000 / shown)],
		"everything: %.2f ms to draw (between %.2f and %.2f)" % [all.reduce(func(a: float, b: float) -> float: return a + b) / all.size(), all.min(), all.max()],
	]
	if opened:
		table[0] += ", opened in " + opened
	if moving:
		table[1] = "BIG FIGHT, %d goblins: " % R.gobs.size() + table[1]
		table.append("as it is played: %.0f pictures a second; 1 in 20 took over %.1f ms, the slowest %.1f" % [1000 * real.size() / real.reduce(func(a: float, b: float) -> float: return a + b), real[int(real.size() * 0.95)], real[-1]])
	for i in parts.size():
		table.append("without %s: %+.2f ms" % [parts[i][0], took[i]])
	print("\n".join(table))
	_text.text = "\n".join(table) + "\nPlease take a screenshot of this page."
	_sheet.color = Color(0.05, 0.05, 0.06, 0.88)
	_back.visible = true
	await _back.pressed
	if streets:
		play.process_mode = Node.PROCESS_MODE_INHERIT
	elif play.F.R == R:
		R.speed = speed
	running = false


# The parts of a battle's picture: [name, puts it in or leaves it out].
func _battle(battle: BattleView) -> Array:
	var shadows := battle.light.shadows
	var parts := [
		["the skills' effects", func(on: bool) -> void: battle.effects.visible = on],
		["grass and stones", func(on: bool) -> void: if battle.scenery: battle.scenery.off = not on],
		["trees, walls and wheels", func(on: bool) -> void: if battle.scenery: battle.scenery.things_off = not on],
		["the ground", func(on: bool) -> void: battle.place._grid.visible = on],
		["ground and ruins", func(on: bool) -> void: battle.place.visible = on],
		["shadows", func(on: bool) -> void: battle.light.shadows = on and shadows],
		["fighters", func(on: bool) -> void: battle.fighters.visible = on],
		["fires and chests", func(on: bool) -> void: battle.props.visible = on],
		["marks on the floor", func(on: bool) -> void: battle.marks.off = not on],
		["bars, numbers, glows", func(on: bool) -> void: battle.over._face.visible = on],
		["dark edges", func(on: bool) -> void: battle.over._edges.visible = on],
	]
	var thick := _thick(battle)
	if thick:
		parts.insert(2, ["trees, hedges and fences", func(on: bool) -> void: for one in thick: one.visible = on])
	return parts


# The same for the town.
func _town(town: Town) -> Array:
	# (Only what is seen now: a crowd with nobody in it stays away.)
	var show_all := func(list: Array, on: bool) -> void: for one: Node3D in list: one.visible = on
	var seen := func(o: Node) -> bool: return o.visible
	var still := town.get_children().filter(func(o: Node) -> bool: return o is MeshInstance3D and o.visible)
	var crowds := town._crowds.values().filter(seen)
	var made := [town.lots, town.works].filter(seen)
	var people := [town.folk, town.residents, town.trades, town.animals].filter(seen)
	var shadows := town.light.shadows
	return [
		["houses, stalls and trees", func(on: bool) -> void: show_all.call(crowds, on)],
		["ground, walls and stairs", func(on: bool) -> void: show_all.call(still, on)],
		["people and animals", func(on: bool) -> void: show_all.call(people, on)],
		["grass", func(on: bool) -> void: town.grass.visible = on],
		["lots and works", func(on: bool) -> void: show_all.call(made, on)],
		["glow, smoke and leaves", func(on: bool) -> void: town.air.visible = on],
		["shadows", func(on: bool) -> void:
			town.light.shadows = on and shadows
			if on:  # (the town stands still, and does not say by itself where they lie)
				town.light.sun(town.look, Town.SUN)],
	]


# What stands on the closed ground of the goblin road, crowd by crowd (scenes/battle/goblin_props.gd).
static func _thick(battle: Node) -> Array[MultiMeshInstance3D]:
	var out: Array[MultiMeshInstance3D] = []
	if not battle.goblins:
		return out
	var crowds: Array = battle.goblins._groups.filter(func(o: RefCounted) -> bool: return not o.regions.is_empty())
	for one: MultiMeshInstance3D in battle.goblins.find_children("*", "MultiMeshInstance3D", true, false):
		if crowds.any(func(o: RefCounted) -> bool: return one.multimesh in [o.body, o.shade]):
			out.append(one)
	return out


func _close() -> void:
	_sheet.color = Color(0, 0, 0, 0)
	_sheet.visible = false


# What a part of a fight that goes on costs: in every other picture it is left out, so that both see the same fight. all: what
# the pictures with everything took goes in there.
func _in_turn(part: Callable, all: Array[float], view: Node) -> float:
	var took := [0.0, 0.0]
	for n in count * 2:
		var on := n % 2 == 0
		if not is_instance_valid(view):
			return 0.0
		part.call(on)
		for i in 3:  # (the change itself does not count, nor what the phone still has in hand of the last ones)
			RenderingServer.force_draw(false)
		var t := Time.get_ticks_usec()
		for i in times:
			RenderingServer.force_draw(false)
		var one := (Time.get_ticks_usec() - t) / 1000.0 / times
		took[int(on)] += one / count
		if on:
			all.append(one)
		await get_tree().process_frame
	part.call(true)
	return took[0] - took[1]


# How long each picture takes as the player has it, in milliseconds: the shortest first.
func _as_it_is() -> Array[float]:
	var out: Array[float] = []
	for i in settle:
		await get_tree().process_frame
	var t := Time.get_ticks_usec()
	for i in pictures:
		await get_tree().process_frame
		var now := Time.get_ticks_usec()
		out.append((now - t) / 1000.0)
		t = now
	out.sort()
	return out


# How long one picture takes now, in milliseconds, each drawn `over` times.
func _drawn(over: int) -> float:
	for i in settle:
		await _picture(over)
	var t := Time.get_ticks_usec()
	for i in count:
		await _picture(over)
	return (Time.get_ticks_usec() - t) / 1000.0 / count / over


func _picture(over: int) -> void:
	for i in over - 1:
		RenderingServer.force_draw(false)
	await get_tree().process_frame
