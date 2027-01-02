## Who stands where in a battle and who is near (js/raidmove.js): waking a pack, walking to a spot, the nearest
## monster and the one to go for first, where danger is about to land, and a dash.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")
const GoblinTricks := preload("res://rules/battle/goblintricks.gd")
const Dash := preload("res://rules/battle/dash.gd")
const Pack := preload("res://rules/battle/pack.gd")
const RoadSide := preload("res://rules/battle/roadside.gd")


static func _wake(g: F.Body, woke: Array[F.Body]) -> void:
	var R := F.R
	if g.dead or g.aggro or R.t < g.spawnAt:
		return
	if R.mist:
		g.returning = false
	g.denSleeper = false
	RoadSide.caught_out(g)
	g.aggro = true
	R.noisy = true
	woke.append(g)
	var near: F.Body = null
	for u in RaidFight.raid_alive():
		if near == null or F.rdist(u, g) < F.rdist(near, g):
			near = u
	if near:
		g.threat[near] = 5.0


## Monster w has noticed the party: it wakes with its own pack, and any sleeping monster within RAID.packCall of one
## of them joins in. (Bosses and dungeon-break waves wake their whole camp; a mini boss only those who stand near.)
static func raid_wake(w: F.Body) -> void:
	var R := F.R
	var woke: Array[F.Body] = []
	var whole := not w.mini and (w.boss or w.pack < 0 or R.mode == "defense")
	for g in R.gobs:
		if (
			g.camp == w.camp and (whole or g.pack == w.pack)
			and (not R.mist or g == w or (not g.returning and F.rdist(w, g) < Tables.RAID.aggroR))
		):
			_wake(g, woke)
	var i := 0
	while i < woke.size():
		for g in R.gobs:
			if (
				g.camp == w.camp and (not R.mist or not g.returning)
				and F.rdist(g, woke[i]) < Tables.RAID.packCall
			):
				_wake(g, woke)
		i += 1


## A step of o toward (tx, ty). True once there.
static func raid_move_to(o: F.Body, tx: float, ty: float, spd: float, dt: float) -> bool:
	var R := F.R
	if o.snared > 0 or GoblinTricks.held_fast(o):
		return false
	# (Their feet planted for a blow: freeshot.gd. A dash is stronger than that.)
	if o.stand > R.t and not o.dash:
		return false
	var hero := not o.c.is_empty() and not o.clone
	if hero and R.mist and Pack.load_info(R).heavy:
		spd *= 0.85
	spd *= load("res://rules/battle/pathheals.gd").march_pace(o, RaidHits.raid_ail_mul(o, "slow") if o.ails else 1.0)
	spd *= ClassSkills.pace(o)
	if hero and R.snares:
		var p := GoblinTricks.round_snares(o, tx, ty)
		tx = p.x
		ty = p.y
	if R.walled:
		return DelveWalk.d_move_to(o, tx, ty, spd, dt)
	var dx := tx - o.x
	var dy := ty - o.y
	var d := Num.hyp(dx, dy)
	if d < 2:
		return true
	var s := minf(d, spd * dt)
	o.x += (dx / d) * s
	o.y += (dy / d) * s
	o.face = Num.at2(dy, dx)
	return false


## The nearest to p of these that stand, within maxD, or null.
static func raid_nearest_gob(p: Variant, list: Array, max_d := INF) -> F.Body:
	var b: F.Body = null
	var bd := max_d
	var px: float = p.x
	var py: float = p.y
	for g: F.Body in list:
		if g.dead:
			continue
		var dx := px - g.x
		var dy := py - g.y
		var d := sqrt(dx * dx + dy * dy)
		if d < bd:
			bd = d
			b = g
	return b


## Those of a list with no wall between them and p: no arrow, bolt or spell goes through a house.
static func unblocked(p: F.Body, list: Array) -> Array:
	return list.filter(func(g: F.Body) -> bool: return DelveWalk.d_clear(p, g))


## Whom u's automatic attacks go for, by the party's priority. held: the one they fight now, which they keep to
## unless another counts for more.
static func raid_priority_target(
	u: F.Body, enemies: Array, tank: F.Body, priority: String, limit: float, held: F.Body = null
) -> F.Body:
	var best: F.Body = null
	var score := INF
	var distance := INF
	for g: F.Body in enemies:
		if g.dead or not g.aggro:
			continue
		var d := F.rdist(u, g)
		if d > limit or not DelveWalk.d_clear(u, g):
			continue
		var target := g.tgt if g.tgt and not g.tgt.dead else null
		var value := 3.0
		if priority == "finish":
			value = g.hp
		elif priority == "guard" and target and (target.beh == "healer" or target.beh == "ranged"):
			value = 0.0 if target.beh == "healer" else 1.0
		elif tank and target == tank:
			value = 2.0
		# (Of two that count the same: the one they are on already, else the nearer.)
		if value < score or (value == score and best != held and (g == held or d < distance)):
			best = g
			score = value
			distance = d
	return best


## Everything that has a red mark on the ground (windup).
static func danger_zones() -> Array:
	var got := []
	var lines := []
	for g in F.R.gobs:
		if (g.windup or g.aim) and not g.dead:
			if g.windup:
				got.append(g)
			if g.aim:
				lines.append_array(g.aim.zones)  # (as line_zones() in goblintricks.gd)
	got.append_array(lines)
	return got


## Champion u dashes to the first of these spots they can reach (none: nothing happens). Unless the player steers
## them, they then stay out of the red circles there are until those have gone off.
static func raid_dash(u: F.Body, spots: Array, steered := false) -> void:
	var R := F.R
	for p: Dictionary in spots:
		if not Dash.dash_free(u, p):
			continue
		u.rush = null
		u.dash = {x = p.x, y = p.y, end = R.t + Dash.TIME}
		u.evadeUntil = u.dash.end
		if not steered:
			for g: Variant in danger_zones():
				u.evadeUntil = maxf(u.evadeUntil, g.windup.end)
		u.readyStep = R.t + Dash.WAIT
		u.order = null
		u.cast = null
		if u == R.lead:
			R.dest = null
		Hooks.emit("sound", "dodge")
		return
