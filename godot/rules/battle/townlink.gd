## What a battle asks of the town. The town's rules (godot/rules/town/) set these; until they do, a battle goes on
## without: nobody is told, nobody has a job. A battle never loads a file of the town.
extends RefCounted

const State := preload("res://rules/core/state.gd")
const Clock := preload("res://rules/core/clock.gd")

static var report_town := func(_text: String, _when: Variant = null) -> void: pass  # the Gazette (js/hold.js)
static var record_loss := func(_c: Dictionary) -> void: pass  # the memorial and those left behind
static var legend_after := func(_c: Dictionary, _win: bool) -> void: pass
## The death note (js/deathnote.js): the fallen stay dead even if the save is lost. This one must never be missing: if a
## champion falls and nobody has joined the battles to the town yet, that is done now.
static var note_death := func(c: Dictionary, how: Dictionary, again: bool) -> void:
	load("res://rules/battle/jointown.gd").join()
	note_death.call(c, how, again)
## This town is Hardcore from now on (js/deathnote.js: noteHard): written down like a death, and as little to be missed.
static var note_hard := func() -> void:
	load("res://rules/battle/jointown.gd").join()
	note_hard.call()
## What the death notes beside the save say, as the game opens: [[the living champion meant, how they died], ...].
static var left_notes := func() -> Array: return []
static var free_reserve := func() -> Array: return State.have(State.S, "bench", [])  # without a job (js/wildgate.js)
static var is_out := func(_name: String) -> bool: return false
static var is_worker := func(name: String) -> bool:
	return State.S.plots.any(func(p: Variant) -> bool: return p != null and p.get("w", []).has(name))
static var leave_jobs := func(_names: Array) -> void: pass  # js/posts.js
static var back_to_work := func(_home: Variant = null) -> void: pass  # (home: who came back from a trip)
static var lodge_fix := func() -> void: pass
static var def_fix := func() -> void: pass
static var opening_gift := func() -> void: pass  # the main character's weapon is given (js/opening.js)
static var opening_held := func() -> void: pass  # the street is held
static var opening_home := func(_freed: bool) -> void: pass
## Crystals the town earns: a tax of the town may take its part (js/money.js).
static var town_gain := func(n: float) -> void: State.S.manaCrystals = State.S.get("manaCrystals", 0.0) + n
## The town pays, or cannot (false, and nothing changes).
static var town_pay := func(n: float) -> bool:
	if State.S.get("manaCrystals", 0.0) < n:
		return false
	State.S.manaCrystals = State.S.get("manaCrystals", 0.0) - n
	return true
## What a trip brought home (js/money.js): a third goes to the purses of those who came back, the same for each; the rest
## is the town's. Gives back what each of them got.
static var trip_pay := func(n: float, home: Array) -> float:
	var each := floorf(n / 3 / home.size()) if home else 0.0
	for c: Dictionary in home:
		var life: Dictionary = State.have(c, "life", {coin = 0.0, trust = 0.0, training = 0.0})
		life.coin = life.get("coin", 0.0) + each
	town_gain.call(n - each * home.size())
	return each
## The first party home after the whole trip opens the Inn Quarter (js/homes.js); gives the report's line about it.
static var quarter_trip := func(_home: bool, _hours: float) -> String: return ""
## The day of the town's calendar, counted in days since 1970, in the player's own time zone (js/hold.js).
static var day_id := func() -> float:
	return floorf((Clock.world_now() / 60000.0 + Time.get_time_zone_from_system().bias) / 1440.0)
