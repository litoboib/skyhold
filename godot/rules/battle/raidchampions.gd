## One champion's turn in a step of the battle (js/raidchampions.js): their clocks, what heals and hurts them over time,
## the order they were given, the march, and how a tank, a fighter and those who stay back fight by themselves.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const Tables := preload("res://rules/core/tables.gd")
const Text := preload("res://rules/core/text.gd")
const Aggro := preload("res://rules/battle/aggro.gd")
const Camping := preload("res://rules/battle/camping.gd")
const Dash := preload("res://rules/battle/dash.gd")
const Delve := preload("res://rules/battle/delve.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const FightStand := preload("res://rules/battle/fightstand.gd")
const FreeShot := preload("res://rules/battle/freeshot.gd")
const Gather := preload("res://rules/battle/gather.gd")
const GoblinTricks := preload("res://rules/battle/goblintricks.gd")
const Potions := preload("res://rules/battle/potions.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHeals := preload("res://rules/battle/raidheals.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const RaidOrders := preload("res://rules/battle/raidorders.gd")
const RaidRest := preload("res://rules/battle/raidrest.gd")
const RaidSkills := preload("res://rules/battle/raidskills.gd")
const SelfHeal := preload("res://rules/battle/selfheal.gd")
const SupportSkills := preload("res://rules/battle/supportskills.gd")


## What everyone's turn in one step goes by (made in raid_step).
class Turn:
	extends RefCounted
	var dt := 0.0
	var alive: Array[F.Body] = []
	var aggro: Array[F.Body] = []
	var kills := 0
	var fighting := false
	var tank: F.Body
	var healers := []
	var lead: F.Body
	var sleeper: F.Body
	var goal: Variant
	var away := {}


## The first champion or their skill can kill a target earlier in this same step. Do not waste the next champion's attack
## or mana on it.
static func refresh_enemies(f: Turn) -> void:
	if f.kills != F.R.killed:
		f.aggro = f.aggro.filter(func(g: F.Body) -> bool: return not g.dead)
		f.kills = F.R.killed


## The monster champion u is on already, for choosing their next: they keep to it (but not to one whose shield is up to
## them).
static func _kept(u: F.Body) -> F.Body:
	return u.fights if u.fights and not u.fights.dead and not GoblinTricks.shielded(u.fights, u) else null


## Their clocks run on, and what works on them by the second does its work.
static func _tick(f: Turn, u: F.Body) -> void:
	var R := F.R
	var dt := f.dt
	u.cd -= (
		(0.8 if R.mist and Camping.exhausted(R.mist) else 1.0)
		* (dt / (Tables.SUPPORT.Haste if R.buff.get("Haste", 0.0) > 0 else 1.0)) * SupportSkills.banner_pace(u)
		* RaidHits.raid_ail_mul(u, "slow")
	)
	u.scd -= dt
	if u.hitT:
		u.hitT = maxf(0, u.hitT - dt)
	if u.tagT:
		u.tagT = maxf(0, u.tagT - dt)
	if not u.tagT:
		u.tag = ""
	RaidRest.calm_step(u, f.aggro, dt)  # (in combat or out of it)
	if u.hid:
		u.hid = maxf(0, u.hid - dt)
	if u.wall:
		u.wall = maxf(0, u.wall - dt)
	if u.wcd:
		u.wcd = maxf(0, u.wcd - dt)
	if u.ccd:
		u.ccd = maxf(0, u.ccd - dt)
	if u.bcd:
		u.bcd = maxf(0, u.bcd - dt)
	if u.kcd:
		u.kcd = maxf(0, u.kcd - dt)
	if u.bubT:
		u.bubT = maxf(0, u.bubT - dt)
	if not u.bubT:
		u.bub = 0.0
	for id: String in u.hcd:
		u.hcd[id] -= dt
	if u.hots:
		for h: Dictionary in u.hots:
			h.left -= dt
			h.next -= dt
			if h.next <= 0:
				h.next += 1.0
				RaidHeals.raid_heal_unit(h.from, u, h.amt, true)
		u.hots = u.hots.filter(func(h: Dictionary) -> bool: return h.left > 0)
	# Ailments wear off; those that hurt (a bleed, poison) take their health every second.
	if u.ails:
		for a: Dictionary in u.ails:
			a.left -= dt
			a.next -= dt
			if a.next <= 0 and a.amt:
				a.next += 1.0
				RaidHits.raid_hurt_unit(u, a.amt, a.from, "ail")
		u.ails = u.ails.filter(func(a: Dictionary) -> bool: return a.left > 0)


## March in formation toward the next camp.
static func _march(f: Turn, u: F.Body, side: float) -> void:
	var lead := f.lead
	var goal: Variant = f.goal
	if u == lead:
		var d := F.rdist(u, goal)
		# (Round the corner of a house from a sleeper they see nothing yet, and it does not wake.)
		if d > 40 or (f.sleeper and not DelveWalk.d_clear(u, f.sleeper)):
			RaidMove.raid_move_to(u, goal.x, goal.y, u.spd * 0.9, f.dt)
	else:
		var back := 40.0 if u.beh == "melee" else 20.0 if u.beh == "tank" else 80.0
		var lane := -side
		if F.R.plan:
			back = u.slot.depth - lead.slot.depth
			lane = u.slot.side - lead.slot.side
		RaidMove.raid_move_to(
			u, lead.x + f.away.x * back + f.away.y * lane, lead.y + f.away.y * back - f.away.x * lane, u.spd, f.dt
		)
	u.state = "march"


static func _tank_turn(f: Turn, u: F.Body, near: F.Body) -> void:
	var R := F.R
	# Peel: go for goblins chasing anyone else first. (With a plan: by the aggro bars.)
	var peel: F.Body = null
	var lost := true
	if R.plan:
		var foe: Variant = Aggro.tank_foe(u, f.aggro, R.lead if R.ex and not R.auto else null)
		if foe:
			peel = foe.g
			lost = foe.lost
	else:
		peel = F.least(
			f.aggro.filter(func(g: F.Body) -> bool: return g.tgt != null and g.tgt != u and not g.tgt.dead),
			func(g: F.Body) -> float: return F.rdist(g, g.tgt)
		)
	var foe := peel if peel else near
	u.state = "peel" if peel and lost else "hold"
	if FightStand.close_in(u, foe, 26 + RaidFight.wider(foe), f.alive, f.dt) and u.cd <= 0:
		RaidHits.raid_strike(u, foe)
		u.cd = PathFight.pace_of(u)


static func _melee_turn(f: Turn, u: F.Body, near: F.Body, nd: float, side: float) -> void:
	var RAID := Tables.RAID
	var healed := f.healers.any(func(h: F.Body) -> bool: return not h.dead)
	if u.retreat and (u.hp / u.max >= RAID.returnAt or not healed):
		u.retreat = false
	if not u.retreat and u.hp / u.max < RAID.retreatAt and healed:
		u.retreat = true
		u.tag = Text.t("raid.state.retreat")
		u.tagT = 1.5
	if u.retreat:
		var h := RaidMove.raid_nearest_gob(u, f.healers)
		RaidMove.raid_move_to(u, h.x + f.away.x * 20 + side * 0.3, h.y + f.away.y * 20, u.spd * 1.1, f.dt)
		u.state = "retreat"
		return
	var foe: F.Body = null
	if F.R.plan:
		foe = RaidMove.raid_priority_target(u, f.aggro, f.tank, F.R.plan.priority, nd + 45, _kept(u))
	elif f.tank:
		foe = F.least(
			f.aggro.filter(func(g: F.Body) -> bool: return g.tgt == f.tank),
			func(g: F.Body) -> float: return F.rdist(g, u)
		)
	if not foe:
		foe = near
	u.state = "fight"
	if FightStand.close_in(u, foe, 24 + RaidFight.wider(foe), f.alive, f.dt) and u.cd <= 0:
		RaidHits.raid_strike(u, foe)
		u.cd = PathFight.pace_of(u)


## Ranged and healers stay back and kite anything that gets into melee range.
static func _back_turn(f: Turn, u: F.Body, near: F.Body, nd: float, side: float) -> void:
	var RAID := Tables.RAID
	if RaidOrders.raid_cast_tick(u, nd, f.dt):
		return
	var want: float = RAID.healerBack if u.beh == "healer" else RAID.rangedBack
	# (Without a tank the first of the party is the one the others gather round, and "so far behind the leader" is behind
	# themselves: they would back away without end.)
	var spot := {
		x = f.lead.x + f.away.x * want - f.away.y * side, y = f.lead.y + f.away.y * want + f.away.x * side
	}
	var placed: bool = RAID.firstStands and u == f.lead and nd >= want
	u.state = FightStand.stand_back(u, spot, near, nd, f.aggro, f.away, placed, f.dt)
	if u.state == "kite":
		u.kites += f.dt
	if u.beh == "healer":
		if RaidCasts.casts_alone(u) and RaidHeals.raid_heal(u, f.alive, f.aggro):
			return
		if u.cd <= 0:
			var seen := RaidMove.raid_nearest_gob(u, RaidMove.unblocked(u, f.aggro), RAID.shootRange)
			if seen:
				RaidHits.raid_strike(u, seen)
				u.cd = PathFight.pace_of(u)
	elif u.cd <= 0:
		var foe: F.Body = null
		if F.R.plan:
			foe = RaidMove.raid_priority_target(u, f.aggro, f.tank, F.R.plan.priority, RAID.shootRange, _kept(u))
		else:
			if f.tank:
				foe = F.first(
					f.aggro, func(g: F.Body) -> bool: return g.tgt == f.tank and F.rdist(g, u) < RAID.shootRange
				)
			if not foe:
				foe = RaidMove.raid_nearest_gob(u, RaidMove.unblocked(u, f.aggro), RAID.shootRange)
		if foe:
			u.fights = foe
			RaidHits.raid_strike(u, foe)
			u.cd = PathFight.pace_of(u)
		else:
			RaidMove.raid_move_to(u, near.x, near.y, u.spd, f.dt)


## Champion u's turn, the idx-th of those standing.
static func champion_step(f: Turn, u: F.Body, idx: int) -> void:
	var R := F.R
	var dt := f.dt
	refresh_enemies(f)
	_tick(f, u)
	if u.dead:
		return
	SelfHeal.self_heal_step(u, dt)
	u.bagCd = maxf(0, u.bagCd - dt)
	u.hgcd = maxf(0, u.hgcd - dt)
	if R.mist and R.mist.get("sleepUntil"):
		u.state = "hold"
		return
	# On auto, champions drink a potion from their own bag when close to falling.
	if f.fighting and not u.manual and u.hp / u.max < Tables.BAG.autoAt and u.bagCd <= 0:
		var i := Potions.sip_alone(u.c, u.hp / u.max)
		if i >= 0:
			RaidOrders.raid_use_item(u, i)
	if u.dash:
		if RaidMove.raid_move_to(u, u.dash.x, u.dash.y, Dash.SPEED, dt) or R.t >= u.dash.end:
			u.dash = null
			u.home = {x = u.x, y = u.y}
		return
	if u.rush:
		return  # (classskills.gd runs them at their monster)
	if not u.order and u.evadeUntil > R.t:
		return
	if RaidCasts.step_out(u, dt) or Gather.gather_unit(u, dt) or FreeShot.own_aim(u, f.fighting, dt):
		return
	if u.order and RaidOrders.raid_order(u, f.aggro, f.alive, f.fighting, dt):
		return
	var led := R.ex and not R.auto
	# A long heal begun with no monster awake goes on to its end like any other.
	if led and not f.fighting and RaidOrders.raid_cast_tick(u, INF, dt):
		return
	# Exploring: the party goes only where you send it (delve.gd).
	if led and Delve.delve_unit(u, f.aggro, f.alive, f.fighting, dt):
		return
	var side := ((idx % 3) - 1) * 34.0
	if not f.fighting:
		_march(f, u, side)
		return
	if not f.aggro:
		return
	if RaidCasts.casts_alone(u):
		RaidSkills.raid_skill(u, f.aggro)
	refresh_enemies(f)
	var near := RaidMove.raid_nearest_gob(u, f.aggro)
	if not near or GoblinTricks.round_shield(u, f.aggro, dt):
		return
	var nd := F.rdist(u, near)
	if u.beh == "tank":
		_tank_turn(f, u, near)
	elif u.beh == "melee":
		_melee_turn(f, u, near, nd, side)
	else:
		_back_turn(f, u, near, nd, side)
