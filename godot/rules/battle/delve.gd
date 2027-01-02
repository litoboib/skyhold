## Exploring a level at your own pace (js/delve.js). The party goes only where you send it: the stick walks the leader
## with the others after them. Champions hold their ground and strike only what comes within reach, unless they are set to
## engage or have orders of their own. The halls are dark: what the party sees now and has seen is R.fog. Doors open when
## a champion walks up to them; monsters cannot open them.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const FightStand := preload("res://rules/battle/fightstand.gd")
const FindLast := preload("res://rules/battle/findlast.gd")
const Follow := preload("res://rules/battle/follow.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const RaidResults := preload("res://rules/battle/raidresults.gd")
const Road := preload("res://rules/battle/road.gd")
const Mist := preload("res://rules/battle/mist.gd")
const Tactics := preload("res://rules/battle/tactics.gd")
const TripMind := preload("res://rules/battle/tripmind.gd")
const DCELL := DelveWalk.DCELL
const HUNT := 10.0  ## a step more than a shooter's range: the one it shoots at moves too


# ---------- setting out ----------
static func delve_init() -> void:
	var R := F.R
	if R.mist:
		_wild_land()
	R.ex = R.mode != "defense"
	# Dungeons play at normal speed (no 2x or 4x); only pausing is allowed.
	if R.ex:
		R.speed = minf(R.speed, 1)
	# The balance sweeps play by themselves: the old march from room to room, every door open. Never a trip: that party has
	# a mind of its own, which the march would not listen to.
	R.auto = State.flags.has("skyAuto") and not R.mist
	if not R.ex:
		return
	var fog := F.Fog.new()
	fog.cols = ceili(R.w / DCELL)
	fog.rows = ceili(R.h / DCELL)
	fog.seen.resize(fog.cols * fog.rows)
	fog.vis.resize(fog.cols * fog.rows)
	R.fog = fog
	_form_party(R.units)
	var start: Dictionary = R.map.get("start", {x = R.w / 2, y = R.h - 60})
	for u in R.units:
		u.x = start.x + u.slot.side
		u.y = start.y + u.slot.depth - 28
	R.lead = delve_lead_pick()
	R.dest = null
	R.dir = {x = 0.0, y = -1.0}
	R.chests = []
	R.haul = 0.0  # crystals in the chests opened so far
	for u in R.units:
		u.stance = "engage" if R.auto else "hold"
	if R.auto:
		for d: Dictionary in R.map.get("doors", []):
			d.open = true
		R.count_shut()
	delve_see()
	if not R.auto:
		RaidFight.raid_toast(Text.t("raid.exploreHint"))
		R.msgT = 6.0


## In the Mist the route alone is used again: trees stand where the houses were, off the gathering sites and the trail.
static func _wild_land() -> void:
	var map := F.R.map
	var dice := Dice.Seeded.new(713)
	map.houses = []
	map.rubble = []
	map.fires = []
	var trees := []
	for i in 235 if map.get("divide") else 125:
		var x: float = dice.roll() * map.w
		var y: float = dice.roll() * map.h
		var east: bool = map.get("divide") and x >= map.divide
		var road: Array = map.eastRoad if east else map.road
		var j := road.find_custom(func(p: Dictionary) -> bool: return p.y < y)
		var a: Dictionary = road[j - 1] if j > 0 else road[-1]
		var b: Dictionary = road[j] if j > 0 else a
		var along: float = b.y - a.y
		var trail: float = a.x + ((b.x - a.x) * (y - a.y)) / (along if along else 1.0)
		var on := {x = x, y = y}
		if (
			(map.get("divide") and absf(y - 1290) < 65) or absf(x - trail) < 135
			or map.chests.any(func(c: Dictionary) -> bool: return F.rdist(on, c) < 100)
		):
			continue
		trees.append({x = x, y = y, s = 0.7 + dice.roll() * 0.55})
	map.trees = Num.steady(trees, func(p: Dictionary, q: Dictionary) -> bool: return p.y < q.y)


## The champion you walk as in town leads the party, if they came along; else the tank.
static func delve_lead_pick() -> F.Body:
	var alive := RaidFight.raid_alive()
	var got: Variant = F.first(alive, func(u: F.Body) -> bool: return u.name == State.S.get("walker"))
	if not got:
		got = F.first(alive, func(u: F.Body) -> bool: return u.beh == "tank")
	return got if got else alive[0] if alive else F.R.units[0]


## The same of champions who are not in a battle yet.
static func leader_of(list: Array) -> Variant:
	var got: Variant = F.first(list, func(c: Dictionary) -> bool: return c.name == State.S.get("walker"))
	if not got:
		got = F.first(list, func(c: Dictionary) -> bool: return c.role == "tank")
	return got if got else list[0] if list else null


## Who leads on when whoever led has fallen: the one of them with the least health left, by the length of their bar
## (the owner, 27 December 2026); of two alike, the first in the party.
static func _leads_on() -> F.Body:
	var next: F.Body = null
	for u in RaidFight.raid_alive():
		if next == null or u.hp / u.max < next.hp / next.max:
			next = u
	return next if next else delve_lead_pick()


## Someone living always leads.
static func delve_lead() -> void:
	var R := F.R
	if R.lead and not R.lead.dead:
		return
	var fell := R.lead
	R.lead = _leads_on() if fell else delve_lead_pick()
	R.lead.home = null
	if R.auto:
		return
	# (One message for both: the second would hide that somebody died.)
	var now := Text.t("raid.leadsNow", {name = R.lead.name})
	R.fellMsg = Text.t("raid.fell", {name = fell.name}) + " " + now if fell else now
	RaidFight.raid_toast(R.fellMsg)


# ---------- each step ----------
static func delve_step(dt: float) -> void:
	var R := F.R
	var alive := RaidFight.raid_alive()
	if not alive:
		return
	if alive.size() != R.formed:
		_form_party(alive)
	delve_lead()
	# Doors open as a champion walks up; the noise carries no further than the room behind.
	for d: Dictionary in R.map.get("doors", []):
		if d.open or not alive.any(func(u: F.Body) -> bool: return F.rdist(u, d) < Tables.DELVE.door):
			continue
		d.open = true
		R.count_shut()
		Hooks.emit("sound", "tap")
		R.fx.append({k = "puff", x = d.x, y = d.y, t = 0.5})
	for c: Dictionary in R.map.get("chests", []):
		if not c.open:
			if not alive.any(func(u: F.Body) -> bool: return F.rdist(u, c) < Tables.DELVE.reach):
				c.blocked = false
			elif not c.get("blocked") or Road.unguarded(c):
				_chest(c)
	# Monsters waking stop the march, so you choose what happens next.
	var fight := R.awake()
	if fight and not R.fightWas and R.dest and not R.auto and R.mode != "street":
		R.dest = null
		R.lead.home = null
		RaidFight.raid_toast(Text.t("raid.ambush"))
	R.fightWas = fight
	if not R.auto:
		Follow.trail_step(dt)
	R.fog.t -= dt
	if R.fog.t <= 0:
		R.fog.t = 0.2
		delve_see()


## What the last look around went by: the battle's fog, how far they see, how many doors stood open, how much of the
## ground is free of walls and where each champion stood. While all of it is the same, so is what they see.
static var _looked := {fog = null, by = PackedFloat64Array()}


static func _same_sight(fog: F.Fog, rad: float, alive: Array) -> bool:
	var R := F.R
	var open := 0
	for d: Dictionary in R.map.get("doors", []):
		if d.open:
			open += 1
	var by := PackedFloat64Array([rad, open, R.grid.count(1) if R.walled else 0])
	for u: F.Body in alive:
		by.append(u.x)
		by.append(u.y)
	var same: bool = _looked.fog == fog and _looked.by == by
	_looked.fog = fog
	_looked.by = by
	return same


## Mark what the party can see now, and remember it.
static func delve_see() -> void:
	var R := F.R
	var fog := R.fog
	if R.map.get("lit"):  # (the opening's street)
		fog.vis.fill(1)
		fog.seen.fill(1)
		return
	var rad: float = Tables.DELVE.sight * (1.0 if R.halls else 1.3) * FindLast.sight_mul(R)
	var n := ceili(rad / DCELL)
	var alive := RaidFight.raid_alive()
	if _same_sight(fog, rad, alive):
		return
	var cols := fog.cols
	var rows := fog.rows
	fog.vis.fill(0)
	# (Written out, with no list made for every cell: this is a large part of what a step costs.)
	var vis := fog.vis
	var seen := fog.seen
	var walled := R.walled
	var shut := R.shut
	var stop := R.stop
	var wide := cols + 1
	for u: F.Body in alive:
		var ux := u.x
		var uy := u.y
		var c0 := floori(ux / DCELL)
		var r0 := floori(uy / DCELL)
		var on := walled and R.cell == DCELL and c0 >= 0 and r0 >= 0 and c0 < cols and r0 < rows
		# The largest square round them without a wall: no look along a line needs to begin before its edge.
		var free := 0.0
		if on:
			for k in range(1, n + 1):
				if c0 < k or r0 < k or c0 + k >= cols or r0 + k >= rows:
					break
				var up := (r0 - k) * wide
				var down := (r0 + k + 1) * wide
				if shut[down + c0 + k + 1] - shut[down + c0 - k] - shut[up + c0 + k + 1] + shut[up + c0 - k] != 0:
					break
				free = minf(
					minf(ux - (c0 - k) * DCELL, (c0 + k + 1) * DCELL - ux), minf(uy - (r0 - k) * DCELL, (r0 + k + 1) * DCELL - uy)
				) - 0.001
		for r in range(maxi(0, r0 - n), mini(rows - 1, r0 + n) + 1):
			var y := (r + 0.5) * DCELL
			var dy := uy - y
			var yy := dy * dy
			var top := mini(r, r0) * wide
			var low := (maxi(r, r0) + 1) * wide
			for c in range(maxi(0, c0 - n), mini(cols - 1, c0 + n) + 1):
				var i := r * cols + c
				if vis[i]:
					continue
				var x := (c + 0.5) * DCELL
				var dx := ux - x
				var d := sqrt(dx * dx + yy)
				if d > rad:
					continue
				# The first layer of wall counts as seen, so rooms show their edges.
				if walled:
					var left := c if c < c0 else c0
					var right := c0 + 1 if c < c0 else c + 1
					# (No wall between them at all, as delvewalk.gd counts them: nothing to look along.)
					if not on:
						if not DelveWalk.clear_line(ux, uy, x, y, 20):
							continue
					elif shut[low + right] - shut[low + left] - shut[top + right] + shut[top + left] != 0:
						# (As clear_line() goes along it, written out: this is a large part of what a step costs.)
						var lx := x - ux
						var ly := y - uy
						var last := floori((d - 20) / 12.0)
						var clear := true
						for s in range(maxi(1, floori(free * d / (12.0 * maxf(absf(lx), absf(ly))))), last + 1):
							var t := (s * 12.0) / d
							if stop[floori((uy + ly * t) / DCELL) * cols + floori((ux + lx * t) / DCELL)]:
								clear = false
								break
						if not clear:
							continue
				vis[i] = 1
				seen[i] = 1
	fog.vis = vis
	fog.seen = seen


static func _at(bytes: PackedByteArray, o: Variant) -> bool:
	var fog := F.R.fog
	var c := floori(o.x / DCELL)
	var r := floori(o.y / DCELL)
	return c >= 0 and r >= 0 and c < fog.cols and r < fog.rows and bytes[r * fog.cols + c] != 0


static func delve_vis(o: Variant) -> bool:
	return _at(F.R.fog.vis, o)


static func delve_seen(o: Variant) -> bool:
	return _at(F.R.fog.seen, o)


## Whether monster g is drawn: only where the party can see right now, and not before it has come (the next wave of a
## dungeon break). What is not drawn cannot be aimed at or hit.
static func delve_shown(g: F.Body) -> bool:
	var R := F.R
	return not R.t < g.spawnAt and (not R.ex or R.auto or delve_vis(g))


static func _chest(c: Dictionary) -> void:
	var R := F.R
	if R.road:
		Road.find(c)
		return
	c.open = true
	if R.mist:
		_site(c)
		return
	# The crystals are the town's once the battle is won (raidresults.gd).
	var n := floorf(RaidResults.win_pays(R.LS) * Tables.DELVE.chestShare)
	var found := ["◆" + Num.shown(n)] if n else []
	R.haul += n
	Hooks.emit("loot", c, n)
	if Dice.rand() < Tables.DELVE.chestItem:
		var it: Variant = Inventory.new_consumable()
		if it != null:
			Inventory.stash_add(it)
			found.append(Tables.CONSUMABLE[it.k].e + " " + Tables.CONSUMABLE[it.k].n)
	var got := Text.joined(found, " + ")
	if not got:
		got = Text.t("raid.chestEmpty")
	R.chests.append(got)
	RaidFight.raid_toast(Text.t("raid.chest", {got = got}))
	Hooks.emit("sound", "win")
	R.fx.append({k = "ring", x = c.x, y = c.y, r = 24, t = 0.7, col = "#ffd34d"})
	State.save()


## A gathering site in the Mist.
static func _site(c: Dictionary) -> void:
	var R := F.R
	var said := Mist.gather_mist(R, c)
	# (A full pack is told of once at each site: a party that walks round it hears no more of it.)
	if said != Text.t("field.full"):
		c.fullTold = false
	elif c.get("fullTold"):
		return
	else:
		c.fullTold = true
	RaidFight.raid_toast(said)
	if c.open:
		R.fx.append({k = "ring", x = c.x, y = c.y, r = 28, t = 0.7, col = "#b4ffd6"})
		Hooks.emit("sound", "win")


static func delve_loot_line(win: bool) -> String:
	var R := F.R
	if not R.ex or not R.chests:
		return ""
	return Text.t("raid.chests" if win else "raid.chestsLost", {list = Text.joined(R.chests, "; ")})


# ---------- the party ----------
## Reassign only when the roster shrinks. No teleporting when someone falls.
static func _form_party(alive: Array) -> void:
	var slots := Tactics.formation_slots(
		alive.map(func(u: F.Body) -> Dictionary: return u.c), F.R.plan.formation
	)
	for i in alive.size():
		alive[i].slot = slots[i]
	F.R.formed = alive.size()


## The place of u round the current leader, even when a healer is leading.
static func delve_slot(u: F.Body, alive: Array) -> Dictionary:
	var R := F.R
	var L := R.lead
	var d := R.dir
	var f: float = L.slot.depth - u.slot.depth
	var s: float = u.slot.side - L.slot.side
	# Anchored where the leader stopped, so the formation stays put while the leader fights. (Or where they fought before a
	# Blink took them off alone.)
	var o: Variant = L.post
	if not o:
		o = L.home if not R.dest and L.home else L
	# In a narrow passage fall into single file behind the leader.
	var index := alive.find(u)
	var place := index + 1 if index < alive.find(L) else index
	for way: Array in [[f, s], [-34.0 * place, 0.0], [f, 0.0]]:
		var p := {x = o.x + d.x * way[0] - d.y * way[1], y = o.y + d.y * way[0] + d.x * way[1]}
		if DelveWalk.d_walk(p.x, p.y, true) and DelveWalk.d_clear(o, p):
			return p
	return {x = o.x, y = o.y}


## The shooter that follower u, who fights hand to hand, goes after off their leash, or null: once only archers and
## casters are left in the fight, one that shoots at the party from where nobody who holds their ground can reach it.
## They keep at it until it is dead, as it backs away from them. When the leader walks off, everyone goes along, and
## what was left behind out of the leader's sight is let be: the player may mean to slip past.
static func _hunting(u: F.Body, aggro: Array) -> F.Body:
	var R := F.R
	if (R.dest and not _besides(R.dest)) or u == R.lead or u.beh == "ranged" or u.beh == "healer":
		return null
	if aggro.any(func(g: F.Body) -> bool: return not g.rng):
		return null
	if u.hunt and not u.hunt.dead and not _wakes(u.hunt):
		return u.hunt
	return RaidMove.raid_nearest_gob(u, aggro.filter(func(g: F.Body) -> bool:
		return (
			F.rdist(g, R.lead) < Tables.DELVE.sight and g.tgt and not g.tgt.dead
			and F.rdist(g, g.tgt) <= g.rng + HUNT and not _wakes(g)
		)
	))


## (Not where they would wake a sleeping monster: the leader decides whom the party meets next.)
static func _wakes(g: F.Body) -> bool:
	return F.R.gobs.any(func(o: F.Body) -> bool:
		return (
			not o.dead and not o.aggro and F.rdist(o, g) < Tables.RAID.aggroR + Tables.RAID.stand.clear
			and DelveWalk.d_clear(o, g)
		)
	)


## A champion without their own orders. Returns false to let the fighting code take over: engaged champions anywhere,
## holding ones within their leash.
static func delve_unit(u: F.Body, aggro: Array, alive: Array, fighting: bool, dt: float) -> bool:
	var R := F.R
	var L := R.lead
	if fighting:
		u.go = 0.0  # (follow.gd: they set off afresh once it is over)
	else:
		u.post = null
		u.led = false  # (walked about in this fight: fightstand.gd, behind)
	u.hunt = _hunting(u, aggro) if fighting else null
	if fighting and u.stance == "engage" and not (u == L and R.dest):
		return false
	var home: Dictionary
	if u == L:
		if R.dest:
			u.led = fighting
			if RaidMove.raid_move_to(u, R.dest.x, R.dest.y, R.pace, dt):
				R.came = R.dest  # (there, not called off: a held thumb goes on)
				R.dest = null
				if R.came.has("bends"):
					Road.next_bend(R.came.bends)
			u.home = null
			u.state = "lead"
			return true
		if not u.home:
			u.home = {x = u.x, y = u.y}
		home = u.home
	elif not fighting:
		u.state = "march" if Follow.follow(u, alive, dt) else "idle"
		return true
	else:
		home = delve_slot(u, alive)
		# Shooters and healers fight on while the leader is walked about, and leave the party's shape where it would
		# have them in front of the tank.
		var back: Variant = FightStand.behind(u, home, aggro, alive) if u.beh == "ranged" or u.beh == "healer" else null
		if back and F.rdist(u, L) < Tables.RAID.stand.left:
			u.tether = back
			return false
	if u.hunt:
		return false
	u.tether = home  # (their leash's end, in a fight: fightstand.gd)
	var far := F.rdist(u, home)
	# On the move, keep up. Holding, a champion fights with their usual sense (the tank protects, the wounded fall back,
	# archers step away), but never strays past the leash.
	if not fighting or (R.dest and not _besides(R.dest)) or far > Tables.DELVE.leash:
		if far > 8:
			RaidMove.raid_move_to(u, home.x, home.y, u.spd * (1.15 if far > 80 else 1.0), dt)
		u.state = "march" if far > 8 else "hold" if fighting else "idle"
		return true
	return false


## Leader L got away from the fight in one leap, alone, from where they stood: the others fight on round that spot, and a
## walk that was under way is over.
static func leapt(L: F.Body, from: Dictionary) -> void:
	if RaidFight.raid_aggro() and not L.post:
		L.post = L.home if L.home else from
	walk_over()


## The leader's newest skill counts, not the walk they were on. (As if it had got there: a thumb or key still held leads
## on.)
static func walk_over() -> void:
	var R := F.R
	if R.dest:
		R.came = R.dest
	R.dest = null


## Whether the leader's walk to p is only a step to the side in a fight, counted from where the walk began: the others
## then keep fighting, and the formation stays as it stands.
static func _besides(p: Dictionary) -> bool:
	return (
		RaidFight.raid_aggro().size() > 0 and F.R.lead.from != null
		and F.rdist(p, F.R.lead.from) <= Tables.DELVE.aside
	)


## Whether the leader's next step, dx and dy from here, still is one to the side.
static func aside_next(dx: float, dy: float) -> bool:
	var L := F.R.lead
	return RaidFight.raid_aggro().size() > 0 and F.rdist(
		{x = L.x + dx, y = L.y + dy}, L.from if F.R.dest and L.from else L
	) <= Tables.DELVE.aside


## A tap on the ground with no champion selected: the whole party acts. things: only monsters, chests and doors answer
## (a tap on the map); else open ground leads the party there too. use: the nearby button's chest or door, never a monster
## standing by it. steered: the stick and the arrow keys, which only ever walk. (A monster a step ahead took it for an
## order to attack that one, and whoever led a tank stood still until the thumb lifted.)
static func delve_tap(x: float, y: float, things := false, use := false, steered := false) -> void:
	var R := F.R
	var p := {x = x, y = y}
	var al := RaidFight.raid_alive()
	if not use and not steered:
		var g := RaidMove.raid_nearest_gob(
			p,
			R.gobs.filter(func(o: F.Body) -> bool: return not o.dead and R.t >= o.spawnAt and delve_shown(o)), 26
		)
		if g:
			# Everyone turns on one monster: fighters close in, the rest fire from range.
			for u in al:
				u.order = {k = "attack", g = g}
				u.tag = Text.t("raid.tag.focus")
				u.tagT = 1.0
			R.fx.append({k = "ring", x = g.x, y = g.y, r = 18, t = 0.5, col = "#ff6e5a"})
			RaidFight.raid_toast(Text.t("raid.focusAll"))
			return
	var near := func(list: String, r: float) -> Variant:
		return F.first(
			R.map.get(list, []),
			func(c: Dictionary) -> bool: return not c.open and F.rdist(c, p) < r and delve_seen(c)
		)
	var thing: Variant = near.call("chests", 30.0)
	if not thing:
		thing = near.call("doors", 36.0)
	if not thing:
		if things or use:
			return
		thing = p
	var to: Variant = DelveWalk.d_snap(thing.x, thing.y, true)
	var L := R.lead
	if not to or (R.walled and not DelveWalk.d_path(L, to.x, to.y)):
		RaidFight.raid_toast(Text.t("raid.noWay"))
		return
	# In the Mist the party acts by itself until the player steers it.
	if R.mist:
		TripMind.by_itself(R, false)
	if not R.dest:
		L.from = {x = L.x, y = L.y}
	R.dest = to
	L.order = null
	L.cast = null
	R.pace = INF
	for u in al:
		R.pace = minf(R.pace, u.spd)
	R.pace *= 0.95
	if _besides(to):
		return
	L.post = null
	var dx: float = to.x - L.x
	var dy: float = to.y - L.y
	var d := Num.hyp(dx, dy)
	if d > 20:
		R.dir = {x = dx / d, y = dy / d}
	# A new march calls everyone back from their own orders.
	for u in al:
		u.order = null
		u.cast = null


## Nothing left to find: every monster down and every chest open.
static func delve_done() -> bool:
	return (
		F.R.gobs.all(func(g: F.Body) -> bool: return g.dead)
		and F.R.map.get("chests", []).all(func(c: Dictionary) -> bool: return c.open)
	)
