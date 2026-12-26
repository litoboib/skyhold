extends RefCounted
## What a trip into the Mist means for the town (js/trip.js): who can go, setting out, and coming
## home. The trip itself, in the field, is the battle side's.

const D = preload("data.gd")
const J = preload("js.gd")
const St = preload("state.gd")
const Aftermath = preload("aftermath.gd")
const Burial = preload("burial.gd")
const Clock = preload("clock.gd")
const Contracts = preload("contracts.gd")
const Homes = preload("homes.gd")
const Hooks = preload("res://rules/core/hooks.gd")
const Inv = preload("res://rules/core/inventory.gd")
const Mist = preload("mist.gd")
const Money = preload("money.gd")
const Posts = preload("posts.gd")
const Rel = preload("res://rules/core/relationships.gd")
const Wear = preload("wear.gd")
const Words = preload("res://rules/core/text.gd")


## Game days, or hours, until champion c has rested from their last trip; "" when they have.
static func rest_left(c: Dictionary) -> String:
	if not c.get("restUntil", 0.0):
		return ""
	var ms: float = c.restUntil - Clock.world_now()
	return Mist.span(ms / Clock.HOUR) if ms > 0 else ""


## Whether a champion is out on the trip.
static func in_mist(name: String) -> bool:
	return St.S.has("trip") and St.S.trip.team.has(name)


## Why this party cannot step into the Mist now, or "".
static func trip_why(team: Array) -> String:
	if St.S.has("trip"):
		return Words.t("trip.why.one")
	var tired := team.filter(rest_left).map(func(c): return c.name + " (" + rest_left(c) + ")")
	return Words.t("trip.why.rest", {"names": ", ".join(tired)}) if tired.size() else ""


## The party packs and pays: the plan (mist.gd), or null when they cannot go. The battle side then
## makes the field and calls set_out().
static func pay_for(options: Dictionary) -> Variant:
	var S := St.S
	var team: Array = S.champs
	if St.busy or team.is_empty() or team.size() > D.PARTY_MAX:
		return null
	var plan := Mist.expedition_plan(team.size(), options)
	if trip_why(team) or Mist.shortage(S, plan):
		return null
	S.res.food -= plan.food
	S.res.wood -= plan.timber
	Money.town_pay(plan.cost)
	return plan


## The party is through the portal.
static func set_out(names: Array) -> void:
	St.S.trip = {"team": names.duplicate()}
	St.S.erase("tripReport")


static func _alive(r: Dictionary) -> Array:
	return r.units.filter(func(u): return not u.get("dead", false))


## The dead are gone from the town at once, whatever becomes of the trip: their name joins the fallen
## and their friends grieve. What they wore may still be found when the trip ends. note: told of each
## who fell (not of whoever starved: that has been told already).
static func bury_fallen(r: Dictionary, note := Callable()) -> void:
	var dead: Array = r.units.filter(
		func(u): return u.get("dead", false) and not u.get("buried", false))
	if dead.is_empty():
		return
	Burial.bury(dead.map(func(u): return u.c), func(c):
		for u in dead:
			if is_same(u.c, c):
				return Burial.fell_how(r, u)
		return Burial.fell_how(r))
	for u in dead:
		u.buried = true
		r.mist.grief = (r.mist.get("grief", []) + Rel.grief_for(u.name, 1)).slice(0, 3)
		if note.is_valid() and not u.get("hunger", 100.0) <= 0:
			note.call(u.name)
	St.save()


## The trip is over: the time is up, or nobody is left. r: the trip ({ units, mist, t, killed });
## open_boxes: gives what the strongboxes they carried hold. S.tripReport tells how it went.
static func trip_finish(r: Dictionary, win: bool, open_boxes := Callable(), note := Callable()) -> void:
	var S := St.S
	var m: Dictionary = r.mist
	r.over = true
	r.won = win
	bury_fallen(r, note)
	Wear.wear_party(r)
	var contract := Contracts.settle_contract(S, m, win)
	var share := 0.0
	if win:
		if open_boxes.is_valid():
			m.gear.append_array(open_boxes.call())
		var back := _alive(r).map(func(u):
			var own: Variant = St.champion(u.name)
			return own if own != null else u.c)
		share = Money.trip_pay(m.crystals, back)
		for k in ["wood", "stone", "herbs", "ore"]:
			S.res[k] = S.res.get(k, 0.0) + m[k]
		for it in m.gear:
			Inv.stash_add(it)
	var home := _alive(r).map(func(u): return u.name)
	var fallen: Array = r.units.filter(func(u): return u.get("dead", false)).map(
		func(u): return u.name)
	var after := Aftermath.run_result(win, Aftermath.team_of(r), 1, true)
	for c in St.all_c():
		if home.has(c.name):
			c.restUntil = Clock.world_now() + D.TRIP.rest * Clock.DAY
	# Each new level of the inn asks for trips brought home.
	if win:
		S.tripsHome = S.get("tripsHome", 0.0) + 1
	# The first party home after all 7 days opens the Inn Quarter.
	var hours: float = r.t / m.hour
	var page := Homes.quarter_trip(win and home.size() > 0, hours)
	S.erase("trip")
	S.erase("mistRun")
	S.last = "win" if win else "loss"
	S.tripReport = {
		"win": win,
		"days": minf(D.TRIP.days, J.up(hours / 24.0)),
		"home": home,
		"fallen": fallen,
		"crystals": m.crystals if win else 0.0,
		"share": share,
		"wood": m.wood if win else 0.0,
		"stone": m.stone if win else 0.0,
		"herbs": m.herbs if win else 0.0,
		"ore": m.ore if win else 0.0,
		"gear": m.gear.map(Inv.grade_name) if win else [],
		"kills": r.get("killed", 0.0),
		"rest": D.TRIP.rest,
		"notes": ([page, contract, after] + m.get("grief", [])).filter(func(l): return l != ""),
	}
	Posts.back_to_work(home)
	St.save()
	Hooks.emit("sound", "win" if win else "lose")
