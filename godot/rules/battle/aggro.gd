## The aggro bar (js/aggro.js): how firmly each monster's attention sits on the one it is after. The player never sees
## it; the party's tank reads it: which monsters it has lost, to whom, and which are about to slip away. Numbers: RAID.aggro.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Tables := preload("res://rules/core/tables.gd")


## Champion u angers each monster of list by amt more. Nobody is made to turn at once.
static func draw_on(u: F.Body, amt: float, list: Array) -> void:
	for g: F.Body in list:
		if not g.dead:
			g.threat[u] = g.threat.get(u, 0.0) + amt


## The awake monsters near enough to mind what tank u does (as far as a Taunt reaches).
static func in_earshot(u: F.Body, aggro: Array) -> Array:
	return aggro.filter(func(g: F.Body) -> bool: return not g.dead and F.rdist(g, u) < Tables.RAID.tauntR)


## The aggro bar of monster g: who it is after (on), who comes next, and how full the next one's bar is: 0 nobody else
## has angered it, 1 they are level and it is about to turn.
static func aggro_bar(g: F.Body) -> Dictionary:
	var on := g.tgt if g.tgt and not g.tgt.dead else null
	var own: float = g.threat.get(on, 0.0) if on else 0.0
	var next: F.Body = null
	var most := 0.0
	for u: F.Body in g.threat:
		if u != on and not u.dead and not u.hid > 0 and g.threat[u] > most:
			most = g.threat[u]
			next = u
	return {on = on, next = next, fill = 0.0 if not next else minf(1, most / own) if own else 1.0}


## How much a tank wants monster g, less is more. INF: held firmly, or nothing to be done.
static func _need(u: F.Body, g: F.Body, led: F.Body) -> float:
	var A: Dictionary = Tables.RAID.aggro
	var ally := g.tgt
	if g.dead or not ally or ally.dead or ally.clone:
		return INF
	if ally.beh == "tank":
		if ally != u or g.taunt > 0 or aggro_bar(g).fill < A.slip:
			return INF
		return A.slipFar + F.rdist(u, g) * A.run
	return (
		maxf(0, F.rdist(g, ally) - (g.rng if g.rng else 22.0)) + F.rdist(u, g) * A.run
		- (A.healer if ally.beh == "healer" else 0.0) - (A.led if ally == led else 0.0)
		- (A.hurt if ally.hp / ally.max < Tables.RAID.retreatAt else 0.0)
	)


## The monster tank u should go for, by the aggro bars: {g, lost}; null when it holds them all. led: the champion the
## player leads, if any.
static func tank_foe(u: F.Body, enemies: Array, led: F.Body) -> Variant:
	var best: F.Body = null
	var score := INF
	for g: F.Body in enemies:
		var n: float = _need(u, g, led) - (Tables.RAID.aggro.keep if g == u.fights else 0.0)
		if n < score:
			best = g
			score = n
	return {g = best, lost = best.tgt != u} if best else null
