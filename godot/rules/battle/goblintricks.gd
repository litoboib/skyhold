## Three goblins with a trick of their own (js/goblintricks.js). Each has one clear answer:
##   the knight's shield stops most of a blow from the front: go round behind it;
##   the kobold lays a snare on the ground, which holds whoever steps in: walk round it;
##   the archers aim along a red line, then shoot hard down it: step off the line.
## Champions nobody steers find the answer by themselves, a little late. The powder goblin and the shaman are in
## raidcasts.gd, which asks here first (own_trick).
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Combat := preload("res://rules/battle/combat.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const RoadSide := preload("res://rules/battle/roadside.gd")
const Troll := preload("res://rules/battle/troll.gd")
const Warchief := preload("res://rules/battle/warchief.gd")
## Distances are in level units, times in seconds, angles in radians. (What each number does: js/goblintricks.js.)
const TRICK := {
	late = [0.4, 0.65],
	shield = {stops = 0.7, arc = 2.6, turn = 1.4, give = 4.0},
	snare = {
		from = 120.0, lay = 0.7, arm = 0.4, r = 24.0, hold = 2.0, lurk = 2.5, lasts = 12.0, every = 10.0, most = 4.0
	},
	aim = {time = 1.2, first = 1.2, every = 6.0, far = 270.0, wide = 12.0, blow = 3.0, most = 2.0},
}


static func _late() -> float:
	return F.R.t + TRICK.late[0] + Dice.rand() * TRICK.late[1]


## Monster g's turn when it is up to one of these tricks; false: it fights as usual.
static func own_trick(g: F.Body, dt: float, dazed: bool) -> bool:
	if (g.named or g.role) and RoadSide.side_trick(g, dt, dazed):
		return true
	match Combat.kind_of(g).get("trick", ""):
		"shield":
			_guard(g, dt, dazed)
		"snare":
			return _kobold(g, dt, dazed)
		"aim":
			return _archer(g, dazed)
		"troll":
			return Troll.troll_step(g, dt, dazed)
		"chief":
			return Warchief.chief_step(g)
	return false


## Once in every step of a battle: the snares on the ground.
static func snares_step(fighting: bool) -> void:
	var R := F.R
	if R.snares:
		R.snares = R.snares.filter(
			func(s: Dictionary) -> bool: return fighting and R.t < s.end and not _snap(s)
		)


# ---------- the knight's shield ----------
static func _guard(g: F.Body, dt: float, dazed: bool) -> void:
	if is_nan(g.guard):
		g.guard = Kit.angle(g, g.tgt) if g.tgt else g.face
	if dazed or not g.tgt:
		return
	var by := Kit.turn(g.guard, Kit.angle(g, g.tgt))
	var most: float = TRICK.shield.turn * dt
	g.guard += maxf(-most, minf(most, by))


## Whether monster g's shield is between it and o. (Asleep or dazed, it is down.)
static func shielded(g: F.Body, o: F.Body) -> bool:
	return (
		not is_nan(g.guard) and not g.dead and not g.daze > 0
		and absf(Kit.turn(g.guard, Kit.angle(g, o))) < TRICK.shield.arc / 2
	)


## What is left of a blow of d from o on monster g.
static func past_shield(g: F.Body, d: float, o: F.Body) -> float:
	var R := F.R
	if not o or not shielded(g, o):
		return d
	if not R.t < g.rangAt + 0.7:
		g.rangAt = R.t
		R.txt.append({x = g.x, y = g.y - 30, s = Text.t("raid.blocked"), col = "#b9d4ea", t = 0.8})
		if not R.auto:
			Hooks.emit("sound", "blocked")
		RaidCasts.teach("raid.teach.shield")
	return d * (1.0 - TRICK.shield.stops)


## Champion u, whom nobody steers, against a knight that holds its shield up to them: a melee fighter goes round behind
## it; one who shoots takes another monster, or walks to where there is no shield. True while that is all they do.
static func round_shield(u: F.Body, foes: Array, dt: float) -> bool:
	var R := F.R
	var RAID := Tables.RAID
	var melee := u.beh == "melee"
	if RaidCasts.by_hand(u) or u.retreat or not (melee or u.beh == "ranged"):
		return false
	if melee and u.hp / u.max < RAID.retreatAt:
		return false
	var g := RaidMove.raid_nearest_gob(u, foes, 150.0 if melee else RAID.shootRange)
	if not g or is_nan(g.guard) or g.tgt == u:
		u.flank = null
		return false
	if not u.flank or u.flank.g != g:
		if not shielded(g, u):
			return false
		u.flank = {g = g, from = _late()}
	var fl: Dictionary = u.flank
	var gone: float = R.t - fl.from
	if gone < 0 or gone > TRICK.shield.give:
		return false
	# (Not past the monsters, as a way round a house may lead: from one that is close they give ground first, until they
	# are clear of it: fightstand.gd.)
	if not melee and (u.pressed or foes.any(func(o: F.Body) -> bool: return F.rdist(u, o) < RAID.kiteAt)):
		return false
	var near := 24 + RaidFight.wider(g) if melee else 130.0
	if not shielded(g, u):
		if melee:
			return false
		fl.from = R.t  # (there: they stay, and shoot)
		if F.rdist(u, g) < RAID.kiteAt or not DelveWalk.d_clear(u, g):
			return false
	else:
		if not melee:
			var other := RaidMove.raid_nearest_gob(
				u,
				foes.filter(func(o: F.Body) -> bool: return not shielded(o, u) and DelveWalk.d_clear(u, o)),
				RAID.shootRange
			)
			if other:
				if u.cd > 0:
					return false
				RaidHits.raid_strike(u, other)
				u.cd = PathFight.pace_of(u)
				return true
		var at := Kit.angle(g, u)
		var by := Kit.turn(at, g.guard + PI)
		var a := at + maxf(-0.8, minf(0.8, by))
		var r := near + 8 if melee else near
		u.state = "fight"
		RaidMove.raid_move_to(u, g.x + Num.cs(a) * r, g.y + Num.sn(a) * r, u.spd, dt)
		return true
	if u.cd <= 0:
		RaidHits.raid_strike(u, g)
		u.cd = RAID.atkCd.ranged if melee else PathFight.pace_of(u)
	return true


# ---------- the kobold's snare ----------
static func _kobold(g: F.Body, dt: float, dazed: bool) -> bool:
	var R := F.R
	var S: Dictionary = TRICK.snare
	var foe := g.tgt
	if dazed:
		g.lay = null
		return false
	if g.lay:
		if R.t >= g.lay.end:
			var see := _late()
			R.snares.append(
				{x = g.x, y = g.y, r = S.r, from = R.t, arm = R.t + S.arm, end = R.t + S.lasts, see = see}
			)
			g.lay = null
			g.layAt = R.t + S.every
			g.lurk = R.t + S.lurk
			RaidCasts.teach("raid.teach.snare")
		return true
	if g.windup or not foe or foe.dead:
		return false
	var d := F.rdist(g, foe)
	if R.t < g.lurk:
		# Behind its snare, waiting for someone to come through it.
		if d < 34:
			g.lurk = 0.0
			return false
		var a := Kit.angle(foe, g)
		if R.snares and F.rdist(g, R.snares[-1]) < S.r + 20:
			var p := {x = g.x + Num.cs(a) * 20, y = g.y + Num.sn(a) * 20}
			if DelveWalk.d_walk(p.x, p.y):
				RaidMove.raid_move_to(g, p.x, p.y, g.spd, dt)
		return true
	if d > S.from or d < 45 or R.t < g.layAt or R.snares.size() >= S.most:
		return false
	if not DelveWalk.d_clear(g, foe):
		return false
	if R.snares.any(func(s: Dictionary) -> bool: return F.rdist(s, g) < S.r * 2):
		return false
	g.lay = {from = R.t, end = R.t + S.lay}
	return true


## Snaps shut on a champion standing in it. True if it did.
static func _snap(s: Dictionary) -> bool:
	var R := F.R
	if R.t < s.arm:
		return false
	var u: F.Body = F.first(
		RaidFight.raid_alive(), func(o: F.Body) -> bool: return not o.dash and F.rdist(o, s) < s.r
	)
	if not u:
		return false
	RoadSide.hold(u, s, TRICK.snare.hold)
	return true


## Whether champion u stands caught in a snare. They can strike and cast, not walk; a dash tears them loose.
static func held_fast(u: F.Body) -> bool:
	if not u.held > F.R.t:
		return false
	if u.dash:
		u.held = 0.0
		u.tagT = 0.0
	return u.held != 0


## Where champion u heads to get to (x, y): whom the player steers walks where the player sends them, the others go
## round.
static func round_snares(u: F.Body, x: float, y: float) -> Dictionary:
	return {x = x, y = y} if RaidCasts.by_hand(u) else way_round(u, x, y)


## The way for u to (x, y) without treading in a snare they have seen.
static func way_round(u: F.Body, x: float, y: float) -> Dictionary:
	var R := F.R
	var to := {x = x, y = y}
	for s: Dictionary in R.snares:
		var room: float = s.r + 8
		var far := F.rdist(u, to)
		var d := F.rdist(u, s)
		if R.t < s.see or d < s.r:
			continue
		if F.rdist(to, s) < room:
			# Going right to it: they stop at its edge.
			var a := Kit.angle(s, u)
			return {x = s.x + Num.cs(a) * room, y = s.y + Num.sn(a) * room}
		var way := Kit.angle(u, to)
		var off := Kit.turn(way, Kit.angle(u, s))
		var on := d * Num.cs(off)
		if on <= 0 or on >= far or absf(d * Num.sn(off)) >= room:
			continue
		var side := way - (-1.0 if off < 0 else 1.0) * (PI / 2)
		var p := {x = s.x + Num.cs(side) * (room + 6), y = s.y + Num.sn(side) * (room + 6)}
		if DelveWalk.d_walk(p.x, p.y, true):
			return p
	return to


# ---------- the archers' line ----------
static func _archer(g: F.Body, dazed: bool) -> bool:
	var R := F.R
	var A: Dictionary = TRICK.aim
	var foe := g.tgt
	if dazed:
		g.aim = null
		return false
	if g.aim:
		if R.t >= g.aim.end:
			_loose(g)
		return true
	if g.windup or not foe or foe.dead:
		return false
	if is_nan(g.aimNext):
		g.aimNext = R.t + A.first
	if R.t < g.aimNext or F.rdist(g, foe) > g.rng + 10 or not DelveWalk.d_clear(g, foe):
		return false
	var busy := 0
	for o in R.gobs:
		if o.aim and not o.dead:
			busy += 1
	if busy >= A.most:
		return false
	g.aim = line_along(g, Kit.angle(g, foe), F.rdist(g, foe), A)
	g.face = g.aim.a
	if not R.auto:
		Hooks.emit("sound", "draw")
	RaidCasts.teach("raid.teach.aimed")
	return true


## A red line from g at angle a, at least `far` long, on to the first wall or as far as by.far; it shows for by.time and
## is by.wide to each side.
static func line_along(g: F.Body, a: float, far: float, by: Dictionary) -> Dictionary:
	var R := F.R
	var c := Num.cs(a)
	var s := Num.sn(a)
	while far < by.far and DelveWalk.d_walk(g.x + c * (far + 10), g.y + s * (far + 10)):
		far += 10
	# Those who keep clear of red circles (step_out, the dash) see the line as a row of small ones.
	var from := R.t
	var end: float = R.t + by.time
	var line := {}
	var zones := []
	var d := 0.0
	while d < far + by.wide:
		var x := g.x + c * d
		var y := g.y + s * d
		zones.append({
			x = x, y = y, windup = {x = x, y = y, radius = by.wide, from = from, end = end, line = line}
		})
		d += by.wide * 0.8
	return {a = a, far = far, x = g.x, y = g.y, from = from, end = end, zones = zones, wide = by.wide}


## The lines being aimed along, as rows of circles to keep out of.
static func line_zones() -> Array:
	var got := []
	for g in F.R.gobs:
		if g.aim and not g.dead:
			got.append_array(g.aim.zones)
	return got


## Whether o stands on the line that is being aimed along (l: monster.aim).
static func on_line(l: Dictionary, o: Variant) -> bool:
	return Kit.on_strip(o, l, l.a, l.wide, l.far + 6)


static func _loose(g: F.Body) -> void:
	var R := F.R
	var A: Dictionary = TRICK.aim
	var l: Dictionary = g.aim
	g.aim = null
	g.aimNext = R.t + A.every
	g.cd = g.mcd if g.mcd else R.mcd
	R.fx.append({
		k = "arrow", x = l.x, y = l.y, x2 = l.x + Num.cs(l.a) * l.far, y2 = l.y + Num.sn(l.a) * l.far, t = 0.18, n = 3
	})
	Hooks.emit("fx", "lunge", g, {x = l.x + Num.cs(l.a) * l.far, y = l.y + Num.sn(l.a) * l.far})
	if not R.auto:
		Hooks.emit("sound", "loosed")
	# (Whoever is dashing: where they are going to, as with a circle.)
	var near: Array = RaidFight.raid_alive().duplicate()
	near.append_array(R.clones)
	for u: F.Body in near:
		if not u.dead and on_line(l, u.dash if u.dash else u):
			RaidHits.raid_hurt_unit(u, Kit.monster_blow(g, A.blow), g, "slam")
