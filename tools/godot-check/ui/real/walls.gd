# The goblin town's houses, among the real screens: jumps beside a wall (Shadow Step, Blink, Shoulder Charge) never end in one or
# on the far side of a town wall, and a monster tapped behind a house is got at by everyone, the healer still healing.
#   -- size=640x360 [seed=1] [jumps=200] [taps=10] [corners=12]
extends "audit.gd"

const Fight2 := preload("res://rules/battle/fight.gd")
const RaidOrders := preload("res://rules/battle/raidorders.gd")
var dice := RandomNumberGenerator.new()


func play() -> void:
	dice.seed = int(asked.get("seed", "1"))
	await fresh()
	var R := await into()
	await jumps(R, int(asked.get("jumps", "200")))
	await taps(R, int(asked.get("taps", "10")))
	for what: String in ["goblin_warchief", "goblin"]:
		await corner(what, int(asked.get("corners", "12")))


func into() -> RefCounted:
	var all: Array = S().champs + S().bench
	var who := func(what: String) -> Dictionary: return all.filter(func(c: Dictionary) -> bool: return what in [c.role, c.get("cls")])[0]
	var go := [who.call("healer"), who.call("Assassin"), who.call("Archer")]
	S().bench = all.filter(func(c: Dictionary) -> bool: return not c in go)
	S().champs = go
	who.call("Assassin").dskills = ["shadowstep", "blink", "charge"]
	g.fights.Raid.fight(1.0)
	await rest(0.5)
	return g.F.R


# Spots a body's width from a house's wall, in the open.
func by_a_wall(R: RefCounted) -> Vector2:
	for i in 4000:
		var h: Dictionary = R.map.houses[dice.randi() % R.map.houses.size()]
		var p := Vector2(h.x, h.y) + Vector2.from_angle(dice.randf() * TAU) * dice.randf_range(10, 130)
		if Walk.d_walk(p.x, p.y, true) and range(8).any(func(k: int) -> bool: return not Walk.d_walk(p.x + 22 * cos(k * TAU / 8), p.y + 22 * sin(k * TAU / 8), true)):
			return p
	return Vector2.INF


func put(o: RefCounted, p: Vector2) -> void:
	o.x = p.x
	o.y = p.y
	o.home = {x = p.x, y = p.y}


func well(R: RefCounted) -> void:
	for u: RefCounted in R.units:
		u.hp = u.max
		u.mp = u.mmax
	for o: RefCounted in R.gobs:
		if not o.dead:
			o.hp = o.max


func jumps(R: RefCounted, n: int) -> void:
	var a: RefCounted = R.units.filter(func(u: RefCounted) -> bool: return u.c.get("cls") == "Assassin")[0]
	g.fights.RaidOrders.raid_select(null)
	g.fights.RaidOrders.raid_select(a)
	var did := {}
	var walled := {}
	var stuck := 0
	var far := 0
	for i in n:
		well(R)
		var o: RefCounted = R.gobs.filter(func(x: RefCounted) -> bool: return not x.dead)[0]
		var at := by_a_wall(R)
		put(o, at)
		o.aggro = true
		o.tgt = R.units[0]
		for tries in 60:
			var p := at + Vector2.from_angle(dice.randf() * TAU) * dice.randf_range(20, 240)
			if Walk.d_walk(p.x, p.y, true):
				put(a, p)
				break
		put(R.units[0], Vector2(a.x, a.y))
		var id: String = ["d:shadowstep", "d:shadowstep", "d:blink", "d:charge"][i % 4]
		a.scd = 0.0
		a.hcd = {}
		a.rush = null
		a.dash = null
		a.cast = null
		o.pin = 0.0
		var living: Array = R.gobs.filter(func(x: RefCounted) -> bool: return not x.dead)
		var why: Variant = RaidOrders.raid_cast(a, id, NAN, null, null if dice.randf() < 0.5 else {x = at.x, y = at.y})
		if why == "":
			did[id] = did.get(id, 0) + 1
		else:
			did[str(why)] = did.get(str(why), 0) + 1
		await game(0.3)
		for u: RefCounted in R.units:
			if not Walk.d_walk(u.x, u.y, true):
				walled[id] = walled.get(id, 0) + 1
		if why == "" and id == "d:shadowstep":
			# (It may have chosen another one who is awake, and may have killed them.)
			var near: RefCounted = living.reduce(func(b: RefCounted, x: RefCounted) -> RefCounted: return x if Fight2.rdist(x, a) < Fight2.rdist(b, a) else b)
			if Fight2.rdist(near, a) > 120:
				far += 1
				print("      far off: %s, the nearest %s, meant %s" % [Vector2(a.x, a.y), Vector2(near.x, near.y), at])
			if not Walk.d_clear(a, near) and Walk.d_path(a, near.x, near.y) == null:
				stuck += 1
	print("      ", did)
	ok("nobody ended in a wall %s" % walled, walled.is_empty())
	ok("Shadow Step was used, beside a wall each time", did.get("d:shadowstep", 0) > n / 8)
	ok("and always ends with the monster within reach (%d far off, %d with no way to it)" % [far, stuck], far == 0 and stuck == 0)


func taps(R: RefCounted, n: int) -> void:
	var never := 0
	var healed := 0
	var no_heal := 0
	for i in n:
		# One monster alone at a wall, everybody on the far side of that house.
		var o: RefCounted = R.gobs.filter(func(x: RefCounted) -> bool: return not x.dead and not x.boss and not x.rng)[0]
		for x: RefCounted in R.gobs:
			if x != o and not x.dead:
				x.dead = true
				x.hp = 0.0
		var at := by_a_wall(R)
		var start := Vector2.INF
		for tries in 3000:
			var p := at + Vector2.from_angle(dice.randf() * TAU) * dice.randf_range(110, 230)
			if Walk.d_walk(p.x, p.y, true) and not Walk.d_clear({x = p.x, y = p.y}, {x = at.x, y = at.y}):
				start = p
				break
		if start == Vector2.INF:
			continue
		well(R)
		o.max = 99999.0
		o.hp = o.max
		o.atk = 1.0
		put(o, at)
		o.aggro = true
		for u: RefCounted in R.units:
			put(u, start + Vector2(dice.randf_range(-12, 12), dice.randf_range(-12, 12)))
			if not Walk.d_walk(u.x, u.y, true):
				put(u, start)
			u.order = {k = "attack", g = o}
		var hurt: RefCounted = R.units.filter(func(u: RefCounted) -> bool: return u.beh != "healer")[0]
		hurt.hp = hurt.max * 0.4
		var least: float = hurt.hp
		var seen := false
		for s in 24:
			await game(0.5)
			seen = seen or o.hp < 99999.0
			healed += 1 if hurt.hp > least + 20 else 0
			if seen and hurt.hp > least + 20:
				break
		if not seen:
			never += 1
			print("      never hit: at %s from %s, they stand %s" % [at, start, R.units.map(func(u: RefCounted) -> Vector2: return Vector2(u.x, u.y).round())])
			await shot("never hit")
		if hurt.hp <= least + 20:
			no_heal += 1
	ok("a tapped monster behind a house is hit within 12 s each time (%d not)" % never, never == 0)
	ok("and the healer heals who is hurt meanwhile (%d not)" % no_heal, no_heal == 0)


func corner(what: String, n: int) -> void:
	await fresh()
	var R := await into()
	var o: RefCounted = R.gobs.filter(func(x: RefCounted) -> bool: return x.k == what)[0]
	var a: RefCounted = R.units.filter(func(u: RefCounted) -> bool: return u.c.get("cls") == "Archer")[0]
	for x: RefCounted in R.gobs + R.units:
		if x != o and x != a:
			x.dead = true
			x.hp = 0.0
	g.fights.RaidOrders.raid_select(a)
	var stood := 0
	var tried := 0
	for i in n * 4:
		if tried == n:
			break
		var at := by_a_wall(R)
		var from := Vector2.INF
		for t in 2000:
			var p := at + Vector2.from_angle(dice.randf() * TAU) * dice.randf_range(12, 30)
			if Walk.d_walk(p.x, p.y, true) and not Walk.d_clear({x = p.x, y = p.y}, {x = at.x, y = at.y}):
				from = p
				break
		if from == Vector2.INF:
			continue
		tried += 1
		o.max = 99999.0
		o.hp = o.max
		o.atk = 1.0
		o.aggro = true
		o.windup = null
		put(o, at)
		put(a, from)
		a.order = null
		a.hp = a.max
		var left: float = o.hp + a.hp
		await game(8)
		if o.hp + a.hp == left:
			stood += 1
			print("      still: %s at %s, the archer at %s" % [what, at.round(), from.round()])
	ok("%s, the corner of a house between: the fight goes on (%d of %d stood still)" % [what, stood, tried], stood == 0 and tried > 0)
