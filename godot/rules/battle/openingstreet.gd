## The fight in the street that opens a new town (js/openingstreet.js): a small map between Stonebridge's houses, guards who
## hold it, and five weak goblins who come one or two at a time, each wave teaching one thing (R.street: walk, strike,
## skill, dash, done). It is a battle like any other (mode 'street'), but nobody is paid for it and nothing is found. The
## main character can fall here, as anywhere. Amounts: STREET in js/openingdata.js.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Burial := preload("res://rules/battle/burial.gd")
const Combat := preload("res://rules/battle/combat.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const Link := preload("res://rules/battle/townlink.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const DCELL := DelveWalk.DCELL
static var STREET: Dictionary = Tables.of("openingdata").STREET


# ---------- the map ----------
static func street_map() -> Dictionary:
	var S := STREET
	var cols := ceili(S.w / DCELL)
	var rows := ceili(S.h / DCELL)
	var grid := PackedByteArray()
	grid.resize(cols * rows)
	var dcell := PackedInt32Array()
	dcell.resize(cols * rows)
	dcell.fill(-1)
	var floors := [
		{x = S.road.x, y = S.road.y, w = S.road.w, h = S.square.y - S.road.y},
		{x = S.square.x, y = S.square.y, w = S.square.w, h = S.h - 30 - S.square.y}
	]
	for a: Dictionary in S.alleys:
		floors.append({x = 30.0, y = a.y, w = S.w - 60, h = a.h})
	for f: Dictionary in floors:
		var y: float = f.y
		while y < f.y + f.h:
			var x: float = f.x
			while x < f.x + f.w:
				grid[floori(y / DCELL) * cols + floori(x / DCELL)] = 1
				x += DCELL
			y += DCELL
	return {
		w = S.w, h = S.h, theme = "street", lit = true, floors = floors, grid = grid, cols = cols, rows = rows,
		start = S.start.duplicate(), dcell = dcell,
		camps = [{name = "", x = 390.0, y = 450.0, n = 1.0, i = 0.0, freed = false, cheer = 0.0}],
		road = [], doors = [], chests = [], houses = [], fires = [], rubble = [], patches = [], pillars = [],
	}


## One of the goblins, against the main character you.
static func _goblin(at: Dictionary, wave: int, you: F.Body) -> F.Body:
	var foe: Dictionary = STREET.foe
	var g := F.Body.new()
	g.k = "goblin"
	g.x = at.x
	g.y = at.y
	g.hx = at.x
	g.hy = at.y
	g.pack = wave
	g.more.wave = wave
	g.captain = at.get("captain", false)
	g.agi = Combat.agi_of("goblin", "Goblins")
	g.hp = Num.jsround(you.atk * foe.blows)
	g.max = g.hp
	g.atk = _bite_of(you)
	g.spd = foe.spd
	g.mcd = foe.cd
	g.spawnAt = INF if wave else 0.0  # (nobody comes before their wave: street_step)
	g.cd = 0.5 + Dice.rand()
	g.wob = Dice.rand() * 6
	return g


## (Armour takes its part off every blow.)
static func _bite_of(you: F.Body) -> float:
	return you.max * STREET.foe.bite + you.def


## A guard is no champion: nobody the town knows by name, and nobody to bury. In the fight they stand among the summoned
## helpers (R.clones), who are nobody's to command either.
static func _guard(at: Dictionary, i: int, you: F.Body) -> F.Body:
	var G: Dictionary = STREET.guard
	var k := F.Body.new()
	k.clone = true
	k.watch = true
	k.life = INF
	k.name = "Guard"
	k.beh = "tank"
	k.x = at.x
	k.y = at.y
	k.home = {x = at.x, y = at.y}
	k.hp = Num.jsround(_bite_of(you) * G.stands)
	k.max = k.hp
	k.atk = G.atk
	k.spd = G.spd
	k.cd = Dice.rand()
	k.face = -PI / 2
	k.state = "idle"
	k.c = guard_look(i)
	return k


## What a guard looks like: a shape like a champion's, for the figures.
static func guard_look(i: int) -> Dictionary:
	return {
		name = "Guard %d" % i, role = "tank", star = 1.0, tier = 0.0, col = "#5b7fb8",
		look = {
			frame = 2.0 if i % 3 == 1 else 1.0, cut = float(i % 5), hair = float((i * 3) % 7), skin = float(i % 4)
		},
		eq = {main = {k = "weapon1h", b = "spear" if i % 2 else "sword", p = 1.0}, off = null}, inv = [],
	}


# ---------- start ----------
## The main character runs into the street.
static func start_street() -> void:
	var S := State.S
	var c: Variant = F.first(S.champs, func(x: Dictionary) -> bool: return true if x.get("hero") else false)
	if not S.get("opening") or S.opening.step != "street" or not c or F.R:
		return
	Link.opening_gift.call()
	var M := Combat.mon(1)
	Raid.start_battle({
		mode = "street", L = 0.0, map = street_map(), team = [c],
		mon = {name = "Goblins", hp = M.hp, atk = M.atk, def = 0.0, spd = STREET.foe.spd, cd = STREET.foe.cd},
		boss = {hp = 1.0, atk = 1.0},
	})
	var R := F.R
	if not R:
		return
	var you := R.units[0]
	R.gobs.clear()
	for w in STREET.waves.size():
		for at: Dictionary in STREET.waves[w]:
			R.gobs.append(_goblin(at, w, you))
	for i in STREET.guards.size():
		R.clones.append(_guard(STREET.guards[i], i, you))
	R.msgT = 0.0
	R.street = {k = "walk", wave = 0, next = 0.0, circles = 0, dodged = false, circleAt = 0.0, circle = null}
	# Beyond the barricade: two guards and two goblins, only seen.
	R.beyond = []
	for i in STREET.beyond.size():
		var p: Dictionary = STREET.beyond[i]
		var a := _guard({x = p.x - 13, y = p.y}, i + 2, you)
		var b := _goblin({x = p.x + 13, y = p.y}, 0, you)
		b.aggro = true
		a.tgt = b
		b.tgt = a
		a.cd = 0.3 + i * 0.5
		b.cd = 0.9 + i * 0.5
		R.beyond.append_array([a, b])
	_meets(R.gobs[0], R.clones[0])
	Hooks.emit("raid:hud", true)


## Goblin g has found someone to fight.
static func _meets(g: F.Body, who: F.Body) -> void:
	g.aggro = true
	g.threat[who] = 6.0


# ---------- each step ----------
## Guard k fights whatever comes near their post (called by raid_step).
static func guard_step(k: F.Body, dt: float) -> void:
	var G: Dictionary = STREET.guard
	var foes := F.R.gobs.filter(
		func(g: F.Body) -> bool:
			return (
				not g.dead and g.aggro and F.rdist(g, k.home) < G.leash
				and (g.tgt == k or DelveWalk.d_clear(k, g))
			)
	)
	var g: F.Body = F.least(foes, func(o: F.Body) -> float: return F.rdist(o, k))
	var to: Variant = g if g else k.home
	k.state = "fight" if g else "idle"
	if F.rdist(k, to) > (26 if g else 4):
		RaidMove.raid_move_to(k, to.x, to.y, k.spd, dt)
		return
	if not g or k.cd > 0:
		return
	k.cd = G.cd
	Hooks.emit("fx", "lunge", k, g)
	F.R.fx.append({k = "slash", x = g.x, y = g.y, a = Num.at2(g.y - k.y, g.x - k.x), t = 0.2})
	# The last blow is the player's.
	var d := minf(k.atk, g.hp - g.max * 0.35)
	if d >= 1:
		RaidHits.raid_hurt_gob(g, d, k, "")


## Once in every step, after everyone has moved.
static func street_step(dt: float) -> void:
	var R := F.R
	var L: Dictionary = R.street
	var you := R.units[0]
	var left := R.gobs.filter(func(g: F.Body) -> bool: return g.more.wave == L.wave and not g.dead)
	for o: F.Body in R.beyond:
		o.cd -= dt
		if o.cd > 0:
			continue
		o.cd = 1.1 + 0.7 * (fmod(o.x * 7 + R.t * 13, 10) / 10)
		Hooks.emit("fx", "lunge", o, o.tgt)
	if you.dead:
		street_finish(false)
		return
	if L.k == "walk" and left.any(func(g: F.Body) -> bool: return F.rdist(g, you) < STREET.near):
		L.k = "strike"
	_circles(L, F.first(left, func(g: F.Body) -> bool: return g.captain), you)
	if left:
		return
	# The wave is down: a breath, then the next one.
	var last: bool = L.wave == STREET.waves.size() - 1
	if not L.next:
		L.next = R.t + (STREET.end if last else STREET.pause)
	if last:
		L.k = "done"
	if R.t < L.next:
		return
	L.next = 0.0
	if L.k == "done":
		street_finish(true)
		return
	L.wave += 1
	if L.k == "skill":
		RaidCasts.taught("raid.teach.lead")
	L.k = "skill" if L.wave == 1 else "dash"
	var guard: Variant = F.first(R.clones, func(k: F.Body) -> bool: return k.watch and not k.dead)
	var first := true
	for g in R.gobs:
		if g.more.wave == L.wave:
			g.spawnAt = R.t
			# The first of them comes for the player, the next for a guard who still stands.
			_meets(g, you if first or not guard else guard)
			first = false


## A captain's red circle comes again until the player has stepped out of one.
static func _circles(L: Dictionary, cap: Variant, you: F.Body) -> void:
	if not cap:
		return
	if cap.windup and not is_same(cap.windup, L.circle):
		L.circle = cap.windup
		L.circles += 1
	elif not cap.windup and L.circle:
		if F.rdist(you, L.circle) >= L.circle.radius:
			L.dodged = true
		L.circle = null
		L.circleAt = F.R.t + STREET.again
	if cap.warned and not cap.windup and not L.dodged and L.circles < STREET.circles and F.R.t > L.circleAt:
		cap.warned = false


## The street is held, or the main character has fallen. No loot, no levels, no pay.
static func street_finish(win: bool) -> void:
	var R := F.R
	if not R or R.over:
		return
	R.over = true
	State.RUN.busy = false
	R.won = win
	R.msgT = 0.0
	var fell := []
	for u in R.units:
		if u.dead:
			fell.append(u.c)
	for c: Dictionary in Burial.bury(fell, Burial.fell_how(R)):
		Burial.gear_home(c)
		Rel.grief_for(c.name, 1)
	if win:
		Link.opening_held.call()
	State.save()
	Hooks.emit("sound", "win" if win else "lose")
	Hooks.emit("raid:hud", true)
