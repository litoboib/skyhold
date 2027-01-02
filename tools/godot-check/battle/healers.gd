## A healer's three paths, case for case as today's game tests them (tests/rules/suncantor, briarsage and reddoctor
## .test.js, with the stage of tests/rules/magestand.js): a healer on the path and Bram the tank beside them, 1,000 health
## each and no armor, and monsters that do no harm and cannot be killed. Run by healers.js; a line for each "BAD".
extends SceneTree

const Clock := preload("res://rules/core/clock.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const F := preload("res://rules/battle/fight.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const RaidOrders := preload("res://rules/battle/raidorders.gd")
const RaidSkills := preload("res://rules/battle/raidskills.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const PathHeals := preload("res://rules/battle/pathheals.gd")
const Buds := preload("res://rules/battle/buds.gd")
const RedDoctor := preload("res://rules/battle/reddoctor.gd")
const TripSave := preload("res://rules/battle/tripsave.gd")
const Device := preload("res://rules/town/device.gd")
const Opening := preload("res://rules/town/opening.gd")
const St := preload("res://rules/town/state.gd")

var bad := 0
var u: F.Body
var pal: F.Body
var foes: Array
var one := 0.0
var path := ""
var R: F.Battle


func check(what: String, got: Variant, want: Variant) -> void:
	var ok := str(got) == str(want)
	bad += int(not ok)
	print("good  " if ok else "BAD  ", what, "" if ok else "\n      got  %s\n      want %s" % [got, want])


func near(x: float) -> float:
	return roundf(x * 100) / 100 + 0.0


func _init() -> void:
	Device.folder = "res://user-healers"
	Clock.clock_held(func() -> bool: return true)
	Tables.RAID.crit.chance = -1.0
	Tables.RAID.acc = 1000.0
	Tables.RAID.combo.within = -1.0
	sun_cantor()
	briarsage()
	red_doctor()
	print("%d bad" % bad)
	quit()


# o: path, lv, slots, mastery, at (where the monsters stand, seen from the healer).
func stage(o: Dictionary) -> void:
	Raid.raid_forget()
	path = o.path
	Dice.seed_with(path)
	St.S = St.fresh()
	Opening.found_plain("Bram")
	St.finish_load()
	var like: Dictionary = St.S.champs[0]
	St.S.champs = [["Aria", "healer"], ["Bram", "tank"]].map(func(w: Array) -> Dictionary:
		var c := like.duplicate(true)
		c.merge({name = w[0], role = w[1], cls = "", hero = false, star = 1.0, tier = 1.0, lv = float(o.get("lv", 40))}, true)
		Inventory.ensure_inv(c)
		return c)
	var mine := {id = path, slots = o.get("slots", GuardPath.path_start(path))}
	if o.has("mastery"):
		mine.mastery = o.mastery
	St.S.champs[0].path = mine
	St.S.bench = []
	St.busy = false
	Raid.start_dungeon(1)
	R = F.R
	R.walled = false
	R.gobs.clear()
	R.map.chests = []
	u = R.units[0]
	pal = R.units[1]
	for w: F.Body in R.units:
		w.y -= 300
		w.hp = 1000.0
		w.max = 1000.0
		w.def = 0.0
		w.scd = 0.0
		w.cd = 1e9
		w.manual = true
	pal.x = u.x + 30
	pal.y = u.y
	foes = []
	for p: Array in o.get("at", [[60, 0]]):
		var g := F.Body.new()
		var is_ := {
			k = "goblin", x = u.x + p[0], y = u.y + p[1], hx = u.x + p[0], hy = u.y + p[1], aggro = true, hp = 1e6, max = 1e6,
			def = 50.0, cd = 1e9, mcd = 1.0, agi = -1e3, tgt = u,
		}
		for key: String in is_:
			g.set(key, is_[key])
		R.gobs.append(g)
		foes.append(g)
	foes[0].def = 0.0
	R.sel = null
	one = Tables.RAID.healBase + u.atk * Tables.RAID.healAtk


func go(s: float) -> void:
	for i in roundi(s / 0.05):
		RaidFight.raid_step(0.05)


# What each monster loses while f runs, in the healer's own attack.
func lost(f: Callable) -> Array:
	var was := foes.map(func(g: F.Body) -> float: return g.hp)
	f.call()
	var out := []
	for i in foes.size():
		out.append(near((was[i] - foes[i].hp) / u.atk))
	return out


func cast(id: String, at: Variant = null) -> String:
	return RaidOrders.raid_cast(u, "p:" + path + "_" + id, NAN, null, at)


# What friend o gains while f runs, in plain heals.
func gave(o: F.Body, f: Callable, to := 100.0) -> float:
	var was := o.hp
	f.call()
	return roundf((o.hp - was) / one * to) / to + 0.0


func hurt(o: F.Body, d: float) -> void:
	RaidHits.raid_hurt_unit(o, d, foes[0])


func turn() -> String:
	u.scd = 0.0
	u.hgcd = 0.0
	u.hcd = {}
	u.tag = ""
	RaidSkills.raid_skill(u, foes)
	return u.tag


func chill() -> Array:
	return [{id = "chill", left = 9.0, next = 99.0, amt = 0.0}]


# ---------- the Sun Cantor ----------
func sun_cantor() -> void:
	var ALL := ["sun_cantor_choir_bell", "sun_cantor_mercy_verse", "sun_cantor_clear_voice", "sun_cantor_high_noon", "sun_cantor_silence_break"]
	stage({path = "sun_cantor"})
	u.hp = 700.0
	pal.hp = 500.0
	var no := cast("mercy_verse")
	var got := near((pal.hp - 500) / one)
	var again := cast("mercy_verse")
	go(3.1)
	pal.hp = 990.0
	u.hp = 1000.0
	cast("mercy_verse")
	var full := pal.hp
	go(3.1)
	pal.hp = 0.0
	pal.dead = true
	u.hp = 500.0
	cast("mercy_verse")
	check("Mercy Verse heals the most hurt at once, by the healer's strength, and waits; never the dead",
		[no, got, full, pal.hp, near((u.hp - 500) / one), again.containsn("not ready")], ["", 0.8, 1000.0, 0.0, 0.8, true])

	stage({path = "sun_cantor", lv = 15})
	pal.hp = 500.0
	cast("mercy_verse")
	var held := near(pal.bar / one)
	var gone: float = lost(func() -> void: go(2.1))[0]
	var left := pal.bar
	go(1)
	cast("mercy_verse")
	var part: float = lost(func() -> void:
		hurt(pal, 1)
		go(0.1))[0]
	var broke: float = lost(func() -> void:
		hurt(pal, 400)
		go(0.1))[0]
	check("Held Note: a barrier of the heal's size for 2 seconds; a blow that breaks it strikes those near, time does not",
		[held, gone, left, part, broke], [0.27, 0.0, 0.0, 0.0, 0.7])

	stage({path = "sun_cantor", mastery = "sun_cantor_long_measure"})
	pal.hp = 500.0
	cast("mercy_verse")
	held = near(pal.bar / one)
	go(2.5)
	var still := pal.bar > 0
	go(0.6)
	check("the note grows at level 20; Long Measure holds it 3 seconds", [held, still, pal.bar], [0.4, true, 0.0])

	stage({path = "sun_cantor", mastery = "sun_cantor_answering_choir"})
	var broken := func(o: F.Body) -> float:
		u.hp = 300.0
		hurt(o, 600)
		return near((u.hp - 300) / one)
	pal.hp = 1000.0
	cast("mercy_verse")
	var heal: float = broken.call(pal)
	u.hgcd = 0.0
	cast("the_great_peal")
	pal.hp = 1000.0
	go(2.05)
	var both := [u.bar > 0, pal.bar > 0]
	var first: float = broken.call(pal)
	u.hp = 999.0
	pal.hp = 300.0
	hurt(u, 300)
	check("Answering Choir heals the most hurt when a note breaks, once for each casting, the Great Peal's too",
		[heal, both, first, near(pal.hp - 300)], [0.3, [true, true], 0.3, 0.0])

	stage({path = "sun_cantor"})
	u.hp = 300.0
	pal.hp = 300.0
	no = cast("the_great_peal")
	var at := []
	go(1.9)
	at.append(near((pal.hp - 300) / one))
	for i in 4:
		go(2)
		at.append(near((pal.hp - 300) / one))
	var mine := near((u.hp - 300) / one)
	u.hcd = {}
	u.hgcd = 0.0
	cast("the_great_peal")
	var was := pal.hp
	u.dead = true
	go(7)
	check("The Great Peal heals everybody three times, two seconds apart, and stops with the one who rang it",
		[no, at, mine, pal.hp - was], ["", [0.0, 0.33, 0.66, 0.99, 0.99], 0.99, 0.0])

	stage({path = "sun_cantor"})
	var blow := func(o: F.Body) -> float:
		var had := o.hp
		hurt(o, 100)
		return had - o.hp
	var bare := [blow.call(pal), blow.call(u)]
	cast("candle_circle", {x = pal.x + 70, y = pal.y})
	var inside := [blow.call(pal), blow.call(u)]
	R.candles.append(R.candles[0].duplicate())
	var two: float = blow.call(pal)
	go(4.1)
	check("Candle Circle: 15% less from every blow inside it, for 4 seconds, two circles no more than one",
		[near(inside[0] / bare[0]), inside[1] == bare[1], two == inside[0], blow.call(pal) == bare[0], R.candles.size()],
		[0.85, true, true, true, 0])

	stage({path = "sun_cantor"})
	var walk := func() -> float:
		var x := pal.x
		RaidMove.raid_move_to(pal, pal.x - 200, pal.y, 50, 0.1)
		var d := x - pal.x
		pal.x = x
		return near(d / 5)
	var plain: float = walk.call()
	pal.ails = [{id = "chill", left = 99.0, next = 99.0, amt = 0.0}]
	var cold: float = walk.call()
	cast("procession")
	var half := near(walk.call() - 1.25 * (1 - (1 - cold) / 2))
	pal.ails = []
	var fast: float = walk.call()
	go(4.1)
	check("Procession: everybody a quarter faster for 4 seconds, and a chill slows them half as much",
		[cold < 1, plain, half, fast, walk.call()], [true, 1.0, 0.0, 1.25, 1.0])

	stage({path = "sun_cantor", slots = ALL})
	pal.hp = 500.0
	no = cast("clear_voice")
	var unspent: float = u.hcd.get("sun_cantor_clear_voice", 0.0)
	pal.ails = chill()
	var yes := cast("clear_voice")
	check("Clear Voice takes an ailment off and heals for it; with nobody ailing nothing is spent (%s)" % no,
		[no != "" and not no.containsn("monster"), unspent, yes, pal.ails.size(), near((pal.hp - 500) / one)], [true, 0.0, "", 0, 0.53])

	stage({path = "sun_cantor", slots = ALL, at = [[60, 0], [90, 10], [110, -8], [150, 0], [170, 4], [-60, 0]]})
	for g: F.Body in foes:
		g.def = 0.0
	var sun := lost(func() -> void: cast("high_noon"))
	var bell := lost(func() -> void: RaidHits.raid_strike(u, foes[0]))
	check("High Noon sweeps what stands before them, and not behind; Choir Bell goes through a line of four",
		[sun, bell.filter(func(x: float) -> bool: return x > 0).size(), bell[5]], [[1.2, 1.2, 1.2, 0.0, 0.0, 0.0], 4, 0.0])

	stage({path = "sun_cantor", at = [[200, 0]]})
	var idle := turn()
	foes[0].windup = {x = pal.x, y = pal.y, radius = 20.0, from = R.t, end = R.t + 0.8}
	var struck := [turn(), pal.bar > 0]
	foes[0].windup = null
	pal.bar = 0.0
	pal.hp = 600.0
	var hurt_ := [turn(), pal.hp > 600]
	u.hp = 1000.0
	pal.hp = 1000.0
	foes[0].cast = {from = R.t - 2, end = R.t + 9}
	var cast_ := [turn(), foes[0].cast == null]
	check("by themselves: no heal for the unhurt, the one under a great blow sheltered even at full health, a cast broken",
		[idle, struck, hurt_, cast_], ["", ["Mercy Verse", true], ["Mercy Verse", true], ["Silence Break", true]])

	stage({path = "sun_cantor", lv = 29})
	var names := func() -> Array: return RaidOrders.raid_abilities(u).map(func(a: Dictionary) -> String: return a.n)
	var at29: Array = names.call()
	pal.hp = 300.0
	u.hp = 300.0
	no = RaidOrders.raid_cast(u, "h:chorus")
	got = near((pal.hp - 300) / one)
	u.c.lv = 30.0
	var four := ["Mercy Verse", "Silence Break", "Procession", "Candle Circle"]
	check("on the path their own spells and the bubble give way; Choir of Dawn stays until the ultimate",
		[at29, no, got, names.call()], [four + ["Choir of Dawn"], "", 1.0, four + ["The Great Peal"]])

	stage({path = "sun_cantor"})
	u.hp = 300.0
	pal.hp = 300.0
	cast("candle_circle")
	u.hgcd = 0.0
	cast("the_great_peal")
	var back: F.Battle = TripSave.unpack(JSON.parse_string(JSON.stringify(TripSave.pack(R))))
	check("a trip put away and taken up again keeps its candles and its bells",
		[back.candles[0].takes, back.peals[0].left, back.peals[0].u == back.units[0]], [0.85, 3.0, true])
	back.clear()


# ---------- the Briarsage ----------
func briarsage() -> void:
	var LATE := ["briarsage_split_cane", "briarsage_green_stitch", "briarsage_orchard_row", "briarsage_wild_graft", "briarsage_seedburst"]
	stage({path = "briarsage"})
	var shot := func() -> void: PathFight.blow_landed(u, foes[0])
	foes[0].tgt = pal
	foes[0].x = pal.x + 10
	foes[0].y = pal.y
	var out := []
	shot.call()
	shot.call()
	out.append(pal.bud != null)
	shot.call()
	out.append_array([pal.bud != null, u.bud != null])
	for i in 3:
		shot.call()
	out.append(u.bud != null)
	pal.bud.left = 2.0
	for i in 3:
		shot.call()
	check("every third plain hit plants a bud on the friend most monsters are on; with one on each, the oldest starts anew",
		out + [pal.bud.left], [false, true, false, true, 12.0])

	stage({path = "briarsage"})
	Buds.plant(u, pal)
	pal.bar = 500.0
	pal.barT = 9.0
	hurt(pal, 100)
	var kept := pal.bud != null
	pal.bar = 0.0
	pal.hp = 500.0
	hurt(pal, 100)
	var from := pal.hp
	var got := []
	var again := Buds.plant(u, pal)
	for i in 5:
		go(1.02)
		got.append(near((pal.hp - from) / one))
	Buds.plant(u, u)
	go(11.8)
	var still := u.bud != null
	go(0.3)
	check("a bud opens at the next wound and heals in four parts, a second apart; unhurt it is gone after 12 seconds",
		[kept, again, got, pal.bloom, still, u.bud], [true, false, [0.13, 0.25, 0.38, 0.5, 0.5], null, true, null])

	stage({path = "briarsage", lv = 15})
	Buds.plant(u, pal)
	pal.hp = 500.0
	hurt(pal, 1)
	var was := pal.hp
	go(4.1)
	var less := near((pal.hp - was) / one)
	Buds.plant(u, pal)
	pal.hp = 0.0
	pal.dead = true
	go(0.1)
	check("below level 20 a bud heals less, and with whoever falls it is gone", [less, pal.bud, pal.hp], [0.4, null, 0.0])

	stage({path = "briarsage"})
	Buds.plant(u, pal)
	pal.hp = 400.0
	hurt(pal, 1)
	go(1.02)
	was = pal.hp
	cast("green_stitch")
	var at_once := near((pal.hp - was) / one)
	go(3)
	check("Green Stitch heals, and the open bud gives the rest at once", [at_once, near((pal.hp - was) / one)], [1.27, 1.27])

	stage({path = "briarsage"})
	u.hp = 500.0
	pal.hp = 500.0
	var no := cast("orchard_row")
	var in1 := [near((u.hp - 500) / one), near((pal.hp - 500) / one)]
	u.hcd = {}
	u.hgcd = 0.0
	pal.dead = true
	u.hp = 500.0
	cast("orchard_row")
	check("Orchard Row heals the healer and whoever stands in the line, each once",
		[no] + in1 + [near((u.hp - 500) / one)], ["", 0.6, 0.6, 0.6])

	stage({path = "briarsage", at = [[60, 0], [70, 5]]})
	foes[1].boss = true
	foes[1].def = 0.0
	var hit := lost(func() -> void: cast("briar_snare"))
	var pins := foes.map(func(g: F.Body) -> float: return g.pin)
	no = cast("bitter_sap")
	pal.ails = chill()
	pal.hp = 500.0
	var yes := cast("bitter_sap")
	check("Briar Snare holds them for 2 seconds, never a boss; Bitter Sap cleanses and plants (%s)" % no,
		[hit, pins, yes, pal.ails.size(), pal.bud != null, pal.hp, no != "" and not no.containsn("monster")],
		[[1.1, 1.1], [2.0, 0.0], "", 0, true, 500.0, true])

	stage({path = "briarsage", slots = LATE})
	cast("wild_graft")
	var buds := [u.bud != null, pal.bud != null]
	var plain: float = lost(func() -> void: cast("seedburst"))[0]
	for w: F.Body in [u, pal]:
		hurt(w, 5)
	u.hcd = {}
	u.scd = 0.0
	var more: float = lost(func() -> void: cast("seedburst"))[0]
	check("Wild Graft seeds everybody who has none; Seedburst hits harder for each open bud", [buds, plain, more], [[true, true], 1.0, 1.5])

	stage({path = "briarsage", slots = LATE, at = [[60, 0], [64, 10], [64, -10], [75, 4]]})
	for g: F.Body in foes:
		g.def = 0.0
	var three := lost(func() -> void: RaidHits.raid_strike(u, foes[0])).filter(func(x: float) -> bool: return x > 0).size()
	check("Split Cane hits three, and a whole fan counts once for the buds", [three, u.growth], [3, 1])

	stage({path = "briarsage", at = [[60, 0], [-60, 0]]})
	for g: F.Body in foes:
		g.def = 0.0
		g.pin = 99.0
	u.hp = 300.0
	pal.hp = 300.0
	foes[0].x = u.x + 50
	var tick := func() -> void:
		R.t += 2.01
		PathHeals.mend_step(0.05)
	cast("spring_unburied")
	var first := lost(tick)
	var heal := near((pal.hp - 300) / one)
	for i in 3:
		tick.call()
	check("Spring Unburied heals everybody three times, and its thorns strike what stands ahead",
		[first, heal, near((pal.hp - 300) / one)], [[0.6, 0.0], 0.33, 0.99])

	stage({path = "briarsage", mastery = "briarsage_winter_stock"})
	Buds.plant(u, pal)
	check("Winter Stock: a bud sleeps 24 seconds", pal.bud.left, 24.0)

	stage({path = "briarsage", mastery = "briarsage_fruitfall"})
	u.hp = 300.0
	Buds.plant(u, pal)
	pal.hp = 400.0
	hurt(pal, 1)
	var secs := func(n: float) -> void:
		for i in int(n * 10):
			R.t += 0.1
			Buds.bud_step(0.1)
	secs.call(3.5)
	var before := near((u.hp - 300) / one)
	secs.call(3)
	check("Fruitfall: a bud that has healed its last heals the other friends near, once", [before, near((u.hp - 300) / one)], [0.0, 0.2])

	stage({path = "briarsage", slots = LATE, at = [[200, 0]]})
	var did := [turn(), turn()]
	u.hp = 650.0
	pal.hp = 650.0
	did.append(turn())
	pal.hp = 300.0
	did.append(turn())
	check("by themselves: seeds as a fight begins, no heal for the unhurt, a row for two hurt", did, ["Wild Graft", "", "Orchard Row", "Green Stitch"])

	stage({path = "briarsage"})
	Buds.plant(u, pal)
	Buds.plant(u, u)
	hurt(u, 5)
	var back: F.Battle = TripSave.unpack(JSON.parse_string(JSON.stringify(TripSave.pack(R))))
	check("a trip put away and taken up again keeps its buds and flowers", [back.units[1].bud.u == back.units[0], back.units[0].bloom.ticks], [true, 4.0])
	back.clear()


# ---------- the Red Doctor ----------
func doctor(o: Dictionary) -> void:
	o.path = "red_doctor"
	stage(o)
	Tables.RAID.crit.chance = 0.0
	for g: F.Body in foes:
		g.def = 0.0


func red_doctor() -> void:
	var LATE := ["red_doctor_scarlet_fan", "red_doctor_open_vein", "red_doctor_cauterize", "red_doctor_clean_cut", "red_doctor_last_dose"]
	var THREE := [[60, 0], [64, 10], [64, -10]]
	var strike := func() -> void: RaidHits.raid_strike(u, foes[0])
	# (To a thousandth where the answer lies just between two hundredths: 0.231 and 0.275 for 0.23 and 0.27, 0.025 for 0.02.)
	for pair: Array in [[15, 0.231], [40, 0.275]]:
		doctor({lv = pair[0]})
		pal.hp = 500.0
		u.hp = 800.0
		var got := [gave(pal, strike, 1000), u.hp]
		pal.hp = 1000.0
		u.hp = 1000.0
		R.healed = 0.0
		strike.call()
		check("a needle's harm heals the most hurt friend, by part of it, more from level 20; nobody hurt, nobody healed (level %d)" % pair[0],
			got + [R.healed, u.drew], [pair[1], 800.0, 0.0, null])

	doctor({at = THREE})
	pal.hp = 500.0
	foes[0].hp = u.atk * 0.1
	var last := gave(pal, strike, 1000)
	foes[0].hp = 1e6
	foes[1].hp = 1e6
	foes[2].hp = 1e6
	var burst := gave(pal, func() -> void: cast("shardburst"))
	u.hcd = {}
	u.scd = 0.0
	R.buff.Might = 9.0
	var keep := u.atk
	var big := gave(pal, func() -> void:
		RaidHits.raid_hurt_gob(foes[1], 9, u, "bleed")
		cast("heartseeker"))
	check("only health a monster had counts: not what was beyond its last, and the whole of one cast has one limit",
		[last, burst, big <= 0.45, keep == u.atk], [0.025, 0.45, true, true])

	doctor({})
	pal.hp = 500.0
	check("harm that comes later or from somebody else heals nobody",
		[gave(pal, func() -> void: RaidHits.raid_hurt_gob(foes[0], 100, u, "")), gave(pal, func() -> void: RaidHits.raid_strike(pal, foes[0]))], [0.0, 0.0])

	doctor({at = THREE})
	u.hp = 1000.0
	pal.hp = 500.0
	cast("open_vein")
	var veined: Array = foes.filter(func(x: F.Body) -> bool: return x.vein != null)
	var g: F.Body = veined[0]
	var other: F.Body = foes.filter(func(x: F.Body) -> bool: return x != g)[0]
	var hit := func(on: F.Body) -> float: return gave(pal, func() -> void: RaidHits.raid_strike(pal, on))
	pal.atk = u.atk
	var first: float = hit.call(g)
	var again: float = hit.call(g)
	var elsewhere: float = hit.call(other)
	R.t += 1
	pal.atk = u.atk * 50
	var most: float = hit.call(g)
	u.hcd = {}
	u.scd = 0.0
	u.order = {k = "attack", g = other}
	cast("open_vein")
	var moved := [g.vein != null, other.vein != null]
	RedDoctor.red_step(6.1)
	check("Open Vein: each champion's blow on that monster heals once a second, with a limit, for 6 seconds, one vein a doctor (the first %s)" % first,
		[first > 0 and first <= 0.1, again, elsewhere, most, moved, other.vein != null], [true, 0.0, 0.0, 0.1, [false, true], false])

	doctor({})
	pal.hp = 900.0
	var well := gave(pal, func() -> void: cast("heartseeker"))
	u.hcd = {}
	u.scd = 0.0
	pal.hp = 300.0
	var ill := gave(pal, func() -> void: cast("heartseeker"))
	foes[0].dead = true
	u.scd = 0.0
	var no := cast("open_vein")
	check("Heartseeker heals twice as much below 40%; Last Dose needs no monster",
		[well, ill, no.containsn("monster"), gave(pal, func() -> void: cast("last_dose"))], [0.38, 0.45, true, 0.9])

	doctor({mastery = "red_doctor_redline"})
	pal.hp = 500.0
	cast("open_vein")
	pal.atk = u.atk * 50
	check("Redline lets each blow on the vein give more", gave(pal, func() -> void: RaidHits.raid_strike(pal, foes[0])), 0.13)
	doctor({mastery = "red_doctor_spare_vial"})
	pal.hp = 240.0
	var low := gave(pal, func() -> void: cast("last_dose"))
	u.hcd = {}
	u.hgcd = 0.0
	pal.hp = 400.0
	check("Spare Vial helps one near death", [low, gave(pal, func() -> void: cast("last_dose"))], [1.2, 0.9])

	doctor({slots = LATE, at = THREE})
	foes[0].cast = {from = R.t - 2, end = R.t + 9}
	cast("cauterize")
	var broke: bool = foes[0].cast == null
	u.scd = 0.0
	pal.hp = 500.0
	pal.ails = chill()
	cast("clean_cut")
	var was := R.txt.size()
	var fan := gave(pal, strike)
	check("Cauterize breaks a cast, Clean Cut takes an ailment off whom it heals, Scarlet Fan heals once for three hits",
		[broke, pal.ails.size(), fan, R.txt.slice(was).filter(func(x: Dictionary) -> bool: return str(x.s).begins_with("+")).size()], [true, 0, 0.45, 1])

	doctor({at = [[60, 0], [200, 0]]})
	u.hp = 300.0
	pal.hp = 300.0
	cast("glass_heart")
	var step := func(n: int) -> void:
		for i in n:
			R.t += 1.001
			PathHeals.mend_step(0.05)
	var harm := lost(func() -> void: step.call(1))
	var beat := near((pal.hp - 300) / one)
	step.call(6)
	var all := near((pal.hp - 300) / one)
	u.hcd = {}
	u.hgcd = 0.0
	cast("glass_heart")
	u.dead = true
	var had := pal.hp
	step.call(6)
	check("Glass Heart heals three times and beats five: near monsters are struck, a little for everybody; it stops with the healer",
		[harm, beat, all, pal.hp - had], [[0.4, 0.0], 0.08, 1.39, 0.0])

	doctor({slots = LATE})
	var alone := func() -> String:
		u.scd = 0.0
		u.hgcd = 0.0
		u.tag = ""
		RaidSkills.raid_skill(u, foes)
		return u.tag
	var did := [alone.call(), alone.call()]
	pal.hp = 600.0
	did.append(alone.call())
	pal.ails = chill()
	did.append(alone.call())
	pal.hp = 300.0
	did.append(alone.call())
	check("by themselves: a vein first, the last dose kept for one near death, a cleansing cut only for one who ails",
		did, ["Open Vein", "", "", "Clean Cut", "Last Dose"])

	doctor({})
	pal.hp = 500.0
	cast("open_vein")
	strike.call()
	u.hgcd = 0.0
	cast("glass_heart")
	var back: F.Battle = TripSave.unpack(JSON.parse_string(JSON.stringify(TripSave.pack(R))))
	var V: Dictionary = back.gobs[0].vein
	check("a trip put away and taken up again keeps its veins and the beating heart",
		[V.u == back.units[0], V.paid is Dictionary, back.hearts[0].u == back.units[0]], [true, true, true])
	back.clear()
