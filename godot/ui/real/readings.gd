# What the first phone tells of itself, a line of text each (godot/PHONE_TEST.md): how fast the pictures come, how
# long a save takes and whether it is truly on the phone, and how far its clock is from UTC in winter and in summer.
# Only in a debug build on a phone; a computer reads the lines with "adb logcat -s godot". Changes nothing.
extends Node

const Device := preload("res://rules/town/device.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const EVERY := 10.0  # seconds from one line about speed to the next
const SLOW := 50.0  # ms: a picture that took longer is seen as a stutter

var g: Node
var told := []  # the lines, as they were told
var _last := 0  # when the last picture came, in microseconds (0: none to count from)
var _longest := 0.0
var _slow := 0
var _count := 0
var _gone := 0.0  # ms
var _began := 0


static func wanted() -> bool:
	return OS.is_debug_build() and OS.has_feature("mobile")


func _init(of: Node) -> void:
	g = of
	name = "Readings"
	process_mode = Node.PROCESS_MODE_ALWAYS


func _ready() -> void:
	Hooks.on("save:prepare", _save_begins)
	Hooks.on("save:done", _saved)
	tell("phone: %s, %s %s, screen %s" % [OS.get_model_name(), OS.get_name(), OS.get_version(), get_window().size])
	zones()


func _exit_tree() -> void:
	Hooks.off("save:prepare", _save_begins)
	Hooks.off("save:done", _saved)


func tell(line: String) -> void:
	told.append(line)
	if told.size() > 200:
		told.pop_front()
	print("SKYHOLD ", line)


## The phone's own hour against UTC on a day in January and one in July, as the town reckons it, and what the phone
## itself answered (null: it could not say, and the town uses today's).
func zones() -> void:
	var here := Time.get_time_zone_from_system()
	var year: int = Time.get_date_dict_from_system().year
	for month in [1, 7]:
		var at := Time.get_unix_time_from_datetime_dict({year = year, month = month, day = 15, hour = 12}) * 1000.0
		var said: Variant = Device.ask_zone.call(at)
		tell("clock on 15.%d.%d: %+d minutes from UTC (the phone said %s; today %+d, %s)" % [month, year, Device.zone(at) / 60000, "nothing" if said == null else "%+d" % (said / 60000), here.bias, here.name])


func _notification(what: int) -> void:
	# (Time put away is no slow picture.)
	if what in [NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_RESUMED, NOTIFICATION_APPLICATION_FOCUS_IN]:
		_last = 0


func _process(_dt: float) -> void:
	var now := Time.get_ticks_usec()
	if _last:
		var took := (now - _last) / 1000.0
		_count += 1
		_gone += took
		_longest = maxf(_longest, took)
		_slow += int(took > SLOW)
	_last = now
	if _gone >= EVERY * 1000:
		speed()


func speed() -> void:
	if not _count:
		return
	var where: String = g.stage.shown[0]
	var fight: Variant = g.F.R
	if where == "battle" and fight:
		where += " (%s, %d monsters awake)" % ["Mist" if fight.mist else str(fight.mode), fight.gobs.filter(func(o: RefCounted) -> bool: return o.aggro and not o.dead).size()]
	tell("speed: %.1f pictures a second, the longest %.0f ms, %d over %.0f ms; on %s" % [_count * 1000 / _gone, _longest, _slow, SLOW, where])
	_count = 0
	_gone = 0.0
	_longest = 0.0
	_slow = 0


func _save_begins() -> void:
	_began = Time.get_ticks_usec()


func _saved() -> void:
	tell("save: %.1f ms, on the disk itself: %s" % [(Time.get_ticks_usec() - _began) / 1000.0, Device.sure])
