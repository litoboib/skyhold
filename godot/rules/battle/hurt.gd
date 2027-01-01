## Hurt, in a Normal town (js/hurt.js; mode.gd): whoever falls is carried home and wakes at the inn, or in their own
## house, and stays in bed for NORMAL.hurt days. They keep what they wear. Until they are up nobody can call on them
## (is_out in rules/town/wildgate.gd): no party, no defence, no work, no rite. Work they had waits for them. In a Hardcore
## town nobody new is ever hurt this way.
extends RefCounted

const Text := preload("res://rules/core/text.gd")
const State := preload("res://rules/core/state.gd")
const Clock := preload("res://rules/core/clock.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Link := preload("res://rules/battle/townlink.gd")
const Mode := preload("res://rules/battle/mode.gd")

const DAY := 864e5


## Whether champion c is in bed after a fall.
static func is_hurt(c: Variant) -> bool:
	if not c is Dictionary:
		return false
	var until: Variant = c.get("hurtUntil")
	return until != null and until > Clock.world_now()


## The same, by name.
static func in_bed(name: String) -> bool:
	return State.all_c().any(func(c: Dictionary) -> bool: return c.name == name and is_hurt(c))


## How long champion c stays in bed, in words; "" when they are well.
static func hurt_left(c: Dictionary) -> String:
	if not is_hurt(c):
		return ""
	# (As a trip's hours are told: span in mist.gd.)
	var h := maxf(0, ceilf((c.hurtUntil - Clock.world_now()) / 36e5))
	return Text.t("trip.dh", {d = floorf(h / 24), h = fmod(h, 24)}) if h >= 24 else Text.t("trip.h", {h = h})


## These champions of the town have fallen and live: they leave the party and their work for their bed. (Only bury() in
## burial.gd calls this.) list: [{c, at?}].
static func carry_home(list: Array) -> void:
	var S := State.S
	var all := list.map(func(x: Dictionary) -> Dictionary: return x.c)
	var names := all.map(func(c: Dictionary) -> String: return c.name)
	Link.leave_jobs.call(names)
	var stays := func(c: Dictionary) -> bool: return not all.any(func(o: Dictionary) -> bool: return is_same(o, c))
	S.champs = S.champs.filter(stays)
	S.bench = S.get("bench", []).filter(stays) + all
	for x: Dictionary in list:
		var c: Dictionary = x.c
		var at: Variant = x.get("at")
		var was: Variant = c.get("hurtUntil")
		c.hurtUntil = maxf(was if was else 0.0, (at if at else Clock.world_now()) + Mode.NORMAL.hurt * DAY)
		Link.report_town.call(Text.t("hurt.news.in", {name = c.name, days = Mode.NORMAL.hurt}))


## Which of these, who went down in a fight, live all the same. down: anything with a name.
static func woke(down: Array) -> Array:
	if not Mode.is_normal():
		return []
	return down.filter(func(d: Variant) -> bool: return State.all_c().any(func(c: Dictionary) -> bool: return c.name == d.name))


## What became of them, in words, and a friend's worry; "" for nobody. list: anything with a name. back: a trip has
## just ended. (It lasts longer than they lie in bed: by then they may have less left, or be up again.)
static func hurt_line(list: Array, back := false) -> String:
	var own := []
	for d: Variant in list:
		for c: Dictionary in State.all_c():
			if c.name == d.name:
				own.append(c)
				break
	var hurt := own.filter(is_hurt)
	# (Whoever lies longest first; of equals, in the order they came.)
	var order := {}
	for i in hurt.size():
		order[hurt[i].name] = i
	hurt.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		var x: float = a.get("hurtUntil", 0.0)
		var y: float = b.get("hurtUntil", 0.0)
		return x > y if x != y else order[a.name] < order[b.name])
	var well := own.filter(func(c: Dictionary) -> bool: return not is_hurt(c))
	var up := Text.t("hurt.up", {names = ", ".join(well.map(func(c: Dictionary) -> String: return c.name))}) if well else ""
	if not hurt:
		return up
	var names := hurt.map(func(c: Dictionary) -> String: return c.name)
	var whole: bool = ceilf((hurt[0].get("hurtUntil", 0.0) - Clock.world_now()) / DAY) >= Mode.NORMAL.hurt
	var line := (up + " " if up else "") + Text.t(
		"hurt.fell" if whole else "hurt.fellLeft", {names = ", ".join(names), days = Mode.NORMAL.hurt, left = hurt_left(hurt[0])}
	)
	var away: Array = State.S.trip.team if State.S.get("trip") and not back else []
	# (The closest friend of any of them who is on their feet, and in town.)
	var best := 29.0
	var worry := ""
	for n: String in names:
		for o: Dictionary in State.all_c():
			if not is_hurt(o) and not o.get("jail") and not away.has(o.name) and Rel.rel_v(o.name, n) > best:
				best = Rel.rel_v(o.name, n)
				worry = " " + Text.t("hurt.worry", {friend = o.name, name = n})
	return line + worry


## One hour of the town (hap_tick in rules/town/lodge.gd): whoever is well is up again.
static func heal_hour(time: float) -> void:
	var well := State.all_c().filter(func(c: Dictionary) -> bool:
		var until: Variant = c.get("hurtUntil")
		return until != null and until != 0 and until <= time)
	if not well:
		return
	for c: Dictionary in well:
		c.erase("hurtUntil")
		Link.report_town.call(Text.t("hurt.news.well", {name = c.name}), time)
	Link.back_to_work.call()
