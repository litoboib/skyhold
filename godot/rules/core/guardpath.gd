## A champion's path and the skills they bring to a fight (js/guardpath.js): whose paths are whose (the Guardian's are
## the first: PATH_CLASSES), what is open at which level, which skill may stand in which place, and changing any of it. The tables are js/pathtables.js (Tables.of("pathtables")); what the
## skills do, rules/battle/pathskills.gd.
##
## In the save a champion has c.path = {id, slots, mastery}: slots are the first five places (the basic attack, the
## path's taunt and three the player chooses). The sixth follows from the level: Second Wind, then the ultimate. No
## c.path: today's Guardian, with today's six.
extends RefCounted

const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")

## Whether nobody can call on this champion now (js/wildgate.js; rules/battle/jointown.gd sets it).
static var is_out := func(_name: String) -> bool: return false
# Which places (1 to 5) a skill may stand in.
const PLACES := {primary = [1], signature = [2], flex = [3, 4, 5], ultimate = []}


static func paths() -> Dictionary:
	return Tables.of("pathtables").PATHS


static func skills() -> Dictionary:
	return Tables.of("pathtables").PATH_SKILLS


static func lv() -> Dictionary:
	return Tables.of("pathtables").PATH_LV


static func classes() -> Dictionary:
	return Tables.of("pathtables").PATH_CLASSES


## The path a skill belongs to ("" for none): its id begins with it, and a path's own id may have more than one word.
static func path_of_skill(id: String) -> String:
	for p: String in paths():
		if id.begins_with(p + "_"):
			return p
	return ""


## The class whose paths champion c can walk (a key of PATH_CLASSES), or "".
static func path_class(c: Variant) -> String:
	if not c is Dictionary:
		return ""
	for k: String in classes():
		var row: Dictionary = classes()[k]
		if row.role == c.get("role") and (not row.get("cls") or row.cls == c.get("cls")):
			return k
	return ""


## The ids of the paths champion c could take, whatever their level.
static func paths_for(c: Variant) -> Array:
	var k := path_class(c)
	if k == "":
		return []
	return paths().keys().filter(func(id: String) -> bool: return paths()[id].of == k)


## The level that counts for a path.
static func path_level(c: Dictionary) -> float:
	var l: Variant = c.get("lv")
	return (l if l else 1.0) + (c.star - 1) * lv().star


## The table row of a champion's path, or null (another class's is none).
static func path_of(c: Variant) -> Variant:
	if not c is Dictionary or not c.get("path") is Dictionary:
		return null
	var id: Variant = c.path.get("id")
	var P: Variant = paths().get(id) if id is String else null
	return P if P != null and P.of == path_class(c) else null


## Whether they may choose a path.
static func path_open(c: Dictionary) -> bool:
	return not paths_for(c).is_empty() and path_level(c) >= lv().path


## How strong the passive is: 0 with no path, then 1 and 2.
static func path_rank(c: Dictionary) -> int:
	return 0 if path_of(c) == null else 2 if path_level(c) >= lv().rank2 else 1


## Every skill of a path, in the order of the table.
static func path_skills(path: String) -> Array:
	return skills().keys().filter(func(id: String) -> bool: return path_of_skill(id) == path)


## The bar a path begins with.
static func path_start(path: String) -> Array:
	var all := path_skills(path)
	var bar := []
	for n in range(1, 6):
		var at := all.find_custom(func(id: String) -> bool: return skills()[id].slot == n)
		bar.append(all[at] if at >= 0 else "")
	return bar


## The ultimate of a champion who has reached it, or "".
static func ultimate_of(c: Dictionary) -> String:
	if path_of(c) == null or path_level(c) < lv().ultimate:
		return ""
	for id: String in path_skills(c.path.id):
		if skills()[id].bank == "ultimate":
			return id
	return ""


static func places_of(id: Variant) -> Array:
	return PLACES.get(skills()[id].bank, []) if skills().has(id) else []


static func _no(error: String) -> Dictionary:
	return {error = error, warnings = [], active = false}


## Whether these choices are allowed for champion c, and what is worth telling about them.
## error: "" or "closed", "path", "places", "duplicate", "foreign", "locked", "place", "masteryLocked",
## "masteryForeign". warnings: no_guard, no_interrupt, choose_mastery, inactive_mastery. active: the mastery works.
static func judge_path(c: Dictionary, pick: Variant) -> Dictionary:
	var level := path_level(c)
	if not path_open(c):
		return _no("closed")
	if not pick is Dictionary or not pick.get("id") is String or not paths_for(c).has(pick.id):
		return _no("path")
	var P: Dictionary = paths()[pick.id]
	var slots: Variant = pick.get("slots")
	if not slots is Array or slots.size() != 5:
		return _no("places")
	var seen := {}
	for id: Variant in slots:
		seen[id] = true
	if seen.size() != 5:
		return _no("duplicate")
	for i: int in slots.size():
		var id: Variant = slots[i]
		if not id is String or not skills().has(id) or path_of_skill(id) != pick.id:
			return _no("foreign")
		if skills()[id].lv > level:
			return _no("locked")
		if not places_of(id).has(i + 1):
			return _no("place")
	var jobs: Array = slots.map(func(id: String) -> String: return skills()[id].job)
	var warnings := []
	var wants: Dictionary = classes()[P.of].wants
	for job: String in wants:
		if not jobs.has(job):
			warnings.append(wants[job])
	var active := false
	var mastery: Variant = pick.get("mastery")
	if mastery:
		if level < lv().mastery:
			return _no("masteryLocked")
		if not mastery is String or not P.masteries.has(mastery):
			return _no("masteryForeign")
		var needs: String = P.masteries[mastery].needs
		active = needs == "" or slots.has(needs) or skills()[needs].bank == "ultimate"
		if not active:
			warnings.append("inactive_mastery")
	elif level >= lv().mastery:
		warnings.append("choose_mastery")
	return {error = "", warnings = warnings, active = active}


## The five skills champion c goes into a fight with (a damaged choice: the path's first ones).
static func path_slots(c: Dictionary) -> Array:
	if path_of(c) == null:
		return []
	return path_start(c.path.id) if judge_path(c, c.path).error else c.path.slots


## The mastery that works for them now (its table row, with its id), or null.
static func mastery_of(c: Dictionary) -> Variant:
	var P: Variant = path_of(c)
	if P == null or not judge_path(c, c.path).active:
		return null
	var row: Dictionary = P.masteries[c.path.mastery].duplicate()
	row.id = c.path.mastery
	return row


## Puts skill id in place n (1 to 5). One that is in the bar already changes places with whoever stands there; a new one
## takes the place, and the longer wait of the two, so that a change never makes a skill ready sooner. waits: seconds
## left by skill (pathskills.gd: u.hcd). Returns {error, pick, waits, warnings}.
static func place_skill(c: Dictionary, id: String, n: Variant, waits := {}) -> Dictionary:
	if path_of(c) == null:
		return {error = "path"}
	if not (n is int or (n is float and n == floorf(n))) or n < 1 or n > 5:
		return {error = "place"}
	var slots := path_slots(c).duplicate()
	var was := slots.find(id)
	var out: String = slots[int(n) - 1]
	if was >= 0:
		slots[was] = out
	slots[int(n) - 1] = id
	var pick: Dictionary = c.path.duplicate()
	pick.slots = slots
	var judged := judge_path(c, pick)
	if judged.error:
		return {error = judged.error}
	var left := waits.duplicate()
	if was < 0:
		left[id] = maxf(left.get(out, 0.0), left.get(id, 0.0))
	return {error = "", pick = pick, waits = left, warnings = judged.warnings}


# ---------- the player's choices, at home ----------
## Whether champion c can change path and skills now: at home, with no battle on.
static func may_train(c: Dictionary) -> bool:
	return not paths_for(c).is_empty() and not State.RUN.busy and not is_out.call(c.name)


## Champion c takes a path (or changes it): its first skills, and no mastery yet. False if they cannot.
static func choose_path(c: Dictionary, path: String) -> bool:
	if not may_train(c) or (c.get("path") is Dictionary and c.path.get("id") == path):
		return false
	var pick := {id = path, slots = path_start(path)}
	if judge_path(c, pick).error:
		return false
	c.path = pick
	State.save()
	return true


## Puts skill id in place n of champion c's bar. Returns "" or why not.
static func equip_skill(c: Dictionary, id: String, n: int) -> String:
	if not may_train(c):
		return "busy"
	var r := place_skill(c, id, n)
	if r.has("pick"):
		c.path = r.pick
		State.save()
	return r.error


## Champion c takes one of the path's two masteries. False if they cannot.
static func choose_mastery(c: Dictionary, mastery: String) -> bool:
	if not may_train(c) or not c.get("path") is Dictionary or mastery == "":
		return false
	var pick: Dictionary = c.path.duplicate()
	pick.slots = path_slots(c)
	pick.mastery = mastery
	if judge_path(c, pick).error:
		return false
	c.path = pick
	State.save()
	return true
