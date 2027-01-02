# A trial build's first page (tools/godot-check/ui/run.js phone makes it the first; the game's own is
# scenes/main.tscn). Plain words before anything of the game is read: which build, which phone, what its graphics can
# do, each step as it is reached, and any error, so that one photo tells where a phone stops. The steps are also
# written down: if the game closed by itself, the next start says how far it came, and waits.
extends CanvasLayer

const Prefs := preload("res://ui/real/prefs.gd")
const Screen := preload("res://ui/screen.gd")
const Speed := preload("res://ui/start/speed.gd")
const TestRoom := preload("res://ui/start/testroom.gd")
const BigFight := preload("res://ui/start/bigfight.gd")
const Rise := preload("res://ui/start/rise.gd")
const MAIN := "res://scenes/main.tscn"
const NOTE := "user://start.json"
const ERRORS := "user://errors.txt"  # those of this visit, for the next: closing the game must not lose them
const LOG := "user://logs/godot.log"
const SHADERS := "user://shader_cache"  # what Godot makes ready for the phone's graphics once, and keeps for the next start
const PICTURES := 8  # drawn with the game there, before this page goes
const MOST := 12  # different errors told in full
# What a phone's graphics can do, by the numbers OpenGL gives them.
const LIMITS := {
	"uniform vectors, fragment": 0x8DFD,
	"uniform vectors, vertex": 0x8DFB,
	"uniform block bytes": 0x8A30,
	"uniform blocks, fragment": 0x8A2D,
	"textures, fragment": 0x8872,
	"texture size": 0x0D33,
}


# Hears every error, from any thread.
class Ear:
	extends Logger
	var lock := Mutex.new()
	var heard: Array[String] = []
	var place := ""  # where the player is
	var first := {}  # by error: where the first of its kind came

	func _log_error(_function: String, file: String, line: int, code: String, why: String, _editor: bool, type: int, _traces: Array[ScriptBacktrace]) -> void:
		if type == ERROR_TYPE_WARNING:
			return
		lock.lock()
		var what := "%s (%s:%d)" % [(why if why else code).strip_edges().left(300), file.get_file(), line]
		heard.append(what)
		if not first.has(what):
			first[what] = place
		lock.unlock()

	func all() -> Array[String]:
		lock.lock()
		var out := heard.duplicate()
		lock.unlock()
		return out


static var ear: Ear = null

static var took := ""  # how long this start took, for the settings page and the speed test

var steps: Array[String] = []
var _laps := []  # each step's seconds
var _since := 0  # when the step that runs now began, in ms
var _longest := 0.0  # the longest any picture took so far, in seconds, and during which step
var _longest_in := 0
var _last_drawn := 0
var _had := _kept(SHADERS)  # as this start began: 0 each time would mean that the phone keeps none
var _waited := 0  # so long, in ms, the page of a game that closed by itself waited for a tap: no part of the start
var game: Node  # the game's own, once it is there
var facts := ""
var _page := ColorRect.new()
var _text := Label.new()
var _go := Button.new()
var _chip := Button.new()  # over the game: how many errors there were; opens this page again
var _seen := 0  # errors already shown
var _where := ""
var _went := false
var _read := false  # that page was opened by the counter
var _old := ""  # the last visit's errors


func _ready() -> void:
	layer = 120
	if not ear:
		ear = Ear.new()
		ear.heard = _before()
		OS.add_logger(ear)
	_page.color = Color(0.05, 0.05, 0.06)
	_page.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_page)
	var scroll := ScrollContainer.new()
	scroll.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT, Control.PRESET_MODE_MINSIZE, 14)
	scroll.offset_left = 48  # (clear of a phone's round corners and camera)
	scroll.offset_right = -190
	_page.add_child(scroll)
	_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_text.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_text.add_theme_font_size_override("font_size", 13)
	scroll.add_child(_text)
	_page.add_child(_go)
	_go.set_anchors_and_offsets_preset(Control.PRESET_CENTER_RIGHT)
	_go.custom_minimum_size = Vector2(130, 56)
	_go.position -= Vector2(170, 28)
	_go.visible = false
	add_child(_chip)
	_chip.custom_minimum_size = Vector2(88, 40)
	_chip.add_theme_font_size_override("font_size", 13)
	_chip.visible = false
	_chip.pressed.connect(func() -> void: _open("Back to the game"))
	Prefs.trial = _drawn
	if FileAccess.file_exists(ERRORS):
		_old = FileAccess.get_file_as_string(ERRORS)
		DirAccess.remove_absolute(ERRORS)
	facts = _facts()
	facts += "Limits: " + _limits()
	var last := _last()
	if last:
		steps = ["LAST TIME the game closed by itself at: " + last, "Please take a photo of this page, then tap Try again."]
		_open("Try again")
		_waited = Time.get_ticks_msec()
		await _go.pressed
		_waited = Time.get_ticks_msec() - _waited
		_since = _waited
		steps = []
	await _begin()


# How sharp the phone draws, for the settings page.
static func _drawn() -> String:
	var w: Window = (Engine.get_main_loop() as SceneTree).root
	return "Opened in %s. " % took + "Drawn: %s, screen %d x %d, density %d, scale %.3f (Godot %.3f), 3D at %.3f, %d pictures a second" % [
		Quality.level(), w.size.x, w.size.y, DisplayServer.screen_get_dpi(), Quality.dots_a_point(), DisplayServer.screen_get_scale(), w.scaling_3d_scale, Engine.get_frames_per_second()
	]


func _facts() -> String:
	var out := "SKYHOLD TRIAL %s\n" % ProjectSettings.get_setting("application/config/version", "(no number)")
	out += "%s, %s %s, screen %s\n" % [OS.get_model_name(), OS.get_name(), OS.get_version(), get_window().size]
	out += "Graphics: %s, %s, %s\n" % [RenderingServer.get_video_adapter_name(), RenderingServer.get_video_adapter_vendor(), RenderingServer.get_video_adapter_api_version()]
	return out


# Godot does not tell these: Android itself is asked. (Its game runs on the thread that draws.)
func _limits() -> String:
	if not OS.has_feature("android"):
		return "only told on a phone"
	var gl: JavaClass = JavaClassWrapper.wrap("android.opengl.GLES20")  # (GLES30 does not list what it has from this one)
	var buffer: JavaClass = JavaClassWrapper.wrap("java.nio.IntBuffer")
	if not gl or not buffer:
		return "the phone would not say"
	var out := PackedStringArray()
	for what: String in LIMITS:
		var into: Variant = buffer.allocate(1)
		if into == null:
			return "the phone would not say"
		gl.glGetIntegerv(LIMITS[what], into)
		out.append("%s %s" % [what, into.get(0)])
	return ", ".join(out)


# Errors from before this page could listen (the graphics starting up): out of Godot's own log of this start.
func _before() -> Array[String]:
	var out: Array[String] = []
	var inside := false
	for line in FileAccess.get_file_as_string(LOG).split("\n") if FileAccess.file_exists(LOG) else PackedStringArray():
		var at := line.strip_edges()
		if at.begins_with("ERROR:") or at.begins_with("SCRIPT ERROR:"):
			out.append(at)
			inside = true
		elif at.begins_with("at:"):
			inside = false
		elif inside and at:
			out[-1] += " " + at
	return out


# The step an earlier start stopped at; "" if it did not close by itself.
func _last() -> String:
	if not FileAccess.file_exists(NOTE):
		return ""
	var note: Variant = JSON.parse_string(FileAccess.get_file_as_string(NOTE))
	return str(note.at) if note is Dictionary and note.get("at") else ""


func _write(at: String) -> void:
	var file := FileAccess.open(NOTE, FileAccess.WRITE)
	if file:
		file.store_string(JSON.stringify({at = at}))
		file.close()


# Tells the step that begins now, and lets the page be drawn before it does.
func _step(what: String) -> void:
	_done()
	steps.append("%d. %s ..." % [steps.size() + 1, what])
	print("SKYHOLD start: ", steps[-1])
	_write(what)
	_show()
	# (These pictures count too: the first of the town takes a phone long.)
	_since = Time.get_ticks_msec()
	for i in 3:
		await get_tree().process_frame


# The step that runs now is over: how long it took is told with it. (The first is the phone's and Godot's own start.)
func _done() -> void:
	var now := Time.get_ticks_msec()
	var s := (now - _since) / 1000.0
	if steps:
		steps[-1] += " done, %.1f s" % s
	_laps.append(s)
	# (How many shaders of the battles were still to be made ready as the game opened: -1 before the town knows.)
	var left := -1 if Beforehand._left == [null] else Beforehand._left.size()
	took = "%.1f s (%s; longest stop %.1f, in part %d; shaders kept %d, now %d, %d left to make)" % [
		(now - _waited) / 1000.0, " + ".join(_laps.map(func(x: float) -> String: return "%.1f" % x)), _longest, _longest_in,
		_had, _kept(SHADERS), left
	]


# How many files lie in a folder and the folders in it.
static func _kept(folder: String) -> int:
	if not DirAccess.dir_exists_absolute(folder):
		return 0
	var n := DirAccess.get_files_at(folder).size()
	for inner in DirAccess.get_directories_at(folder):
		n += _kept(folder.path_join(inner))
	return n


func _begin() -> void:
	_go.visible = false
	await _step("Reading the game")
	var scene := load(MAIN) as PackedScene
	if not scene:
		return _stuck("the game could not be read")
	await _step("Starting the game")
	game = scene.instantiate()
	add_sibling(game)
	var play: Node = game.get_child(0) if game.get_child_count() else null
	if not play or not "streets" in play:
		return _stuck("the game did not start")
	await _step("Building the town")
	while not play.has_node("Streets"):
		await get_tree().process_frame
	await _step("Drawing the town for the first time")
	while not play.streets:
		await get_tree().process_frame
	await _step("Drawing the first pictures")
	for i in PICTURES:
		await get_tree().process_frame
	_done()
	print("SKYHOLD start: opened in ", took)
	_went = true
	_note_place()
	var speed := Speed.new(play)
	speed.opened = took
	add_sibling(speed)
	# (What stands last hears a finger first: the game would take it.)
	get_parent().move_child(speed, -1)
	get_parent().move_child(self, -1)
	var room := TestRoom.new(play)
	add_sibling(room)
	get_parent().move_child(room, -1)
	var big := BigFight.new(play, speed)
	add_sibling(big)
	get_parent().move_child(big, -1)
	var rise := Rise.new(play)
	add_sibling(rise)
	get_parent().move_child(rise, -1)
	var heath := Rise.new(play, "emberwick", "Emberwick Heath")
	add_sibling(heath)
	get_parent().move_child(heath, -1)
	get_parent().move_child(speed, -1)
	get_parent().move_child(self, -1)
	Prefs.trial_room = ["Test room: try your tank's skills on a dummy", room.enter]
	Prefs.trial_rise = ["Greywatch Rise: walk a new area on trial with your party (nothing is kept or lost)", rise.enter]
	Prefs.trial_heath = ["Emberwick Heath: walk a second area on trial, a burnt heath with powder goblins (nothing is kept or lost)", heath.enter]
	Prefs.trial_big = ["Big fight test: a whole band and every skill at once, about a minute", big.test]
	Prefs.trial_go = ["Speed test: tap here, then start it in town or in a fight", func() -> void: speed.asked = true]
	if ear.all():
		_open("Play")
		await _go.pressed
	_close()


func _stuck(why: String) -> void:
	steps.append("STOPPED: " + why)
	_show()


func _show() -> void:
	var errors := ear.all()
	_seen = errors.size()
	var out := facts + "\n\n" + "\n".join(steps)
	if errors:
		var told := "%d\n%s" % [errors.size(), "\n".join(_told(errors))]
		out += "\n\nERRORS: " + told
		var file := FileAccess.open(ERRORS, FileAccess.WRITE)
		if file:
			file.store_string(told)
			file.close()
	if _old:
		out += "\n\nERRORS THE LAST TIME: " + _old
	_text.text = out


func _open(word: String) -> void:
	_show()
	_go.text = word
	_go.visible = true
	_page.visible = true
	_chip.visible = false
	# (The game waits meanwhile, and leaves this page its touches.)
	if _went:
		game.get_child(0).let_all_go()
		game.process_mode = Node.PROCESS_MODE_DISABLED
	if _went and not _go.pressed.is_connected(_close):
		_go.pressed.connect(_close)


func _close() -> void:
	game.process_mode = Node.PROCESS_MODE_INHERIT
	_page.visible = false
	_chip.text = "Errors: %d" % _seen if _seen else "Errors last time"
	_tell()


# Those of the last time are told in the town, until the page with them was opened; this time's always.
func _tell() -> void:
	_chip.visible = not _page.visible and (_seen > 0 or (_old != "" and not _read and not game.get_child(0).fights.on()))


# The game's own touches (ui/touch/fingers.gd) would take the finger before the counter had it: heard first, here.
func _input(e: InputEvent) -> void:
	if e is InputEventScreenTouch and e.pressed and _chip.visible and _chip.get_global_rect().has_point(e.position):
		get_viewport().set_input_as_handled()
		_read = true
		_open("Back to the game")


# Each error once, and how often it came.
static func _told(errors: Array[String]) -> PackedStringArray:
	var times := {}
	for e in errors:
		times[e] = times.get(e, 0) + 1
	var out := PackedStringArray()
	for e: String in times.keys().slice(0, MOST):
		var where: String = ear.first.get(e, "") if ear else ""
		out.append(("" if times[e] == 1 else "%d times: " % times[e]) + e + (" [%s]" % where if where else ""))
	return out


# Where the player is, written down when it changes.
func _note_place() -> void:
	var play: Node = game.get_child(0)
	var where := "Playing: %s, %s" % [play.Ui.view, play.Ui.tab]
	if play.fights.on():
		where = "Playing: a battle"
	elif play.rooms.on():
		where = "Playing: a room"
	if where != _where:
		_where = where
		ear.place = where.trim_prefix("Playing: ")
		_write(where)


func _process(_dt: float) -> void:
	if not _went:
		var now := Time.get_ticks_msec()
		var stop := (now - _last_drawn) / 1000.0
		if _last_drawn and stop > _longest and not _go.visible:
			_longest = stop
			_longest_in = _laps.size() + 1
		_last_drawn = now
		if ear and ear.all().size() != _seen:
			_show()
		return
	_note_place()
	# (Where nothing else is: in the corner of a battle, left of its Rest button; in the Mist and elsewhere over the bar at the bottom, beside the tabs.)
	var e := Screen.edges(get_window())
	var fights: Node = game.get_child(0).fights
	var low := 4 if fights.on() and not fights.F.R.mist else 54
	_chip.size = _chip.get_combined_minimum_size()
	_chip.position = Vector2(e[0] + (4 if low == 4 else 92), _page.size.y - e[3] - low - _chip.size.y)
	if not _page.visible and ear.all().size() != _seen:
		_show()
		_close()
	_tell()


# Put away or shut by the player: that is no fault, and the next start says nothing of it.
func _notification(what: int) -> void:
	if what in [NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_WM_CLOSE_REQUEST, NOTIFICATION_EXIT_TREE]:
		_write("")
	elif what == NOTIFICATION_APPLICATION_RESUMED:
		_write(_where if _went else (steps[-1] if steps else ""))
