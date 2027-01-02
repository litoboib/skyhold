## Resting after a fight (js/raidrest.js). A party left standing gets its health back once it is out of combat
## (RAID.calm, and hpRest). Resting changes none of that: it says how long it will take, keeps everyone where they
## are, and ends when all are full, when something wakes or when the player moves on.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")


## In combat or out of it, once in every step for each champion standing. Out of combat: for RAID.calm seconds they have
## not attacked, cast a spell, been hit or stood in an awake monster's reach, and no awake monster was after
## any of the party (the owner, 25 December 2026). Only then does their health slowly refill. (What they do sets u.calm to 0
## itself; Shield Wall alone does not.)
static func calm_step(u: F.Body, aggro: Array, dt: float) -> void:
	var RAID := Tables.RAID
	if aggro.any(func(g: F.Body) -> bool: return _threatens(g, u)):
		u.calm = 0.0
	u.calm += dt
	if u.calm >= RAID.calm:
		u.hp = minf(u.max, u.hp + u.max * RAID.hpRest * dt)


## Whether awake monster g is after one of the party, or champion u stands where it could attack them.
static func _threatens(g: F.Body, u: F.Body) -> bool:
	if g.tgt and not g.tgt.dead:
		return true
	return (
		not g.dead and F.rdist(g, u) <= RaidFight.reach_of(g) + Tables.RAID.calmReach
		and (not F.R.ex or DelveWalk.d_clear(g, u))
	)


## Seconds until everyone living is at full health, if nothing disturbs them.
static func rest_secs() -> float:
	var RAID := Tables.RAID
	var most := 0.0
	for u in RaidFight.raid_alive():
		var need: float = (u.max - u.hp) / (u.max * RAID.hpRest)
		if need > 0.01:
			most = maxf(most, need + maxf(0, RAID.calm - u.calm))
	return most


static func _awake() -> bool:
	return F.R.awake()


## Whether the party can sit down now: it is the player's to lead, nothing is awake and somebody is not at full health
## and mana.
static func can_rest() -> bool:
	var R := F.R
	return (
		R != null and R.ex and R.mode != "street" and not R.auto and not R.over
		and not (R.mist and (R.mist.get("auto") or R.mist.get("sleepUntil"))) and not _awake() and rest_secs() > 0
	)


## The Rest button: sit down, or get up again.
static func raid_rest() -> void:
	var R := F.R
	if R.rest:
		R.rest = false
	elif can_rest():
		R.rest = true
		R.dest = null
		for u in R.units:
			u.order = null
			u.cast = null
		Hooks.emit("sound", "tap")


## Once in every step of a battle.
static func rest_step() -> void:
	var R := F.R
	if not R.rest:
		# Taught when it first matters: somebody came out of a fight well short of full.
		if RaidFight.raid_alive().any(func(u: F.Body) -> bool: return u.hp < u.max * 0.7) and can_rest():
			RaidCasts.teach("raid.teach.rest")
		return
	if _awake():
		RaidFight.raid_toast(Text.t("raid.rest.noise"))
	elif not rest_secs():
		RaidFight.raid_toast(Text.t("raid.rest.done"))
	elif can_rest() and not R.dest and not R.units.any(func(u: F.Body) -> bool: return u.order or u.dash):
		return
	R.rest = false
