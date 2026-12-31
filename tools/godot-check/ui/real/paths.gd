# A Guardian's paths by touch: in a battle each path's Guardian has six buttons (the attack with the path's own weapon
# skill, four chosen skills and the ultimate), each with its picture, 48 across or more, on the screen and clear of the
# others; a tap casts each; bells and wounds to come stand on the attack button, guards on the portrait.
#   -- size=640x360 [shots=<folder>]
extends "audit.gd"

const GuardPath := preload("res://rules/core/guardpath.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const Text := preload("res://rules/core/text.gd")
const Art := preload("res://ui/art.gd")


func play() -> void:
	for id: String in GuardPath.paths():
		await fresh()
		await in_battle(id)
	await fresh()
	await no_path()


# The tank alone in the goblin town, on that path at level 40 ("": on none).
func into(id: String, lv := 40.0) -> RefCounted:
	var c: Dictionary = S().champs.filter(func(o: Dictionary) -> bool: return o.role == "tank")[0]
	load("res://rules/core/inventory.gd").ensure_inv(c)
	c.lv = lv
	if id:
		c.path = {id = id, slots = GuardPath.path_start(id), mastery = GuardPath.paths()[id].masteries.keys()[0]}
	g.fights.Road.on = false
	g.fights.Raid.fight(1.0)
	await rest(0.6)
	var u: RefCounted = g.F.R.units.filter(func(o: RefCounted) -> bool: return o.beh == "tank")[0]
	g.fights.RaidOrders.raid_select(u)
	await rest(0.3)
	return u


# A goblin beside them that does not fall, and nobody else.
func beside(u: RefCounted) -> RefCounted:
	var R: RefCounted = g.F.R
	var foe: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return o.k == "goblin" and not o.dead)[0]
	for o: RefCounted in R.gobs + R.units:
		if o != foe and o != u:
			o.dead = true
			o.hp = 0.0
		o.cd = 99.0
	foe.x = u.x + 34
	foe.y = u.y + 6
	foe.max = 99999.0
	foe.hp = foe.max
	foe.aggro = true
	return foe


func shown() -> Array:
	return g.stage.page.wheel.skills.filter(func(c: Control) -> bool: return c.visible)


func in_battle(id: String) -> void:
	var u := await into(id)
	var P: Dictionary = GuardPath.paths()[id]
	var w: Control = g.stage.page.wheel
	var page := Rect2(Vector2.ZERO, g.stage.page.size)
	var want: Array = GuardPath.path_slots(u.c).slice(1) + [GuardPath.ultimate_of(u.c)]
	var got := shown().map(func(c: Control) -> String: return str(c.o.get("id", "")))
	ok("%s: four skills and the ultimate %s" % [P.n, got], got == want.map(func(k: String) -> String: return "p:" + k))
	ok("  the attack shows the path's weapon skill (%s)" % w.big.o.get("pic"), w.big.o.get("pic") == "skill:p:" + GuardPath.path_slots(u.c)[0])
	ok("  each has its picture", shown().all(func(c: Control) -> bool: return c.o.get("pic") == "skill:" + c.o.id and Art.get_pic(c.o.pic, 40) != null))
	var all: Array = [w.big] + shown()
	var least: float = shown().map(func(c: Control) -> float: return c.size.x).min()
	ok("  six buttons, none under 48 across (%.1f)" % least, all.size() == 6 and least >= 48)
	ok("  all on the screen", all.all(func(c: Control) -> bool: return page.encloses(c.get_global_rect())))
	var gap := 999.0
	for a: Control in all:
		for b: Control in all:
			if a != b:
				gap = minf(gap, a.get_global_rect().get_center().distance_to(b.get_global_rect().get_center()) - (a.size.x + b.size.x) / 2)
	ok("  none touches another (the nearest two %.1f apart)" % gap, gap >= 1)
	var stick: Control = g.stage.page.hands.stick
	var others: Array = [g.stage.page.faces] + g.stage.page.units.filter(func(c: Control) -> bool: return c.is_visible_in_tree())
	var rects: Array = others.map(func(o: Control) -> Rect2: return o.get_global_rect()) + [Rect2(stick.global_position + stick.home_rect().position, stick.home_rect().size)]
	var over := []
	for c: Control in all:
		for r: Rect2 in rects:
			if r.grow(-2).intersects(c.get_global_rect().grow(-2)):
				over.append("%s %s over %s" % [c.o.get("name"), c.get_global_rect(), r])
	ok("  nor the stick or a portrait %s" % [over], over.is_empty())
	await shot("path " + id)
	# A tap on each casts it.
	var foe := beside(u)
	# (Awake as the rules count it.)
	g.F.R.noisy = true
	await game(0.5)
	ok("  a goblin stands beside them, awake", g.fights.RaidFight.raid_aggro().has(foe) and g.fights.Delve.delve_shown(foe))
	var signs := {}
	for c: Control in shown():
		u.mp = u.mmax
		u.hp = u.max * 0.5
		u.cast = null
		await game(0.2)
		var before: float = g.F.R.casts.get("path:" + c.o.id.substr(2), 0.0)
		touch(c.get_global_rect().get_center(), true)
		await process_frame
		touch(c.get_global_rect().get_center(), false)
		await game(0.2)
		var now_: float = g.F.R.casts.get("path:" + c.o.id.substr(2), 0.0)
		ok("  a tap casts %s (%d times; %s; waits %.0f%%)" % [c.o.name, now_ - before, g.F.R.msg, c.o.get("wait", 0.0) * 100], now_ == before + 1 and c.o.get("wait", 0.0) > 0)
		for o: Dictionary in g.stage.page.state.units[0].get("good", []):
			signs[o.pic] = true
		await game(1.5)
	await shot("path " + id + " cast")
	ok("  a guard that holds stands on the portrait %s" % [signs.keys()], signs.keys().any(func(p: String) -> bool: return p.begins_with("skill:p:" + id)))
	# What the attack button tells.
	u.debt.clear()
	u.bells = 2
	await game(0.2)
	ok("  two bells stand on the attack button (%s)" % w.tally.text, w.tally.visible and w.tally.text == "●●" and w.tally.tooltip_text == Text.t("raid.bells", {n = 2}))
	ok("  under its picture, inside the button", w.big.get_global_rect().encloses(w.tally.get_global_rect()))
	await shot("path " + id + " bells")
	g.stage.set_text_size(1.3)
	await game(0.3)
	w = g.stage.page.wheel
	var large: Array = [w.big] + shown()
	ok("  at the largest text too: six on the screen, the bells inside the button (%s)" % w.tally.text,
		large.size() == 6 and large.all(func(c: Control) -> bool: return page.encloses(c.get_global_rect())) and w.tally.visible and w.big.get_global_rect().encloses(w.tally.get_global_rect()))
	g.stage.set_text_size(1.0)
	await game(0.3)
	w = g.stage.page.wheel
	u.bells = 0
	u.debt.append({amt = 37.4, left = 5.0, from = null})
	await game(0.2)
	ok("  wounds to come stand there (%s)" % w.tally.text, w.tally.visible and w.tally.text == "−38")
	var bad: Array = g.stage.page.state.units[0].get("bad", []).map(func(o: Dictionary) -> String: return o.pic)
	ok("  and among what hurts, on the portrait %s" % [bad], bad.has("skill:p:" + GuardPath.path_slots(u.c)[0]))
	u.debt.clear()
	await game(0.2)
	ok("  with neither, nothing stands there", not w.tally.visible)


# Without a path: the skills they had, a fifth circle for the fifth of them (as in today's game), no tally.
func no_path() -> void:
	var u := await into("", 14.0)
	var w: Control = g.stage.page.wheel
	var ids := shown().map(func(c: Control) -> String: return str(c.o.get("id", "-")))
	ok("no path: today's skills %s, no tally, the painted attack (%s)" % [ids, w.big.o.get("pic")],
		ids == ["t:taunt", "c:sweep", "k:bash", "r:wind", "w:wall"] and not w.tally.visible and w.big.o.get("pic") == "skill:hit:tank")
	await fresh()
	S().champs.filter(func(o: Dictionary) -> bool: return o.role == "tank")[0].tskills = []
	u = await into("", 14.0)
	w = g.stage.page.wheel
	ids = shown().map(func(c: Control) -> String: return str(c.o.get("id", "-")))
	ok("  with four skills, four circles %s: the fifth is not there" % [ids], ids.size() == 4 and not w.skills[4].visible)
	ok("  none under 48 across", shown().all(func(c: Control) -> bool: return c.size.x >= 48))
	await shot("no path")
	u.hp = u.max
