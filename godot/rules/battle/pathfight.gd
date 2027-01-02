## What a Guardian's path does in a fight without a button (js/pathfight.js): the basic attack of each path, the
## passives (Stand Fast, Borrowed Time, Soul Reservoir) with the masteries that change them, barriers, and who takes
## which share of a blow. The skills with a button are pathskills.gd; the tables js/pathtables.js; which skills
## somebody has, rules/core/guardpath.gd.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Tables := preload("res://rules/core/tables.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Aim := preload("res://rules/battle/aim.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const PathSpells := preload("res://rules/battle/pathspells.gd")
const Crumble := preload("res://rules/battle/crumble.gd")
const Chains := preload("res://rules/battle/chains.gd")
const StormName := preload("res://rules/battle/stormname.gd")
const Buds := preload("res://rules/battle/buds.gd")
const PathHeals := preload("res://rules/battle/pathheals.gd")


static func front() -> float:
	return Tables.of("pathtables").PATH_FRONT


static func cap() -> Dictionary:
	return Tables.of("pathtables").PATH_CAP


## The path of a champion in a fight (never of a shadow or a risen monster), or null.
static func walks(u: F.Body) -> Variant:
	return null if u == null or u.clone else GuardPath.path_of(u.c)


static func _passive(u: F.Body, type: String) -> Variant:
	var P: Variant = walks(u)
	return P.passive if P and P.passive.type == type else null


static func _ranked(u: F.Body, list: Array) -> float:
	return list[GuardPath.path_rank(u.c) - 1]


static func _mastery(u: F.Body, id: String) -> Variant:
	if walks(u) == null:
		return null
	var m: Variant = GuardPath.mastery_of(u.c)
	return m if m and m.id == id else null


static func _strike_of(u: F.Body) -> Variant:
	return GuardPath.skills()[GuardPath.path_slots(u.c)[0]] if walks(u) != null else null


# ---------- the basic attack ----------
## Seconds between champion u's plain blows.
static func pace_of(u: F.Body) -> float:
	var K: Variant = _strike_of(u)
	return K.every if K else Tables.RAID.atkCd[u.beh]


## How many times their attack a plain blow does.
static func blow_pow(u: F.Body) -> float:
	var K: Variant = _strike_of(u)
	if not K:
		return 1.0
	var P := GuardPath.paths()
	return (
		K.pow + (P.vanguard.masteries.vanguard_reprisal.pow if u.reprise > 0 else 0.0)
		+ (P.revenant.masteries.revenant_red_reckoning.pow if u.reckon else 0.0)
	)


## Champion u's plain blow has landed on monster g.
static func blow_landed(u: F.Body, g: F.Body) -> void:
	var K: Variant = _strike_of(u)
	if not K:
		return
	u.reprise = 0.0
	# (Stand Fast goes by where they face.)
	if not RaidCasts.by_hand(u):
		u.face = Kit.angle(u, g)
	var spent := u.reckon
	u.reckon = false
	if K.has("third"):
		u.blows += 1
		if u.blows >= 3:
			u.blows = 0
			if K.third.has("slow"):
				drag(g, K.third.slow, K.third.last)
			if K.third.has("barrier"):
				var o: F.Body = null
				for a: F.Body in RaidFight.raid_alive():
					if a != u and (o == null or F.rdist(a, u) < F.rdist(o, u)):
						o = a
				if o:
					barrier(o, K.third.barrier, K.third.last, GuardPath.path_slots(u.c)[0])
	if _passive(u, "bells"):
		ring(u)
	Buds.bud_grows(u)
	Crumble.count_hit(u, g)
	Chains.echo(u, g)
	var D: Variant = _passive(u, "debt")
	if not D:
		return
	var more := g.markedFor if g.marked > 0 and g.markedBy == u else 0.0
	var cleared := clear_debt(u, u.max * (D.clear + more))
	var M: Variant = _mastery(u, "revenant_red_reckoning")
	if not M or not cleared or spent:
		return
	u.wins += 1
	if u.wins >= M.hits:
		u.wins = 0
		u.reckon = true


## Who else champion u's shot at monster g takes (none but on a path that says so).
static func shot_takes(u: F.Body, g: F.Body) -> Array:
	return PathSpells.also_shot(u, g, _strike_of(u))


## How much attention champion u's blows draw, times their class's.
static func threat_of(u: F.Body) -> float:
	var P: Variant = walks(u)
	return P.threat if P else 1.0


# ---------- on a monster ----------
## Monster g walks slower by the share `by` for `secs` seconds (never a boss).
static func drag(g: F.Body, by: float, secs: float) -> void:
	if g.boss or g.dead:
		return
	if g.drag > 0 and g.dragPace < 1 - by:
		return  # (a stronger one goes on)
	g.drag = secs
	g.dragPace = 1 - by


# ---------- bells ----------
## A bell for champion u, if there is room for it.
static func ring(u: F.Body, n := 1) -> void:
	u.bells = mini(int(GuardPath.paths().gravewarden.passive.most), u.bells + n)


# ---------- barriers ----------
## Champion o gets a barrier of this share of their health; the stronger of two stays. by: the skill it is of. burst: what
## it does when a blow (never time) breaks it: a strike of pow by u on the monsters within r ({u, pow, r}).
static func barrier(o: F.Body, share: float, secs: float, by: String, burst: Variant = null) -> void:
	var amt: float = minf(share, cap().barrier) * o.max
	if o.dead or o.bar > amt:
		return
	o.bar = amt
	o.barBy = by
	o.barBurst = burst
	o.barT = secs
	F.R.fx.append({k = "ring", x = o.x, y = o.y, r = 22.0, t = 0.5, col = "#9fc4ff"})


## What of a blow of d is left after champion u's barrier.
static func soaked(u: F.Body, d: float) -> float:
	var by := minf(u.bar, d)
	if by:
		u.bar -= by
	if by and not u.bar > 0:
		PathSpells.ward_broke(u)
	return d - by


# ---------- the share of a blow they take ----------
## The share of a blow of monster `from` that champion u takes, by every path in the fight; it counts the blow for Stand
## Fast. Ask once for each blow.
static func path_takes(u: F.Body, from: F.Body) -> float:
	var P: Variant = walks(u)
	var m: float = P.takes if P else 1.0
	if u.fort:
		m *= u.fort.takes
	if u.firm:
		m *= u.firm.takes
	# (Of several fortresses only the best counts.)
	var best := 1.0
	for w: F.Body in F.R.units:
		if w != u and not w.dead and w.fort and w.fort.ally and F.rdist(w, u) <= w.fort.r:
			best = minf(best, w.fort.ally)
	m *= best * PathHeals.candled(u)
	if from and from.cowed > 0 and from.cowedBy != u:
		m *= from.cowedTo
	m *= _braced(u, from)
	# (Never below the cap, for all that paths give together.)
	return maxf(cap().takes, m)


static func _braced(u: F.Body, from: F.Body) -> float:
	var P: Variant = _passive(u, "brace")
	if not P or not from or absf(Kit.turn(u.face, Kit.angle(u, from))) > front() / 2:
		return 1.0
	var R := F.R
	if u.brace == null:
		u.brace = {n = 0.0, at = -99.0, primed = 0.0}
	var b: Dictionary = u.brace
	if b.primed > 0:
		b.n = 0.0
		b.at = R.t
		b.primed = 0.0
		var M: Variant = _mastery(u, "vanguard_reprisal")
		if M:
			u.reprise = M.last
		return 1 - _ranked(u, P.less)
	if R.t - b.at < P.gap:
		return 1.0
	b.n = 1.0 if R.t - b.at > P.quiet else b.n + 1
	b.at = R.t
	if b.n >= P.hits:
		b.primed = P.last
	return 1.0


# ---------- wounds that land later ----------
static func _owe(u: F.Body, amt: float, from: F.Body) -> void:
	var M: Variant = _mastery(u, "revenant_long_fuse")
	# (Who struck it: for the memorial, burial.gd.)
	u.debt.append({
		amt = amt, left = M.last if M else GuardPath.paths().revenant.passive.last,
		from = {k = from.k} if from and from.k else null,
	})


## What of a blow of d reaches champion u's health now: a Revenant's share lands later, and one with a pact close by
## takes on a part of an ally's.
static func lands_now(u: F.Body, d: float, from: F.Body) -> float:
	if not (d > 0):
		return d
	var P: Variant = _passive(u, "debt")
	if P:
		var later := d * _ranked(u, P.delay)
		_owe(u, later, from)
		return d - later
	if u.clone:
		return d
	var w: F.Body = F.first(F.R.units, func(o: F.Body) -> bool:
		return o != u and not o.dead and o.pact and o.pact.room > 0 and F.rdist(o, u) <= o.pact.r)
	if not w:
		return d
	var on := minf(d * w.pact.share, w.pact.room)
	w.pact.room -= on
	_owe(w, on, from)
	return d - on


## All that is still to land on champion u.
static func debt_of(u: F.Body) -> float:
	var n := 0.0
	for x: Dictionary in u.debt:
		n += x.amt
	return n


## Clears up to amt of it, the oldest first. Returns how much was cleared.
static func clear_debt(u: F.Body, amt: float) -> float:
	var left := amt
	for x: Dictionary in u.debt:
		var by := minf(x.amt, left)
		x.amt -= by
		left -= by
	if u.debt:
		u.debt = u.debt.filter(func(x: Dictionary) -> bool: return x.amt > 1e-9)
	return amt - left


## Champion u's health is gone: whether Refuse Death holds them at 1 health, this once. It never gives health back:
## `had` is what they had before.
static func refuses(u: F.Body, had: float) -> bool:
	if not u.refuse:
		return false
	u.refuse = null
	u.hp = minf(1, had)
	F.R.fx.append({k = "ring", x = u.x, y = u.y, r = 26.0, t = 0.6, col = "#ff7a86"})
	return true


# ---------- step by step ----------
static func _runs(o: Variant, k: String, dt: float) -> void:
	if o.get(k) > 0:
		o.set(k, maxf(0, o.get(k) - dt))


## Once in every step of a battle.
static func path_step(dt: float) -> void:
	var R := F.R
	if not R.units.any(func(u: F.Body) -> bool: return walks(u) != null):
		return
	for g: F.Body in R.gobs:
		for k: String in ["drag", "cowed", "marked"]:
			_runs(g, k, dt)
	for u: F.Body in R.units:
		if u.dead:
			u.fort = null
			u.pact = null
			u.firm = null
			u.refuse = null
			u.chains = null
			u.lit = null
			continue
		Chains.chain_step(u, dt)
		StormName.name_step(u, dt)
		Crumble.crack_step(u, dt)
		for k: String in ["barT", "reprise"]:
			_runs(u, k, dt)
		if not u.barT:
			u.bar = 0.0
		for k: String in ["fort", "firm", "pact", "refuse"]:
			var o: Variant = u.get(k)
			if o:
				o.left -= dt
				if o.left <= 1e-6:
					u.set(k, null)
		if u.brace and u.brace.primed > 0:
			u.brace.primed = maxf(0, u.brace.primed - dt)
			if not u.brace.primed:
				u.brace.n = 0.0
		if not u.debt:
			continue
		for x: Dictionary in u.debt:
			x.left -= dt
		var due: Array = u.debt.filter(func(x: Dictionary) -> bool: return x.left <= 1e-6)
		u.debt = u.debt.filter(func(x: Dictionary) -> bool: return x.left > 1e-6)
		for x: Dictionary in due:
			RaidHits.raid_hurt_unit(u, x.amt, _struck_by(x.from), "debt")
	for x: Dictionary in R.tolls:
		if R.t >= x.at:
			for g: F.Body in Aim.in_area(x, x.r):
				Kit.skill_blow(x.u, g, x.pow, "")
			R.fx.append({k = "ring", x = x.x, y = x.y, r = x.r, t = 0.5, col = "#b9a8ff"})
	PathHeals.mend_step(dt)
	PathSpells.strike_step()
	if R.tolls:
		R.tolls = R.tolls.filter(func(x: Dictionary) -> bool: return R.t < x.at)


# Whoever struck a wound that lands now, as far as the memorial asks: its kind.
static func _struck_by(from: Variant) -> F.Body:
	if not from:
		return null
	var g := F.Body.new()
	g.k = from.k
	return g
