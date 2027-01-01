## The road to the goblin town (js/road.js): from the South Gate through the Old Furrow Fields and Briarhook Wood, a battle
## in each, to the town itself. Wounds, mana, deaths and what was found go along from one area to the next. The party's
## earnings are paid once: as it goes home, or as it enters the town. Whoever wants to use it: docs/proposals/GODOT_ROAD.md.
##   road_set_out()  ->  the usual battle  ->  road_travel() to go on, road_travel(true) to go home
##   road_upgrade(), road_resume()   as the game opens, after St.finish_load()
##   road_try("greywatch")           an area on trial (ROAD_TRIALS in js/roadtable.js): it joins nothing, and leads home
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Relationships := preload("res://rules/core/relationships.gd")
const Burial := preload("res://rules/battle/burial.gd")
const Hurt := preload("res://rules/battle/hurt.gd")
const Combat := preload("res://rules/battle/combat.gd")
const Delve := preload("res://rules/battle/delve.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const Link := preload("res://rules/battle/townlink.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMap := preload("res://rules/battle/raidmap.gd")
const RoadLand := preload("res://rules/battle/roadland.gd")
const RoadSide := preload("res://rules/battle/roadside.gd")
const TripSave := preload("res://rules/battle/tripsave.gd")
const NEAR := 68.0  # how close the leader must be to a circle or a way out
const EVERY := 2.0  # seconds of battle between two saves
## What lies on the ground (js/loot.js): gathered this near, once it has lain so long; how long it stays; how much there is.
const LOOT := {near = 48.0, lie = 0.9, stay = 25.0, most = 24}

## THE SETTING: whether the South Gate leads out onto the road. Off for players. A trial build has the feature
## goblin_road in its export preset; a check sets it. (A walk already begun goes on without it.)
static var on := OS.has_feature("goblin_road")
static var _wired := false


static func trail() -> Dictionary:
	return Tables.of("roadtable").ROADS.goblins


# ---------- what may be asked at any time ----------
## The gate of the town in this direction (degrees) leads onto the road now.
static func road_gate(deg: float) -> bool:
	return deg == trail().gate and on and not State.S.get("opening")


## Stop i by name: 0 the Fields, 1 the Wood, 2 the goblin town. (On an area on trial: its own name.)
static func road_name(i: int) -> String:
	return Text.t("field.road." + (trial() if trial() else trail().points[i]))


## The area on trial the party walks now, or "".
static func trial() -> String:
	return F.R.road.get("trial", "") if on_road() else ""


static func _trials() -> Dictionary:
	return Tables.of("roadtable").ROAD_TRIALS


static func _last() -> int:
	return trail().areas.size() - 1


## Whether the circle of stop i is open: the party can set out from there.
static func road_open(i: int) -> bool:
	var s: Variant = State.S.get("road")
	return s != null and s.circles.has(float(i)) and (i <= _last() or trail().repeatTown)


## Whether the party of the town could set out now.
static func road_ready() -> bool:
	return on and _party_ready()


static func _party_ready() -> bool:
	var S := State.S
	return (
		not State.RUN.busy and not S.get("opening") and S.champs and S.champs.size() <= Tables.PARTY_MAX
		and not S.champs.any(func(c: Dictionary) -> bool: return Link.is_out.call(c.name))
	)


## Whether the battle on now is a walk on the road. (In the goblin town come to on foot: F.R.roadTown.)
static func on_road() -> bool:
	return F.R != null and F.R.road != null


## A battle that belongs in the save as it stands: the road, or the goblin town come to on foot.
static func under_way() -> bool:
	return F.R != null and (on_road() or F.R.roadTown) and not F.R.over


## The three stops for the map of the road (js/roadview.js): each with its name ("" while unknown), its state ("here", "reached",
## "next" or "unknown") and whether the party can go there from the gate now.
static func road_stops() -> Array:
	var s: Dictionary = State.S.road if State.S.get("road") else {}
	var here := int(F.R.road.i) if on_road() else -1
	var known := maxi(here, int(s.get("reached", -1)))
	if here < 0:
		for i: float in s.get("circles", []):
			known = maxi(known, int(i))
	var out := []
	for i: int in trail().points.size():
		var reached := road_open(i) or i <= known
		var next := not reached and i == known + 1
		out.append({
			i = i, name = road_name(i) if reached or next else "",
			state = "here" if i == here else "reached" if reached else "next" if next else "unknown",
			jump = not F.R and road_open(i) and road_ready(),
		})
	return out


## Whether the party may go home, go on or open a circle: nothing is after it, and all have been out of the fight a while.
static func road_calm() -> bool:
	var R := F.R
	return (
		on_road() and not R.over and R.units.any(func(u: F.Body) -> bool: return not u.dead)
		and not R.gobs.any(func(g: F.Body) -> bool: return not g.dead and g.aggro)
		and R.units.all(func(u: F.Body) -> bool: return u.dead or u.calm >= Tables.RAID.calm)
	)


static func road_near(p: Dictionary) -> bool:
	return on_road() and not F.R.lead.dead and F.rdist(F.R.lead, p) < NEAR


## Whether the leader stands where the party can go home from (once it is calm).
static func road_home_near() -> bool:
	if not on_road():
		return false
	var m := F.R.map
	# (An area on trial joins nothing: its way out leads home.)
	return road_near(m.circle) or road_near(m.entrance) or ((trial() or int(F.R.road.i) == _last()) and road_near(m.exit))


## The same for the way on.
static func road_exit_near() -> bool:
	return on_road() and not trial() and road_near(F.R.map.exit)


# ---------- setting out, going on, going home ----------
## Counts today's trips; the chance of a crystal from each monster on this one: 1, then half as much each time.
static func _departure() -> float:
	var s: Dictionary = State.S.road
	var day: float = Link.day_id.call()
	var was: Variant = s.get("trips")
	s.trips = {day = day, n = was.n + 1 if was and was.day == day else 1.0}
	return pow(trail().crystalFactor, s.trips.n - 1)


## What a find of this area is kept under: a trial area's are counted apart from the road's.
static func find_key(c: Dictionary, of := "-") -> String:
	var area := trial() if of == "-" else of
	return area + ":" + c.find if area else c.find


static func _start(i: int, from: int, at := "", carry: Array[F.Body] = [], previous: F.Battle = null, of := "") -> void:
	var s: Dictionary = State.S.road
	var layout: String = _trials()[of].layout if of else trail().areas[i]
	var map := RoadLand.road_land(from, i, layout)
	if not of:
		s.reached = maxf(s.get("reached", -1.0), i)
	if at:
		map.start = map[at]
	for c: Dictionary in map.chests:
		if c.get("find") and s.get("found", []).has(find_key(c, of)):
			c.open = true
	var chance: float = previous.road.chance if previous else _departure()
	var road := {i = float(i), seed = float(from), layout = layout, chance = chance}
	if of:
		road.trial = of
	Raid.start_town(1, null, {map = map, road = road, carry = carry, tougher = _trials()[of].foes if of else trail().foes[i]})
	if previous:
		F.R.gear = previous.gear
		F.R.haul = previous.haul
	RoadSide.side_start()
	F.R.msg = road_name(i)
	State.save()


## Sets out for an area on trial (ROAD_TRIALS), from wherever it was asked for: whatever the setting of the road is.
static func road_try(key: String) -> bool:
	var S := State.S
	if S.get("road") and S.road.get("run"):
		return road_resume()
	if not _trials().has(key) or not _party_ready():
		return false
	_wire()
	State.have(S, "road", {circles = [], version = 2.0})
	Link.leave_jobs.call(S.champs.map(func(c: Dictionary) -> String: return c.name))
	_start(0, floori(Dice.rand() * 0x7fffffff), "", [], null, key)
	return true


## The party sets out: from the gate, or from the open circle of stop i. (A walk that was begun goes on instead.)
static func road_set_out(i := -1) -> bool:
	var S := State.S
	if S.get("road") and S.road.get("run"):
		return road_resume()
	if not road_ready() or (i != -1 and not road_open(i)):
		return false
	_wire()
	State.have(S, "road", {circles = [], version = 2.0})
	Link.leave_jobs.call(S.champs.map(func(c: Dictionary) -> String: return c.name))
	_start(clampi(i, 0, _last()), floori(Dice.rand() * 0x7fffffff), "" if i < 0 else "exit" if i > _last() else "circle")
	return true


## Whoever fell on this walk is buried and mourned, and some of their gear may be found, as after a dungeon. Gives the
## words for it ("" if nobody fell).
static func _fallen() -> String:
	var how := {}
	var dead := []
	for u in F.R.units:
		if u.dead:
			dead.append(u.c)
			how[u.name] = u
	var now := Burial.bury(dead, func(c: Dictionary) -> Dictionary: return Burial.fell_how(F.R, how[c.name]))
	var gear := Burial.gear_found_line(now)
	for c: Dictionary in now:
		Relationships.grief_for(c.name, 1.0)
	if not dead:
		return ""
	if not now:
		return Hurt.hurt_line(Hurt.woke(dead))
	var names := Text.joined(dead.map(func(c: Dictionary) -> String: return c.name))
	return Text.t("field.road.fallen", {names = names, gear = gear}).strip_edges()


## What startBattle brings along (js/raid.js): whose road it is, and how those who come from the last area are.
static func carry_on(cfg: Dictionary, R: F.Battle) -> void:
	R.road = cfg.get("road")
	R.roadTown = cfg.get("roadTown", false)
	for u in R.units:
		var old: F.Body = F.first(cfg.get("carry", []), func(o: F.Body) -> bool: return o.name == u.name)
		if old:
			u.hp = minf(u.max, old.hp)
			u.mp = minf(u.mmax, old.mp)
			u.calm = old.calm
			u.bagCd = old.bagCd
			u.hcd = old.hcd
			u.rcd = old.rcd
			u.wcd = old.wcd
			u.kcd = old.kcd
			u.bcd = old.bcd
			# (Of a Guardian's path, pathfight.gd: what is still to land goes with them.)
			u.debt = old.debt
			u.bells = old.bells
			u.bar = old.bar
			u.barT = old.barT
			u.fort = old.fort
		elif R.road:
			u.calm = Tables.RAID.calm


## From the way out into the next area, or home. False, and nothing happens, where or while that cannot be.
static func road_travel(home := false) -> bool:
	if not road_calm() or State.RUN.closed or not (road_home_near() if home else road_exit_near()):
		return false
	var S := State.S
	var was := F.R
	var i := int(was.road.i)
	var lost := _fallen()
	if home or i == _last():
		Link.town_gain.call(was.haul)
		for it: Dictionary in was.gear:
			Inventory.stash_add(it)
	var carry: Array[F.Body] = was.units.filter(func(u: F.Body) -> bool: return not u.dead)
	State.RUN.busy = false
	if home:
		S.road.erase("run")
		was.over = true
		Link.back_to_work.call()
		State.save()
		if not lost:
			Raid.raid_close()
			return true
		# (Somebody is not with them: the page says who before the town is there.)
		was.result = lost
		Hooks.emit("raid:hud", true)
		return true
	Hooks.emit("raid:close")
	Raid.raid_forget()
	if i == _last():
		S.road.reached = i + 1.0
		Raid.start_town(1, null, {carry = carry, roadTown = true})
		State.save()
	else:
		_start(i + 1, int(was.road.seed), "", carry, was)
	if lost:
		F.R.msg = lost
		F.R.msgT = 8.0
	return true


# ---------- each step ----------
## The end of a step on the road: everybody has fallen, or a circle opens.
static func road_step() -> void:
	var R := F.R
	var i := int(R.road.i)
	RoadSide.side_step()
	if R.units.all(func(u: F.Body) -> bool: return u.dead):
		var lost := _fallen()
		R.over = true
		State.RUN.busy = false
		State.S.road.erase("run")
		R.result = Text.t("field.road.loss") + " " + lost
		Link.back_to_work.call()
		State.save()
		Hooks.emit("raid:hud", true)
		return
	if trial():
		return
	var n := i if road_near(R.map.circle) else i + 1 if i == _last() and road_near(R.map.exit) else -1
	if n >= 0 and road_calm() and not State.S.road.circles.has(float(n)):
		State.S.road.circles.append(float(n))
		R.msg = Text.t("field.road.open", {name = road_name(n)})
		R.msgT = 4.0
		State.save()


## After a step: what lies on the ground is gathered or gone, and now and then the walk is saved.
static func keep(R: F.Battle) -> void:
	if not (R.road or R.roadTown) or R.over:
		return
	if R.loot:
		R.loot = R.loot.filter(func(l: Dictionary) -> bool:
			var age: float = R.t - l.at
			return age < LOOT.stay and (
				age <= LOOT.lie or not R.units.any(func(u: F.Body) -> bool: return not u.dead and F.rdist(u, l) < LOOT.near)
			)
		)
	if R.t - R.savedAt >= EVERY:
		State.save()


## A monster fell: that and what it left are saved at once, so that it cannot fall twice.
static func killed() -> void:
	if F.R.road or F.R.roadTown:
		State.save()


## What a monster of the road leaves: crystals into the party's haul, by today's chance; gives its gear. Each line of its
## own table has three quarters of its usual chance, and so has an ordinary piece.
static func monster_loot(g: F.Body) -> Array:
	var R := F.R
	if g.called:
		return []
	var share: float = trail().gearFactor
	var crystal: bool = Dice.rand() < R.road.chance
	var gear := [Inventory.new_item(R.LS)] if Dice.rand() < 0.08 * share else []
	var own: Array = Combat.kind_of(g).get("loot", []).filter(func(l: Dictionary) -> bool: return Dice.rand() < l.p * share)
	for l: Dictionary in own:
		gear.append(Inventory.new_item(R.LS, Dice.pick(Inventory.G.SETS[l.set].pieces) if l.get("set") else l.b))
	if crystal:
		R.haul += 1
		Hooks.emit("loot", g, 1.0)
	return gear


## A find whose guards have fallen meanwhile opens, though it was tried before.
static func unguarded(c: Dictionary) -> bool:
	return on_road() and c.get("find") and c.guard >= 0 and F.R.map.camps[c.guard].freed


## A champion reaches a find of the road. Its guards must have fallen; it pays once for a whole town.
static func find(c: Dictionary) -> void:
	var R := F.R
	if not c.get("find"):
		c.open = true
		RaidFight.raid_toast(Text.t("raid.chestEmpty"))
		State.save()
		return
	if c.guard >= 0 and not R.map.camps[c.guard].freed:
		c.blocked = true
		RaidFight.raid_toast(Text.t("field.road.guard"))
		return
	c.open = true
	var found: Array = State.have(State.S.road, "found", [])
	if found.has(find_key(c)):
		return
	# (Each is found once in a game: what a chest pays on the first win of a day, however many came before.)
	var n := floorf(Tables.DUNGEON.crystals.first * Tables.DELVE.chestShare)
	found.append(find_key(c))
	Link.town_gain.call(n)
	RaidFight.raid_toast(Text.t("field.road." + c.find, {n = n}))
	Hooks.emit("loot", c, n)
	Hooks.emit("sound", "win")
	State.save()


# ---------- walking by the map ----------
## The leader walks to the circle, or to the way out; east: by the den track, where the road forks. Follows each bend until
## a fight or another order; only the numbers of the bends still ahead go with the order (R.dest.bends). side: by the
## area's side path (roadside.gd).
static func road_walk(to_circle: bool, east := false, side := false) -> void:
	var R := F.R
	if not on_road() or R.over:
		return
	var m := R.map
	if side and not to_circle and m.has("sideRoad"):
		var by := RoadSide.side_walk(m, R.lead)
		if by:
			next_bend(by)
			return
		east = false
	var L := R.lead
	var target: Dictionary = m.circle if to_circle else m.exit
	# On the way back stay on the party's side of the ridge.
	var detour: bool = m.get("fork", false) and (L.x > m.entrance.x if to_circle else east)
	var points: Array = m.road + m.eastRoad if detour else m.road
	var steps := []
	for j in points.size():
		var y: float = points[j].y
		if detour and j < m.road.size() and y <= m.eastRoad[0].y and y >= m.eastRoad[-1].y:
			continue
		if y < maxf(target.y, L.y) - 2 and y > minf(target.y, L.y) + 2:
			steps.append(j)
	steps = Num.steady(steps, func(a: int, b: int) -> bool: return points[a].y > points[b].y)
	if target.y > L.y:
		steps.reverse()
	steps.append(-1 if to_circle else -2)
	next_bend(steps)


static func next_bend(steps: Array) -> void:
	var R := F.R
	var m := R.map
	var i := int(steps.pop_front())
	var p: Dictionary = m.circle if i == -1 else m.exit if i == -2 else m.sideRoad[i - RoadSide.SIDE] if i >= RoadSide.SIDE else (
		m.road[i] if i < m.road.size() else m.eastRoad[i - m.road.size()]
	)
	Delve.delve_tap(p.x, p.y, false, false, true)
	if R.dest and steps:
		R.dest.bends = steps


# ---------- the save ----------
static func _wire() -> void:
	if _wired:
		return
	_wired = true
	Hooks.on("save:prepare", _prepare)
	Hooks.on("loot", func(at: Variant, n: float) -> void:
		if n:
			_lay({x = at.x, y = at.y, n = n})
	)
	# (A little to the side, so that its crystals lie beside it.)
	Hooks.on("gear", func(at: Variant, it: Dictionary) -> void: _lay({x = at.x + 16, y = at.y + 8, gear = it}))


static func _lay(what: Dictionary) -> void:
	var R := F.R
	if not R or not (R.road or R.roadTown):
		return
	what.at = R.t
	R.loot = R.loot.slice(maxi(0, R.loot.size() + 1 - LOOT.most))
	R.loot.append(what)


## The walk goes into every save as it stands, but for the land and what is seen of it: that is made again from the seed.
static func _prepare() -> void:
	var R := F.R
	var s: Variant = State.S.get("road")
	if not s or not R or not (R.road or R.roadTown):
		return
	if R.over:
		s.erase("run")
		return
	var map := R.map
	var fog := R.fog
	R.map = {}
	R.fog = null
	var battle: Variant = TripSave.pack(R)
	R.map = map
	R.fog = fog
	R.savedAt = R.t
	s.run = {
		battle = battle, start = {x = map.start.x, y = map.start.y} if map.has("start") else null,
		freed = map.camps.map(func(k: Dictionary) -> bool: return k.freed),
		open = map.chests.map(func(c: Dictionary) -> bool: return c.open),
		seen = Marshalls.raw_to_base64(fog.seen),
	}


## Earlier trial circles 2 and 3 belonged to strips that are gone; 4 was the town. (As the game opens.)
static func road_upgrade() -> void:
	var s: Variant = State.S.get("road")
	if not s or s.get("version"):
		return
	s.circles = s.circles.filter(func(i: float) -> bool: return i < 2 or i == 4).map(
		func(i: float) -> float: return 2.0 if i == 4 else i
	)
	if s.get("reached") != null and s.reached >= 2:
		s.reached = 2.0 if s.reached >= 4 else 1.0
	s.version = 2.0


## The battle of a saved walk, or null when it is missing or damaged.
static func _whole(run: Dictionary) -> F.Battle:
	if not run.get("battle") is Dictionary or not TripSave._sound(run.battle, {}):
		return null
	var got: Variant = TripSave.unpack(run.battle)
	var r: F.Battle = got if got is F.Battle else null
	if not r:
		return null
	var placed: bool = r.roadTown or (r.road is Dictionary and r.road.get("seed") is float and r.road.get("i") is float)
	var all: Array = r.units + r.gobs
	if (
		placed and r.units and all.all(TripSave._at) and r.units.all(func(u: F.Body) -> bool: return u.c.get("name") is String)
		and run.get("seen") is String and run.get("freed") is Array and run.get("open") is Array
	):
		return r
	r.clear()
	return null


## The walk in the save goes on where it stood, whatever the setting is now. False: there is none, or a battle is on.
static func road_resume() -> bool:
	var S := State.S
	if not S.get("road") or not S.road.get("run") or State.RUN.busy:
		return false
	_wire()
	road_upgrade()
	var run: Dictionary = S.road.run if S.road.run is Dictionary else {}
	var r := _whole(run)
	if not r:
		# (Damaged: the walk is over with nothing for it, and nobody dies of that.)
		S.road.erase("run")
		Link.back_to_work.call()
		State.save()
		return false
	if r.road:
		# Finish an old strip on its own ground, with any fight that is on.
		r.road.i = minf(_last(), r.road.i)
		if r.road.get("chance") == null:
			r.road.chance = _departure()
	# (Earlier trials saved a permanent trap. The snares of a fight stay.)
	r.snares = r.snares.filter(func(s: Dictionary) -> bool: return not s.get("placed"))
	# (An area on trial that is no more: they are home, with nothing lost.)
	if r.road and r.road.get("trial") and not _trials().has(r.road.trial):
		S.road.erase("run")
		Link.back_to_work.call()
		r.clear()
		State.save()
		return false
	var layout := ""
	if r.road:
		layout = r.road.layout if r.road.get("layout") else "test"
	var map := RoadLand.road_land(int(r.road.seed), int(r.road.i), layout) if r.road else RaidMap.level_map(1)
	if run.get("start"):
		map.start = run.start
	for j in mini(map.camps.size(), run.freed.size()):
		map.camps[j].freed = run.freed[j]
	for j in mini(map.chests.size(), run.open.size()):
		map.chests[j].open = run.open[j]
	var standing := []
	# Who is no more fell; who lives, but is not with the party now (in jail), is left out, and never buried.
	var left := []
	for u in r.units:
		var is_it := func(c: Dictionary) -> bool: return c.name == u.name and c.get("id") == u.c.get("id")
		var own: Variant = F.first(S.champs, is_it)
		if not own or Link.is_out.call(u.name):
			u.dead = true  # (and no monster's target any more)
			if State.all_c().any(is_it):
				left.append(u)
		else:
			u.c = own
		if not u.dead:
			standing.append(u.name)
	for u in left:
		r.units.erase(u)
	if not r.units.has(r.lead):
		r.lead = F.first(r.units, func(u: F.Body) -> bool: return not u.dead)
	if not standing:
		S.road.erase("run")
		Link.back_to_work.call()
		r.clear()
		State.save()
		return false
	r.ground(map)
	var fog := F.Fog.new()
	fog.cols = ceili(r.w / DelveWalk.DCELL)
	fog.rows = ceili(r.h / DelveWalk.DCELL)
	fog.seen = Marshalls.base64_to_raw(run.seen)
	fog.seen.resize(fog.cols * fog.rows)
	fog.vis.resize(fog.seen.size())
	r.fog = fog
	Link.leave_jobs.call(standing)
	Raid.show_battle(r)
	return true
