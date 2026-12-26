## What lives in the Mist (js/mistfoes.js). The Mist starts from the level-one pack layout and depth multipliers: each
## borrowed goblin's numbers are replaced exactly once, keeping the packs and their places. Then how they guard, roam,
## give up a chase, and come hunting.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Text := preload("res://rules/core/text.gd")
const CAMPS := 8  # camps with a name of their own in each region ('raid.camp.' in js/text.js)
## How far from its post a guard follows the party. It wakes for a champion a little further in than where it gives up, or
## it would wake and give up over and over at the edge.
const EDGE := 20.0


## Gives the name of the family that lives in this region.
static func prepare_foes(region: String, camps: Array, gobs: Array) -> String:
	var mon := "Frostborn" if region == "frost" else "Thornbound"
	var family: Dictionary = Tables.FAMILY[mon]
	for i in camps.size():
		camps[i].name = Text.t("raid.camp.%s%d" % [region, i]) if i < CAMPS else family.n
	# Distribute each role regularly so every trip includes all three kinds.
	var cycle := []
	for row: Array in family.roster:
		for i in int(row[1]):
			cycle.append(row[0])
	for i in gobs.size():
		var g: F.Body = gobs[i]
		var old: Dictionary = Tables.MONSTER[g.k]
		g.family = mon
		g.k = family.boss if g.boss else cycle[(i * 5) % cycle.size()]
		var kind: Dictionary = Tables.MONSTER[g.k]
		g.hp = ceilf((g.max * kind.get("hp", 1.0)) / old.get("hp", 1.0))
		g.max = g.hp
		g.atk *= kind.get("atk", 1.0) / old.get("atk", 1.0)
		g.def = Num.jsround((g.def * kind.get("def", 1.0)) / old.get("def", 1.0))
		g.spd = family.spd * kind.get("spd", 1.0)
		g.mcd = family.cd * kind.get("cd", 1.0)
		g.rng = kind.get("rng", 0.0)
		g.agi = kind.get("agi", family.agi)
	return mon


## Wolves scout the outskirts of the camp. The other monsters defend supplies.
static func _scout(g: F.Body) -> bool:
	return g.k == "briar_hound" or g.k == "rime_wolf"


static func _ground(g: F.Body) -> float:
	return 330.0 if _scout(g) else 225.0


static func foe_activity(g: F.Body) -> String:
	if g.hunting:
		return "Hunting"
	if g.returning:
		return "Returning"
	if g.boss:
		return "Pursuing" if g.aggro else "Patrolling"
	if g.aggro:
		return "Defending"
	return "Roaming" if _scout(g) else "Guarding"


## Prefer fast enemies within reach of the party. A hunt can cross territory boundaries and singles out an exposed,
## wounded champion until threat changes. Gives the hunters.
static func dispatch_hunt(r: F.Battle, alive: Array, count: int) -> Array:
	var lead: F.Body = r.lead if alive.has(r.lead) else alive[0]
	var score := func(g: F.Body) -> float: return F.rdist(g, lead) / g.spd + (0.0 if _scout(g) else 1.0)
	var free := r.gobs.filter(func(g: F.Body) -> bool: return not g.dead and not g.aggro and not g.boss)
	var hunters := Num.steady(
		free, func(a: F.Body, b: F.Body) -> bool: return score.call(a) < score.call(b)
	).slice(0, count)
	var visible := alive.filter(func(u: F.Body) -> bool: return not u.hid > 0)
	for g: F.Body in hunters:
		var target: F.Body = F.least(
			visible, func(u: F.Body) -> float: return F.rdist(u, g) + 120 * (u.hp / u.max)
		)
		g.hunting = true
		g.aggro = true
		r.noisy = true
		g.returning = false
		if target:
			g.threat[target] = 5.0
	return hunters


## Whether champion u has come far enough into guard g's ground to wake it (outside the Mist, and for bosses, always).
static func guards(r: F.Battle, g: F.Body, u: F.Body) -> bool:
	return (
		not r.mist or not r.mist.get("region") or g.boss
		or Num.hyp(g.hx - u.x, g.hy - u.y) < _ground(g) - EDGE
	)


## A guard gives up a long chase once the whole party leaves its territory. Taunts, incoming damage and announced attacks
## resolve before it disengages.
static func _patrol(r: F.Battle, g: F.Body, dt: float) -> void:
	var kind := g.k
	var roams := kind == "briar_hound" or kind == "rime_wolf"  # (_scout)
	if g.aggro:
		if g.hunting or g.taunt > 0 or g.windup or g.hitT > 0 or g.dots:
			return
		var radius := _ground(g)
		for u in r.units:
			if not u.dead and Num.hyp(g.hx - u.x, g.hy - u.y) < radius:
				return
		g.aggro = false
		g.returning = true
		g.tgt = null
		g.threat.clear()
	if dt <= 0 or g.asleep:
		return
	var hx := g.hx
	var hy := g.hy
	var x := hx
	var y := hy
	if not roams:
		var chests: Array = r.map.chests
		var site: Dictionary = chests[g.camp]
		if not site.open:
			x = hx + (site.x - hx) * 0.52
			y = hy + (site.y - hy) * 0.52
	var angle := r.t * (0.52 if roams else 0.27) + hx * 0.1 + hy * 0.035
	x += Num.cs(angle) * (69 if roams else 15)
	y += Num.sn(angle) * (48 if roams else 12)
	# Move at a bounded speed, including when returning from a chase.
	var gx := g.x
	var gy := g.y
	var dx := maxf(20, minf(r.w - 20, x)) - gx
	var dy := maxf(20, minf(r.h - 20, y)) - gy
	var d := sqrt(dx * dx + dy * dy)
	if d < 30 and g.returning:
		g.returning = false
	if d < 1:
		return
	var step := minf(1, (g.spd * (0.85 if g.returning else 0.46 if roams else 0.25) * dt) / d)
	g.face = Num.at2(dy, dx)
	g.x = gx + dx * step
	g.y = gy + dy * step


## Each guardian patrols its own northern pass on a 40-second circuit.
static func tick_foes(r: F.Battle, dt := 0.0) -> void:
	var phase := (r.t * PI) / 20
	for g in r.gobs:
		if g.dead:
			continue
		if not g.boss:
			if g.aggro or not g.asleep:
				_patrol(r, g, dt)
			continue
		if g.aggro:
			continue
		if dt > 0:
			g.face = Num.at2(300 * Num.sn(phase), 140 * Num.cs(phase))
		g.x = g.hx + 140 * Tables.TRIP.round * Num.sn(phase)
		g.y = g.hy + 300 * Tables.TRIP.round * (1 - Num.cs(phase))
