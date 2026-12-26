## Signals from the rules to whatever shows them (js/hooks.js, which lists them all). A rule never calls a screen, a
## sound or a scene: it calls emit() with a name, and scenes listen with on(). With nobody listening nothing happens.
##   Hooks.on("raid:open", _on_battle)           Hooks.emit("sound", "win")
## A scene that goes away must call off() for what it listened to.
extends RefCounted

const SHOW := ["sound", "fx", "raid:hud", "raid:open", "raid:close"]  # (a trip nobody watches sends none of these)
static var _listeners := {}
static var _quiet := false


static func on(name: String, fn: Callable) -> void:
	if not _listeners.has(name):
		_listeners[name] = []
	_listeners[name].append(fn)


static func off(name: String, fn: Callable) -> void:
	if _listeners.has(name):
		_listeners[name].erase(fn)


## Runs fn with a battle's looks and sounds held back.
static func hush(fn: Callable) -> void:
	var was := _quiet
	_quiet = true
	fn.call()
	_quiet = was


static func emit(name: String, ...args: Array) -> void:
	if not _listeners.has(name) or (_quiet and SHOW.has(name)):
		return
	for fn: Callable in _listeners[name].duplicate():
		if fn.is_valid():
			fn.callv(args)
