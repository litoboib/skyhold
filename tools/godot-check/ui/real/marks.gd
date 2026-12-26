# Pictures of every skill's mark in a live battle: the aim while a thumb holds it, and what the cast leaves.
#   -- size=844x390 shots=<folder> [first=0: which of the five go]
extends "battles.gd"

const RaidOrders := preload("res://rules/battle/raidorders.gd")


func play() -> void:
	await ready_town(3)
	if asked.get("first", "0") != "0":
		var five: Array = S().champs + S().bench
		S().champs = five.slice(2)
		S().bench = five.slice(0, 2)
	var knows := {Archer = ["pin", "longshot", "rain"], Assassin = ["step", "bleed", "finish"], Mage = ["blink", "repel"]}
	for c: Dictionary in S().champs:
		if knows.has(c.get("cls", "")):
			c.dskills = knows[c.cls]
	g.Taps.act(g, "enter")
	await rest(0.3)
	var R: RefCounted = g.F.R
	for u: RefCounted in R.units:
		u.max = 5000.0
		u.hp = 5000.0
	for o: RefCounted in R.gobs:
		o.max = 5000.0
		o.hp = 5000.0
	# To the nearest goblins, who come.
	var home: Vector2 = g.stage.page.hands.stick.global_position + g.stage.page.hands.stick.home_rect().get_center()
	touch(home, true, 1)
	slide(home + Vector2(0, -40), Vector2(0, -40), 1)
	await walk_until(func() -> bool: return R.fightWas, 20)
	touch(home, false, 1)
	for u: RefCounted in R.units:
		RaidOrders.raid_select(u)
		await game(0.4)
		var n: int = g.stage.page.wheel.skills.size()
		for i in n:
			var c: Control = g.stage.page.wheel.skills[i]
			if not c.o.has("id"):
				continue
			u.mp = u.mmax
			for k: Variant in u.cds if u.get("cds") is Dictionary else {}:
				u.cds[k] = 0.0
			await game(0.3)
			var at: Vector2 = c.get_global_rect().get_center()
			touch(at, true, 3)
			await game(0.5)
			await shot("%s %s aim" % [u.c.get("cls", u.c.role), c.o.id])
			slide(at + Vector2(-40, -34), Vector2(-14, -16), 3)
			await game(0.1)
			await shot("%s %s slid" % [u.c.get("cls", u.c.role), c.o.id])
			touch(at + Vector2(-40, -34), false, 3)
			await game(0.12)
			await shot("%s %s cast" % [u.c.get("cls", u.c.role), c.o.id])
			await game(1.0)
	ok("the marks are pictured", true)
