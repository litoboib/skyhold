## What the road pays, deed by deed: the same as in loot.js.
extends SceneTree

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const State := preload("res://rules/core/state.gd")
const Clock := preload("res://rules/core/clock.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Burial := preload("res://rules/battle/burial.gd")
const JoinTown := preload("res://rules/battle/jointown.gd")
const Link := preload("res://rules/battle/townlink.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const Road := preload("res://rules/battle/road.gd")
const Device := preload("res://rules/town/device.gd")
const Money := preload("res://rules/town/money.gd")
const Town := preload("res://rules/town/town.gd")

var out := []


func _init() -> void:
	var name := OS.get_cmdline_user_args()[0]
	Device.folder = "res://user-loot-" + name
	JoinTown.join()
	Road.on = true
	Num.matched = true
	Clock.real = func() -> float: return 1.7e12
	Hooks.on("redraw", Town.tidy)
	State.saver = func() -> bool:
		Hooks.emit("save:prepare")
		return true
	var got := []
	for tale: Dictionary in JSON.parse_string(FileAccess.get_file_as_string("res://loot-%s.json" % name)):
		out = []
		State.S = tale.before
		State.RUN = {busy = false, hold = false, closed = false}
		Clock.set_world(State.S.wt)
		Dice.with_dice(int(tale.seed) + 1000, deeds.bind(int(tale.seed)))
		got.append(out)
	var to := FileAccess.open("res://loot-gd-%s.json" % name, FileAccess.WRITE)
	to.store_string(JSON.stringify(got, "", true, true))
	to.close()
	quit()


func note(what: String, more := {}) -> void:
	var road: Variant = State.S.get("road")
	var names := func(list: Array) -> Array:
		return list.filter(func(it: Variant) -> bool: return it != null).map(func(it: Dictionary) -> String: return it.n)
	var one := {
		what = what, money = Money.town_money() + Money.portal().held, stash = names.call(State.S.get("stash", [])),
		found = road.get("found", []).duplicate() if road else [],
		trips = road.trips.duplicate() if road and road.get("trips") else null,
		circles = road.circles.duplicate() if road else [], run = road != null and road.get("run") != null,
		haul = F.R.haul if F.R else 0.0, gear = names.call(F.R.gear) if F.R else [],
		chance = F.R.road.chance if F.R and F.R.road else null,
	}
	one.merge(more)
	out.append(one)


func at(p: Dictionary) -> void:
	F.R.lead.x = p.x
	F.R.lead.y = p.y


func clear() -> void:
	for g: F.Body in F.R.gobs.duplicate():
		if not g.dead:
			RaidHits.raid_hurt_gob(g, 999999, F.R.lead, "")
	note("cleared", {killed = F.R.killed})
	for c: Dictionary in F.R.map.chests:
		at(c)
		RaidFight.raid_step(0.02)
	for u in F.R.units:
		u.calm = 99.0
	note("finds")


func forget() -> void:
	Raid.raid_forget()
	State.RUN.busy = false


func deeds(seed_: int) -> void:
	note("before")
	for trip in 5:
		if trip == 4:
			State.S.wt += 86400000.0
			Clock.set_world(State.S.wt)
		Road.road_set_out()
		note("out")
		clear()
		if (trip + seed_) % 2:
			at(F.R.map.exit)
			Road.road_travel()
			note("in the Wood")
			clear()
			at(F.R.map.exit)
			if trip == 3:
				Road.road_travel()
				note("in the goblin town", {town = F.R.roadTown})
				forget()
				State.S.road.erase("run")
				Link.back_to_work.call()
				continue
		else:
			at(F.R.map.circle)
		var went := Road.road_travel(true)
		note("home", {went = went, again = Road.road_travel(true)})
	Road.road_set_out()
	for chance: float in [1.0, 0.5, 0.25, 0.125]:
		F.R.road.chance = chance
		for k: String in ["goblin_archer", "goblin_mage", "goblin_captain", "goblin"]:
			var g: F.Body = F.R.gobs[0]
			var got := {}
			var had := F.R.haul
			g.k = k
			for j in 1500:
				for it: Dictionary in Road.monster_loot(g):
					var b: String = it.get("b", it.k)
					got[b] = got.get(b, 0) + 1
			out.append({what = "dice", k = k, chance = chance, n = 1500, crystals = F.R.haul - had, got = got})
	F.R.haul = 6.0
	F.R.gear = [Inventory.new_item(1)]
	F.R.gear[0].n = "Carried"
	var worn := []
	for c: Dictionary in State.S.champs:
		worn.append_array(Burial.worn(c).map(func(it: Dictionary) -> String: return it.n))
	note("laden", {worn = worn})
	for u in F.R.units:
		u.dead = true
	RaidFight.raid_step(0.02)
	note("lost", {over = F.R.over, result = F.R.result, left = State.S.champs.size()})
	forget()
	out.append({what = "the dice after", at = Dice.rand()})
