## The Granary Troll, the goblin town's mini boss (js/troll.js): slow and huge, with three moves, each with one clear
## answer:
##   the ground slam fills a red circle round him: step out, and his fists stick in the ground;
##   the sack he throws at whoever stands far off lands on a red circle: move off it;
##   hurt, he charges down a red line: step aside, and if a wall stops him he is dazed.
## Stuck or dazed (g.daze) he does nothing and is hurt more. In between he strikes like any monster. Champions nobody
## steers step off the red by themselves, a little late (raidcasts.gd).
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Combat := preload("res://rules/battle/combat.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const GoblinTricks := preload("res://rules/battle/goblintricks.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidMonsters := preload("res://rules/battle/raidmonsters.gd")
const RaidResults := preload("res://rules/battle/raidresults.gd")
## Distances are in level units, times in seconds; blow: times his attack. (What each number does: js/troll.js.)
const TROLL := {
	rest = 1.6,
	hurt = 1.5,
	slam = {first = 2.0, every = 6.0, time = 1.5, r = 60.0, ahead = 16.0, blow = 1.7, stuck = 2.0},
	sack = {first = 4.0, every = 9.0, time = 1.5, r = 36.0, from = 100.0, far = 300.0, blow = 1.2, flight = 0.6},
	charge = {
		below = 0.5, first = 0.5, every = 11.0, time = 1.3, wide = 24.0, room = 100.0, far = 320.0, speed = 300.0,
		blow = 1.6, dazed = 2.5,
	},
	crystals = 0.5,
}


static func is_troll(g: F.Body) -> bool:
	return Combat.kind_of(g).get("trick", "") == "troll"


## How much harder a blow lands on monster g: a troll that is stuck or dazed cannot guard himself.
static func open_to(g: F.Body) -> float:
	return TROLL.hurt if g.daze > 0 and is_troll(g) else 1.0


## The troll's turn; false: he walks and strikes as monsters do.
static func troll_step(g: F.Body, dt: float, dazed: bool) -> bool:
	var R := F.R
	if g.next.is_empty():
		g.next = {slam = R.t + TROLL.slam.first, sack = R.t + TROLL.sack.first, charge = 0.0, any = 0.0}
		RaidFight.raid_toast(Text.t("raid.troll.wakes", {name = Combat.kind_of(g).n}))
		if not R.auto:
			Hooks.emit("sound", "warn")
	if dazed:
		return true
	if g.charge:
		_run(g, dt)
		return true
	if g.aim:
		if R.t >= g.aim.end:
			g.charge = {hit = [], left = TROLL.charge.far}
		return true
	if g.windup:
		var flight: float = TROLL.sack.flight
		var z: Dictionary = g.windup
		if g.act == "sack" and not g.thrown and R.t >= z.end - flight:
			g.thrown = true
			R.fx.append({k = "sack", x = g.x, y = g.y, x2 = z.x, y2 = z.y, t = flight, all = flight})
			Hooks.emit("fx", "lunge", g, z)
		if R.t >= z.end:
			_land(g)
		return true
	if R.t < g.next.any:
		return false
	return _charge(g) or _sack(g) or _slam(g)


static func _ready(g: F.Body, move: String) -> bool:
	if F.R.t < g.next[move]:
		return false
	g.next[move] = F.R.t + TROLL[move].every
	return true


## Whom he throws or runs at: the furthest of those in sight between these distances, or null.
static func _in_reach(g: F.Body, from: float, far: float) -> F.Body:
	var best: F.Body = null
	var off := -1.0
	for u: F.Body in RaidFight.raid_alive():
		var d := F.rdist(u, g)
		if not u.hid > 0 and d >= from and d <= far and d > off and DelveWalk.d_clear(g, u):
			best = u
			off = d
	return best


## The red circle of a slam or a sack begins to fill.
static func _circle(g: F.Body, act: String, x: float, y: float) -> void:
	var R := F.R
	var M: Dictionary = TROLL[act]
	g.windup = {target = null, x = x, y = y, radius = M.r, from = R.t, end = R.t + M.time}
	g.act = act
	g.thrown = false
	g.heads = Kit.angle(g, g.windup)
	if R.auto:
		return
	RaidMonsters.warn_circle()
	Hooks.emit("sound", "warn")


static func _slam(g: F.Body) -> bool:
	var foe := g.tgt
	if not foe or foe.dead or F.rdist(g, foe) > RaidFight.reach_of(g) + 8 or not _ready(g, "slam"):
		return false
	var a := Kit.angle(g, foe)
	var ahead: float = TROLL.slam.ahead
	_circle(g, "slam", g.x + Num.cs(a) * ahead, g.y + Num.sn(a) * ahead)
	return true


static func _sack(g: F.Body) -> bool:
	if F.R.t < g.next.sack:
		return false
	var foe := _in_reach(g, TROLL.sack.from, TROLL.sack.far)
	if not foe or not _ready(g, "sack"):
		return false
	_circle(g, "sack", foe.x, foe.y)
	return true


static func _near() -> Array:
	var near: Array = RaidFight.raid_alive().duplicate()
	near.append_array(F.R.clones)
	return near


## The circle is full: his fists, or the sack, come down on whoever stands in it.
static func _land(g: F.Body) -> void:
	var R := F.R
	var z: Dictionary = g.windup
	g.windup = null
	g.next.any = R.t + TROLL.rest
	if R.msg == Text.t("raid.circle"):
		R.msgT = 0.0  # (this one is over: what to do next may be said)
	Hooks.emit("fx", "slam", z.x, z.y, z.radius)
	if not R.auto:
		Hooks.emit("sound", "burst")
	# (Whoever is dashing: where they are going to, as with a circle in raidmonsters.gd.)
	for u: F.Body in _near():
		var at: Variant = u.dash if u.dash else u
		if not u.dead and F.rdist(at, z) < z.radius and DelveWalk.d_clear(z, at):
			RaidHits.raid_hurt_unit(u, Kit.monster_blow(g, TROLL[g.act].blow), g, "slam")
	if g.act == "slam":
		_daze(g, TROLL.slam.stuck, "raid.troll.stuck")
	else:
		R.fx.append({k = "puff", x = z.x, y = z.y, t = 0.5})


## For so long he does nothing, and every blow on him lands harder.
static func _daze(g: F.Body, time: float, says: String) -> void:
	var R := F.R
	g.daze = time
	g.next.any = R.t + time + TROLL.rest / 2
	R.txt.append({x = g.x, y = g.y - 34, s = Text.t(says), col = "#ffde78", big = true, t = 1.2})
	RaidCasts.teach("raid.teach.troll")


static func _charge(g: F.Body) -> bool:
	var R := F.R
	var C: Dictionary = TROLL.charge
	if g.hp > g.max * C.below or g.snared > 0 or g.pin > 0:
		return false
	if not g.next.charge:
		g.next.charge = R.t + C.first
	if R.t < g.next.charge:
		return false
	var foe := _in_reach(g, 0, C.far)
	if not foe:
		return false
	var line := GoblinTricks.line_along(g, Kit.angle(g, foe), 0, C)
	if line.far < C.room or not _ready(g, "charge"):
		return false
	g.aim = line
	g.act = "charge"
	g.heads = line.a
	if not R.auto:
		Hooks.emit("sound", "warn")
	RaidCasts.teach("raid.teach.charge")
	return true


## Down the red line, over whoever still stands on it, until its end or a wall.
static func _run(g: F.Body, dt: float) -> void:
	var R := F.R
	var C: Dictionary = TROLL.charge
	var l: Dictionary = g.aim
	var dx := Num.cs(l.a)
	var dy := Num.sn(l.a)
	var crash := false
	# (In short steps: a slow phone's long ones would jump over a wall, or a champion.)
	var go: float = minf(C.speed * dt, g.charge.left)
	while go > 0:
		var by := minf(8, go)
		crash = not DelveWalk.d_walk(g.x + dx * (by + 14), g.y + dy * (by + 14)) or not _on_land(g, dx, dy)
		if crash:
			break
		g.x += dx * by
		g.y += dy * by
		g.charge.left -= by
		for u: F.Body in _near():
			if (
				not u.dead and u not in g.charge.hit and F.rdist(u.dash if u.dash else u, g) < C.wide
				and GoblinTricks.on_line(l, u)
			):
				g.charge.hit.append(u)
				RaidHits.raid_hurt_unit(u, Kit.monster_blow(g, C.blow), g, "slam")
		go -= 8
	g.face = l.a
	if not crash and g.charge.left > 0.01:
		return
	g.charge = null
	g.aim = null
	if crash:
		Hooks.emit("fx", "shake", 5)
		Hooks.emit("fx", "slam", g.x, g.y, 30)
		if not R.auto:
			Hooks.emit("sound", "burst")
		_daze(g, C.dazed, "raid.troll.crash")
	else:
		g.next.any = R.t + TROLL.rest


static func _on_land(g: F.Body, dx: float, dy: float) -> bool:
	var x := g.x + dx * 30
	var y := g.y + dy * 30
	return x > 0 and x < F.R.w and y > 0 and y < F.R.h


## He has fallen: what he guarded is the party's, once the town is won (raidresults.gd).
static func troll_fell(g: F.Body) -> void:
	var R := F.R
	if not is_troll(g) or R.mode != "raid":
		return
	R.spoils += 1
	var n := floorf(RaidResults.win_pays(R.LS) * TROLL.crystals)
	if not n:
		return
	R.haul += n
	Hooks.emit("loot", g, n)
