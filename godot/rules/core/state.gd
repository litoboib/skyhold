## What the whole game shares while it runs (js/core.js, js/settings.js, js/platform.js).
extends RefCounted

const Hooks := preload("res://rules/core/hooks.gd")

## The save: everything the player has. A Dictionary with exactly the names of types/save.d.ts, champions and items
## in it too. A field that may be missing there may be missing here: S.get("walker", "").
static var S := fresh()
## What is going on and is not saved: busy while a battle runs; hold: the fight waits until a death is written down;
## closed: this window plays no longer.
static var RUN := {busy = false, hold = false, closed = false}
## The player's settings. lead: "self" when the led champion casts by themselves too; bspeed; taught: lessons given.
static var SET := {master = 80.0, music = 60.0, sfx = 80.0, muted = false}
## For the checks only: skyAuto, a battle that nobody steers. Players never set one.
static var flags := {}
const SAVE_V := 11


static func fresh() -> Dictionary:
	var plots := []
	plots.resize(8)
	return {
		res = {wood = 0.0, stone = 0.0, food = 40.0, herbs = 0.0, ore = 0.0, potion = 0.0},
		champs = [], b = {forge = 0.0, barracks = 0.0, workshop = 0.0}, gear = 0.0, unlocked = 1.0, clearedAt = 0.0,
		pop = 10.0, report = "", used = [], bench = [], stash = [], skins = [], plots = plots, climbV = 1.0, v = SAVE_V,
	}


## A list or a table of the save that is made the first time it is needed: State.have(S, "stash", []).
static func have(o: Dictionary, key: String, empty: Variant) -> Variant:
	if o.get(key) == null:
		o[key] = empty
	return o[key]


static func all_c() -> Array:
	return S.champs + (S.bench if S.get("bench") else [])


## Whether the town has all of a price: {wood = 20, crystals = 3}.
static func afford(c: Dictionary) -> bool:
	for r: String in c:
		if (S.get("manaCrystals", 0.0) if r == "crystals" else S.res.get(r, 0.0)) < c[r]:
			return false
	return true


## The save is written, or the settings are (whoever keeps files sets these; without them nothing is kept). A trip under
## way puts itself into the save at "save:prepare".
static var saver := Callable()
static var set_saver := Callable()


static func save() -> bool:
	if not saver.is_valid():
		return true
	Hooks.emit("save:prepare")
	return saver.call()


static func save_set() -> void:
	if set_saver.is_valid():
		set_saver.call()
