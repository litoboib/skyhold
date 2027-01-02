# The Skills panel of whoever has paths (a Guardian, a Mage), opened from their Skills page (champs.gd): choosing a path, which skill stands in which of
# the six places, the passive and the mastery (js/pathview.js). What is allowed is decided in rules/core/guardpath.gd;
# the tables are js/pathtables.js. Here: what the panel shows (page(), for pages/paths.gd) and what its taps do.
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const Art := preload("res://ui/art.gd")
const St := preload("res://rules/town/state.gd")
const Tables := preload("res://rules/core/tables.gd")
const G := preload("res://rules/core/guardpath.gd")
const SelfHeal := preload("res://rules/battle/selfheal.gd")
const CoreUnits := preload("res://rules/core/units.gd")

## Who it is open for (null: shut), what it shows ("skills", "passives" or "paths"), the skill looked at, whether it waits
## for a place to put that skill in, and the last thing it said.
static var c: Variant = null
static var view := "skills"
static var sel := ""
static var placing := false
static var say := ""
## Where a path is tried without a home (the trial's test room, start/testroom.gd): asked instead of the rules whether
## anything may be changed, and told when something was.
static var lent: Variant = null


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


## Opens the panel for Guardian who.
static func open(who: Dictionary) -> void:
	c = who
	view = "skills" if G.path_of(who) != null else "paths"
	var slots := G.path_slots(who)
	sel = slots[2] if slots.size() > 2 else ""
	placing = false
	say = ""


static func shut() -> void:
	c = null
	lent = null


## Whether it is open, for somebody who is still there.
static func on() -> bool:
	if c != null and not St.all_c().has(c):
		shut()
	return c != null


static func may(who: Dictionary) -> bool:
	return lent.may.call() if lent else G.may_train(who)


# What stands in the sixth place until the ultimate: a Guardian's Second Wind, if they know it ("wind"), a Mage's
# strongest spell ("m:" and its name), or a healer's Choir of Dawn.
static func before(who: Dictionary) -> String:
	if who.get("role") == "healer":
		return "h:chorus"
	if SelfHeal.wind_of(who):
		return "wind"
	var spells := CoreUnits.spells_of(who)
	return "m:" + spells[0].n if spells else ""


static func pic(id: String) -> String:
	return "skill:" + ("r:wind" if id == "wind" else id if id.begins_with("m:") or id.begins_with("h:") else "p:" + id)


## The table row of whatever stands in a place.
static func row_of(who: Dictionary, id: String) -> Dictionary:
	if id == "wind":
		return Tables.TANK_SKILLS.wind.merged({job = "wind", lv = 0.0})
	if id == "h:chorus":
		return Tables.HEAL_SKILLS.chorus.merged({job = "choir", lv = 0.0}, true)
	if id.begins_with("m:"):
		return CoreUnits.spells_of(who)[0].merged({job = "spell", lv = 0.0}, true)
	return G.skills()[id]


static func name_of(id: String) -> String:
	return row_of(c, id).n


# The six places: the five chosen, then the ultimate or what stands there before it.
static func places(who: Dictionary) -> Array:
	var last := G.ultimate_of(who)
	return G.path_slots(who) + [last if last else before(who)]


# The skill a mastery changes: the one it needs, else the basic attack.
static func changes(who: Dictionary, m: String) -> String:
	var row: Dictionary = G.path_of(who).masteries.get(m, {})
	return row.needs if row.get("needs") else G.path_slots(who)[0]


static func has_shield(who: Dictionary) -> bool:
	var off: Variant = who.get("eq", {}).get("off")
	return off != null and off.k == "shield"


# How often it comes: a strike's pace, any other's wait.
static func pace(K: Dictionary) -> String:
	return t("paths.every", {s = K.every}) if K.get("every") else t("paths.wait", {s = K.cd}) if K.get("cd") else ""


static func mine(who: Dictionary) -> String:
	return str(who.path.get("mastery", "")) if who.get("path") is Dictionary and who.path.get("mastery") else ""


# ---------- what it shows ----------
static func page() -> Dictionary:
	var P: Variant = G.path_of(c)
	var out := {
		name = c.name, sub = ((P.n + " · ") if P else "") + t("walk.lv", {l = c.get("lv", 1.0)}), view = view, note = note(),
		tabs = ["skills", "passives", "paths"].map(func(v: String) -> Dictionary: return {k = v, t = t("paths.tab." + v), on = view == v}) if P else [],
		done = t("paths.done"), places = [],
	}
	if view == "paths" or not P:
		out.view = "paths"
		out.ways = ways()
		return out
	out.places = bar()
	if view == "passives":
		out.merge(passives())
	else:
		out.grid = grid()
		out.skill = skill()
		out.beside = beside()
	return out


static func bar() -> Array:
	var lit: Array = G.places_of(sel) if placing else []
	var glow := changes(c, mine(c)) if mine(c) else ""
	var all := places(c)
	var out := []
	for i: int in all.size():
		var id: String = all[i]
		var n := i + 1
		var here: bool = lit.has(float(n)) or lit.has(n)
		here = here and id != sel
		out.append({
			n = n, id = id, pic = pic(id) if id else "", name = "%d: %s%s" % [n, name_of(id) if id else t("paths.none"), (". " + t("paths.putHere", {n = n})) if here else ""],
			here = here, sel = id == sel and view == "skills", glow = id != "" and id == glow, off = not here if placing else id == "",
			tag = t("paths.here") if here else t("paths.mastered") if id != "" and id == glow else "",
		})
	return out


static func grid() -> Array:
	var now := places(c)
	var lv := G.path_level(c)
	return G.path_skills(c.path.id).map(
		func(id: String) -> Dictionary:
			var K: Dictionary = G.skills()[id]
			return {
				id = id, name = K.n, pic = pic(id), n = now.find(id) + 1, shut = K.lv > lv, at = t("paths.atLv", {lv = K.lv}) if K.lv > lv else "",
				on = sel == id, job = t("paths.job." + K.job), pace = pace(K),
			}
	)


static func skill() -> Dictionary:
	if sel == "":
		return {}
	var K := row_of(c, sel)
	var n := places(c).find(sel) + 1
	var m: Variant = G.mastery_of(c)
	var spots := G.places_of(sel)
	var shut: bool = K.lv > G.path_level(c)
	# One whose place is fixed has no button: it says where it stands.
	var can: bool = spots.size() > 0 and K.job != "taunt" and not (n and spots.size() < 2)
	var facts := [t("paths.job." + K.job)]
	if K.get("every"):
		facts.append(t("paths.every", {s = K.every}))
	if K.get("cd"):
		facts.append(t("paths.wait", {s = K.cd}))
	var out := {name = K.n, facts = facts, text = C.bare(K.d), how = "", button = null}
	if K.get("shield"):
		out.shield = {t = t("paths.shield" if has_shield(c) else "paths.shieldNone"), warn = not has_shield(c)}
	if m and changes(c, m.id) == sel:
		out.mast = {n = m.n, d = C.bare(m.d)}
	if placing:
		out.how = t("paths.tapPlace")
		out.button = {t = t("paths.cancel"), what = "stop", go = false, off = false}
	elif shut:
		out.how = t("paths.opens", {lv = K.lv})
	elif not can:
		out.how = t("paths.inUse" if K.job == "strike" else "paths.always", {n = n if n else 6})
	else:
		out.button = {t = t("paths.move" if n else "paths.equip"), what = "place", go = true, off = not may(c)}
	return out


# On a screen with the height for it, the passive and the mastery in view too.
static func beside() -> Dictionary:
	var P: Dictionary = G.path_of(c)
	var M: Variant = P.masteries.get(mine(c)) if mine(c) else null
	return {
		passive = {n = P.passive.n, d = C.bare(P.passive.d[G.path_rank(c) - 1])},
		mastery = {
			n = M.n if M else t("paths.mastery"),
			d = C.bare(M.d) if M else t("paths.masteryPick" if G.path_level(c) >= G.lv().mastery else "paths.masteryAt", {lv = G.lv().mastery}),
		},
		asleep = t("paths.asleep") if M and G.mastery_of(c) == null else "",
	}


static func passives() -> Dictionary:
	var P: Dictionary = G.path_of(c)
	var rank := G.path_rank(c)
	var open: bool = G.path_level(c) >= G.lv().mastery
	var home := may(c)
	var warnings: Array = G.judge_path(c, c.path).warnings
	var cards := []
	for id: String in P.masteries:
		var m: Dictionary = P.masteries[id]
		var own := mine(c) == id
		var asleep: bool = own and warnings.has("inactive_mastery")
		cards.append({
			id = id, n = m.n, needs = t("paths.changes", {skill = G.skills()[m.needs].n}) if m.get("needs") else t("paths.basic"),
			tag = t("paths.asleep" if asleep else "paths.works") if own else "", d = C.bare(m.d), on = own, off = not (open and home),
			restore = {t = t("paths.restore", {skill = G.skills()[m.needs].n}), id = m.needs} if asleep else null,
		})
	return {
		passive = {
			n = P.passive.n, facts = [t("paths.rank", {n = rank}), t("paths.itself")], d = C.bare(P.passive.d[rank - 1]),
			next = (t("paths.rankNext", {lv = G.lv().rank2}) + "\n" + C.bare(P.passive.d[1])) if rank < 2 else "", weak = C.bare(P.weak),
		},
		mastery = {
			title = t("paths.mastery"), warn = open and not mine(c), cards = cards,
			note = t(("paths.masteryFree" if mine(c) else "paths.masteryPick") if open else "paths.masteryAt", {lv = G.lv().mastery}),
		},
	}


static func ways() -> Array:
	var open := G.path_open(c)
	var home := may(c)
	var all := G.paths()
	var out := []
	for id: String in G.paths_for(c):
		var P: Dictionary = all[id]
		var own: bool = c.get("path") is Dictionary and c.path.get("id") == id
		out.append({
			id = id, n = P.n, pics = G.path_start(id).map(pic), d = C.bare(P.d), passive = "[b]%s:[/b] %s" % [P.passive.n, C.bare(P.passive.d[0])],
			gear = "%s. %s" % [C.bare(P.gear), C.bare(P.weak)], mine = t("paths.mine") if own else "",
			take = null if own else {t = t("paths.take", {path = P.n}), off = not (open and home)},
		})
	return out


# What there is to say under it all: the last thing done, why nothing can be changed, or what the bar lacks.
static func note() -> String:
	if say:
		return say
	if not G.path_open(c):
		return t("paths.closed", {lv = G.lv().path, now = G.path_level(c), who = G.classes()[G.path_class(c)].n})
	if not may(c):
		return t("paths.away")
	if view == "paths" or G.path_of(c) == null:
		return t("paths.change" if c.get("path") else "paths.choose")
	var warnings: Array = G.judge_path(c, c.path).warnings
	return " ".join((["inactive_mastery"] + G.classes()[G.path_class(c)].wants.values()).filter(func(w: String) -> bool: return warnings.has(w)).map(func(w: String) -> String: return t("paths.warn." + w)))


# ---------- what its taps do ----------
## True while it stays open.
static func tapped(what: String, with: Dictionary) -> bool:
	if not on():
		return false
	say = ""
	match what:
		"close", "away":
			shut()
			return false
		"view":
			view = with.v
			placing = false
		"skill":
			sel = with.id
			placing = false
		"place":
			var n := int(with.n)
			if not placing:
				var id: String = places(c)[n - 1]
				if id:
					sel = id
					view = "skills"
			elif _equip(sel, n):
				say = t("paths.away")
			else:
				placing = false
				say = t("paths.put", {skill = name_of(sel), n = n})
		"mastery":
			if _master(with.id):
				say = t("paths.took", {what = G.path_of(c).masteries[with.id].n})
		"restore":
			sel = with.id
			view = "skills"
			placing = true
		"path":
			if _take(with.id):
				view = "skills"
				sel = G.path_slots(c)[2]
				placing = false
				say = t("paths.took", {what = G.paths()[with.id].n})
		"do":
			placing = with.what == "place"
	return true


## The phone's back button: first lets go of a skill that waits for its place.
static func back() -> void:
	if placing:
		placing = false
	else:
		shut()


# (In the test room nothing is saved and nobody is at home: the same choices, judged by the same rules.)
static func _equip(id: String, n: int) -> String:
	if not lent:
		return G.equip_skill(c, id, n)
	if not may(c):
		return "busy"
	var r := G.place_skill(c, id, n)
	if r.has("pick"):
		c.path = r.pick
		lent.changed.call()
	return r.error


static func _master(id: String) -> bool:
	if not lent:
		return G.choose_mastery(c, id)
	if not may(c) or not c.get("path") is Dictionary:
		return false
	var pick: Dictionary = c.path.duplicate()
	pick.slots = G.path_slots(c)
	pick.mastery = id
	if G.judge_path(c, pick).error:
		return false
	c.path = pick
	lent.changed.call()
	return true


static func _take(id: String) -> bool:
	if not lent:
		return G.choose_path(c, id)
	if not may(c) or (c.get("path") is Dictionary and c.path.get("id") == id):
		return false
	var pick := {id = id, slots = G.path_start(id)}
	if G.judge_path(c, pick).error:
		return false
	c.path = pick
	lent.changed.call()
	return true
