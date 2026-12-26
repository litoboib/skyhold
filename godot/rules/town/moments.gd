extends RefCounted
## Three small moments of the story (js/thirty.js, js/bowl.js, js/doorstop.js). A town that begins
## with the opening is owed each once; they give and take nothing.
##   the page with thirty names   the Guild Master shows it the first time someone talks to them
##   the bowl nobody eats         the innkeeper, on an evening after the first death
##   the doorstop                 Orrin the baker, on a morning after the bells

const J = preload("js.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const Weather = preload("weather.gd")
const Words = preload("res://rules/core/text.gd")


static func _lines(key: String, parts := {}) -> Array:
	return [1, 2, 3].map(func(i): return Words.t(key + J.num(i), parts))


## The town is owed all three. (The bowl's mark is how many graves there were then.)
static func owe() -> void:
	St.S.thirty = true
	St.S.bowl = float(St.S.get("fallen", []).size())
	St.S.loaf = true


static func _heard(key: String) -> void:
	if St.S.has(key):
		St.S.erase(key)
		St.save()


## What the Guild Master says to champion `name`; [] once it was heard.
static func thirty_lines(name: String) -> Array:
	return _lines("open.thirty.", {"name": name}) if St.S.has("thirty") else []


static func thirty_told() -> void:
	_heard("thirty")


## Whom the bowl is set for, by name; "" while nobody has died, and where it is not owed.
static func bowl_for() -> String:
	var fallen: Array = St.S.get("fallen", [])
	if not St.S.has("bowl") or St.S.bowl >= fallen.size():
		return ""
	return fallen[St.S.bowl].n


## What the innkeeper says to champion `name`, in the evening; [] by day, while nobody has died, and
## once it was heard.
static func bowl_lines(name: String) -> Array:
	var fallen := bowl_for()
	if not fallen or not Weather.wx_now().phase in ["dusk", "night"]:
		return []
	return _lines("lodge.bowl.", {"name": name, "fallen": fallen})


static func bowl_told() -> void:
	_heard("bowl")


## What Orrin says, on a morning (5 until noon) once the opening is over; [] at other hours and once it
## was heard.
static func doorstop_lines() -> Array:
	var h := Clock.hour_of(Clock.world_now())
	if not St.S.has("loaf") or St.S.has("opening") or h < 5 or h >= 12:
		return []
	return _lines("sq.loaf.")


static func doorstop_told() -> void:
	_heard("loaf")
