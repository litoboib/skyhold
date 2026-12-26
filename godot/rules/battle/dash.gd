## Dashing out of harm's way (js/dash.js): how far and which way the champion you play can go. raid_dash (raidmove.gd)
## carries it out: while it lasts no blow lands on them, and a red circle that goes off meanwhile counts only if it holds
## the spot they are dashing to.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const FAR := 65.0  # how far, in level units
const TIME := 0.23  # seconds it takes at most
const SPEED := 390.0  # level units a second
const WAIT := 4.0  # seconds from one dash to the next
const LEAST := 12.0  # with less free ground than this there is no room


## Whether champions can dash at all now: exploring, awake, and the battle running.
static func can_dash() -> bool:
	var R := F.R
	return (
		R != null and not R.over and R.ex and not R.auto and R.speed > 0 and not R.packing
		and not (R.mist and R.mist.get("sleepUntil"))
	)


## How long until champion u can dash again (seconds, 0 when they can).
static func dash_wait(u: F.Body) -> float:
	return maxf(0, (u.readyStep if u else 0.0) - F.R.t)


static func _spot(u: F.Body, a: float, d: float) -> Dictionary:
	return {x = u.x + d * Num.cs(a), y = u.y + d * Num.sn(a)}


## Whether a champion may dash to p: on the map, on open floor, with nothing in the way.
static func dash_free(u: F.Body, p: Dictionary) -> bool:
	return Kit.on_map(p) and DelveWalk.d_walk(p.x, p.y, true) and DelveWalk.d_clear(u, p)


## Whether champion u stands in a red circle.
static func in_danger(u: F.Body) -> bool:
	return Kit.spot_on(u, Kit.danger_spots()) != null


## The angle away from what threatens champion u: the red circle they stand in, else the nearest monster awake (NAN:
## nothing does).
static func away_from(u: F.Body) -> float:
	# (From the monster itself, not from the middle of its circle.)
	for g: Variant in RaidMove.danger_zones():
		if F.rdist(u, g.windup) < g.windup.radius:
			return Kit.angle(g, u)
	var g := RaidMove.raid_nearest_gob(u, RaidFight.raid_aggro())
	return Kit.angle(g, u) if g else NAN


## Where a champion may get away to, the best first: a full dash that way or, failing that, any other way, but never into
## a red circle.
static func away_spots(u: F.Body, a: float) -> Array:
	var zones := Kit.danger_spots()
	var got := []
	for turn: float in [0.0, 1.0, -1.0, 1.57, -1.57, 2.0, -2.0, PI]:
		var p := _spot(u, a + turn, FAR)
		if not Kit.spot_on(p, zones):
			got.append(p)
	return got


## How much of a full dash is free at angle a, looking every 5 units (closed doors are in the way).
static func _free_way(u: F.Body, a: float) -> float:
	var d := 0.0
	while d < FAR:
		var p := _spot(u, a, d + 5)
		if not DelveWalk.d_walk(p.x, p.y) or not dash_free(u, p):
			break
		d += 5
	return d


## Where a dash the player steers at angle a ends: as far as is free that way or, where slipping along a wall gets them
## clearly further that way, there (null: no room).
static func steer_spot(u: F.Body, a: float) -> Variant:
	var best := a
	var d := _free_way(u, a)
	var gain := d
	if gain < FAR:
		var turn := 0.2
		while turn < 1.3:
			for side: float in [a + turn, a - turn]:
				var way := _free_way(u, side)
				var on := way * Num.cs(turn)
				if on > gain + 5:
					best = side
					d = way
					gain = on
			turn += 0.2
	return null if d < LEAST else _spot(u, best, d)


## Champion u dashes the way the player steers (dir: [x, y] one long). Steered by nobody (null), they get away from the
## nearest threat, or go the way they face. Says what came of it: dash, wait (too soon after the last), room (there is
## none) or no (not now).
static func steer_dash(u: F.Body, dir: Variant = null) -> String:
	if not u or u.dead or not can_dash():
		return "no"
	if dash_wait(u) > 0:
		return "wait"
	var away := NAN if dir else away_from(u)
	var a := Num.at2(dir[1], dir[0]) if dir else u.face if is_nan(away) else away
	var spots := [] if is_nan(away) else away_spots(u, away)
	var on: Variant = steer_spot(u, a)
	if on:
		spots.append(on)
	RaidMove.raid_dash(u, spots, dir != null)
	return "dash" if u.dash else "room"
