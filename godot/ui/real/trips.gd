# The trip into the Mist, seen from the town (js/tripview.js, findsview.js): the button on the rail while a party is
# out, its page, the question they ask, and the report when they come home.
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const Hud := preload("res://ui/real/hud.gd")
const J := preload("res://rules/town/js.gd")
const St := preload("res://rules/town/state.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Tables := preload("res://rules/core/tables.gd")
const Text := preload("res://rules/core/text.gd")
const F := preload("res://rules/battle/fight.gd")
const Camping := preload("res://rules/battle/camping.gd")
const FindAsk := preload("res://rules/battle/findask.gd")
const Finds := preload("res://rules/battle/finds.gd")
const Mist := preload("res://rules/battle/mist.gd")
const Pack := preload("res://rules/battle/pack.gd")
const Trip := preload("res://rules/battle/trip.gd")
const TripGear := preload("res://rules/battle/tripgear.gd")

static var open := ""  # "page", "find", or ""
static var told := {}  # what an answer came to: { kind, title, told }
static var _title := ""  # what the question was about
static var _back := false  # the question was open when a fight put it away


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


static func out() -> bool:
	return Trip.trip() != null and F.R == null and not St.busy


# ---------- the button ----------

static func hurt(r: F.Battle) -> bool:
	return r.units.any(func(u: F.Body) -> bool: return not u.dead and u.hp / u.max < 0.4)


static func hungry(r: F.Battle) -> bool:
	return r.units.any(func(u: F.Body) -> bool: return not u.dead and u.hunger < 50)


## Puts the button's words into the state of a page with the rail.
static func chip(state: Dictionary) -> Dictionary:
	if out():
		var r := Trip.trip()
		var m := Mist.mist_status(r)
		if r.mist.get("ask"):
			state.trip = t("trip.chipAsk")
			state.tripAsks = true
		else:
			state.trip = "%s\n%s%s" % [t("trip.chip", {day = m.day}), C.bare(m.left), " ⚠️" if hungry(r) or hurt(r) else ""]
	return state


# ---------- its page ----------

static func haul(x: Dictionary) -> String:
	return " · ".join([["🪵", "wood"], ["🪨", "stone"], ["🌿", "herbs"], ["⛏️", "ore"]].map(func(k: Array) -> String: return "%s %s" % [k[0], J.num(x[k[1]] if x.get(k[1]) else 0.0)]))


static func person(u: F.Body) -> Dictionary:
	if u.dead:
		return {c = C.who(u.c), t = u.name, note = C.tm("trip.fallen"), gone = true}
	var fed := u.hunger / 100
	return {
		c = C.who(u.c), t = u.name,
		bars = [[t("trip.health"), u.hp / u.max, "3f9a62"], [t("trip.mana"), u.mp / maxf(1, u.mmax), "4478d8"], [t("trip.starving" if u.unfed else "trip.hunger"), fed, "d0533e" if fed < 0.5 else "d9a43a"]],
	}


static func page() -> Dictionary:
	var r := Trip.trip()
	var m := Mist.mist_status(r)
	var load := Pack.load_info(r)
	var asleep: bool = true if m.get("sleepUntil") else false
	var doing := t("trip.doing." + ("sleep" if asleep else m.doing if m.get("doing") else "wait"))
	var left := [C.words("<b>%s</b> · %s%s" % [doing, t("trip.nightTime" if m.night else "trip.dayTime"), "<br>" + t("trip.asleep", {n = Tables.TRIP.sleepSpeed}) if asleep else ""])]
	if m.get("ask"):
		left.append(C.go([C.tap("%s · %s" % [t("trip.chipAsk"), t("find.answer")], "trip", {k = "ask"})]))
	left.append({k = "people", list = r.units.map(person), look = "none"})
	var food := t("trip.foodLeftNone")
	if m.rations > 0:
		food = t("trip.foodLeftLast" if m.rations == 1 else "trip.foodLeftOne" if m.foodDays == 1 else "trip.foodLeft", {n = m.rations, days = m.foodDays})
	var right := [
		C.words("<b>%s</b> 🍞 %s" % [t("trip.food"), food]).merged({bad = not m.foodDays}),
		C.words("<b>%s</b> %s%% · <b>%s</b> %s%s" % [t("trip.fatigue"), J.num(floorf(m.get("fatigue", 0.0))), t("trip.kits"), J.num(m.kits), " " + t("trip.lit") if m.get("lantern") else ""]).merged({bad = Camping.exhausted(m)}),
		C.words("<b>%s</b> ◆ %s · %s · ⚔ %d<br><b>%s</b> %s / %s" % [t("trip.carry"), J.num(m.crystals), haul(m), m.gear.size(), t("trip.load"), J.num(load.weight), J.num(load.capacity)]),
	]
	var c: Variant = r.mist.get("contract")
	if c:
		var how := t("trip.jobDone") if c.get("done") else t("job.hold", {n = ceilf(c.hold)}) if c.get("hold") else t("trip.jobFar" if not Finds.within(r, c.y) else "trip.jobChoice" if c.get("seen") else "trip.jobOpen")
		right.append(C.words("<b>%s · %s</b> %s" % [t("trip.job"), c.title, how]))
	if not m.get("short"):
		right.append(C.words("<b>%s</b>" % t("far.label")))
		var now := Finds.how_far(r)
		right.append(C.chips(["near", "half", "far"].map(func(k: String) -> Dictionary: return C.tap(t("far." + k), "far", {k = k}, false, k == now))))
	right.append(C.words("<b>%s</b>" % t("trip.log")))
	var log: Array = m.log if m.get("log") else []
	for x: Dictionary in log:
		right.append(C.words("%s %s" % [t("trip.at", {day = floorf(x.h / 24) + 1, h = fmod(x.h, 24)}), x.text]))
	if log.is_empty():
		right.append(C.words(t("trip.nothing")))
	return {
		title = "🌀 " + t("trip.day", {day = m.day, days = ceilf(m.duration / m.hour / 24)}), side = t("trip.left", {left = m.left}), small = true, wide = 760,
		parts = left, right = right, foot = [C.tap(t("trip.close"), "trip", {k = "close"}), {t = t("trip.lookIn"), what = "trip", with = {k = "look"}, kind = "go"}],
	}


# ---------- the report ----------

static func report() -> Dictionary:
	var q: Dictionary = St.S.tripReport
	var parts := []
	var names := ", ".join(q.home)
	if names:
		parts.append(C.words(t("trip.homeNames" if q.days > 1 else "trip.homeOne", {days = q.days, names = names})))
	var say := t("trip.nothingBack")
	if q.win:
		say = "<b>%s</b> ◆ %s · %s" % [t("trip.brought"), J.num(q.crystals), haul(q)]
		if q.gear:
			say += "<br>" + t("trip.gear", {items = ", ".join(q.gear)})
		if q.get("share"):
			var shares: float = q.get("shares", 0.0)
			say += "<br>" + t("trip.sharesAll" if shares else "trip.shares" if q.home.size() > 1 else "trip.shareOne", {n = q.share, rest = q.crystals - q.share * (shares if shares else float(q.home.size()))})
	parts.append(C.words(say + "<br>" + t("trip.killOne" if q.kills == 1 else "trip.kills", {n = q.kills})))
	for n: String in q.notes:
		parts.append(C.words(n).merged({bad = q.fallen.size() > 0}))
	if q.get("rest") and names:
		parts.append(C.words(t("trip.mustRest", {days = q.rest})))
	return {title = t("trip.home" if q.win else "trip.lost.normal" if q.get("hurt") else "trip.lost"), side = "", small = true, wide = 520, parts = parts, foot = [{t = t("trip.done"), what = "trip", with = {k = "close"}, kind = "go"}]}


## The report has been read.
static func report_read() -> void:
	St.S.erase("tripReport")
	St.save()


# ---------- what lies over the page in town ----------

## [name, state] of what the trip has to show now, or none.
static func over_page() -> Array:
	if F.R or St.busy:
		return []
	if St.S.get("tripReport"):
		open = ""
		told = {}
		return ["notice", report()]
	var r := Trip.trip()
	if told:
		return ["find", told]
	if not r:
		open = ""
		return []
	if open == "page":
		return ["notice", page()]
	if r.mist.get("held"):
		# (Put away while they fight, and back for the answer when it is over.)
		_back = _back or open == "find"
	elif _back:
		_back = false
		open = "find" if r.mist.get("ask") else ""
	if open == "find":
		var v: Variant = Hud.asked(r, TripGear.hunted(r))
		if v != null:
			_title = v.title
			return ["find", v]
		open = ""
	return []


## The button on the rail: their question if they have one, else their page.
static func tap() -> void:
	if out():
		told = {}
		open = "find" if Trip.trip().mist.get("ask") else "page"


static func asked(g: Node, what: String, with: Dictionary) -> void:
	var over: String = g.stage.shown_over[0]
	match what:
		"phone_back", "aside", "away", "close", "done":
			if St.S.get("tripReport") and over == "notice":
				report_read()
			open = ""
			told = {}
		"far":
			if Trip.trip():
				Finds.set_far(Trip.trip(), with.k)
		"trip":
			if St.S.get("tripReport"):
				report_read()
			open = "find" if with.get("k") == "ask" else ""
			if with.get("k") == "look":
				Trip.trip_look()
				return
		"answer":
			var r := Trip.trip()
			if with.k == "done":
				told = {}
				open = ""
				return g.draw()
			if not r or g.late():
				return
			var kind: String = r.mist.ask.kind if r.mist.get("ask") else ""
			if FindAsk.ask_choose(r, with.k):
				Hooks.emit("trip:answered")
				if not r.mist.get("ask"):
					open = ""
					if with.k != "leave":
						told = {kind = kind, title = _title, told = C.bare(r.mist.log[0].text) if r.mist.get("log") else ""}
				g.since = Time.get_ticks_msec()
	g.draw()
