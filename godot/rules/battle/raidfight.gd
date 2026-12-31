## The battle, step by step (js/raidfight.js): the clocks, each champion's turn (raidchampions.gd), each monster's turn
## (raidmonsters.gd), bodies kept apart, how it ends. Started by raid.gd.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Burial := preload("res://rules/battle/burial.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")
const Contracts := preload("res://rules/battle/contracts.gd")
const Delve := preload("res://rules/battle/delve.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const Gather := preload("res://rules/battle/gather.gd")
const GoblinTricks := preload("res://rules/battle/goblintricks.gd")
const Mist := preload("res://rules/battle/mist.gd")
const MistFoes := preload("res://rules/battle/mistfoes.gd")
const OpeningStreet := preload("res://rules/battle/openingstreet.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidChampions := preload("res://rules/battle/raidchampions.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidMonsters := preload("res://rules/battle/raidmonsters.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const RaidNews := preload("res://rules/battle/raidnews.gd")
const RaidRest := preload("res://rules/battle/raidrest.gd")
const RaidResults := preload("res://rules/battle/raidresults.gd")
const Road := preload("res://rules/battle/road.gd")
const RoadSide := preload("res://rules/battle/roadside.gd")
const RaidSkills := preload("res://rules/battle/raidskills.gd")
const SupportSkills := preload("res://rules/battle/supportskills.gd")
const Trip := preload("res://rules/battle/trip.gd")
const TripTick := preload("res://rules/battle/triptick.gd")
## Bodies are kept this far apart. A boss is wider than the others, so it is reached, and reaches, from that much further
## off.
const APART := 18.0
const BOSS_APART := 26.0
const MINI_APART := 32.0  # (the Granary Troll is twice as wide as a champion)
## Seconds in which bodies standing in each other are pushed clear. By battle time, not by picture: a phone that draws more
## often must not push a champion out of reach more often.
const PUSH := 0.05


static func raid_alive() -> Array[F.Body]:
	var got: Array[F.Body] = []
	for u in F.R.units:
		if not u.dead:
			got.append(u)
	return got


static func raid_aggro() -> Array[F.Body]:
	var got: Array[F.Body] = []
	if not F.R.noisy:
		return got
	for g in F.R.gobs:
		if g.aggro and not g.dead:
			got.append(g)
	return got


## (Not over the news that the leader fell: raidnews.gd.)
static func raid_toast(m: String) -> void:
	RaidNews.tell(F.R, m)


static func room(o: F.Body) -> float:
	return MINI_APART if o.mini else BOSS_APART if o.boss else APART


## How much further off monster g is reached, and reaches, hand to hand.
static func wider(g: F.Body) -> float:
	return room(g) - APART


## How far monster g's attacks reach: its shooting range, or hand to hand.
static func reach_of(g: F.Body) -> float:
	return g.rng if g.rng else 22 + wider(g)


## The clocks of the whole battle.
static func _tick_battle(dt: float) -> void:
	var R := F.R
	R.t += dt
	for k: String in R.buff:
		R.buff[k] = maxf(0, R.buff[k] - dt)
	for k: String in R.debuff:
		R.debuff[k] = maxf(0, R.debuff[k] - dt)
	R.msgT = maxf(0, R.msgT - dt)
	if R.msgNext and not R.msgT > 0:
		raid_toast(R.msgNext)


## Party anchor: the tank leads; the rest follow at role-based distances. Where they march to, and which way is behind the
## leader.
static func _form_up(f: RaidChampions.Turn, next: Variant) -> void:
	var R := F.R
	f.lead = f.tank if f.tank else f.alive[0]
	var camp: Dictionary = next if next else R.map.camps[-1]
	if R.mode == "defense":
		camp = R.map.hold
	# Packs sleep apart: once the party has reached the camp, it goes on to the camp's nearest sleeping monster.
	if next:
		if F.rdist(f.lead, next) < 120:
			R.reached = next.i
		if R.reached == next.i:
			f.sleeper = RaidMove.raid_nearest_gob(
				f.lead,
				R.gobs.filter(func(g: F.Body) -> bool: return g.camp == next.i and not g.dead and not g.aggro)
			)
	f.goal = f.sleeper if f.sleeper else camp
	# Enemy centre, used to decide what "behind the tank" means.
	var x: float = f.goal.x
	var y: float = f.goal.y
	if f.fighting:
		x = 0.0
		y = 0.0
		for g: F.Body in f.aggro:
			x += g.x
			y += g.y
		x /= f.aggro.size()
		y /= f.aggro.size()
	var dx := f.lead.x - x
	var dy := f.lead.y - y
	var d := Num.hyp(dx, dy)
	if not d:
		d = 1.0
	f.away = {x = dx / d, y = dy / d}


## Wake camps the party walks into.
static func _wake_step(alive: Array) -> void:
	var R := F.R
	var plain: float = Tables.RAID.aggroR
	# (On a side path of the road some see further: roadside.gd.)
	var side := RoadSide.on(R)
	var far := RoadSide.furthest() if side else plain
	# (Most monsters are further off than the edge of the party's ground alone: those need no look at each champion.)
	var left := INF
	var right := -INF
	var top := INF
	var low := -INF
	for u: F.Body in alive:
		left = minf(left, u.x)
		right = maxf(right, u.x)
		top = minf(top, u.y)
		low = maxf(low, u.y)
	left -= far + 1
	right += far + 1
	top -= far + 1
	low += far + 1
	for g in R.gobs:
		var x := g.x
		if x < left or x > right:
			continue
		var y := g.y
		if y < top or y > low or g.dead or g.aggro:
			continue
		var sees := plain
		if side:
			if RoadSide.stands_still(g):
				continue
			sees = RoadSide.notices_from(g)
		for u: F.Body in alive:
			var dx := u.x - x
			if dx >= sees or dx <= -sees:
				continue  # (most of the map is further off than this alone)
			var dy := u.y - y
			if (
				sqrt(dx * dx + dy * dy) < sees and not (R.mist and g.returning) and not R.t < g.spawnAt and not g.denSleeper
				and DelveWalk.d_clear(u, g) and MistFoes.guards(R, g, u)
			):
				RaidMove.raid_wake(g)
				break


## Shadow clones fight the nearest goblin until they fade.
static func _clone_step(k: F.Body, aggro: Array, dt: float) -> void:
	if k.dead:
		return
	k.life -= dt
	k.cd -= dt
	k.hitT = maxf(0, k.hitT - dt)
	if k.watch:
		OpeningStreet.guard_step(k, dt)
		return
	if k.life <= 0:
		k.dead = true
		F.R.fx.append({k = "puff", x = k.x, y = k.y, t = 0.5})
		return
	var g := RaidMove.raid_nearest_gob(k, aggro)
	if not g:
		return
	if F.rdist(k, g) > 24 + wider(g):
		RaidMove.raid_move_to(k, g.x, g.y, 110, dt)
	elif k.cd <= 0:
		RaidHits.raid_hurt_gob(g, maxf(1, k.atk * Tables.RAID.heroDmg - g.def), k, "")
		F.R.fx.append({k = "slash", x = g.x, y = g.y, a = k.face, t = 0.2})
		k.cd = Tables.RAID.atkCd.melee


## In a dungeon break, the next wave comes early once the field is clear.
static func _waves_early() -> void:
	var R := F.R
	if R.mode != "defense" or R.gobs.any(func(g: F.Body) -> bool: return not g.dead and R.t >= g.spawnAt):
		return
	var nx := INF
	for g in R.gobs:
		if not g.dead:
			nx = minf(nx, g.spawnAt)
	if nx < INF:
		for g in R.gobs:
			if g.spawnAt == nx:
				g.spawnAt = R.t


## Keep bodies from stacking.
static func _spread_bodies(alive: Array, fighting: bool, dt: float) -> void:
	var R := F.R
	var marching := R.ex and not R.auto and (R.dest != null or not fighting)
	var push := minf(1, dt / PUSH) / 2  # (each of the two gives way by half)
	var bodies: Array[F.Body] = []
	bodies.append_array(alive)
	bodies.append_array(R.clones)
	bodies.append_array(raid_aggro())
	for i in bodies.size():
		var a := bodies[i]
		var hero := not a.c.is_empty()
		for j in range(i + 1, bodies.size()):
			var b := bodies[j]
			var dx := b.x - a.x
			var dy := b.y - a.y
			var d := sqrt(dx * dx + dy * dy)
			var m := maxf(room(a), room(b)) - d
			if m <= 0 or d <= 0.01:
				continue
			# On the march, champions slip past each other in narrow corridors.
			if marching and hero and not b.c.is_empty():
				continue
			# Nobody's body stops the troll at his run (troll.gd).
			if a.charge or b.charge:
				continue
			var px := (dx / d) * m * push
			var py := (dy / d) * m * push
			# Never into a wall.
			if DelveWalk.d_walk(a.x - px, a.y - py, hero):
				a.x -= px
				a.y -= py
			if DelveWalk.d_walk(b.x + px, b.y + py, not b.c.is_empty()):
				b.x += px
				b.y += py
	for o in bodies:
		o.x = clampf(o.x, 20, R.w - 20)
		o.y = clampf(o.y, 20, R.h - 20)


## The marks and numbers over the fight run out.
static func _fade_marks(dt: float) -> void:
	var R := F.R
	if R.fx:
		for f: Dictionary in R.fx:
			f.t -= dt
		R.fx = R.fx.filter(func(f: Dictionary) -> bool: return f.t > 0)
	if R.txt:
		for f: Dictionary in R.txt:
			f.t -= dt
			f.y -= 22 * dt
		R.txt = R.txt.filter(func(f: Dictionary) -> bool: return f.t > 0).slice(-60)


## End conditions.
static func _end_step(alive: Array, dt: float) -> void:
	var R := F.R
	var dead := 0
	for u in R.units:
		if u.dead:
			dead += 1
	if dead and not R.mist:
		Burial.fell_in_battle(R)
	if R.road:
		Road.road_step()
		return
	if R.mode == "street":
		OpeningStreet.street_step(dt)
		return
	if R.mist:
		Contracts.tick_contract(R, dt)
		if dead:
			Trip.bury_fallen(R)
		if dead >= Tables.RAID.loseDead or dead == R.units.size():
			RaidResults.raid_finish(false)
		elif R.t >= R.mist.duration:
			RaidResults.raid_finish(true)
		else:
			Hooks.emit("mist:step")
		return
	if R.mode == "defense":
		if R.gobs.all(func(g: F.Body) -> bool: return g.dead):
			R.endT += dt
			if R.endT > 1.5:
				RaidResults.raid_finish(true)
		elif not alive:
			RaidResults.raid_finish(false)
		return
	# Won once every room on the way is cleared; side rooms are up to you. The goblin town is won as soon as its warchief
	# falls, whoever of his is left (the owner, 30 December 2026): the player may go home then, or fight on. A battle that
	# plays itself fights to the last goblin.
	var all: bool = R.map.camps.all(func(k: Dictionary) -> bool: return k.freed or k.get("side", false))
	if not R.won and (all or _chief_fell()):
		R.won = true
		if R.ex and not R.auto and not Delve.delve_done():
			raid_toast(Text.t("raid.levelCleared" if all else "raid.chiefDown"))
	if R.won and (Delve.delve_done() if R.ex and not R.auto else all):
		R.endT += dt
		if R.endT > 1.5:
			RaidResults.raid_finish(true)
	elif dead >= Tables.RAID.loseDead or not alive:
		RaidResults.raid_finish(R.won)


static func _chief_fell() -> bool:
	return F.R.mode == "raid" and F.R.gobs.any(func(g: F.Body) -> bool: return g.boss and not g.mini and g.dead)


## One step of the battle, dt seconds long. (The order of all this is the order the dice are thrown in: another order would
## deal other battles.)
static func raid_step(dt: float) -> void:
	var R := F.R
	if not R or R.over or State.RUN.hold or State.RUN.closed:
		return
	R.carried = NAN
	_step(R, dt)
	R.carried = -1.0
	Road.keep(R)


static func _step(R: F.Battle, dt: float) -> void:
	_tick_battle(dt)
	# Hunger comes first: whoever starves now takes no part in the rest of the step.
	if R.mist:
		Mist.mist_meals(R, dt)
	var f := RaidChampions.Turn.new()
	f.dt = dt
	f.alive = raid_alive()
	if not f.alive:
		if R.road:
			Road.road_step()
		else:
			RaidResults.raid_finish(R.won)
		return
	if R.mist:
		Delve.delve_lead()
		Trip.tower_warns(R)
		Trip.trip_ambush(R, f.alive)
		TripTick.trip_tick(R, dt)
	RaidSkills.raid_land()
	f.aggro = raid_aggro()
	f.kills = R.killed
	f.fighting = f.aggro.size() > 0
	R.noisy = f.fighting or R.mode == "street"  # (openingstreet.gd wakes its own)
	for u: F.Body in f.alive:
		if u.beh == "tank" and not f.tank:
			f.tank = u
		elif u.beh == "healer":
			f.healers.append(u)
	var next: Variant = null
	for k: Dictionary in R.map.camps:
		if not k.freed and not k.get("side"):
			next = k
			break
	if R.ex:
		Delve.delve_step(dt)
	RaidCasts.casts_step(f.fighting)
	GoblinTricks.snares_step(f.fighting)
	Gather.gather_step()
	ClassSkills.class_step(dt)
	SupportSkills.support_step(dt)
	PathFight.path_step(dt)
	RaidRest.rest_step()
	_form_up(f, next)
	for i in f.alive.size():
		RaidChampions.champion_step(f, f.alive[i], i)
	RaidChampions.refresh_enemies(f)
	_wake_step(f.alive)
	if R.clones:
		for k: F.Body in R.clones.duplicate():
			_clone_step(k, f.aggro, dt)
		R.clones = R.clones.filter(func(k: F.Body) -> bool: return not k.dead)
	_waves_early()
	RaidMonsters.monsters_step(f.alive, dt)
	_spread_bodies(f.alive, f.fighting, dt)
	_fade_marks(dt)
	for k: Dictionary in R.map.camps:
		if k.cheer:
			k.cheer = maxf(0, k.cheer - dt)
	_end_step(f.alive, dt)
