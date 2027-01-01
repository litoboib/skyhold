## The steps of play.js that are more than one call of a rule, line for line as there.
extends RefCounted

const Acts := preload("res://rules/town/acts.gd")
const Clock := preload("res://rules/town/clock.gd")
const D := preload("res://rules/town/data.gd")
const Defenses := preload("res://rules/town/defenses.gd")
const Hold := preload("res://rules/town/hold.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Rooms := preload("res://rules/town/rooms.gd")
const St := preload("res://rules/town/state.gd")
const Looks := preload("res://rules/town/townlooks.gd")
const Townsfolk := preload("res://rules/town/townsfolk.gd")
const Units := preload("res://rules/town/units.gd")
const Combat := preload("res://rules/battle/combat.gd")
const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const OpeningStreet := preload("res://rules/battle/openingstreet.gd")
const Pack := preload("res://rules/battle/pack.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidDefense := preload("res://rules/battle/raiddefense.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidResults := preload("res://rules/battle/raidresults.gd")
const Trip := preload("res://rules/battle/trip.gd")
const Hurt := preload("res://rules/battle/hurt.gd")
const Fights := preload("res://fights/play.gd")


## Which of these live all the same (woke in rules/battle/hurt.gd), by name.
static func woke_names(list: Array) -> Array:
	return Hurt.woke(list).map(func(c: Dictionary) -> String: return c.name)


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


## A battle from beginning to end, with the orders today's player gave at these steps.
static func battle(kind: String, asked: Array, most: float) -> Variant:
	Num.matched = true
	var out: Variant = _battle(kind, asked, int(most))
	Num.matched = false
	return out


static func _battle(kind: String, asked: Array, most: int) -> Variant:
	match kind:
		"street":
			OpeningStreet.start_street()
		"defense":
			RaidDefense.start_defense()
		"first":
			Raid.start_dungeon(1)
		_:
			Raid.fight(1)
	var r := F.R
	if not r:
		return null
	var seen := []
	var next := 0
	for i in most:
		if r.over:
			break
		while next < asked.size() and int(asked[next][0]) == i:
			Fights.do_it(asked[next][1])
			next += 1
		RaidFight.raid_step(0.05)
		if i % 200 == 199:
			seen.append(Fights.picture())
	if not r.over and kind != "cut":
		RaidResults.raid_finish(false)
	var told := _tale(r, seen)
	_put_away()
	return told


## Back in town a defense that waits begins at once: it is played in a step of its own.
static func _put_away() -> void:
	Raid.raid_forget()
	St.battle = null  # (as raid_close() has it done, without the rest of that)
	St.busy = false


## Who may go through the portal, and whose work waits.
static func portal(names: Array, own: Array, kind: String) -> Array:
	var all := St.all_c()
	St.S.champs = all.filter(func(c: Dictionary) -> bool: return names.has(c.name))
	St.S.bench = all.filter(func(c: Dictionary) -> bool: return not names.has(c.name))
	St.S.last = "win"
	St.busy = kind == "busy"
	Raid.fight(Combat.party_cap() + 1 if kind == "deep" else 1.0)
	var got := [F.R != null, St.S.last]
	_put_away()
	St.S.champs = all.filter(func(c: Dictionary) -> bool: return own.has(c.name))
	St.S.bench = all.filter(func(c: Dictionary) -> bool: return not own.has(c.name))
	return got


static func _tale(r: F.Battle, seen: Array) -> Dictionary:
	var dead := []
	for u in r.units:
		if u.dead:
			dead.append([u.name, u.foe])
	return {seen = seen, over = r.over, won = r.won, result = r.result, killed = r.killed, t = r.t, dead = dead}


## Into the Mist, for so many days, and back to the town.
static func set_out(options: Dictionary, days: float) -> bool:
	Num.matched = true
	Raid.fight(1, options)
	var out := F.R != null
	if out:
		F.R.mist.duration = days * 24 * F.R.mist.hour
		Trip.trip_leave()
		_put_away()
	Num.matched = false
	return out


## The party lives the time that has gone by; then the player looks in for so many pictures.
static func trip_on(asked: Array, looks: float) -> Dictionary:
	Num.matched = true
	var r := Trip.trip()
	while true:
		Trip.trip_tick()
		if not Trip.trip() or Trip.trip().mist.owed <= 0.1:
			break
	var next := 0
	for i in int(looks) + 2:
		var ran := i > 0 and i <= looks and not r.over
		while next < asked.size() and int(asked[next][0]) == i:
			Fights.do_it(asked[next][1])
			next += 1
		if ran:
			St.S.wt += 300 * Clock.SPEED
			Trip.trip_run(true)
	var seen := []
	F.with_battle(r, func() -> void: seen.append(Fights.picture()))
	_put_away()
	var told := _tale(r, seen)
	Num.matched = false
	return told


static func preview_load(plan: Dictionary) -> Dictionary:
	return Pack.measure(St.S.champs, plan)


static func level(plot: float, l: float) -> void:
	St.S.plots[int(plot)].l = l


static func lane(c: Dictionary) -> float:
	return Townsfolk._lane(c)


## What shows as built with this in the journal: a festival so many days ago, a vigil for so many hours yet.
static func built_if(decor: Array, ago: float, left: float) -> Array:
	var was: Variant = St.S.get("journal")
	St.S.journal = {"decor": decor, "festival": Clock.day_id() - ago, "vigilUntil": Clock.world_now() + left * Clock.HOUR}
	var out := Looks.built()
	if was == null:
		St.S.erase("journal")
	else:
		St.S.journal = was
	return out


## The buildings that stay dark, were these plots (and the inn) in ruins.
static func dark_if(plots: Array, inn: bool) -> Array:
	var all := plots.map(func(i: float) -> Dictionary: return St.S.plots[int(i)])
	if inn and St.S.has("lodge"):
		all.append(St.S.lodge)
	var hp := all.map(func(o: Dictionary) -> float: return o.hp)
	for o: Dictionary in all:
		o.hp = 0.0
	var out := Looks.dark()
	for i in all.size():
		all[i].hp = hp[i]
	return out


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
