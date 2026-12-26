## "Stay close" (js/gather.js): a switch. While it is on, everyone runs to the leader when a fight starts and fights close
## to them; it stays on from fight to fight, until tapped again or the level or trip ends.
## R.close: switched on. R.closing: at work now. R.closeRest: until when they take a breath.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const GATHER := {
	every = 5.0,  # seconds they keep close before a breath...
	breath = 0.25,  # ...of this long, in which each does as they would alone
	far = 62.0,  # further than this from the leader, they only run...
	haste = 1.3,  # ...this much faster than usual
	near = 80.0,  # tank and melee go for monsters this close to the leader
	round = 32.0,  # where the others stand, from the leader
}


## Whether the switch is on and has something to do: for the button and the ring on the ground.
static func close_on() -> bool:
	return F.R.close and can_gather()


## Whether everyone keeps to the leader at this moment (not during a breath).
static func gathering() -> bool:
	return close_on() and F.R.t >= F.R.closeRest


## Whether there is anyone to keep close: exploring, with something awake and somebody to call.
static func can_gather() -> bool:
	var R := F.R
	return (
		R != null and R.ex and not R.auto and not R.over
		and not (R.mist and (R.mist.get("auto") or R.mist.get("sleepUntil")))
		and R.lead != null and not R.lead.dead and R.units.any(_other) and R.awake()
	)


static func _other(u: F.Body) -> bool:
	return not u.dead and u != F.R.lead


## Everyone is called: what they were doing is dropped, and whoever had fallen back comes too.
static func _call() -> void:
	var R := F.R
	R.closing = true
	R.closeAt = R.t
	for u in RaidFight.raid_alive():
		if u != R.lead:
			u.order = null
			u.retreat = false


## Nobody is left standing where it put them.
static func _let_go() -> void:
	F.R.closing = false
	for u in F.R.units:
		if u.order and u.order.get("gather"):
			u.order = null
			u.home = null


## The Stay close button: to me, and stay; or, tapped again, back to your own places.
static func raid_gather() -> void:
	var R := F.R
	if not can_gather():
		return
	R.close = not R.close
	R.closeRest = 0.0
	if not R.close:
		return  # (the next step lets them go)
	_call()
	R.lead.tag = Text.t("raid.gather.tag")
	R.lead.tagT = 1.2
	R.fx.append({k = "ring", x = R.lead.x, y = R.lead.y, r = GATHER.near, t = 0.6, col = "#ffe08a"})
	Hooks.emit("sound", "gather")


## Once in every step of a battle.
static func gather_step() -> void:
	var R := F.R
	if close_on():
		# Held to their places without a break they did worse than left alone: every few seconds they are let go for a
		# moment, to step away or fall back, and called again.
		if R.closing and R.t - R.closeAt >= GATHER.every:
			_let_go()
			R.closeRest = R.t + GATHER.breath
		elif not R.closing and gathering():
			_call()
		return
	if R.closing:
		_let_go()
	elif can_gather():
		# Taught when it would first help: someone who fights from afar is chased, away from all others.
		for g in RaidFight.raid_aggro():
			var o := g.tgt
			if (
				o and (o.beh == "healer" or o.beh == "ranged") and not o.clone and o != R.lead
				and F.rdist(g, o) < 60 and _alone(o)
			):
				RaidCasts.teach("raid.teach.gather")
				return


static func _alone(u: F.Body) -> bool:
	return RaidFight.raid_alive().all(func(o: F.Body) -> bool: return o == u or F.rdist(o, u) > GATHER.far * 1.5)


## Champion u's part of it: runs to the leader (true: that is all they do now), or is told what to do close to them.
## Orders the player gives them meanwhile come first.
static func gather_unit(u: F.Body, dt: float) -> bool:
	var R := F.R
	var L := R.lead
	# (Who leads since the last leader fell gathers round nobody.)
	if u == L and u.order and u.order.get("gather"):
		u.order = null
	if u == L or not gathering() or (u.order and not u.order.get("gather")):
		return false
	if F.rdist(u, L) > GATHER.far:
		u.order = null
		u.cast = null
		u.state = "gather"
		RaidMove.raid_move_to(u, L.x, L.y, u.spd * GATHER.haste, dt)
		return true
	if u.beh == "tank" or u.beh == "melee":
		var foe := RaidMove.raid_nearest_gob(L, RaidFight.raid_aggro(), GATHER.near)
		if foe:
			if not u.order or u.order.get("g") != foe:
				u.order = {k = "attack", g = foe, gather = true}
			return false
	# Behind the leader, seen from the nearest foe, each on their own side.
	var g := RaidMove.raid_nearest_gob(L, RaidFight.raid_aggro())
	var others := R.units.filter(func(o: F.Body) -> bool: return o != L)
	var side := others.find(u) - (others.size() - 1) / 2.0
	var a := (Num.at2(L.y - g.y, L.x - g.x) if g else PI / 2) + side * 1.1
	var x := L.x + Num.cs(a) * GATHER.round
	var y := L.y + Num.sn(a) * GATHER.round
	if not u.order or u.order.k != "hold":
		u.order = {k = "hold", gather = true}
	# (Only when it matters, so that nobody shuffles about under a leader who turns.)
	var o: Dictionary = u.order
	if not o.has("x") or F.rdist(o, L) > GATHER.round + 12 or F.rdist(o, L) < 18:
		o.x = x
		o.y = y
	return false
