# What cuts a blow short that is still on its way to be seen (scenes/battle/fx.gd): the end of a battle, won and lost,
# at every speed; leaving; the game put away and opened again.  -- size=844x390
extends "battles.gd"

const Hits := preload("res://rules/battle/raidhits.gd")
const Road := preload("res://rules/battle/road.gd")


func into() -> void:
	# (Level 1 by name: after a win the gate offers the next one, and checks stay on the first.)
	g.fights.Raid.fight(1.0)
	await rest(0.4)
	assert(g.F.R.LS == 1)
	for o: RefCounted in g.F.R.gobs + g.F.R.units:
		for k: String in ["cd", "kcd", "ccd", "rcd", "scd", "hgcd", "wcd", "bcd"]:
			o.set(k, 99.0)


# Nothing is owed any more: every blow has landed, and all that are dead are seen to be.
func settled(fx: Fx, all: Array) -> bool:
	return fx._coming.is_empty() and fx._told.is_empty() and fx._noises.is_empty() and all.all(func(o: Dictionary) -> bool: return not o.dead or fx.down(o))


func seen(R: RefCounted) -> Array:
	return (R.units + R.gobs).map(func(b: RefCounted) -> Dictionary: return g.fights.mirror.of(b))


func play() -> void:
	await ready_town(3)
	var gone := names(S().champs)
	for speed: float in [1.0, 2.0, 4.0]:
		# Won, by a blow of the party's own.
		await into()
		var R: RefCounted = g.F.R
		var fx: Fx = g.fights.view.fx
		var last: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return o.boss)[-1]
		for o: RefCounted in R.gobs:
			if o != last:
				o.dead = true
				o.hp = 0.0
		for k: Dictionary in R.map.camps:
			k.freed = true
		R.auto = true  # (else the player has to press Leave)
		last.hp = 1.0
		last.x = R.lead.x + 20
		last.y = R.lead.y
		R.speed = speed
		Hits.raid_strike(R.lead, last)
		await until(func() -> bool: return R.over, 5)
		ok("×%d, the last blow: the battle is won" % speed, R.over and last.dead)
		await rest(0.8)
		ok("×%d:   it is seen to land, nothing is left waiting" % speed, settled(fx, seen(R)))
		await until(func() -> bool: return g.over != "" or g.stage.shown_over[0] != "", 6)
		print("      over: ", g.over, " / ", g.stage.shown_over[0])
		await close_it()
	await soaked()
	# Left, and put away, with blows on their way.
	await into()
	var r: RefCounted = g.F.R
	Hits.raid_strike(r.lead, r.gobs[0])
	await process_frame
	ok("a blow is on its way", not g.fights.view.fx._coming.is_empty())
	var old: Fx = g.fights.view.fx
	leave()
	await rest(0.5)
	await into_town()
	ok("left meanwhile: the town, and no battle", not g.fights.on() and g.stage.shown[0] == "street")
	await into()
	ok("the next battle owes nothing", g.fights.view.fx != old and not seen(g.F.R).any(func(o: Dictionary) -> bool: return old.waits(o)))
	leave()
	await into_town()
	Road.on = true
	Road.road_set_out()
	await rest(0.4)
	r = g.F.R
	var foe: RefCounted = r.gobs[0]
	var hurt: RefCounted = r.gobs[1]
	var many: int = r.gobs.size()
	for o: RefCounted in [foe, hurt]:
		o.x = r.lead.x + 20
		o.y = r.lead.y
	foe.hp = 1.0
	hurt.hp = 1000.0
	Hits.raid_strike(r.lead, foe)
	for i in 20:  # (an arrow can miss)
		if hurt.hp == 1000:
			Hits.raid_strike(r.units[1], hurt)
	await process_frame
	var left: float = hurt.hp
	ok("on the road: one falls and one is hurt, neither seen yet", foe.dead and left < 1000 and g.fights.view.fx.waits(g.fights.mirror.of(foe)))
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	await reopen()
	r = g.F.R
	print("      ", many, " foes before, after ", r.gobs.size() if r else -1)
	var now_hurt: Array = r.gobs.filter(func(o: RefCounted) -> bool: return absf(o.hp - left) < 0.01) if r else []
	ok("put away meanwhile: the dead one stays dead, the hurt one is as hurt", r != null and now_hurt.size() == 1 and r.gobs.filter(func(o: RefCounted) -> bool: return not o.dead).size() == many - 1)
	for o: RefCounted in r.gobs + r.units:  # (nobody strikes anew)
		o.cd = 99.0
	await game(0.6)
	ok("and nothing is owed", settled(g.fights.view.fx, seen(r)))
	# The whole party falls to blows that are on their way together.
	await into_town_from(r)
	await into()
	r = g.F.R
	var fx2: Fx = g.fights.view.fx
	r.speed = 2.0
	g.sound.heard.clear()
	for i in r.units.size():
		var u: RefCounted = r.units[i]
		u.hp = 0.01
		var o: RefCounted = r.gobs[i]
		o.x = u.x + 18
		o.y = u.y
		o.cd = 0.0
		o.aggro = true
		o.tgt = u
		o.atk = 500.0
	await until(func() -> bool: return r.over, 25)
	ok("a wipe: all fall", r.over and r.units.all(func(u: RefCounted) -> bool: return u.dead))
	await rest(0.8)
	ok("  seen to, and heard: %d of %d" % [g.sound.heard.count("fallen"), r.units.size()], settled(fx2, seen(r)) and g.sound.heard.count("fallen") == r.units.size())
	await until(func() -> bool: return g.stage.shown_over[0] != "" or g.over != "", 8)
	ok("  the page of the loss comes", g.stage.shown_over[0] != "" or g.over != "")
	await shot("after the wipe")
	await close_it()
	ok("  and they are gone for good", gone.all(func(n: String) -> bool: return not n in names(g.St.all_c())))


func into_town_from(_r: RefCounted) -> void:
	S().road.erase("run")
	leave()
	await into_town()


# A blow that a Shield Bubble soaks whole says so, not "-0", and its word and its sound come together (tests/rules/fightmoves.test.js).
func soaked() -> void:
	await into()
	var R: RefCounted = g.F.R
	var fx: Fx = g.fights.view.fx
	var u: RefCounted = R.units[0]
	var o: RefCounted = R.gobs[0]
	o.x = u.x + 20
	o.y = u.y
	u.def = 0.0
	u.max = 200.0
	await game(0.3)
	# (Only now: a goblin may have struck them meanwhile. And nobody's own blow comes into it.)
	for x: RefCounted in R.gobs:
		x.cd = 9.0
	u.hp = 100.0
	u.bub = 60.0
	u.bubT = 9.0
	R.txt.clear()
	g.sound.heard.clear()
	g.sound._impact = 0
	g.fights.Hooks.emit("fx", "lunge", o, u)
	Hits.raid_hurt_unit(u, 50.0, o)
	var word: Dictionary = R.txt[-1]
	ok("a blow soaked whole says “%s”" % word.s, word.s == T.t("raid.blocked") and u.bub == 10 and u.hp == 100)
	var seen_at := -1
	var heard_at := -1
	for i in 20:
		await process_frame
		if seen_at < 0 and fx.late(word) != INF:
			seen_at = i
		if heard_at < 0 and "struck" in g.sound.heard:
			heard_at = i
	ok("  its word and its sound come together (pictures %d and %d), as the arm arrives" % [seen_at, heard_at], seen_at == heard_at and seen_at in range(4, 11))
	# (As the first blow left it: an arrow on its way may have landed meanwhile.)
	u.bub = 10.0
	u.bubT = 9.0
	Hits.raid_hurt_unit(u, 50.0, o)
	ok("  the next, soaked in part, tells the rest: %s" % R.txt[-1].s, R.txt[-1].s == "-40" and u.hp == 60)
	leave()
	await into_town()


# (A battle that is not over has no way out for the player.)
func leave() -> void:
	g.St.busy = false
	g.fights.Raid.raid_close()


func close_it() -> void:
	leave()
	g.over = ""
	await into_town()
