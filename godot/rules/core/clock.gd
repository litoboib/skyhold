## The world clock (js/clock.js): world time runs only while the game does, 24 times as fast as real time.
## Rules read the time here, never from Godot's own. In ms since 1970, on the game's calendar.
extends RefCounted

const State := preload("res://rules/core/state.gd")
const SPEED := 24.0
const GAP := 35000.0  # the most real time (ms) one reading counts
static var _last := 0.0
static var _holds: Array[Callable] = []
static var real := func() -> float: return floorf(Time.get_unix_time_from_system() * 1000.0)  # (a check may set its own)


## The world stands still while fn says so.
static func clock_held(fn: Callable) -> void:
	_holds.append(fn)


static func world_now() -> float:
	var now: float = real.call()
	if not State.S.get("wt"):
		State.S.wt = now
	elif _last and not _holds.any(func(held: Callable) -> bool: return held.call()):
		State.S.wt += minf(maxf(0, now - _last), GAP) * SPEED
	_last = now
	return State.S.wt


## The game was put away: the world stands still until it is read again.
static func clock_pause() -> void:
	world_now()
	_last = 0.0


static func set_world(at: float) -> void:
	State.S.wt = at
	_last = real.call()


## World time that lasts this many ms of real play.
static func play_ms(ms: float) -> float:
	return ms * SPEED


static func play_min_left(until: float) -> float:
	return ceilf(maxf(0, until - world_now()) / SPEED / 60000.0)
