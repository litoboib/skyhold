## Walks on the road with the town's real files (rules/town/state.gd, deathnote.gd): the game is killed on the way and opens
## again, twice each time; and the setting is off. A line for each "BAD".
extends SceneTree

const Clock := preload("res://rules/core/clock.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Dice := preload("res://rules/core/dice.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Burial := preload("res://rules/battle/burial.gd")
const F := preload("res://rules/battle/fight.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const Road := preload("res://rules/battle/road.gd")
const RoadLand := preload("res://rules/battle/roadland.gd")
const Trip := preload("res://rules/battle/trip.gd")
const Device := preload("res://rules/town/device.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Money := preload("res://rules/town/money.gd")
const Notes := preload("res://rules/town/deathnote.gd")
const Opening := preload("res://rules/town/opening.gd")
const St := preload("res://rules/town/state.gd")
const Town := preload("res://rules/town/town.gd")
const Units := preload("res://rules/town/units.gd")

const HOUR := 3600000.0
var time := 1780304400000.0
var bad := 0
var good := 0


func check(what: String, ok: bool) -> void:
	if ok:
		good += 1
	else:
		bad += 1
		print("BAD  ", what)


func _init() -> void:
	Device.folder = "res://user-road"
	Device.offset = func(_at: float) -> float: return 0.0
	Device.clock = func() -> float: return time
	Clock.real = Device.clock
	Clock.clock_held(func() -> bool: return true)
	check("the setting is off unless somebody turns it on", not Road.on)
	for m in get_script().get_script_method_list():
		if m.name.begins_with("test_"):
			Dice.seed_with(m.name)
			wipe()
			Road.on = true
			call(m.name)
			close()
	wipe()
	print("%d checks good, %d bad" % [good, bad])
	quit()


func wipe() -> void:
	if DirAccess.dir_exists_absolute(Device.folder):
		for f in DirAccess.get_files_at(Device.folder):
			DirAccess.remove_absolute(Device.folder.path_join(f))


func close() -> void:
	Raid.raid_forget()
	St.battle = null
	St.S = {}


## The game is killed as it stands and opened again, in the order docs/proposals/GODOT_ROAD.md tells. Gives who had fallen.
func reopen() -> Array:
	close()
	St.closed = false
	St.busy = false
	St.hold = false
	Notes._known = false
	Notes._open = []
	Notes._unkept = []
	var s: Variant = St.load_town()
	if s == null:
		return ["no town"]
	St.S = s
	var fell := Burial.bury_left()
	Trip.recover_mist()
	Road.road_upgrade()
	Town.tidy()
	Lodge.hap_tick()
	St.finish_load()
	Road.road_resume()
	return fell


func found() -> void:
	St.closed = false
	St.busy = false
	St.load_town()
	St.S = St.fresh()
	Opening.found_plain("Aria")
	St.S.manaCrystals = 100.0
	Notes.read_notes()
	Town.tidy()
	St.finish_load()
	St.save()


func names() -> Array:
	return St.all_c().map(func(c: Dictionary) -> String: return c.name)


func graves(n: String) -> int:
	return St.S.get("fallen", []).filter(func(f: Dictionary) -> bool: return f.n == n).size()


func money() -> float:
	return Money.town_money() + Money.portal().held


func files() -> Array:
	return [Device.read(St.TOWN), Device.read(St.GOOD)]


func put_back(was: Array) -> void:
	Device.write(St.TOWN, was[0])
	Device.write(St.GOOD, was[1])


## All there is to a walk: where, who and how they are, what is on the ground and what it has brought.
func whole() -> String:
	var r := F.R
	if not r:
		return "no walk"
	var all := []
	for o: F.Body in r.units + r.gobs:
		all.append([
			o.name, o.k, o.x, o.y, o.hp, o.mp, o.dead, o.aggro, o.calm, o.cd, o.back, o.denSleeper, o.dots.size(),
			r.units.find(o.tgt) if o.tgt else -9,
		])
	return JSON.stringify([
		r.t, r.road, r.roadTown, all, r.loot, r.haul, r.gear, r.map.get("start"), r.map.get("exit"), r.map.grid.size(), Array(r.fog.seen).count(1),
		r.map.camps.map(func(k: Dictionary) -> bool: return k.freed), r.map.chests.map(func(c: Dictionary) -> bool: return c.open),
	], "", true, true)


func at(p: Dictionary) -> void:
	for u in F.R.units:
		u.x = p.x
		u.y = p.y


func calm() -> void:
	for u in F.R.units:
		u.calm = 99.0


func steps(n: int) -> void:
	for i in n:
		RaidFight.raid_step(0.05)


## Into a fight with the camp of five, which has begun and in which one monster has fallen.
func fight() -> void:
	Road.road_set_out()
	var g: F.Body = F.R.gobs[5]
	at({x = g.x, y = g.y + 120})
	steps(30)
	RaidHits.raid_hurt_gob(g, 99999, F.R.lead, "")
	steps(3)


## The last of the party falls to the first monster's blows, and the fight goes on.
func strike() -> String:
	var u: F.Body = F.R.units.back()
	for i in 100:
		if u.dead:
			break
		RaidHits.raid_hurt_unit(u, 999.0, F.R.gobs[0])
	RaidFight.raid_step(0.05)
	return u.name if u.dead else ""


## Opened again twice, the walk is the same each time.
func same_twice(what: String) -> void:
	St.save()
	var was := whole()
	for i in 2:
		check("%s, opened again (%d): nobody fell of it" % [what, i + 1], reopen() == [] and St.problem == "")
		check("%s, opened again (%d): the same walk" % [what, i + 1], whole() == was)
		check("%s, opened again (%d): the champions are the town's" % [what, i + 1], F.R != null and F.R.units.all(
			func(u: F.Body) -> bool: return u.dead or is_same(u.c, St.champion(u.name))
		))


func test_killed_in_a_fight() -> void:
	found()
	fight()
	check("a fight is on, one is down, and it left a crystal", (
		F.R.gobs.any(func(g: F.Body) -> bool: return not g.dead and g.aggro) and F.R.killed == 1 and F.R.haul == 1
	))
	var before := money()
	same_twice("in a fight")
	check("a heap lies on the ground", F.R.loot.size() >= 1 and F.R.loot[0].n == 1)
	RaidHits.raid_hurt_gob(F.R.gobs[5], 99999, F.R.lead, "")
	check("who fell once does not fall again", F.R.killed == 1 and F.R.haul == 1 and money() == before)
	# (Killed without a last save: what is on the disk is at most two seconds old.)
	steps(60)
	var t := F.R.t
	reopen()
	check("killed without a word, at most two seconds are gone", F.R != null and F.R.t <= t and F.R.t > t - 2.1)


## A walk saved before the goblins became more and stronger (30 December 2026) goes on with those it had.
func test_a_walk_from_before_it_was_tougher() -> void:
	found()
	var trail: Dictionary = Road.trail()
	var layout: Dictionary = Tables.of("roadtable").ROAD_LAYOUTS[trail.areas[0]]
	var now := [layout.groups, trail.foes]
	layout.groups = [now[0][0].slice(0, 1), now[0][1].slice(0, 2), now[0][2].slice(0, 3), now[0][3].slice(0, 2)]
	trail.foes = [{hp = 1.0, atk = 1.0}, {hp = 1.0, atk = 1.0}]
	Road.road_set_out()
	var g: F.Body = F.R.gobs[3]
	at({x = g.x, y = g.y + 120})
	steps(30)
	RaidHits.raid_hurt_gob(g, 99999, F.R.lead, "")
	steps(3)
	St.save()
	var was := whole()
	layout.groups = now[0]
	trail.foes = now[1]
	reopen()
	# (Counted without the side path's own, which came later still and are the table's as it is now.)
	var own := func() -> int: return F.R.gobs.filter(func(o: F.Body) -> bool: return not F.R.map.camps[o.camp].get("side")).size()
	check("a walk from before opens as it was, with its eight goblins", F.R != null and own.call() == 8 and whole() == was)
	same_twice("a walk from before")
	for i in 400:
		if F.R and not F.R.over:
			RaidFight.raid_step(0.05)
	check("and its fight goes on", F.R.t > 20)
	Raid.raid_forget()
	State.RUN.busy = false
	St.S.road.erase("run")
	Road.road_set_out()
	check("the next walk has the new thirteen", own.call() == 13)


## With nothing to save it for, the walk is still saved every other second.
func test_killed_while_walking() -> void:
	found()
	Road.road_set_out()
	Road.road_walk(true)
	steps(70)
	var t := F.R.t
	check("on their way, nobody met", F.R.killed == 0 and t > 3.4)
	for i in 2:
		reopen()
		check("killed while walking, at most two seconds are gone", F.R != null and F.R.t > 3.4 - 2.1)


func test_the_den_sleeps() -> void:
	found()
	Road.road_set_out()
	at(F.R.map.exit)
	calm()
	Road.road_travel()
	var up := func() -> Array: return F.R.gobs.filter(func(g: F.Body) -> bool: return g.aggro)
	at({x = 1640.0, y = 1350.0})
	steps(1)
	check("the den's three sleep on beside the party", up.call().is_empty() and [9, 10, 11].all(func(i: int) -> bool: return F.R.gobs[i].denSleeper))
	at({x = 1450.0, y = 1450.0})
	steps(1)
	check("the lookout wakes them", up.call().size() == 4 and up.call().all(func(g: F.Body) -> bool: return not g.denSleeper))
	same_twice("with the den awake")


func test_a_guarded_find() -> void:
	found()
	Road.road_set_out()
	var c: Dictionary = F.R.map.chests[1]
	var before := money()
	at(c)
	steps(1)
	check("guarded, it stays shut", not c.open and c.blocked and money() == before)
	for g in F.R.gobs.filter(func(o: F.Body) -> bool: return o.camp == c.guard):
		RaidHits.raid_hurt_gob(g, 99999, F.R.lead, "")
	at(c)
	steps(1)
	check("without its guards it opens and pays", c.open and money() == before + 10)
	c.open = false
	at(c)
	steps(1)
	check("but once in a town", c.open and money() == before + 10)


func test_one_falls_on_the_way() -> void:
	found()
	fight()
	var n := strike()
	for g in F.R.gobs:
		g.aggro = false
	at(F.R.map.exit)
	calm()
	var party: int = F.R.units.size()
	check("into the Wood without them", Road.road_travel() and F.R.units.size() == party - 1)
	check("they are buried as the others go on", n and graves(n) == 1 and not names().has(n))
	for i in 2:
		check("and stay so", reopen() == [] and graves(n) == 1 and not names().has(n) and F.R.units.size() == party - 1)


## A death on the road is a death in a dungeon: friends mourn, and one time in four some of the gear is found. (Whether the
## game was closed in between makes no difference: the second half of them are opened again before they go home.)
func test_who_falls_is_mourned() -> void:
	var found_gear := [0, 0]
	var mourned := [0, 0]
	for i in 80:
		var again: int = i / 40
		wipe()
		close()
		found()
		var a: String = St.S.champs[0].name
		var b: String = St.S.champs.back().name
		var pair := [a, b]
		pair.sort()
		St.S.rel = {"|".join(pair): 40.0}
		var stash: int = St.S.get("stash", []).size()
		Road.road_set_out()
		for u in F.R.units:
			if u.name == b:
				u.hp = 0.0
				u.dead = true
		steps(1)
		if again:
			reopen()
		at(F.R.map.circle)
		calm()
		Road.road_travel(true)
		mourned[again] += int(St.champion(a).get("grief") != null and St.champion(a).grief.n == b and graves(b) == 1)
		found_gear[again] += int(St.S.get("stash", []).size() > stash)
	check("friends mourn who fell on the road: %s of 40 and 40" % [mourned], mourned == [40, 40])
	check("one time in four some gear is found: %s of 40 and 40" % [found_gear], found_gear.all(func(n: int) -> bool: return n > 2 and n < 20))


## What fell last is on the disk before the next step.
func test_a_kill_is_saved_at_once() -> void:
	found()
	fight()
	var g: F.Body = F.R.gobs[6]
	RaidHits.raid_hurt_gob(g, 99999, F.R.lead, "")
	var haul := F.R.haul
	var gear: int = F.R.gear.size()
	reopen()
	check("a kill is saved at once, with what it left", F.R.gobs[6].dead and F.R.killed == 2 and F.R.haul == haul and F.R.gear.size() == gear)


func test_killed_just_after_a_death() -> void:
	found()
	fight()
	St.save()
	var older := files()
	var all := names()
	var n := strike()
	check("one fell on the road and the walk goes on", n and not F.R.over and F.R.units.size() > 1)
	for i in 2:
		var fell := reopen()
		check("dead at once (%d)" % i, fell == ([n] if i == 0 else []) and not names().has(n) and graves(n) == 1)
		check("and on the walk too (%d)" % i, F.R != null and F.R.units.any(func(u: F.Body) -> bool: return u.name == n and u.dead))
		check("the others go on (%d)" % i, F.R.units.any(func(u: F.Body) -> bool: return not u.dead) and names().size() == all.size() - 1)
	put_back(older)
	reopen()
	check("an older copy does not bring them back", not names().has(n) and graves(n) == 1)
	check("nor on its walk", F.R != null and F.R.units.any(func(u: F.Body) -> bool: return u.name == n and u.dead))
	reopen()
	check("nor the next time", not names().has(n) and graves(n) == 1 and F.R.units.any(func(u: F.Body) -> bool: return u.name == n and u.dead))


func test_everybody_falls() -> void:
	found()
	fight()
	F.R.haul = 9.0
	F.R.gear = [Inventory.new_item(1)]
	F.R.gear[0].n = "Carried"
	St.save()
	var older := files()
	var before := money()
	for u in F.R.units:
		RaidHits.raid_hurt_unit(u, 99999.0, F.R.gobs[0])
		for i in 100:
			if not u.dead:
				RaidHits.raid_hurt_unit(u, 99999.0, F.R.gobs[0])
	RaidFight.raid_step(0.05)
	check("the party is lost", F.R.over and F.R.result and St.S.champs.is_empty())
	# (Some of what they wore may be found; never what they carried from the road.)
	var stash := JSON.stringify(St.S.get("stash", []))
	check("what they carried is lost", not stash.contains("Carried"))
	for i in 2:
		reopen()
		check("opened again there is no walk, and nothing was paid", (
			F.R == null and not St.S.road.has("run") and money() == before and JSON.stringify(St.S.get("stash", [])) == stash and St.S.champs.is_empty()
		))
	put_back(older)
	reopen()
	check("an older copy brings neither them nor the walk back", F.R == null and St.S.champs.is_empty() and money() == before)


func test_killed_on_a_circle() -> void:
	found()
	Road.road_set_out()
	at(F.R.map.circle)
	steps(2)
	check("the circle is open", Road.road_open(0) and St.S.road.circles == [0.0])
	same_twice("on a circle")
	check("it stays open", St.S.road.circles == [0.0] and Road.road_open(0))
	steps(5)
	check("and opens only once", St.S.road.circles == [0.0])
	# The purse beside it pays once, however often the game is opened.
	var before := money()
	at(F.R.map.chests[0])
	steps(1)
	check("the purse pays", money() == before + 10)
	for i in 2:
		reopen()
		steps(1)
		check("and never again", money() == before + 10 and F.R.map.chests[0].open)


func test_killed_on_the_way_home() -> void:
	found()
	fight()
	F.R.haul = 7.0
	F.R.gear = [Inventory.new_item(1)]
	for g in F.R.gobs:
		g.aggro = false
	at(F.R.map.circle)
	calm()
	var before := money()
	var stash: int = St.S.get("stash", []).size()
	same_twice("on the way home")
	var older := files()
	check("home", Road.road_travel(true) and F.R == null and not St.S.road.has("run"))
	for i in 2:
		check("paid once (%d)" % i, money() == before + 7 and St.S.stash.size() == stash + 1 and F.R == null)
		check("no way back to it (%d)" % i, not Road.road_travel(true) and not Road.road_resume())
		reopen()
	put_back(older)
	reopen()
	check("in an older copy they are on the way, and unpaid", F.R != null and F.R.haul == 7 and money() == before)
	calm()
	Road.road_travel(true)
	check("and are paid once there too", money() == before + 7 and St.S.stash.size() == stash + 1)


func test_killed_in_the_wood_and_in_the_goblin_town() -> void:
	found()
	Road.road_set_out()
	F.R.units[0].hp -= 11
	F.R.units[0].mp = 3.0
	at(F.R.map.exit)
	calm()
	check("into the Wood", Road.road_travel() and F.R.road.i == 1 and F.R.units[0].mp == 3 and F.R.units[0].hp == F.R.units[0].max - 11)
	same_twice("in the Wood")
	F.R.haul = 5.0
	at(F.R.map.exit)
	calm()
	var before := money()
	check("into the goblin town", Road.road_travel() and F.R.roadTown and not F.R.road and money() == before + 5)
	same_twice("in the goblin town")
	check("with the houses of it", F.R.map.houses.size() > 0 and F.R.mode == "raid" and money() == before + 5)
	RaidHits.raid_hurt_gob(F.R.gobs[0], 99999, F.R.lead, "")
	reopen()
	check("a kill there is saved at once", F.R.gobs[0].dead and F.R.killed == 1)
	# (The battle ends, and with it the walk.)
	F.R.over = true
	St.save()
	reopen()
	check("a finished battle is not begun again", F.R == null and not St.S.road.has("run"))


func test_the_setting_is_off() -> void:
	found()
	Road.on = false
	check("the gate is shut", not Road.road_gate(180.0) and not Road.road_ready())
	check("nobody sets out", not Road.road_set_out() and F.R == null and not St.S.has("road") and not St.busy)
	Road.on = true
	check("and open with it on", Road.road_gate(180.0) and not Road.road_gate(90.0) and Road.road_ready())
	fight()
	St.save()
	var was := whole()
	Road.on = false
	reopen()
	check("a walk already begun goes on", whole() == was)
	for g in F.R.gobs:
		g.aggro = false
	at(F.R.map.exit)
	calm()
	check("from area to area", Road.road_travel() and F.R.road.i == 1)
	at(F.R.map.circle)
	calm()
	steps(1)
	check("and home", Road.road_travel(true) and F.R == null)
	check("but nobody sets out again, from the gate or a circle", not Road.road_set_out() and not Road.road_set_out(1))
	# (The goblin town by the tower is as ever: no walk of it in the save.)
	Raid.start_dungeon(1)
	steps(20)
	for g in F.R.gobs.slice(0, 30):
		RaidHits.raid_hurt_gob(g, 99999, F.R.lead, "")
	check("(monsters there leave gear)", F.R.gear.size() > 0)
	check("a battle from the tower is not saved", F.R != null and not F.R.roadTown and F.R.loot.is_empty() and not St.S.road.has("run"))
	reopen()
	check("nor begun again", F.R == null)


## The three stops as the map of the road shows them (js/roadview.js).
func test_the_map_of_the_road() -> void:
	found()
	var tell := func() -> String:
		return " ".join(Road.road_stops().map(func(o: Dictionary) -> String: return o.state + ("+" if o.jump else "") + ("" if o.name else "?")))
	check("at first only the Fields are known", tell.call() == "next unknown? unknown?")
	Road.road_set_out()
	check("in the Fields", tell.call() == "here next unknown?" and Road.under_way())
	at(F.R.map.circle)
	steps(1)
	at(F.R.map.exit)
	calm()
	Road.road_travel()
	check("in the Wood", tell.call() == "reached here next")
	at(F.R.map.exit)
	calm()
	steps(1)
	Road.road_travel(true)
	check("at the gate, with two circles open", tell.call() == "reached+ reached reached+" and not Road.under_way())
	check("from the last circle they stand at the Wood's way out", Road.road_set_out(2) and F.R.road.i == 1 and Road.road_near(F.R.map.exit))


func test_old_saves() -> void:
	found()
	var champs := names()
	reopen()
	check("a save from before the road opens", St.problem == "" and names() == champs and not St.S.has("road") and F.R == null)
	St.S.road = {circles = [0.0, 1.0, 2.0, 3.0, 4.0], reached = 3.0}
	St.save()
	reopen()
	check("the first trial's circles: only the town's is kept of the later ones", St.S.road.circles == [0.0, 1.0, 2.0] and St.S.road.reached == 1 and St.S.road.version == 2)
	reopen()
	check("and that only once", St.S.road.circles == [0.0, 1.0, 2.0] and Road.road_open(2))
	# A walk on the first trial strip ends on its own ground.
	Road.road_set_out()
	F.R.road.erase("layout")
	F.R.road.erase("chance")
	F.R.snares = [{x = 1.0, y = 1.0, placed = true, from = 0.0, arm = 0.4, r = 24.0, end = 9e9}]
	St.save()
	St.S.road.run.freed = [true]
	St.S.road.run.open = [false]
	St.S.road.run.start = null
	var raw := St.pack(St.S)
	put_back([raw, raw])
	reopen()
	check("a walk on the first strip goes on there", F.R != null and F.R.map.tiles.size() > 0 and F.R.map.camps[0].freed and F.R.snares.is_empty() and F.R.road.chance == 0.5)
	# Damaged walks: nobody dies of it, and the party can set out again.
	Road.road_set_out()
	var whole_run: Dictionary = St.S.road.run
	var n := 0
	for harm: Callable in [
		func(run: Dictionary) -> void: run.erase("battle"),
		func(run: Dictionary) -> void: run.battle.vals.pop_back(),
		func(run: Dictionary) -> void: run.battle = {ref = 99.0},
		func(run: Dictionary) -> void: run.erase("freed"),
		func(run: Dictionary) -> void: run.seen = 4.0,
	]:
		var run := whole_run.duplicate(true)
		harm.call(run)
		St.S.road.run = run
		raw = St.pack(St.S)
		put_back([raw, raw])
		n += 1
		check("a damaged walk (%d) is over and nobody dies of it" % n, reopen() == [] and F.R == null and not St.S.road.has("run") and names() == champs)
	check("the party can go again", Road.road_set_out() and F.R != null)


## Time runs out for the tax while the game is closed on the way: jail waits until they are home, and nobody is buried.
func test_jail_waits() -> void:
	found()
	var c: Dictionary = St.S.champs[1]
	var all := names()
	St.S.hapT = Clock.world_now()
	c.life = {coin = 0.0, trust = 0.0, training = 0.0, room = "x"}
	c.tax = {at = Clock.world_now(), asked = Clock.world_now(), hours = 1000.0}
	Road.road_set_out()
	St.save()
	St.S.hapT -= 5 * HOUR
	St.save()
	reopen()
	check("the walk goes on", F.R != null and F.R.units.all(func(u: F.Body) -> bool: return not u.dead))
	check("and no hour of the town has passed", not St.champion(c.name).get("jail") and St.S.hapT < Clock.world_now() - 4 * HOUR)
	at(F.R.map.entrance)
	calm()
	check("they go home", Road.road_travel(true))
	Lodge.hap_tick()
	check("all of them live", names() == all and not St.S.get("fallen"))
	check("and now the hours pass", St.S.hapT > Clock.world_now() - HOUR)


## A walk saved by an earlier trial, with somebody of it in jail since.
func test_in_jail_by_now() -> void:
	found()
	Road.road_set_out()
	var c: Dictionary = F.R.lead.c
	c.jail = {at = Clock.world_now(), debt = 1000.0}
	St.save()
	reopen()
	check("they walk on without who is in jail", F.R != null and F.R.units.size() == St.S.champs.size() - 1 and F.R.units.has(F.R.lead))
	at(F.R.map.entrance)
	calm()
	Road.road_travel(true)
	check("who is alive, and in no grave", names().has(c.name) and graves(c.name) == 0)


func test_work_waits() -> void:
	found()
	var n: String = St.S.champs[0].name
	St.S.lodge.chefs[0] = n
	St.S.lodge.rooms = St.S.lodge.rooms.map(func(r: Variant) -> Variant: return null if r == n else r)
	Road.road_set_out()
	for i in 3:
		St.save()
		reopen()
	check("their work waits through every reopening", St.S.lodge.chefs[0] == null and St.S.posts.size() == 1)
	check("and is told of once", St.S.journal.news.filter(func(x: Dictionary) -> bool: return x.line.contains(n) and x.line.contains("waits")).size() == 1)
	at(F.R.map.entrance)
	calm()
	Road.road_travel(true)
	check("then they go back to it", St.S.lodge.chefs[0] == n)
