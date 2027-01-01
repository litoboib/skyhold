## The attack button (js/freeshot.js). The leader who shoots (an Archer, a Mage, a Necromancer) shoots while it is held,
## and only then: at what the party is fighting (party_foe), or with nothing awake in reach the way they faced as it went
## down. Anyone else's button is as much theirs to aim: a swing in front of whoever fights hand to hand, a shot from a
## healer, with a monster near or none. A press never sends anybody at a monster. Each shot or swing it asks for plants
## their feet for STAND seconds; then a held stick walks them on until the next one. A dash is free.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Delve := preload("res://rules/battle/delve.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHeals := preload("res://rules/battle/raidheals.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const RaidSkills := preload("res://rules/battle/raidskills.gd")
const TankSwings := preload("res://rules/battle/tankswings.gd")
const STAND := 0.35  # seconds they stand still for a shot or a swing the button asked for
const SHOT_WIDE := 14.0  # how far from the shot's line a monster's middle may be, and still be hit
const SWING := {
	reach = 26.0,  # as far as their ordinary blows (and wider for a boss)
	arc = (PI * 2) / 3,  # a third of a circle in front of them
	stay = 3.0,  # seconds after a press in which they go to nobody by themselves
	time = 0.2,  # how long the blade is on its way: who steps in before it is through is still hit
}


## Whether u is the champion the player leads, with a weapon that shoots: they aim for themselves. Not on a trip left to
## walk by itself.
static func aims_own(u: F.Body) -> bool:
	var R := F.R
	return (
		R != null and u != null and u == R.lead and u.beh == "ranged" and R.ex and not R.auto and not u.dead
		and not (R.mist and R.mist.get("auto"))
	)


## Whether u attacks from afar: their button shoots; anyone else's swings.
static func shoots(u: F.Body) -> bool:
	return u.beh == "ranged" or u.beh == "healer"


## Whose attack button it is now: the leader's, or in a town's defense the one picked. Or null.
static func presser() -> F.Body:
	var R := F.R
	if not R or R.over or R.auto:
		return null
	var u := R.lead if R.ex else R.sel
	return u if u and not u.dead else null


## The first monster a shot from u flying the way `a` (an angle) would meet, or null.
static func first_in_line(u: F.Body, a: float) -> F.Body:
	var dx := Num.cs(a)
	var dy := Num.sn(a)
	var first: F.Body = null
	var near: float = Tables.RAID.shootRange
	for g in F.R.gobs:
		if g.dead or not Delve.delve_shown(g):
			continue
		var along := (g.x - u.x) * dx + (g.y - u.y) * dy
		var off := absf((g.x - u.x) * dy - (g.y - u.y) * dx)
		if along <= 0 or along >= near or off > SHOT_WIDE + RaidFight.wider(g):
			continue
		# (Walls and houses stop a shot.)
		if not DelveWalk.d_clear(u, g):
			continue
		first = g
		near = along
	return first


## What the party is fighting, for u's shot: the awake monster u can reach that is nearest u's living companions
## (nearest u, alone), or null.
static func party_foe(u: F.Body) -> F.Body:
	var n := 0
	var sx := 0.0
	var sy := 0.0
	for m in F.R.units:
		if m != u and not m.dead:
			n += 1
			sx += m.x
			sy += m.y
	var mid := {x = sx / n, y = sy / n} if n else {x = u.x, y = u.y}
	var foe: F.Body = null
	var near := INF
	for g in F.R.gobs:
		if g.dead or not g.aggro or not Delve.delve_shown(g) or F.rdist(u, g) >= Tables.RAID.shootRange:
			continue
		if not DelveWalk.d_clear(u, g):
			continue
		var d := F.rdist(mid, g)
		if d < near:
			foe = g
			near = d
	return foe


## One shot: at what the party fights, or else the way `a`. It lands on the first in line as any shot of theirs does, or
## flies out its range.
static func _shoot(u: F.Body, a: float) -> void:
	var R := F.R
	var foe := party_foe(u)
	if foe:
		a = Num.at2(foe.y - u.y, foe.x - u.x)
		if R.fire:
			R.fire.a = a  # (and they keep looking at it as they walk)
	var g := first_in_line(u, a)
	if not g:
		g = foe
	u.face = a
	u.cd = Tables.RAID.atkCd.ranged
	if g:
		RaidHits.raid_strike(u, g)
		return
	var far: float = Tables.RAID.shootRange
	var at := {x = u.x + Num.cs(a) * far, y = u.y + Num.sn(a) * far}
	while far > 20 and not DelveWalk.d_clear(u, at):
		far -= 20
		at = {x = u.x + Num.cs(a) * far, y = u.y + Num.sn(a) * far}
	if u.rw:
		R.fx.append({k = "arrow", x = u.x, y = u.y, x2 = at.x, y2 = at.y, t = 0.18, n = u.rw.shots})
	else:
		R.fx.append({k = "bolt", x = u.x, y = u.y, x2 = at.x, y2 = at.y, t = 0.22, col = RaidHits.RCOL[u.c.role]})


## The attack button goes down (held: true) or is let go. a: the way to shoot (NAN: the way they face). A press always
## gives one shot (or swing), however short it was. False when nobody has the button (the computer plays, they sleep, or
## a town's defense has not begun).
static func raid_fire(held: bool, a := NAN) -> bool:
	var R := F.R
	var u := presser()
	if not u:
		return false
	if not held:
		if R.fire:
			R.fire.held = false
		return true
	if (R.mist and R.mist.get("sleepUntil")) or R.brief:
		return false
	if not aims_own(u):
		R.rest = false  # (nobody swings sitting down)
	R.fire = {a = u.face if is_nan(a) else a, held = true, owed = true, who = u.name}
	# (They no longer go after a monster they were sent at: the button is theirs to aim. Unless they are being steered,
	# `a`, for those it does not move: steering into a monster is what sent them.)
	if u.order and u.order.k == "attack" and (aims_own(u) or (is_nan(a) and not u.order.get("bash"))):
		u.order = null
	return true


## The leader who aims for themselves, each step of a battle: shoots if the button asks, and walks where the stick leads.
## True when that was all of their step: in a fight they do nothing else by themselves.
static func own_aim(u: F.Body, fighting: bool, dt: float) -> bool:
	var R := F.R
	if not aims_own(u):
		if u == presser():
			return _hand_step(u, fighting, dt)
		if u == R.lead:
			R.fire = null
			R.swing = null
		return false
	var f: Variant = R.fire
	# (Not once more after the thumb has lifted and its one shot is paid.)
	if f and (f.held or f.owed) and not u.cast and u.cd <= 0:
		_shoot(u, f.a)
		u.stand = R.t + STAND
		f.owed = false
	if f and not f.held and not f.owed:
		R.fire = null
	# A spell under way, an order, or no fight: as before.
	if u.cast or u.order or not fighting:
		return false
	var walks := R.dest != null and not u.stand > R.t
	Delve.delve_unit(u, [], [], true, dt)
	# (They keep looking down their aim while they walk.)
	if R.fire:
		u.face = R.fire.a
	u.state = "lead" if walks else "hold"
	return true


# ---------- everyone else's button ----------
## The nearest monster within the blade's reach that ok allows, or null. (Walls and houses stop it.)
static func _in_hand(u: F.Body, ok: Callable) -> F.Body:
	return RaidMove.raid_nearest_gob(u, F.R.gobs.filter(
		func(g: F.Body) -> bool:
			return (
				not g.dead and F.rdist(u, g) <= SWING.reach + RaidFight.wider(g) and Delve.delve_shown(g)
				and ok.call(g) and DelveWalk.d_clear(u, g)
			)
	))


## Who the blade meets, swung the way `a`: the nearest in its reach and arc.
static func _in_swing(u: F.Body, a: float) -> F.Body:
	var wide := Num.cs(SWING.arc / 2)
	return _in_hand(u, func(g: F.Body) -> bool: return Num.cs(Num.at2(g.y - u.y, g.x - u.x) - a) >= wide)


## One swing the way `a`: at whoever it meets, or at the air. The empty one is nothing to anyone: no luck is drawn, no
## health comes back, and it neither puts them in combat nor keeps them there (the owner, 26 December 2026).
static func _swing(u: F.Body, a: float) -> void:
	var R := F.R
	var g := _in_swing(u, a)
	var at := {x = u.x + Num.cs(a) * SWING.reach, y = u.y + Num.sn(a) * SWING.reach}
	u.face = a
	u.cd = PathFight.pace_of(u)
	if g:
		RaidHits.raid_strike(u, g)
		return
	R.swing = {who = u.name, a = a, end = R.t + SWING.time}
	var cut := TankSwings.next_swing(u)
	Hooks.emit("fx", "lunge", u, at, cut)
	Hooks.emit("sound", "swing")
	var mark := {k = "slash", x = at.x, y = at.y, a = a, t = SWING.time, air = true}
	if cut:
		mark.cut = cut
	R.fx.append(mark)


## A swing at the air under way: whoever steps in before it is through is hit, once.
static func _swing_on(u: F.Body) -> void:
	var R := F.R
	if not R.swing:
		return
	var s: Dictionary = R.swing
	var g: F.Body = _in_swing(u, s.a) if s.who == u.name and R.t < s.end else null
	if g:
		R.fx = R.fx.filter(func(x: Dictionary) -> bool: return not x.get("air"))
		RaidHits.raid_strike(u, g, true)
	if g or s.who != u.name or R.t >= s.end:
		R.swing = null


## Each step of a battle for whoever has the button and does not aim for themselves. For SWING.stay seconds after a press
## their feet are the player's alone: they still strike who comes within reach, and go to nobody. Left alone longer than
## that they fight with their own sense. True when that was all of their step.
static func _hand_step(u: F.Body, fighting: bool, dt: float) -> bool:
	var R := F.R
	_swing_on(u)
	if R.fire and R.fire.who != u.name:
		R.fire = null
	var f: Variant = R.fire
	var asked: bool = f and (f.held or f.owed)
	if asked:
		u.steady = R.t + SWING.stay
	var steady := fighting and u.steady > R.t
	if not u.cast and u.cd <= 0 and (asked or (steady and not u.order)):
		# The first goes the way the button was pressed for, the next ones the way they face by then. With an awake
		# monster within reach, they turn to it.
		var foe := party_foe(u) if shoots(u) else _in_hand(u, func(g: F.Body) -> bool: return g.aggro)
		var a: float = f.a if f and f.owed else u.face
		if foe:
			a = Num.at2(foe.y - u.y, foe.x - u.x)
		if asked or foe:
			if shoots(u):
				_shoot(u, a)
			else:
				_swing(u, a)
		# (Not for a blow they strike unasked while the player leads them away.)
		# (A tank on the move takes a short step with it: tankswings.gd.)
		if asked:
			u.stand = R.t + STAND
			TankSwings.step_in(u)
		if f:
			f.owed = false
	TankSwings.step_on(u, dt)
	if f and not f.held and not f.owed:
		R.fire = null
	if not steady or u.cast or u.order:
		return false
	# (Set to use their skills by themselves, they still do.)
	if RaidCasts.casts_alone(u):
		RaidSkills.raid_skill(u, RaidFight.raid_aggro())
		if u.beh == "healer":
			RaidHeals.raid_heal(u, RaidFight.raid_alive(), RaidFight.raid_aggro())
	var walks := R.ex and R.dest != null
	# (Standing, this is where they stand from now on: never back to where they last stood.)
	if walks:
		Delve.delve_unit(u, [], [], true, dt)
	else:
		u.home = {x = u.x, y = u.y}
	u.state = "lead" if walks else "hold"
	return true
