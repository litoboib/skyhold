## Starting a battle (js/raid.js): every dungeon level (level 1 is the goblin-held town) and the town's defense. The party
## and the monsters are set up here and become the battle in progress (F.R, fight.gd). Its ground is raidmap.gd, a town's
## defense raiddefense.gd, the fight itself raidfight.gd, how it ends raidresults.gd.
##   Raid.start_dungeon(1)       RaidFight.raid_step(0.05), again and again       until F.R.over       Raid.raid_close()
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Clock := preload("res://rules/core/clock.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Units := preload("res://rules/core/units.gd")
const Combat := preload("res://rules/battle/combat.gd")
const Contracts := preload("res://rules/battle/contracts.gd")
const Delve := preload("res://rules/battle/delve.gd")
const Link := preload("res://rules/battle/townlink.gd")
const Mist := preload("res://rules/battle/mist.gd")
const RaidDefense := preload("res://rules/battle/raiddefense.gd")
const Road := preload("res://rules/battle/road.gd")
const RaidMap := preload("res://rules/battle/raidmap.gd")
const Tactics := preload("res://rules/battle/tactics.gd")
const TownWalls := preload("res://rules/battle/townwalls.gd")
const Trip := preload("res://rules/battle/trip.gd")
const TripMind := preload("res://rules/battle/tripmind.gd")


## How much stronger the goblin town's goblins are against this party: RAID.gobGrow, by the average of its champions'
## stars.
static func goblin_growth(team: Array) -> Dictionary:
	var grow: Dictionary = Tables.RAID.gobGrow
	var from: float = grow.from
	var most: int = grow.hp.size()
	var stars := 0.0
	for c: Dictionary in team:
		stars += c.star
	stars /= maxi(1, team.size())
	# (From `from` up to 2 stars they catch up.)
	var s := minf(most, stars if stars >= 2 else 1 + maxf(0, stars - from) / (2 - from)) - 1
	var i := mini(most - 2, floori(s))
	var at := func(list: Array) -> float: return list[i] + (list[i + 1] - list[i]) * (s - i)
	return {hp = at.call(grow.hp), atk = at.call(grow.atk)}


## The goblin-held town, liberated district by district. It counts as a dungeon level for climbing, unlocking and
## first-clear relics. journey: what the road brings along (road.gd): {map, road, roadTown, carry}.
static func start_town(L: float, mist: Variant = null, journey := {}) -> void:
	var RAID := Tables.RAID
	var M := Combat.mon(L)
	# (Nor on a new town's first journey.)
	var opening: Variant = State.S.get("opening")
	var first: bool = opening != null and opening.get("step") == "fight"
	var grown := {hp = 1.0, atk = 1.0} if mist != null or first else goblin_growth(State.S.champs)
	var map: Dictionary = journey.map if journey.has("map") else RaidMap.level_map(L)
	if mist != null:
		TownWalls.no_walls(map)  # (the Mist keeps the land, not the houses)
		for k: Dictionary in map.camps:
			k.erase("mini")  # (nor the Granary, so no troll lives there)
	var tougher: Dictionary = journey.get("tougher", {hp = 1.0, atk = 1.0})  # (the road's own: js/roadtable.js)
	var cfg := {
		mode = "road" if journey.has("road") else "raid", L = L, map = map, mist = mist,
		mon = {
			name = Text.t("raid.goblins"), hp = M.hp * RAID.gobHp * grown.hp * tougher.hp,
			atk = M.atk * RAID.gobAtk * grown.atk * tougher.atk, def = _armor(L), spd = RAID.gobSpeed, cd = RAID.gobCd,
		},
		boss = {hp = RAID.bossHp, atk = RAID.bossAtk},
	}
	cfg.merge(journey)
	cfg.erase("tougher")
	start_battle(cfg)


static func _armor(L: float) -> float:
	return Num.jsround(1.5 * Num.power(1.1, L - 1) * Tables.DUNGEON.monDef)


## An ordinary monster of a level below the town, or of a break from it. (mon() already makes bottleneck monsters tougher,
## so its plain values are used here.)
static func level_mon(L: float) -> Dictionary:
	var M := Combat.mon(L)
	var T := Combat.fam_of(M.name)
	return {
		name = M.name, hp = (M.hp / (1.7 if M.bn else 1.0)) * Tables.DUNGEON.monHp * T.hp,
		atk = (M.atk / (1.45 if M.bn else 1.0)) * Tables.DUNGEON.monAtk * T.atk, def = _armor(L), spd = T.spd,
		cd = T.cd,
	}


## Whether the party can go through the portal to level L now: a whole party that is not too large, its least-climbed
## member at most one level below, and nobody of it out in the Mist, for they cannot be in two places.
static func can_fight(L: float) -> bool:
	var party: Array = State.S.champs
	return not (
		State.RUN.busy or not party or party.size() > Tables.PARTY_MAX or L > Combat.party_cap()
		or party.any(func(c: Dictionary) -> bool: return Link.is_out.call(c.name))
	)


## The map's button (fight() in js/combat.js): the party goes to level L, or with mist (what is packed) on a trip.
static func fight(L: float, mist: Variant = null) -> void:
	if not can_fight(L):
		return
	State.S.last = ""
	start_dungeon(L, mist)
	# They are on their way (a trip can be refused): whatever work they had waits for them.
	if State.RUN.busy:
		Link.leave_jobs.call(State.S.champs.map(func(c: Dictionary) -> String: return c.name))
		if mist != null:
			State.save()  # (the trip is in the save already: their work must be too)


## A dungeon level, fought in real time. Monsters grow 10% per level (mon() in combat.gd). mist: what is packed for a
## trip into the Mist, {kits, lantern, frame, region, fed, far, contract}.
static func start_dungeon(L: float, mist: Variant = null) -> void:
	if L == Tables.RAID.level:
		start_town(L, mist)
		return
	var M := Combat.mon(L)
	var map := RaidMap.level_map(L)
	if M.bn:
		# Rooms and side rooms share the list; side rooms carry `side`.
		var k: Dictionary = map.camps.filter(func(c: Dictionary) -> bool: return not c.get("side")).back()
		k.boss = 1.0
		k.name = Tables.MONSTER[Combat.fam_of(M.name).boss].n + "'s lair"
	start_battle({
		mode = "dungeon", L = L, bn = M.bn, map = map, mon = level_mon(L),
		boss = {hp = Tables.DUNGEON.bossHp, atk = Tables.DUNGEON.bossAtk},
	})


## cfg: {mode, L, bn, map, start, team, mon: {name, hp, atk, def, spd, cd}, boss: {hp, atk}}.
static func start_battle(cfg: Dictionary) -> void:
	var S := State.S
	var team: Array = cfg.get("team", S.champs)
	if State.RUN.busy or (not cfg.has("team") and S.champs.size() > Tables.PARTY_MAX) or not team:
		return
	var map: Dictionary = cfg.map
	var plan: Variant = null
	if cfg.get("mist") != null:
		plan = Mist.expedition_plan(team.size(), cfg.mist)
		if Trip.trip_why(team) or Mist.shortage(S, plan):
			return
		S.res.food -= plan.food
		S.res.wood -= plan.timber
		Link.town_pay.call(plan.cost)
		_open_field(map)
	var board: String = plan.region if plan else ""
	if plan:
		plan.region = "woods" if map.start.x < map.divide else "frost"
	State.RUN.busy = true
	S.report = ""
	var R := F.Battle.new()
	R.ground(map)
	var st: Dictionary = cfg.get("start", map.get("start", {x = map.w / 2, y = map.h - 60}))
	for i in team.size():
		R.units.append(_champion(team[i], team, i, st))
	Road.carry_on(cfg, R)
	for k: Dictionary in map.camps:
		if not R.road:
			k.n = fewer(k.n)
	for k: Dictionary in map.camps:
		# (A side path's bands roll dice of their own, so that the road's are what they were without them: roadside.gd.)
		if k.get("side"):
			Dice.with_dice(int(cfg.road.seed) + 7919 * (int(k.i) + 1), func() -> bool:
				_camp(k, map, cfg, R.gobs)
				return true)
		else:
			_camp(k, map, cfg, R.gobs)
	R.mode = cfg.mode
	R.plan = null if cfg.mode == "defense" else Tactics.party_plan(S)
	R.LS = cfg.L
	R.bn = cfg.get("bn", false)
	R.mon = cfg.mon.name
	R.mcd = cfg.mon.cd
	R.speed = start_speed()
	F.R = R
	if plan:
		Mist.prepare_mist(R, plan)
		Contracts.start_contract(S, R, cfg.mist.get("contract"), board)
	Delve.delve_init()
	if plan:
		_set_out(R)
	Hooks.emit("raid:open")
	if plan:
		State.save()


## The woods and the ice make one open field. Camp numbers stay unique.
static func _open_field(field: Dictionary) -> void:
	var width: float = field.w
	var trail := [450.0, 610.0, 670.0, 360.0, 240.0, 510.0, 660.0, 430.0]
	var east := []
	for i in field.camps.size():
		var k: Dictionary = field.camps[i].duplicate()
		k.i = i + field.camps.size()
		k.x = width + trail[i]
		east.append(k)
	field.divide = width
	field.w *= 2
	field.camps += east
	field.eastRoad = [{x = width * 1.5, y = field.h + 40}] + east.map(
		func(k: Dictionary) -> Dictionary: return {x = k.x, y = k.y}
	)
	field.patches += field.patches.map(func(p: Dictionary) -> Dictionary:
		var q := p.duplicate()
		q.x += width
		return q
	)
	# Chance picks the spot outside the wall. No pack is set down within sight of it (pack_spots), so a trip never starts in
	# a fight.
	field.start = Mist.landing(field)
	field.gates = [field.start]


## Through the portal.
static func _set_out(R: F.Battle) -> void:
	R.speed = 1.0
	R.mist.auto = false
	TripMind.by_itself(R, true)
	Trip.trip_start(R)
	# (What to do there is only told in the field, not on the trip's page.)
	var ice: bool = R.mist.region == "frost"
	Mist.note(
		R, Text.t("raid.mist.arriveFrost" if ice else "raid.mist.arriveWoods"),
		Text.t("trip.cameFrost" if ice else "trip.cameWoods")
	)
	R.msgT = 6.0


## Puts a battle already under way on screen: the trip into the Mist (trip_look in trip.gd).
static func show_battle(r: F.Battle) -> void:
	F.R = r
	State.RUN.busy = true
	Hooks.emit("raid:open")


static func _champion(c: Dictionary, team: Array, i: int, st: Dictionary) -> F.Body:
	var RAID := Tables.RAID
	Inventory.ensure_inv(c)
	var s := Units.stats(c)
	var b := Tactics.raid_beh(c)
	var bm := Rel.bond_mul(c, team)
	var ill: Variant = c.get("recoveringUntil")
	var u := F.Body.new()
	u.c = c
	u.name = c.name
	u.beh = b
	u.x = st.x + ((i % 6) - 2.5) * 26
	u.y = st.y + floorf(i / 6.0) * 34 + (-20.0 if b == "tank" else 30.0 if b == "healer" or b == "ranged" else 0.0)
	u.hp = Num.jsround(s.hp * bm)
	u.max = u.hp
	u.mp = RAID.mana[b]
	u.mmax = u.mp
	u.atk = s.atk * bm
	u.def = s.def
	u.rune = Inventory.rune_fx(c)
	var path: Variant = GuardPath.path_of(c)
	u.spd = RAID.speed[b] * (0.92 if (ill if ill else 0.0) > Clock.world_now() else 1.0) * (1 + u.rune.spd) * (path.speed if path else 1.0)
	u.cd = Dice.rand()
	u.scd = 2 + Dice.rand() * 2
	u.sup = 3 + Dice.rand() * 3
	u.face = -PI / 2
	u.rw = Inventory.ranged_of(c)
	return u


## The monsters of camp k. Packs of random size spread over the camp's room; the first of a pack stands on its spot, the
## rest in a loose ring around it.
static func _camp(k: Dictionary, map: Dictionary, cfg: Dictionary, gobs: Array[F.Body]) -> void:
	var M: Dictionary = cfg.mon
	var fam := Combat.fam_of(M.name)
	# (On the road everybody has a place of their own, or stands round the camp's: roadland.gd.)
	var road := cfg.has("road")
	var sizes := [k.n] if road else RaidMap.pack_sizes(k)
	var spots := [k] if road else RaidMap.pack_spots(map, k, maxi(1, sizes.size()))
	var places := []  # [which pack, which seat in it]
	var mini: bool = k.get("mini", 0) != 0  # (a boss too, a smaller one: troll.gd)
	if k.get("boss") or mini:
		places.append([-1, 0])
	for i in sizes.size():
		for seat in int(sizes[i]):
			places.append([i % spots.size(), seat])
	for place: Array in places:
		var boss: bool = place[0] < 0
		var seat: Dictionary = k.seats[place[1]] if k.has("seats") else {}
		var P: Dictionary = seat if seat else {x = k.x, y = k.y} if boss else spots[place[0]]
		var a := Dice.rand() * PI * 2
		var r := 0.0 if boss or seat or not place[1] else 14 + 7 * sqrt(place[1]) + Dice.rand() * 6
		var at := TownWalls.seat_at(map, P, a, r)
		# Each monster is one kind from its family's roster, with its own health, attack, armor, speed, attack rate and reach.
		var g := F.Body.new()
		g.k = k.foes[place[1]] if road else fam.mini if boss and mini else fam.boss if boss else Combat.roll_kind(fam)
		g.patrol = seat.get("patrol")
		g.denSleeper = seat.get("denSleeper", false)
		g.named = seat.get("named", "")
		g.role = seat.get("role", "")
		var K := Combat.kind_of(g)
		# What a boss is above its kind; a mini boss's kind says it all.
		var big: Dictionary = cfg.boss if boss and not mini else {hp = 1.0, atk = 1.0}
		g.x = at.x
		g.y = at.y
		g.hx = at.x
		g.hy = at.y
		g.pack = place[0]
		g.wing = (gobs.size() % 3) - 1
		g.captain = gobs.size() % 9 == 0
		g.agi = Combat.agi_of(g.k, M.name)
		g.hp = M.hp * big.hp * K.get("hp", 1.0)
		g.max = g.hp
		g.atk = M.atk * big.atk * K.get("atk", 1.0)
		g.def = Num.jsround(M.def * K.get("def", 1.0))
		g.spd = M.spd * (0.8 if boss else 0.9 + Dice.rand() * 0.2) * K.get("spd", 1.0)
		g.mcd = M.cd * K.get("cd", 1.0)
		g.rng = K.get("rng", 0.0)
		g.camp = k.i
		g.spawnAt = k.get("at", 0.0)
		g.boss = boss
		g.mini = boss and mini
		g.cd = Dice.rand()
		g.wob = Dice.rand() * 6
		gobs.append(g)


## Battles start at the speed the player last picked.
static func start_speed() -> float:
	var v: Variant = State.SET.get("bspeed")
	return float(v) if v != null and [1, 2, 4].has(int(v)) else 1.0


## How many of a camp's or a wave's n monsters come: fewer for the smaller party (RAID.share).
static func fewer(n: float) -> float:
	return maxf(1, Num.jsround(n * Tables.RAID.share))


## No battle in progress any more. (A trip under way goes on without anyone watching.)
static func raid_forget() -> void:
	if F.R and F.R != Trip.trip():
		F.R.clear()
	F.R = null


static func raid_close() -> void:
	Hooks.emit("raid:close")  # the screen and its 3D view come down
	raid_forget()
	Hooks.emit("redraw")
	RaidDefense.maybe_defend()
