## One monster's turn in a step of the battle (js/raidmonsters.js): its clocks and wounds, the march on the town's gate, a
## heavy blow's red circle, whom it goes for, how it closes in or steps back, and its hit.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Combat := preload("res://rules/battle/combat.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidDefense := preload("res://rules/battle/raiddefense.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const RaidNews := preload("res://rules/battle/raidnews.gd")
const SupportSkills := preload("res://rules/battle/supportskills.gd")
const Warchief := preload("res://rules/battle/warchief.gd")


## A warning locks onto a point. Moving out works even without a dash. (Not over the news of a death, nor after it: by
## then the circle has gone off.)
static func warn_circle() -> void:
	if not RaidNews.fell_up(F.R):
		RaidFight.raid_toast(Text.t("raid.circle"))


static func _bleed_on(g: F.Body, dt: float) -> void:
	for d: Dictionary in g.dots.duplicate():
		d.left -= dt
		d.next -= dt
		if d.next <= 0 and not g.dead:
			d.next += 1.0
			RaidHits.raid_hurt_gob(g, d.amt, d.from, "bleed")


## Invaders march on the town gate until someone stops them.
static func _invade(g: F.Body, dt: float) -> void:
	var R := F.R
	if R.mode != "defense":
		return
	var gt: Dictionary = R.map.gate
	if g.y > gt.y + 28:
		g.gateT += dt
	if (
		RaidMove.raid_move_to(
			g, gt.x + fmod(g.wob * 7, 80) - 40, gt.y + 30,
			g.spd * Tables.BREAK.march * (Tables.SUPPORT.Slow if g.slow > 0 else 1.0), dt
		)
		or g.gateT > Tables.BREAK.atGate
	):
		RaidDefense.raid_breach(g)


## The red circle is full: the blow lands on whoever stands in it.
static func _heavy_blow(g: F.Body, alive: Array) -> void:
	var R := F.R
	var C: Dictionary = Tables.RAID.circle
	var zone: Dictionary = g.windup
	g.windup = null
	g.cd = (g.mcd if g.mcd else R.mcd) / Warchief.haste(g) / (Tables.SUPPORT.Slow if R.debuff.get("Slow", 0.0) > 0 else 1.0)
	Hooks.emit("fx", "slam", zone.x, zone.y, zone.radius)
	var ail: Variant = Combat.kind_of(g).get("inflict") if g.boss else null
	for u: F.Body in alive:
		# (Whoever is dashing: where they are going to.)
		var at: Variant = u.dash if u.dash else u
		if u.dead or F.rdist(at, zone) >= zone.radius or not DelveWalk.d_clear(g, at):
			continue
		var blow: float = (C.blow if u == zone.target else C.beside) * (Tables.RAID.bossBlow if g.boss else 1.0)
		RaidHits.raid_hurt_unit(u, Kit.monster_blow(g, blow), g, "slam")
		# A boss strikes only this way, so its bleed or chill comes with it.
		if ail and not u.dead and Dice.rand() < ail[1]:
			RaidHits.raid_afflict(u, g, ail[0])


static func _choose_target(g: F.Body, alive: Array) -> void:
	if g.taunt > 0 and g.tgt and not g.tgt.dead:
		return  # stay on the taunting tank
	var best: F.Body = null
	var bv := -1.0
	for u: F.Body in g.threat:
		if not u.dead and not u.hid > 0 and g.threat[u] > bv:
			bv = g.threat[u]
			best = u
	if not best:
		var near := alive.filter(func(u: F.Body) -> bool: return not u.hid > 0)
		for k in F.R.clones:
			if not k.dead:
				near.append(k)
		best = RaidMove.raid_nearest_gob(g, near)
	g.tgt = best
	if best and g.threat.is_empty():
		g.threat[best] = 1.0


## (an archer or a caster with someone too near)
static func _step_back(g: F.Body, t: F.Body, d: float, slow: float, dt: float) -> void:
	var p := {x = g.x + ((g.x - t.x) / maxf(1, d)) * 26, y = g.y + ((g.y - t.y) / maxf(1, d)) * 26}
	if p.x > 20 and p.x < F.R.w - 20 and p.y > 20 and p.y < F.R.h - 20 and DelveWalk.d_clear(g, p):
		RaidMove.raid_move_to(g, p.x, p.y, g.spd * slow * 0.65, dt)


static func _close_on(g: F.Body, t: F.Body, d: float, slow: float, dt: float) -> void:
	var wing := g.wing * 28.0 if F.R.ex and not g.rng and not g.taunt and d > 52 and d < 150 else 0.0
	var x := t.x
	var y := t.y
	if wing:
		var p := {x = t.x + ((t.y - g.y) / d) * wing, y = t.y - ((t.x - g.x) / d) * wing}
		if DelveWalk.d_clear(g, p):
			x = p.x
			y = p.y
	RaidMove.raid_move_to(g, x, y, g.spd * slow, dt)


static func _wind_up(g: F.Body, t: F.Body) -> void:
	var R := F.R
	var C: Dictionary = Tables.RAID.circle
	g.windup = {
		target = t, x = t.x, y = t.y, radius = C.boss if g.boss else C.r, from = R.t, end = R.t + C.time
	}
	g.warned = true
	if not R.auto:
		warn_circle()
		Hooks.emit("sound", "warn")


static func _strike(g: F.Body, t: F.Body, slow: float) -> void:
	var R := F.R
	var CRIT: Dictionary = Tables.RAID.crit
	var K := Combat.kind_of(g)
	if not g.rng:
		pass
	elif K.get("shot") == "bolt":
		R.fx.append({k = "bolt", x = g.x, y = g.y, x2 = t.x, y2 = t.y, t = 0.22, col = K.get("sc", "#b07cff")})
	else:
		R.fx.append({k = "arrow", x = g.x, y = g.y, x2 = t.x, y2 = t.y, t = 0.18, n = 1})
	Hooks.emit("fx", "lunge", g, t)
	var hard: bool = not R.debuff.get("Silence", 0.0) > 0 and Dice.rand() < CRIT.foe
	RaidHits.raid_hurt_unit(t, Kit.monster_blow(g, CRIT.foeBlow if hard else 1.0), g)
	# Some monsters' hits leave an ailment (a dire wolf's bite may make them bleed).
	if K.has("inflict") and not t.dead and not t.dash and Dice.rand() < K.inflict[1]:
		RaidHits.raid_afflict(t, g, K.inflict[0])
	g.cd = ((g.mcd if g.mcd else R.mcd) * (1.3 if g.boss else 1.0)) / slow
	if not g.rng:
		R.fx.append({k = "claw", x = t.x, y = t.y, t = 0.15})


## Every monster's turn. Most of them sleep, and for those only the clocks run.
static func monsters_step(alive: Array, dt: float) -> void:
	var R := F.R
	var t := R.t
	var marching := R.mode == "defense"
	# (Those the warchief's horn calls meanwhile have no turn yet.)
	for i in R.gobs.size():
		var g := R.gobs[i]
		if g.dead or t < g.spawnAt:
			continue
		if g.aggro or g.dots or g.patrol or marching:
			monster_step(g, alive, dt)
			continue
		if g.hitT:
			g.hitT = maxf(0, g.hitT - dt)
		if g.slow:
			g.slow = maxf(0, g.slow - dt)
		g.cd -= dt
		g.wob += dt * 6


## Monster g's turn. alive: the champions who stood as the step began.
static func monster_step(g: F.Body, alive: Array, dt: float) -> void:
	var R := F.R
	if g.dead or R.t < g.spawnAt:
		return
	g.hitT = maxf(0, g.hitT - dt)
	g.cd -= dt
	g.slow = maxf(0, g.slow - dt)
	g.wob += dt * 6
	if g.dots:
		_bleed_on(g, dt)
		if g.dead:
			return  # A fatal bleed ends the monster's turn.
		g.dots = g.dots.filter(func(d: Dictionary) -> bool: return d.left > 0)
	if not g.aggro:
		if g.patrol and RaidMove.raid_move_to(g, g.hx if g.back else g.patrol.x, g.hy if g.back else g.patrol.y, g.spd, dt):
			g.back = not g.back
		_invade(g, dt)
		return
	if R.mode == "defense" and g.y > R.map.gate.y + 20:
		RaidDefense.raid_breach(g)
		return
	g.taunt = maxf(0, g.taunt - dt)
	if RaidCasts.trick_step(g, alive, dt) or SupportSkills.in_snare(g):
		return
	if g.windup:
		if R.t >= g.windup.end:
			_heavy_blow(g, alive)
		return
	_choose_target(g, alive)
	var t := g.tgt
	if not t or t.dead:
		return
	var d := F.rdist(g, t)
	var slow := Kit.slowed(g) * Warchief.haste(g)
	# Melee monsters close in; archers and casters attack from their range.
	if R.ex and g.rng and d < 54 and not g.taunt:
		_step_back(g, t, d, slow, dt)
	# (No shot goes through a house, nor does a boss's red circle: they walk until they see whom they are after.)
	if d > RaidFight.reach_of(g) or ((g.rng or g.boss) and not DelveWalk.d_clear(g, t)):
		_close_on(g, t, d, slow, dt)
	elif g.cd <= 0:
		if R.ex and not t.clone and ((g.boss and not g.mini) or (g.captain and not g.warned)):
			_wind_up(g, t)
		else:
			_strike(g, t, slow)
