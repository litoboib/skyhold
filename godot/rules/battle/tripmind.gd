## What a party in the Mist does when nobody is steering it (js/tripmind.js): it fights what it expects to beat, gathers,
## makes camp when it is tired, rests its wounded and scouts what is left. How each champion fights is their class's own
## way, as in every battle; this only decides where the party goes next. It uses the same orders the player has, and leaves
## a contract's choice to the player. Its caution is TRIP.mind.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Camping := preload("res://rules/battle/camping.gd")
const Combat := preload("res://rules/battle/combat.gd")
const FindLast := preload("res://rules/battle/findlast.gd")
const Finds := preload("res://rules/battle/finds.gd")
const Mist := preload("res://rules/battle/mist.gd")
const Pack := preload("res://rules/battle/pack.gd")
static var M: Dictionary = Tables.TRIP.mind


## Leaves the party to itself (on), or puts the player in charge.
static func by_itself(r: F.Battle, on: bool) -> void:
	var m: Dictionary = r.mist
	# (Orders and Manual are the player's even while the party leads itself: nobody is there to cast for a champion once the
	# player goes back to town, or opens the game again.)
	if on:
		for u in r.units:
			u.order = null
			u.manual = false
	if m.auto == on:
		return
	m.auto = on
	m.goal = null
	m.think = 0.0
	r.dest = null
	for u in r.units:
		u.stance = "engage" if on else "hold"
		if on:
			u.home = null


# ---------- judging a fight ----------
## The share of its health this party can expect to lose against these monsters.
static func risk(r: F.Battle, foes: Array) -> float:
	if not foes:
		return 0.0
	var alive := r.units.filter(func(u: F.Body) -> bool: return not u.dead)
	var armor := 0.0
	var health := 0.0
	for g: F.Body in foes:
		armor += g.def
		health += g.hp
	armor /= foes.size()
	var guard := 0.0
	var own := 0.0
	var ours := 0.0
	for u: F.Body in alive:
		guard += u.def
		own += u.hp
		ours += maxf(1, u.atk * Tables.RAID.heroDmg - armor) / Tables.RAID.atkCd.get(u.beh, 1.2)
	guard /= alive.size()
	ours = (0.8 if Camping.exhausted(r.mist) else 1.0) * FindLast.gift_mul(r) * ours
	var theirs := 0.0
	for g: F.Body in foes:
		theirs += Combat.past_armor(g.atk, guard) / g.mcd
	# They fall one after another, so on the whole a little over half of them are hitting.
	return (0.55 * theirs * (health / ours)) / own


## How far the point (px, py) is from the way between a and b.
static func _off(a: Variant, b: Variant, px: float, py: float) -> float:
	var ax: float = a.x
	var ay: float = a.y
	var dx: float = b.x - ax
	var dy: float = b.y - ay
	var long := dx * dx + dy * dy
	var k := clampf(((px - ax) * dx + (py - ay) * dy) / (long if long else 1.0), 0, 1)
	return Num.hyp(ax + dx * k - px, ay + dy * k - py)


## Where a monster keeps to: a boss walks a long round in front of its lair (mistfoes.gd).
static func _near(g: F.Body, a: Variant, b: Variant, reach: float) -> bool:
	if not g.boss:
		return _off(a, b, g.x, g.y) < reach or _off(a, b, g.hx, g.hy) < reach
	for y: float in [0.0, 200.0, 400.0, 600.0]:
		if _off(a, b, g.hx, g.hy + y * Tables.TRIP.round) < reach + 140:
			return true
	return false


## The monsters the party would meet on its way to p, with the rest of their packs.
static func on_the_way(r: F.Battle, p: Variant) -> Array:
	var reach: float = Tables.RAID.aggroR + 25
	var packs := {}
	for g in r.gobs:
		if not g.dead and _near(g, r.lead, p, reach):
			packs[Vector2i(g.camp, g.pack)] = true
	if not packs:
		return []
	return r.gobs.filter(func(g: F.Body) -> bool: return not g.dead and packs.has(Vector2i(g.camp, g.pack)))


# ---------- where to go ----------
static func _go_to(r: F.Battle, p: Variant) -> void:
	var L := r.lead
	var x := maxf(30, minf(r.w - 30, p.x))
	var y := maxf(30, minf(r.h - 30, p.y))
	var d := Num.hyp(x - L.x, y - L.y)
	r.dest = {x = x, y = y}
	if d > 20:
		r.dir = {x = (x - L.x) / d, y = (y - L.y) / d}
	r.pace = _low(r, func(u: F.Body) -> float: return u.spd) * 0.95


static func _low(r: F.Battle, of: Callable) -> float:
	var got := INF
	for u in r.units:
		if not u.dead:
			got = minf(got, of.call(u))
	return got


## The nearest spot well away from every monster's post, for a camp.
static func _quiet(r: F.Battle) -> Variant:
	var d := 0
	while d <= 1200:
		for i in 12 if d else 1:
			var a := (i * PI) / 6
			var p := {x = r.lead.x + Num.cs(a) * d, y = r.lead.y + Num.sn(a) * d}
			if (
				p.x > 40 and p.x < r.w - 40 and p.y > 40 and p.y < r.h - 40 and Finds.within(r, p.y)
				and r.gobs.all(func(g: F.Body) -> bool: return g.dead or not _near(g, p, p, M.camp))
			):
				return p
		d += 100
	return null


## Somewhere the party has not looked yet, as deep as it dares.
static func _lookout(r: F.Battle) -> Variant:
	var fog := r.fog
	var cell := r.w / fog.cols
	var best: Variant = null
	var least := INF
	for i in 24:
		var c := floori(Dice.rand() * fog.cols)
		var row := floori(Dice.rand() * fog.rows)
		var p := {x = (c + 0.5) * cell, y = (row + 0.5) * cell}
		if not Finds.within(r, p.y) or risk(r, on_the_way(r, p)) > M.risk:
			continue
		var cost := F.rdist(r.lead, p) + (1500 if fog.seen[row * fog.cols + c] else 0)
		if cost < least:
			best = p
			least = cost
	return best


## The best thing to do next: {k: what (a 'trip.doing.' key), x, y, of: the thing itself}, or null.
static func next_goal(r: F.Battle) -> Variant:
	var list := []
	# (Only as far out as they were told.)
	var add := func(k: String, x: float, y: float, of: Variant, extra: float) -> void:
		if Finds.within(r, y):
			list.append({k = k, x = x, y = y, of = of, cost = Num.hyp(r.lead.x - x, r.lead.y - y) + extra})
	# A contract's place comes first, however far a fight or a load of wood has led them from it (the field is some 3,000
	# across), then what they may find, once it is time for a question: the party asks the player there (finds.gd).
	if Finds.job_waits(r):
		var job: Dictionary = r.mist.contract
		add.call("job", job.x, job.y, job, -1e4)
	for o: Dictionary in Finds.finds_now(r):
		add.call("find", o.x, o.y, o.f, -400)
	if Pack.load_info(r).free >= 3:
		for c: Dictionary in r.map.chests:
			if not c.open and not c.get("blocked"):
				add.call("gather", c.x, c.y, c, 150 * Mist.band(r.map, c))
	var packs := {}
	for g in r.gobs:
		var id := Vector2i(g.camp, g.pack)
		if g.dead or g.boss or packs.has(id):
			continue
		packs[id] = true
		add.call("hunt", g.hx, g.hy, g, 100 + 200 * Mist.band(r.map, {y = g.hy}))
	for g in r.gobs:
		if g.boss and not g.dead and Finds.within(r, g.hy):
			add.call("hunt", g.x, g.y, g, 800)
	for o: Dictionary in Num.steady(
		list, func(a: Dictionary, b: Dictionary) -> bool: return a.cost < b.cost
	):
		if risk(r, on_the_way(r, o)) <= M.risk:
			return o
	var p: Variant = _lookout(r)
	return {k = "scout", x = p.x, y = p.y, of = null, cost = 0.0} if p else null


static func _stale(r: F.Battle, o: Variant) -> bool:
	if not o or r.t >= o.until:
		return true
	match o.k:
		"gather":
			return o.of.open or o.of.get("blocked", false)
		"hunt":
			return o.of.dead
		"job":
			return not Finds.job_waits(r)
		"find":
			return r.mist.askIn > 0 or not r.mist.finds.any(func(f: Dictionary) -> bool: return is_same(f, o.of))
	return false


# ---------- deciding ----------
## One look at how things stand, every TRIP.mind.every seconds.
static func trip_mind(r: F.Battle, dt: float) -> void:
	var m: Dictionary = r.mist
	if not m.auto or r.over:
		return
	m.think = m.get("think", 0.0) - dt
	if m.think > 0:
		return
	m.think = M.every
	if not r.lead or r.units.all(func(u: F.Body) -> bool: return u.dead):
		return
	m.doing = _decide(r, m)


static func _decide(r: F.Battle, m: Dictionary) -> String:
	var foes := r.gobs.filter(func(g: F.Body) -> bool: return g.aggro and not g.dead)
	if foes:
		# Close in together once one of them has something in reach; wait together for what is still on its way. (Not each for
		# themselves: one would run after a monster while the others stood by.)
		var here := foes.any(
			func(g: F.Body) -> bool:
				return r.units.any(func(u: F.Body) -> bool: return not u.dead and F.rdist(g, u) < 240)
		)
		for u in r.units:
			if not u.dead:
				u.stance = "engage" if here else "hold"
		return "fight"
	if m.get("sleepUntil"):
		return "sleep"
	if m.get("round"):
		return "round"  # (findmore.gd leads them)
	# They stand and wait for the player's word (finds.gd).
	if m.get("ask"):
		if F.rdist(r.lead, m.ask.from) > 40:
			_go_to(r, m.ask.from)
		else:
			r.dest = null
		return "ask"
	var hp := _low(r, func(u: F.Body) -> float: return u.hp / u.max)
	var mp := _low(r, func(u: F.Body) -> float: return u.mp / u.mmax)
	if hp < M.rest or mp < M.mana:
		m.resting = true
	elif hp >= M.ready and mp >= M.ready:
		m.resting = false
	if m.get("resting"):
		r.dest = null
		return "rest"
	# A contract's stand, once the player has chosen it.
	var job: Variant = m.get("contract")
	if job and job.get("hold", 0.0) > 0 and not job.done:
		if F.rdist(r.lead, job) > 60:
			_go_to(r, job)
		return "job"
	# The player has the pack open: they wait where they stand (tripgear.gd).
	if r.packing:
		r.dest = null
		return "wait"
	if m.fatigue >= (M.bed if Mist.night_at(r) else M.tired) and _bedtime(r):
		return "camp"
	if _stale(r, m.get("goal")):
		m.goal = next_goal(r)
		if m.goal:
			m.goal.until = r.t + 60
	var o: Variant = m.goal
	if not o:
		r.dest = null
		return "wait"
	if F.rdist(r.lead, o) > 24:
		if not r.dest or F.rdist(r.dest, o) > 40:
			_go_to(r, o)
	else:
		m.goal = null
	return o.k


## Off to bed: true while the party is on its way to a camp or making it.
static func _bedtime(r: F.Battle) -> bool:
	var m: Dictionary = r.mist
	var old: Variant = m.camp if m.get("camp") and r.t < m.camp.wake else null
	if not old:
		if m.duration - r.t < m.nap:
			return false
		if not m.kits:
			Pack.craft(r, "kits")
		if not m.kits:
			return false
		if not m.get("site"):
			m.site = _quiet(r)
	var p: Variant = old if old else m.site
	if not p:
		return false
	if F.rdist(r.lead, p) > 30:
		if not r.dest or F.rdist(r.dest, p) > 10:
			_go_to(r, p)
		return true
	m.site = null
	r.dest = null
	Camping.toggle_camp(r)
	return true
