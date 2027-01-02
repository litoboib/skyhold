## Where shooters and healers stand while the player walks the leader about in a fight (behind() in fightstand.gd): and
## the follower who goes after a last archer until the leader walks off (delve.gd): three cases of tests/rules/fightstand.test.js, on open ground. Run by stand.js; a line for each "BAD".
extends SceneTree

const Clock := preload("res://rules/core/clock.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Units := preload("res://rules/core/units.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Delve := preload("res://rules/battle/delve.gd")
const F := preload("res://rules/battle/fight.gd")
const FightStand := preload("res://rules/battle/fightstand.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const Device := preload("res://rules/town/device.gd")
const Opening := preload("res://rules/town/opening.gd")
const St := preload("res://rules/town/state.gd")

var bad := 0
var tank: F.Body
var healer: F.Body
var archer: F.Body


func check(what: String, ok: bool) -> void:
	bad += int(not ok)
	print("good  " if ok else "BAD  ", what)


func _init() -> void:
	Device.folder = "res://user-stand"
	Clock.clock_held(func() -> bool: return true)
	led()
	Raid.raid_forget()
	asleep()
	Raid.raid_forget()
	left()
	Raid.raid_forget()
	print("%d bad" % bad)
	quit()


# A tank, a healer and an archer on level 1, and no monster but those a case makes.
func stage(seed_: String) -> void:
	Dice.seed_with(seed_)
	St.S = St.fresh()
	Opening.found_plain("Bram")
	St.finish_load()
	var like: Dictionary = St.S.champs[0]
	St.S.champs = [["Bram", "tank", ""], ["Ilse", "healer", ""], ["Wren", "damage", "Archer"]].map(func(w: Array) -> Dictionary:
		var c := like.duplicate(true)
		c.merge({name = w[0], role = w[1], cls = w[2], hero = false, star = 1.0, tier = 1.0, eq = {}}, true)
		Inventory.ensure_inv(c)
		return c)
	St.S.bench = []
	St.busy = false
	St.S.formation = "ranks"
	Raid.start_dungeon(1)
	var R := F.R
	R.walled = false  # (open ground: no house stands in these scenes)
	R.gobs.clear()
	R.map.chests = []
	tank = R.units[0]
	healer = R.units[1]
	archer = R.units[2]
	for u in R.units:
		for clock in ["scd", "ccd", "kcd", "bcd", "wcd"]:
			u.set(clock, 1e6)
		for id: String in u.c.get("heals", ["mend"]) + u.c.get("dskills", []) + u.c.get("sskills", []) + Units.spells_of(u.c).map(func(sp: Dictionary) -> String: return sp.n):
			u.hcd[id] = 1e6
		u.rcd = 1e6
	R.lead = tank


# A goblin that does no harm and cannot be killed.
func foe(x: float, y: float, more := {}) -> F.Body:
	var g := F.Body.new()
	var is_ := {k = "goblin", x = x, y = y, hx = x, hy = y, aggro = true, hp = 1e6, max = 1e6, cd = 1e6, mcd = 1.0, agi = -1e3, tgt = tank}
	is_.merge(more, true)
	for key: String in is_:
		g.set(key, is_[key])
	g.threat = {tank: 1e6}
	F.R.gobs.append(g)
	return g


func put(u: F.Body, x: float, y: float) -> void:
	u.x = x
	u.y = y
	u.home = null


# The player leads the tank away from a goblin that comes after him: the way the party looks is now away from it, and
# "behind him" in the party's shape would be at the goblin.
func led() -> void:
	stage("walked")
	put(tank, 450, 1400)
	put(healer, 480, 1460)
	put(archer, 420, 1460)
	tank.cd = 1e6
	archer.cd = 0.0
	F.R.dir = {x = 0.0, y = -1.0}
	var g := foe(450, 1370, {spd = 80.0})
	var all := 0.0
	var front := 0.0
	var close := 0.0
	for i in 100:
		RaidFight.raid_step(0.05)
		Delve.delve_tap(tank.x, tank.y + 40, false, false, true)
		if i < 20:
			continue
		for u: F.Body in [healer, archer]:
			all += 1
			front += float(F.rdist(u, g) < F.rdist(tank, g))
			close += float(F.rdist(u, g) < Tables.RAID.kiteAt)
	check("the leader is walked about: they fight on from behind the tank (in front %.2f, too close %.2f)" % [front / all, close / all], front / all < 0.05 and close / all < 0.2)
	check("and they shoot on", g.hp < 1e6)
	check("the tank did walk (to %.0f)" % tank.y, tank.y > 1600)


func asleep() -> void:
	stage("asleep")
	put(tank, 450, 1400)
	F.R.dest = {x = 450.0, y = 1440.0}
	var g := foe(450, 1370)
	var spots := func() -> Array: return [healer, archer].map(func(u: F.Body) -> Variant: return FightStand.behind(u, u, [g], F.R.units))
	var free: Array = spots.call()
	var s := foe(450, 1590, {aggro = false, tgt = null})
	var off := func(p: Variant) -> float: return F.rdist(p, s) if p else -1.0
	free = free.map(off)
	var kept: Array = spots.call().map(off)
	var at: float = Tables.RAID.aggroR
	check("one of them would have woken the sleeper: %s" % [free], free.min() >= 0 and free.min() < at)
	check("and does not: %s" % [kept], kept.min() > at)


# An archer shoots at the tank from where nobody who holds can reach it: the fighter who follows goes after it, and
# drops it as soon as the player walks the tank away.
func left() -> void:
	stage("leave")
	put(tank, 450, 900)
	put(healer, 480, 956)
	put(archer, 420, 956)
	archer.beh = "melee"
	for u: F.Body in F.R.units:
		u.cd = 1e6
	F.R.dir = {x = 0.0, y = -1.0}
	var g := foe(450, 752, {rng = 150.0})
	var run := func(secs: float) -> void:
		for i in roundi(secs / 0.05):
			RaidFight.raid_step(0.05)
	run.call(2.0)
	check("the last archer is gone after", archer.hunt == g)
	Delve.delve_tap(450, 1500)
	run.call(0.1)
	check("the leader walks off: it is dropped", archer.hunt == null)
	run.call(12.0)
	check("and they come along (%.0f behind, the tank at %.0f)" % [F.rdist(archer, tank), tank.y], F.rdist(archer, tank) < 130 and tank.y > 1300)
	run.call(4.0)
	check("and do not go back", archer.hunt == null and F.rdist(archer, tank) < 130)
