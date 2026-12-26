## The steps of play.js that are more than one call of a rule, line for line as there.
extends RefCounted

const Acts := preload("res://rules/town/acts.gd")
const Aftermath := preload("res://rules/town/aftermath.gd")
const Burial := preload("res://rules/town/burial.gd")
const Clock := preload("res://rules/town/clock.gd")
const D := preload("res://rules/town/data.gd")
const Defenses := preload("res://rules/town/defenses.gd")
const Hold := preload("res://rules/town/hold.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Rooms := preload("res://rules/town/rooms.gd")
const St := preload("res://rules/town/state.gd")
const Townsfolk := preload("res://rules/town/townsfolk.gd")
const Units := preload("res://rules/town/units.gd")
const Trip := preload("res://rules/town/trip.gd")


## So many hours go by.
static func tick(hours: float) -> Array:
	Clock.set_world(St.S.wt + hours * Clock.HOUR)
	return [Defenses.check_break(), Lodge.hap_tick()]


static func gift(res: Dictionary) -> void:
	for k: String in res:
		St.S.res[k] = St.S.res.get(k, 0.0) + res[k]


static func away(i: float) -> void:
	St.S.champs.append(St.S.bench.pop_at(int(i)))


static func rest(i: float) -> void:
	St.S.bench.append(St.S.champs.pop_at(int(i)))


static func _units(r: Dictionary) -> void:
	for u: Dictionary in r.units:
		u.c = St.champion(u.name)
	r.gobs = range(int(r.gobs))


## The dungeon's battle r ended (r.units: who fought, by name).
static func dungeon(r: Dictionary, win: bool) -> String:
	_units(r)
	St.busy = true
	return Aftermath.dungeon_finish(r, win)


static func defense(r: Dictionary) -> String:
	_units(r)
	St.busy = true
	return Aftermath.defense_finish(r)


## The town with nobody home to defend it.
static func undefended() -> Dictionary:
	return Aftermath.defense_call()


static func slain(r: Dictionary) -> void:
	_units(r)
	Burial.fell_in_battle(r)


static func set_out(options: Dictionary, names: Array) -> Variant:
	var plan: Variant = Trip.pay_for(options)
	if plan != null:
		Aftermath.party_leaves()
		Trip.set_out(names)
	return plan


static func trip_dead(r: Dictionary) -> Variant:
	_units(r)
	Trip.bury_fallen(r)
	return r.mist.get("grief")


static func trip_home(r: Dictionary, win: bool) -> void:
	_units(r)
	for u: Dictionary in r.units:
		if u.has("own"):
			u.c = u.own
	Trip.trip_finish(r, win)


## The opening's fight in the street, held.
static func street(r: Dictionary, win: bool) -> void:
	_units(r)
	Aftermath.street_finish(r, win)


static func defense_begun(team: Array) -> void:
	Aftermath.defense_begun(team)


static func climb(c: Dictionary, f: float) -> void:
	Units.set_floor(c, f)


static func wear(list: Array, n: float) -> void:
	for it: Variant in list:
		if it:
			it.durability = n


static func trips() -> void:
	St.S.tripsHome = St.S.get("tripsHome", 0.0) + 2


static func odds(n: float) -> Array:
	var own: float = St.S.unlocked
	St.S.unlocked = n
	var got := Units.star_odds()
	St.S.unlocked = own
	return got


static func talk(seen: Dictionary, hero: Dictionary, c: Dictionary, what: String, r: String) -> Dictionary:
	var out := Acts.talk_to(seen, hero, c, what, r)
	if D.ROOMTALK.warm.has(out.line) or D.ROOMTALK.clash.has(out.line):
		out.line = "*"  # (which of these is no matter)
	out.talk = {"chats": seen.chats, "cursor": seen.get("cursor", 0)}
	return out


static func tower(i: float, l: float, w: Array) -> void:
	St.S.plots[i] = {"k": "tower", "l": l, "hp": 100 + 40 * (l - 1), "w": w}


static func due(list: Array, hours: float) -> void:
	for c: Dictionary in list:
		Hold.resident(c).coin = 0.0
		for k: String in ["tax", "jail"]:
			if c.has(k):
				c[k].at = St.S.wt + hours * Clock.HOUR


static func hearts(a: Dictionary, b: Dictionary, wed: bool) -> void:
	Rel.rel_add(a.name, b.name, 90)
	if wed:
		var day := Clock.day_id()
		Hold.resident(a).merge({"partner": b.name, "married": true, "since": day}, true)
		Hold.resident(b).merge({"partner": a.name, "married": true, "since": day}, true)


static func put(c: Variant, at: String, v: Variant) -> void:
	var keys := at.split(".")
	var o: Dictionary = c if c != null else St.S
	if c != null:
		Hold.resident(c)
	for i in keys.size() - 1:
		o = o.get_or_add(keys[i], {})
	if v == null:
		o.erase(keys[-1])
	else:
		o[keys[-1]] = v


static func move_piece(key: String, i: float, x: float, y: float) -> String:
	for q: Dictionary in Rooms.room_props(key):
		if q.has("decor") and x > q.x and x < q.x + q.w and y > q.y and y < q.y + q.h:
			return "*"
	return Rooms.move_piece(key, St.S.decor[key][i], x, y)


static func store_piece(key: String, i: float) -> void:
	Rooms.store_piece(key, St.S.decor[key][i])


static func room_path(key: String, a: Array, b: Array) -> Array:
	return Rooms.path(Rooms.room_props(key), a, b)


static func folk(you: Dictionary) -> Dictionary:
	var out := Townsfolk.visible(you).map(func(c: Dictionary) -> String: return c.name)
	out.sort()
	return {"out": out, "roles": St.all_c().map(Townsfolk.folk_role)}


static func duel(a: Dictionary, b: Dictionary) -> String:
	D.TOURNAMENT.on = true
	var got: String = Hold.town_action("duel", a, b)
	D.TOURNAMENT.on = false
	return got


static func bill(c: Dictionary, hours: float) -> void:
	Hold.resident(c).coin = 0.0
	c.tax = {"at": St.S.wt + hours * Clock.HOUR}


## Where someone goes and what they do there, through these phases of the day (folkDay in lifted.js).
static func folk_day(c: Dictionary, phases: Array) -> Array:
	var m := {}
	var stop := -1
	var out := []
	for phase: String in phases:
		var to := Townsfolk.schedule(c, phase)
		if to.has("home"):
			out.append(["home", to.home, to.side, to.duty, to.pose])
		elif to.has("at"):
			out.append([to.at, to.side, to.duty, to.pose])
		elif Townsfolk.folk_role(c).r == "patrol":
			stop = (stop + 1) % Townsfolk.BEAT.size()
			var b: Variant = Townsfolk.BEAT[stop]
			out.append((["spot"] + b if b is Array else [b]) + ["patrol"])
		else:
			var s := Townsfolk.stroll(m, c, phase, [0, 1, 2])
			if s.has("stay"):
				out.append(["stay", "resting", "Sit"])
			elif s.has("at"):
				out.append([s.at, s.duty, s.pose])
			elif s.has("stall"):
				m.browsed = true
				out.append(["stall"])
			elif s.has("spot"):
				# (Somewhere round their haunt.)
				var h: Array = Townsfolk.HAUNTS[c.pers]
				var near := absf(s.spot[0] - h[0]) <= 8 and absf(s.spot[1] - h[1]) <= 1
				out.append(["spot"] + (h if near else s.spot))
			else:
				out.append(["open"])
	return out
