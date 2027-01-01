## What a battle leaves behind for those who went (runResult in js/combat.js): the dead and their gear, sagas, courage,
## friendships, and who will not go again.
extends RefCounted

const Num := preload("res://rules/core/num.gd")

const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Text := preload("res://rules/core/text.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Units := preload("res://rules/core/units.gd")
const Burial := preload("res://rules/battle/burial.gd")
const Link := preload("res://rules/battle/townlink.gd")
const Hurt := preload("res://rules/battle/hurt.gd")
const Mode := preload("res://rules/battle/mode.gd")


## A name for champion c's weapon that no other weapon in town has, while there are any left.
static func _saga_title(c: Dictionary) -> String:
	var all: Array = State.S.stash.duplicate() if State.S.get("stash") else []
	for o: Dictionary in State.all_c():
		all += Burial.worn(o)
	var taken := []
	for it: Variant in all:
		if it and it.get("saga") and it.saga.get("title"):
			taken.append(it.saga.title)
	var names := []
	for i in 4:
		names.append(Text.t("inv.saga." + str((Num.length(c.name) + i) % 4)))
	for n: String in names:
		if not taken.has(n):
			return n
	return names[0]


static func _num(c: Dictionary, key: String, or_else: float) -> float:
	var v: Variant = c.get(key)
	return or_else if v == null else v


## w: won. team: {name, c, hp}, hp 0 for the dead, wherever they are now: a trip's party may have been moved to the reserve
## meanwhile. buried: the dead have already left the town's books.
static func run_result(w: bool, team: Array, L: float, buried := false) -> String:
	var S := State.S
	var down := team.filter(func(o: Dictionary) -> bool: return o.hp <= 0)
	if team:
		var left := team.size() - down.size()
		Link.report_town.call(Text.t(
			"raid.news.mist" if buried else "raid.news.won" if w else "raid.news.back",
			{level = L, left = Mode.tm("raid.news.leftOne" if left == 1 else "raid.news.left", {n = left})}
		))
	var buried_now: Variant = null
	if not buried:
		buried_now = Burial.bury(down.map(func(o: Dictionary) -> Dictionary: return o.c), {L = L, by = "fight"})
	# (In a Normal town whoever fell lives, hurt: they are none of the dead, hurt.gd.)
	var hurt := Hurt.woke(down)
	# (Nor is someone who was well again, and has left the town since.)
	var dead := [] if Mode.is_normal() else down
	var k := down.size() if Mode.NORMAL.fear else dead.size()
	var fell: Array = buried_now if buried_now != null else dead.map(func(o: Dictionary) -> Dictionary: return o.c)
	var names := {}
	for o: Dictionary in team:
		names[o.name] = true
	var in_team := func(c: Dictionary) -> bool: return names.has(c.name)
	var went := State.all_c().filter(func(c: Dictionary) -> bool:
		return names.has(c.name) and (
			(w and Mode.NORMAL.credit) or not hurt.any(func(o: Dictionary) -> bool: return o.name == c.name)))
	var gear := Burial.gear_found_line(fell)
	# Only count available reserves. A job is already a posting.
	for c: Dictionary in Link.free_reserve.call():
		if Units.fearful(c) or names.has(c.name):
			continue
		c.missedRuns = minf(3, _num(c, "missedRuns", 0) + 1)
		if c.missedRuns == 3:
			Rel.remember(c, {kind = "wait"})
	for c: Dictionary in went:
		var weapon: Variant = c.eq.get("main") if c.get("eq") else null
		if weapon and w:
			var saga: Dictionary = State.have(weapon, "saga", {victories = 0.0, bearers = []})
			saga.victories += 1
			if not saga.bearers.has(c.name):
				saga.bearers = (saga.bearers + [c.name]).slice(-8)
			if not saga.get("title") and (saga.victories >= 5 or weapon.get("g") == "legendary"):
				saga.title = _saga_title(c)
				weapon.n = saga.title + " · " + weapon.n
		Link.legend_after.call(c, w)
		c.erase("missedRuns")
		Rel.remember(c, {kind = "win" if w else "loss", floor = L})
	var grief := []
	if not buried:
		for d: Dictionary in fell:
			grief += Rel.grief_for(d.name, 1)
	Rel.bond_pairs(went, 6 if w else 3)
	for c: Dictionary in went:
		if w:
			c.wins = _num(c, "wins", 0) + 1
		c.hap = clampf(_num(c, "hap", 50) + (5.0 if w else -8.0) - 4 * k, 0, 100)
		c.rs = clampf(_num(c, "rs", 50) + ((2.0 if k else 6.0) if w else -4.0) - 5 * k, 0, 100)
	for c: Dictionary in State.all_c():
		if not names.has(c.name):
			var lv := _num(c, "lv", 1)
			var f := k * 8 * maxf(0.4, 1 - 0.1 * (c.star - 1) - 0.01 * ((lv if lv else 1.0) - 1))
			c.rs = clampf(_num(c, "rs", 50) - f + (2.0 if w and not k else 0.0), 0, 100)
	for c: Dictionary in State.all_c():
		if c.get("legend") == "emberlyn":
			c.rs = maxf(40, _num(c, "rs", 50))
	# Those who will not go again, or not together, step back from the party.
	var together: Array = S.champs.filter(in_team)
	var scared := together.filter(Units.fearful)
	_step_back(scared)
	var left := together.filter(func(c: Dictionary) -> bool: return not Units.fearful(c))
	var rivals := []  # [who leaves, whom they will not go with]
	for a: Dictionary in left:
		for b: Dictionary in left:
			if a.name < b.name and Rel.rel_v(a.name, b.name) <= -30:
				var goes := a if _num(a, "wins", 0) <= _num(b, "wins", 0) else b
				if not rivals.any(func(x: Array) -> bool: return x[0].name == goes.name):
					rivals.append([goes, b if is_same(goes, a) else a])
	_step_back(rivals.map(func(x: Array) -> Dictionary: return x[0]))
	var called := func(list: Array) -> String:
		return Text.joined(list.map(func(c: Dictionary) -> String: return c.name))
	var m := ""
	if hurt:
		m += Hurt.hurt_line(hurt, buried)
	if dead:
		m += Text.t("raid.fallen", {names = called.call(dead), gear = gear})
	if scared:
		m += " " + Text.t("raid.afraidMany" if scared.size() > 1 else "raid.afraidOne", {names = called.call(scared)})
	if grief:
		m += " " + Text.joined(grief.slice(0, 3), " ")
	for x: Array in rivals:
		m += " " + Text.t("raid.rival", {a = x[0].name, b = x[1].name})
	return m.strip_edges()


## These leave the party for the reserve.
static func _step_back(who: Array) -> void:
	if not who:
		return
	var names := who.map(func(c: Dictionary) -> String: return c.name)
	State.S.champs = State.S.champs.filter(func(c: Dictionary) -> bool: return not names.has(c.name))
	State.S.bench = State.S.get("bench", []) + who
