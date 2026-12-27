## Graphics quality for every 3D view (js/town3dgfx.js): the levels, the watch on the pace that steps Auto down, and
## the battery saver. The settings call set_level() once the game starts and on each change, and show here(); until
## the first call nothing is held back (the trial scenes have buttons of their own).
## The views say when they draw (drawn()); what looks different by level is in the group "quality" and has a
## renew_quality().
class_name Quality
extends Node

## res: the most dots drawn for each point of the screen (a phone has 2 or 3). shadow: how many dots wide the shadow
## picture is at most (0: no shadows). fps: the most pictures a second (0: as many as the screen shows).
const LEVELS := {
	low = {n = "Low", res = 1.0, shadow = 0, fps = 30},
	medium = {n = "Medium", res = 1.5, shadow = 1024, fps = 0},
	high = {n = "High", res = 2.0, shadow = 2048, fps = 0},
}
const DOWN := ["high", "medium", "low"]
## Auto steps down when `frames` pictures take longer than `slow` ms each, the slowest left out and none counted for
## more than `long`. Not counted: `rest` pictures and `settle` ms after a view opens (what the graphics chip meets
## for the first time holds those up), the app was away or the level changed.
const PACE := {frames = 90, slow = 34.0, long = 250.0, rest = 20, settle = 3000}
## The town and the rooms, untouched for `after` ms, draw this many a second.
const IDLE := {after = 60000, fps = 20}

static var adapts := true  ## whether Auto watches the pace (a check on a slow machine turns it off)
static var _node: Quality
static var _set := ""  # auto, low, medium or high; "": not asked for yet
static var _steps := 0  # how often Auto has stepped down: never up again in a visit, so that it cannot flicker
var _view := ""  # what draws now
var _seen := ""  # what has said so since the last picture
var _last := 0.0  # ms
var _touched := 0.0
var _held := {}  # the fingers on the screen
var _rest: int = PACE.rest
var _until := 0.0
var _n := 0
var _sum := 0.0
var _worst := 0.0


static func set_level(level: String) -> void:
	_set = level if LEVELS.has(level) else "auto"
	if not _node:
		_node = Quality.new()
		_node.name = "Quality"
		_node.process_mode = Node.PROCESS_MODE_ALWAYS
		(Engine.get_main_loop() as SceneTree).root.add_child.call_deferred(_node)
	else:
		_node._apply()


## What Auto comes to on this device.
static func auto() -> String:
	var phone := OS.has_feature("mobile") or OS.has_feature("web_android") or OS.has_feature("web_ios")
	return DOWN[mini(2, (1 if phone else 0) + _steps)]


static func here() -> String:
	return LEVELS[auto()].n


## The level in use now ("": none was asked for).
static func level() -> String:
	return auto() if _set == "auto" else _set


## Whether the small things that are many should be fewer.
static func sparse() -> bool:
	return level() == "low"


## How wide a shadow picture is that has `most` dots at its finest (0: no shadows).
static func shadow(most: int) -> int:
	return mini(most, LEVELS[level()].shadow) if level() else mini(most, 1024)


## How many dots of the screen make one point, as a browser counts them.
static func dots_a_point() -> float:
	# (Android's own screen_get_scale() is rounded, and held down on small screens.)
	if OS.has_feature("android"):
		return maxf(1, DisplayServer.screen_get_dpi() / 160.0)
	return maxf(1, DisplayServer.screen_get_scale())


## A 3D view ("town", "battle" or "room") draws a picture now. (Not one that is only drawn behind a loading screen.)
static func drawn(view: String) -> void:
	if _node:
		_node._seen = view


func _ready() -> void:
	_touched = _now()
	_apply()


func _notification(what: int) -> void:
	if what in [NOTIFICATION_APPLICATION_RESUMED, NOTIFICATION_APPLICATION_FOCUS_IN, NOTIFICATION_APPLICATION_PAUSED]:
		rest()


func _input(event: InputEvent) -> void:
	_touched = _now()
	if event is InputEventScreenTouch:
		if event.pressed:
			_held[event.index] = true
		else:
			_held.erase(event.index)


static func _now() -> float:
	return Time.get_ticks_usec() / 1000.0


## Starts counting afresh.
func rest() -> void:
	_rest = PACE.rest
	_until = _now() + PACE.settle
	_n = 0
	_sum = 0
	_worst = 0


func _process(_dt: float) -> void:
	pace(_now(), _seen)
	_seen = ""


## One picture, at this time (ms), of this view ("": none).
func pace(now: float, view: String) -> void:
	if not _held.is_empty():
		_touched = now
	var fps: int = LEVELS[level()].fps if view else 0
	if view and view != "battle" and now - _touched > IDLE.after:
		fps = mini(fps, IDLE.fps) if fps else IDLE.fps
	if Engine.max_fps != fps:
		Engine.max_fps = fps
		rest()
	if view != _view:
		_view = view
		rest()
	var gap := now - _last
	_last = now
	if not adapts or _set != "auto" or auto() == "low" or not view or fps:
		return
	if _rest > 0 or now < _until:
		_rest -= 1
		return
	var ms := minf(gap, PACE.long)
	_n += 1
	_sum += ms
	_worst = maxf(_worst, ms)
	# (As soon as the pictures so far have used up the time of all of them, the answer is known.)
	if _sum - _worst > PACE.slow * (PACE.frames - 1):
		_steps += 1
		_apply()
	elif _n >= PACE.frames:
		_n = 0
		_sum = 0
		_worst = 0


func _apply() -> void:
	rest()
	if is_inside_tree():
		get_tree().root.scaling_3d_scale = clampf(LEVELS[level()].res / dots_a_point(), 0.25, 1)
		get_tree().call_group("quality", "renew_quality")
