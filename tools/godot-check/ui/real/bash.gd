# Shield Bash by touch: a new tank holds a sword and a shield; without the shield the button says so and does nothing; with
# one the shield itself strikes, its face to the goblin, as the number shows. Every kind of shield is seen in the hand.
#   -- size=933x704 shots=<folder>
extends "audit.gd"

const Orders := preload("res://rules/battle/raidorders.gd")


func play() -> void:
	await fresh()
	var u := await into_battle()
	var its: Variant = u.c.eq.get("off")
	ok("a new tank holds a sword and a shield (%s, %s)" % [u.c.eq.main.n, its.n if its else ""], u.c.eq.main.k == "weapon1h" and its and its.k == "shield")
	for b: String in ["buckler", "kite_shield", "tower_shield", "goblin_shield"]:
		u = await into_battle({k = "shield", b = b, p = 2.0, n = b})
		await strike(u, b)
	u = await into_battle({})
	var foe := near(u)
	var button := bash_button()
	ok("without a shield: its button says so (%s)" % says(button), t_("raid.needsShield") in says(button))
	await shot("bash bare")
	press_at(button.get_global_rect().get_center())
	await rest(0.5)
	ok("  a tap does nothing but tell why (%s)" % g.F.R.msg, foe.hp == foe.max and u.kcd <= 0 and Orders.raid_cast(u, "k:bash") == t_("raid.ab.bashBare"))
	await shot("bash bare tapped")


static func t_(k: String) -> String:
	return preload("res://rules/core/text.gd").t(k)


# The tank alone in the goblin town with this in the off hand ({}: nothing; null: what they came with).
func into_battle(off: Variant = null) -> RefCounted:
	if g.F.R:
		await fresh()
	var c: Dictionary = S().champs.filter(func(o: Dictionary) -> bool: return o.role == "tank")[0]
	load("res://rules/core/inventory.gd").ensure_inv(c)
	if off != null:
		c.eq.off = off if off else null
	g.fights.Raid.fight(1.0)
	await rest(0.6)
	var u: RefCounted = g.F.R.units.filter(func(o: RefCounted) -> bool: return o.beh == "tank")[0]
	g.fights.RaidOrders.raid_select(u)
	return u


func near(u: RefCounted) -> RefCounted:
	var R: RefCounted = g.F.R
	var foe: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return o.k == "goblin" and not o.dead)[0]
	for o: RefCounted in R.gobs + R.units:
		if o != foe and o != u:
			o.dead = true
			o.hp = 0.0
		o.cd = 99.0
	foe.x = u.x + 34
	foe.y = u.y + 6
	foe.max = 9999.0
	foe.hp = foe.max
	return foe


func bash_button() -> Control:
	var wheel: Control = g.stage.page.wheel
	var all: Array = (wheel.skills + wheel.more).filter(func(c: Control) -> bool: return c.o.get("name") == t_("raid.ab.bash"))
	return all[0] if all else null


func says(b: Control) -> String:
	return str(b.o.get("say", "")) if b else "no button"


func strike(u: RefCounted, b: String) -> void:
	var foe := near(u)
	await game(0.3)
	var button := bash_button()
	ok("%s: the button is ready (%s)" % [b, says(button)], button != null and not t_("raid.needsShield") in says(button))
	press_at(button.get_global_rect().get_center())
	var body: Node = g.fights.view.fighters.find_children("*", "", true, false).filter(func(n: Node) -> bool: return n is Fighter and n.o.get("vid") == g.fights.mirror.of(u).vid)[0]
	var fig: Figure = body._figure
	var furthest := 0.0
	var faces := 0.0
	var held := fig._in_hand.any(func(h: Array) -> bool: return h[1] == fig._hand(Figure.HANDS.off))
	var since := 0
	for i in 200:
		await process_frame
		since += 1 if foe.hp < foe.max else 0
		if since == 1:
			await shot("bash " + b, 0.12)
		elif since > 40:
			break
		if foe.hp < foe.max:
			var way := Vector3(foe.x - u.x, 0, foe.y - u.y).normalized()
			var hand := fig.global_transform * fig.hand_at("off")
			var out := (hand.origin - fig.global_position).dot(way)
			if out > furthest:
				furthest = out
				faces = (hand.basis.orthonormalized() * (fig._cover as Basis)).z.dot(way) if fig._cover != null else 0.0
	ok("  %s is seen in the hand" % b, held)
	ok("  it strikes (%d), %.2f m before them, its face to the goblin (%.2f)" % [foe.max - foe.hp, furthest, faces], foe.hp < foe.max and foe.daze > 0 and furthest > 0.3 and faces > 0.8)
