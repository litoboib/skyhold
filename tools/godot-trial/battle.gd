# TRIAL, not part of the game (README.md): one goblin town (dungeon level 1) by the game's rules, written
# again by hand in Godot's language. Each function carries the name it has in js/, and says which file.
# Only what a 1 star tank, healer and Assassin meet there when nobody steers is here; README.md lists the rest.
extends RefCounted

const CELL := 30.0
const APART := 18.0
const BOSS_APART := 26.0
const PUSH := 0.05
const DIRS8 := [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
# The table TRICK of js/goblintricks.js (npm run export-data does not carry it: it stands in a rules file).
const LATE := [0.4, 0.65]
const SHIELD := {stops = 0.7, arc = 2.6, turn = 1.4, give = 4.0}
const SNARE := {from = 120.0, lay = 0.7, arm = 0.4, r = 24.0, hold = 2.0, lurk = 2.5, lasts = 12.0, every = 10.0, most = 4}
const AIM := {time = 1.2, first = 1.2, every = 6.0, far = 270.0, wide = 12.0, blow = 3.0, most = 2}
const REGEN_EVERY := 5.0  # GEAR_REGEN (js/gear.js)


## The game's dice (seededRng, js/core.js): whole numbers of 32 bits, so every step is cut to 32 bits.
class Dice:
	var a := 0

	func _init(from: int) -> void:
		a = from & 0xffffffff

	func roll() -> float:
		a = (a + 0x6d2b79f5) & 0xffffffff
		var t := ((a ^ (a >> 15)) * (1 | a)) & 0xffffffff
		t = ((t + (((t ^ (t >> 7)) * (61 | t)) & 0xffffffff)) & 0xffffffff) ^ t
		return float((t ^ (t >> 14)) & 0xffffffff) / 4294967296.0


class Spot:
	var x := 0.0
	var y := 0.0

	func _init(px := 0.0, py := 0.0) -> void:
		x = px
		y = py


## A red circle, or one of the circles a red line is made of.
class Zone:
	extends Spot
	var radius := 0.0
	var end := 0.0
	var seen: RefCounted  # what a champion notices: the circle itself, or the whole line
	var target: Body


class Snare:
	extends Spot
	var arm := 0.0
	var end := 0.0
	var see := 0.0


class AimLine:
	extends Spot
	var a := 0.0
	var far := 0.0
	var end := 0.0
	var zones: Array[Zone] = []


## A champion, an Assassin's shadow or a monster. (JavaScript gives each only the fields it needs.)
class Body:
	extends Spot
	var hp := 0.0
	var top := 0.0  # max
	var atk := 0.0
	var def := 0.0
	var spd := 0.0
	var cd := 0.0
	var dead := false
	var face := 0.0
	var pts: Array[Spot] = []  # the way they walk (o.pth)
	var pth := false
	var pth_x := 0.0
	var pth_y := 0.0
	var pth_t := 0.0
	# champions
	var hero := false
	var clone := false
	var id := -1
	var name := ""
	var beh := ""
	var cls := ""
	var mp := 0.0
	var mmax := 0.0
	var mp_was := NAN
	var calm := 0.0
	var scd := 0.0
	var hcd := {}
	var skills: Array = []
	var react := 0.0
	var regen := 0.0
	var regen_in := REGEN_EVERY
	var rel: Array = []
	var side := 0.0
	var depth := 0.0
	var retreat := false
	var hid := 0.0
	var ambush := 0.0
	var wall := 0.0
	var wcd := 0.0
	var kcd := 0.0
	var rcd := 0.0
	var hgcd := 0.0
	var hots: Array[Dictionary] = []
	var ails: Array[Dictionary] = []
	var wind := {}
	var leech := {}
	var cast := {}
	var held := 0.0
	var fights: Body
	var fought_at := -9.0
	var notice := 0.0
	var pressed := false
	var round_way := false
	var moving := false
	var way := NAN
	var flank: Body
	var flank_from := 0.0
	var out: Zone
	var wary: RefCounted
	var wary_at := 0.0
	var life := 0.0
	# monsters
	var kind := {}
	var trick := ""
	var boss := false
	var captain := false
	var warned := false
	var aggro := false
	var pack := 0
	var wing := 0.0
	var agi := 0.0
	var mcd := 0.0
	var rng := 0.0
	var camp := 0
	var tgt: Body
	var taunt := 0.0
	var threat := {}
	var dots: Array[Dictionary] = []
	var gash: Body
	var windup: Zone
	var fury := 0.0
	var daze := 0.0
	var fuse := -1.0  # when the powder goblin stops running; -1: not lit
	var chant := -1.0  # when its chant ends; -1: not chanting
	var chant_from := 0.0
	var chant_at := -1.0
	var guard := NAN
	var lay := -1.0
	var lay_at := -1.0
	var lurk := -1.0
	var aim: AimLine
	var aim_at := -1.0
	var last_by: Body
	var last_at := 0.0
	var combo_at := 0.0


var dice: Dice
var RAID: Dictionary
var HEAL: Dictionary
var DPS: Dictionary
var TANK: Dictionary
var AIL: Dictionary
var stand: Dictionary

var t := 0.0
var units: Array[Body] = []
var gobs: Array[Body] = []
var clones: Array[Body] = []
var snares: Array[Snare] = []
var camps: Array[Dictionary] = []
var chests: Array[Dictionary] = []
var lead: Body
var walker := ""
var formation := ""
var formed := 0
var reached := -1
var killed := 0
var won := false
var over := false
var end_t := 0.0
var w := 0.0
var h := 0.0
var cols := 0
var rows := 0
var grid := PackedByteArray()
# Numbers of the tables that are asked for most (a look into a Dictionary is slow in GDScript).
var aggro_r := 0.0
var hero_dmg := 0.0


func _init(tables: Dictionary, start: Dictionary) -> void:
	RAID = tables.dungeons.RAID
	HEAL = tables.skills.HEAL_SKILLS
	DPS = tables.skills.DPS_SKILLS
	TANK = tables.skills.TANK_SKILLS
	AIL = tables.monsters.AILMENTS
	stand = RAID.stand
	aggro_r = RAID.aggroR
	hero_dmg = RAID.heroDmg
	dice = Dice.new(int(start.seed))
	w = start.map.w
	h = start.map.h
	cols = int(start.map.cols)
	rows = int(start.map.rows)
	for ch: String in start.map.grid:
		grid.append(int(ch))
	for k: Dictionary in start.map.camps:
		camps.append({x = k.x, y = k.y, freed = false})
	for c: Dictionary in start.map.chests:
		chests.append({x = c.x, y = c.y, open = false})
	walker = start.walker
	formation = start.formation
	for s: Dictionary in start.units:
		var u := Body.new(s.x, s.y)
		u.hero = true
		u.id = units.size()
		u.name = s.name
		u.beh = s.beh
		u.cls = s.cls
		u.hp = s.hp
		u.top = s.max
		u.mp = s.mp
		u.mmax = s.mmax
		u.atk = s.atk
		u.def = s.def
		u.spd = s.spd
		u.cd = s.cd
		u.scd = s.scd
		u.face = s.face
		u.regen = s.regen
		u.react = s.react
		u.skills = s.skills
		u.rel = s.rel
		u.side = s.slot.side
		u.depth = s.slot.depth
		units.append(u)
	lead = units[int(start.lead)]
	formed = units.size()
	for s: Dictionary in start.gobs:
		var g := Body.new(s.x, s.y)
		g.kind = tables.monsters.MONSTER[s.k]
		g.trick = g.kind.get("trick", "")
		g.hp = s.hp
		g.top = s.max
		g.atk = s.atk
		g.def = s.def
		g.spd = s.spd
		g.cd = s.cd
		g.mcd = s.mcd
		g.rng = s.rng
		g.agi = s.agi
		g.camp = int(s.camp)
		g.pack = int(s.pack)
		g.wing = s.wing
		g.boss = s.boss
		g.captain = s.captain
		gobs.append(g)


## Bodies point at each other; Godot frees nothing that still does.
func clear() -> void:
	for o: Body in units + clones + gobs:
		o.threat.clear()
		o.tgt = null
		o.fights = null
		o.flank = null
		o.gash = null
		o.last_by = null
		o.windup = null
		o.out = null
		o.wary = null
		o.aim = null
		o.hots.clear()
		o.ails.clear()
		o.dots.clear()
		o.cast = {}


# ---------- sines ----------
# The last digit of a sine is the engine's own affair, and in a battle such a digit grows until another
# monster falls first. To compare whole battles, `matched` cuts them on both sides (starts.js does the same).
static var matched := false


static func cut(v: float) -> float:
	return floorf(v * 1e10 + 0.5) / 1e10


static func sn(v: float) -> float:
	return cut(sin(v)) if matched else sin(v)


static func cs(v: float) -> float:
	return cut(cos(v)) if matched else cos(v)


static func at2(y: float, x: float) -> float:
	return cut(atan2(y, x)) if matched else atan2(y, x)


# ---------- small things (js/raid.js, js/fightkit.js, js/combat.js) ----------
static func rdist(a: Spot, b: Spot) -> float:
	var dx := a.x - b.x
	var dy := a.y - b.y
	return sqrt(dx * dx + dy * dy)


static func jsround(v: float) -> float:
	return floorf(v + 0.5)  # (Math.round: halves go up. Godot's round() sends them away from 0.)


static func angle(a: Spot, b: Spot) -> float:
	return at2(b.y - a.y, b.x - a.x)


static func turn(a: float, b: float) -> float:
	return at2(sn(b - a), cs(b - a))


static func wider(g: Body) -> float:
	return BOSS_APART - APART if g.boss else 0.0


static func reach_of(g: Body) -> float:
	return g.rng if g.rng > 0 else 22.0 + wider(g)


func on_map(p: Spot, edge := 18.0) -> bool:
	return p.x >= edge and p.x <= w - edge and p.y >= edge and p.y <= h - edge


## Array.sort in Godot may change the order of equal things; JavaScript's never does. For short lists.
static func steady(list: Array, before: Callable) -> Array:
	var got := []
	for one: Variant in list:
		var at := got.size()
		while at > 0 and before.call(one, got[at - 1]):
			at -= 1
		got.insert(at, one)
	return got


func raid_alive() -> Array[Body]:
	var got: Array[Body] = []
	for u in units:
		if not u.dead:
			got.append(u)
	return got


func raid_aggro() -> Array[Body]:
	var got: Array[Body] = []
	for g in gobs:
		if g.aggro and not g.dead:
			got.append(g)
	return got


func nearest(p: Spot, list: Array[Body], most := INF) -> Body:  # raidNearestGob
	var best: Body = null
	for g in list:
		if g.dead:
			continue
		var d := rdist(p, g)
		if d < most:
			most = d
			best = g
	return best


static func unhid(list: Array[Body]) -> Array[Body]:
	var got: Array[Body] = []
	for u in list:
		if not u.hid > 0:
			got.append(u)
	return got


func monster_blow(g: Body, times := 1.0) -> float:
	return g.atk * times * (1.0 + float(RAID.chant.more) if g.fury > 0 else 1.0)


func skill_blow(u: Body, g: Body, power: float) -> void:
	hurt_gob(g, maxf(1.0, u.atk * power * hero_dmg - g.def), u, "crit")


# ---------- walking (js/delvewalk.js, js/raidmove.js) ----------
func d_cell(x: float, y: float) -> int:
	var c := floori(x / CELL)
	var r := floori(y / CELL)
	return -1 if c < 0 or r < 0 or c >= cols or r >= rows else r * cols + c


func d_walk(x: float, y: float) -> bool:
	var i := d_cell(x, y)
	return i >= 0 and grid[i] != 0


func d_clear(a: Spot, b: Spot) -> bool:
	var ax := a.x
	var ay := a.y
	var dx := b.x - ax
	var dy := b.y - ay
	var d := sqrt(dx * dx + dy * dy)
	for i in range(1, floori(d / 12.0) + 1):
		var part := (i * 12) / d
		var c := floori((ax + dx * part) / CELL)
		var r := floori((ay + dy * part) / CELL)
		if c < 0 or r < 0 or c >= cols or r >= rows or grid[r * cols + c] == 0:
			return false
	return true


func d_snap(x: float, y: float) -> Spot:
	x = clampf(x, 20, w - 20)
	y = clampf(y, 20, h - 20)
	var c0 := floori(x / CELL)
	var r0 := floori(y / CELL)
	for rad in 5:
		for dr in range(-rad, rad + 1):
			for dc in range(-rad, rad + 1):
				if maxi(absi(dr), absi(dc)) != rad:
					continue
				var c := c0 + dc
				var r := r0 + dr
				if c >= 0 and r >= 0 and c < cols and r < rows and grid[r * cols + c] != 0:
					return Spot.new((c + 0.5) * CELL, (r + 0.5) * CELL) if rad else Spot.new(x, y)
	return null


## The way there as a list of spots; empty: there is none.
func d_path(o: Spot, tx: float, ty: float) -> Array[Spot]:
	var none: Array[Spot] = []
	var s := d_cell(o.x, o.y)
	var end := d_snap(tx, ty)
	var e := d_cell(end.x, end.y) if end else -1
	if s < 0 or e < 0:
		return none
	var prev := PackedInt32Array()
	prev.resize(grid.size())
	prev.fill(-1)
	var q := PackedInt32Array([s])
	prev[s] = s
	var at := 0
	while at < q.size() and prev[e] < 0:
		var i := q[at]
		at += 1
		var c := i % cols
		@warning_ignore("integer_division")
		var r := i / cols
		for dir: Array in DIRS8:
			var nc: int = c + dir[0]
			var nr: int = r + dir[1]
			var j := nr * cols + nc
			if nc < 0 or nr < 0 or nc >= cols or nr >= rows or prev[j] >= 0 or grid[j] == 0:
				continue
			if dir[0] and dir[1] and (grid[r * cols + nc] == 0 or grid[nr * cols + c] == 0):
				continue
			prev[j] = i
			q.append(j)
	if prev[e] < 0:
		return none
	var pts: Array[Spot] = [end]
	var i := prev[e]
	while i != s:
		@warning_ignore("integer_division")
		pts.append(Spot.new((i % cols + 0.5) * CELL, (i / cols + 0.5) * CELL))
		i = prev[i]
	pts.reverse()
	return pts


func d_step(o: Body, nx: float, ny: float) -> void:
	if d_walk(nx, ny) or not d_walk(o.x, o.y):
		o.x = nx
		o.y = ny
	elif d_walk(nx, o.y):
		o.x = nx
	elif d_walk(o.x, ny):
		o.y = ny


func d_move_to(o: Body, tx: float, ty: float, spd: float, dt: float) -> bool:
	tx = clampf(tx, 20, w - 20)
	ty = clampf(ty, 20, h - 20)
	var goal := Spot.new(tx, ty)
	var straight := d_clear(o, goal)
	if straight:
		o.pth = false
	else:
		if (
			not o.pth
			or sqrt((o.pth_x - tx) ** 2 + (o.pth_y - ty) ** 2) > 30
			or t - o.pth_t > 1.5
			or o.pts.is_empty()
		):
			o.pth = true
			o.pth_x = tx
			o.pth_y = ty
			o.pth_t = t
			o.pts = d_path(o, tx, ty)
		if o.pts.is_empty():
			return false
		while o.pts.size() > 1 and (rdist(o, o.pts[0]) < 6 or d_clear(o, o.pts[1])):
			o.pts.pop_front()
		goal = o.pts[0]
	var dx := goal.x - o.x
	var dy := goal.y - o.y
	var d := sqrt(dx * dx + dy * dy)
	if straight and d < 2:
		return true
	if d < 0.01:
		return false
	var s := minf(d, spd * dt)
	d_step(o, o.x + (dx / d) * s, o.y + (dy / d) * s)
	o.face = at2(dy, dx)
	return false


func move_to(o: Body, tx: float, ty: float, spd: float, dt: float) -> bool:  # raidMoveTo
	if o.held > t:
		return false
	if not o.ails.is_empty():
		spd *= ail_mul(o, "slow")
	if not snares.is_empty() and o.hero and not o.clone:
		var p := way_round_snares(o, tx, ty)
		tx = p.x
		ty = p.y
	return d_move_to(o, tx, ty, spd, dt)


# ---------- hurting and healing (js/raidhits.js, js/raidskills.js, js/selfheal.js, js/aggro.js) ----------
func ail_mul(u: Body, eff: String) -> float:
	var m := 1.0
	for a in u.ails:
		if AIL[a.id].eff == eff:
			m *= 1.0 - float(AIL[a.id].pow)
	return m


func afflict(u: Body, g: Body, id: String) -> void:
	u.ails = u.ails.filter(func(a: Dictionary) -> bool: return a.id != id)
	var A: Dictionary = AIL[id]
	u.ails.append({id = id, amt = g.atk * float(A.pow) if A.eff == "dot" else 0.0, left = A.dur, next = 1.0, from = g})


func hurt_gob(g: Body, d: float, u: Body, kind: String) -> void:
	if g.dead:
		return
	if u:
		u.calm = 0
		if not u.ails.is_empty():
			d *= ail_mul(u, "weak")
	var blow := kind == "" or kind == "crit"
	if u and u.hero and not u.clone and blow:
		var last := g.last_by
		if (
			last
			and last != u
			and not last.dead
			and t - g.last_at < RAID.combo.within
			and t >= g.combo_at
			and (last.rel[u.id] >= RAID.combo.friends or last.beh == "tank" or u.beh == "tank")
		):
			d *= RAID.combo.blow
			g.combo_at = t + RAID.combo.every
		g.last_by = u
		g.last_at = t
	if blow and u and shielded(g, u):
		d *= 1.0 - SHIELD.stops
	if u and not u.leech.is_empty() and kind != "bleed":
		regain(u, minf(d, maxf(0.0, g.hp)) * float(u.leech.pow))
	g.hp -= d
	if not g.aggro:
		wake(g)
	if u:
		g.threat[u] = g.threat.get(u, 0.0) + d * (float(RAID.tankThreat) if u.beh == "tank" else 1.0)
	if g.hp <= 0:
		g.dead = true
		killed += 1
		for o in gobs:
			if not o.dead and o.camp == g.camp:
				return
		camps[g.camp].freed = true


func hurt_unit(u: Body, d: float, ail := false) -> void:
	if u.dead:
		return
	u.calm = 0
	if ail:
		d = maxf(1.0, jsround(d))
	else:
		d = maxf(1.0, jsround(d * (float(RAID.wallTakes) if u.wall > 0 else 1.0) - u.def))
	u.hp -= d
	if u.hp <= 0:
		u.hp = 0
		u.dead = true


func wake(first: Body) -> void:  # raidWake
	var woke: Array[Body] = []
	var alive := raid_alive()
	var rouse := func(g: Body) -> void:
		if g.dead or g.aggro:
			return
		g.aggro = true
		woke.append(g)
		var near := nearest(g, alive)
		if near:
			g.threat[near] = 5.0
	var whole := first.boss or first.pack < 0
	for g in gobs:
		if g.camp == first.camp and (whole or g.pack == first.pack):
			rouse.call(g)
	var i := 0
	while i < woke.size():
		for g in gobs:
			if g.camp == first.camp and rdist(g, woke[i]) < RAID.packCall:
				rouse.call(g)
		i += 1


func strike(u: Body, g: Body) -> void:  # raidStrike
	var assassin := u.cls == "Assassin"
	var crit := open_wound(u, g)
	if not crit:
		crit = dice.roll() < float(RAID.crit.chance) + (float(RAID.crit.assassin) if assassin else 0.0)
	var cm := 1.0
	if crit:
		cm = RAID.crit.deep if assassin else RAID.crit.blow
	var rm := u.ambush if u.ambush else 1.0
	u.ambush = 0
	if u.beh == "healer" and not shot_lands(u, g):
		return
	hurt_gob(g, maxf(1.0, u.atk * cm * rm * hero_dmg - g.def), u, "crit" if crit else "")


func shot_lands(u: Body, g: Body) -> bool:
	if dice.roll() < maxf(RAID.hitMin, float(RAID.acc) - g.agi) / 100.0:
		return true
	u.calm = 0
	if not g.aggro:
		wake(g)
	if not g.threat.has(u):
		g.threat[u] = 1.0
	return false


func open_wound(u: Body, g: Body) -> bool:  # js/classskills.js
	if g.gash != u:
		return false
	g.gash = null
	for d in g.dots:
		if d.id == "bleed" and d.from == u:
			return true
	return false


func heal_unit(u: Body, to: Body, amt: float) -> void:  # raidHealUnit
	if to.dead:
		return
	to.hp = minf(to.top, to.hp + amt)
	for g in raid_aggro():
		g.threat[u] = g.threat.get(u, 0.0) + amt * float(RAID.healThreat)


func regain(u: Body, amt: float) -> void:
	var got := 0.0 if u.dead else minf(u.top - u.hp, amt)
	if got > 0:
		u.hp += got


func self_heal_step(u: Body, dt: float) -> void:
	u.rcd = maxf(0, u.rcd - dt)
	if not u.wind.is_empty():
		u.wind.left -= dt
		u.wind.next -= dt
		if u.wind.next <= 1e-6:
			u.wind.next += 1.0
			regain(u, u.top * float(u.wind.pow))
		if u.wind.left <= 1e-6:
			u.wind = {}
	if not u.leech.is_empty():
		u.leech.left -= dt
		if u.leech.left <= 0:
			u.leech = {}
	u.regen_in -= dt
	if u.regen_in <= 0:
		u.regen_in += REGEN_EVERY
		regain(u, u.regen)


## Worth a long self-heal: a boss near, or enough monster left to fight.
func worth_it(u: Body, aggro: Array[Body]) -> bool:
	var left := 0.0
	for g in aggro:
		if not g.dead and rdist(g, u) < 150:
			if g.boss:
				return true
			left += g.hp
	return left > u.atk * 5


func draw_on(u: Body, amt: float, list: Array[Body]) -> void:
	for g in list:
		if not g.dead:
			g.threat[u] = g.threat.get(u, 0.0) + amt


func in_earshot(u: Body, aggro: Array[Body]) -> Array[Body]:
	var got: Array[Body] = []
	for g in aggro:
		if not g.dead and rdist(g, u) < RAID.tauntR:
			got.append(g)
	return got


func tank_need(u: Body, g: Body) -> float:  # need, js/aggro.js
	var A: Dictionary = RAID.aggro
	var ally := g.tgt
	if g.dead or not ally or ally.dead or ally.clone:
		return INF
	if ally.beh == "tank":
		if ally != u or g.taunt > 0:
			return INF
		var own: float = g.threat.get(u, 0.0)
		var most := 0.0
		for o: Body in g.threat:
			if o != u and not o.dead and not o.hid > 0:
				most = maxf(most, g.threat[o])
		var fill := 0.0 if most <= 0 else (minf(1.0, most / own) if own else 1.0)
		return INF if fill < A.slip else float(A.slipFar) + rdist(u, g) * float(A.run)
	return (
		maxf(0, rdist(g, ally) - (g.rng if g.rng > 0 else 22.0))
		+ rdist(u, g) * float(A.run)
		- (float(A.healer) if ally.beh == "healer" else 0.0)
		- (float(A.hurt) if ally.hp / ally.top < RAID.retreatAt else 0.0)
	)


func tank_foe(u: Body, enemies: Array[Body]) -> Body:
	var best: Body = null
	var score := INF
	for g in enemies:
		var n := tank_need(u, g) - (float(RAID.aggro.keep) if g == u.fights else 0.0)
		if n < score:
			best = g
			score = n
	return best


func priority_target(u: Body, enemies: Array[Body], tank: Body, limit: float, kept: Body) -> Body:
	var best: Body = null
	var score := INF
	var distance := INF
	for g in enemies:
		if g.dead or not g.aggro:
			continue
		var d := rdist(u, g)
		if d > limit or not d_clear(u, g):
			continue
		var value := 2.0 if tank and g.tgt == tank and not tank.dead else 3.0
		if value < score or (value == score and best != kept and (g == kept or d < distance)):
			best = g
			score = value
			distance = d
	return best


# ---------- what champions do by themselves (js/raidskills.js, js/raidcasts.js, js/classpick.js) ----------
func skill(u: Body, aggro: Array[Body]) -> void:  # raidSkill
	if u.beh == "melee":
		dps_skill(u, aggro)
	elif u.beh == "tank":
		tank_skill(u, aggro)


func tank_skill(u: Body, aggro: Array[Body]) -> void:
	if not u.wcd > 0 and u.hp / u.top < RAID.wallAt:  # raidWall
		u.wall = RAID.wallTime
		draw_on(u, RAID.tankDraw.wall, in_earshot(u, raid_aggro()))
		u.wcd = RAID.wallCd
		return
	if u.skills.has("wind"):  # raidWind
		var K: Dictionary = TANK.wind
		if not u.rcd > 0.05 and u.mp >= K.mp and u.hp / u.top < K.at and worth_it(u, aggro):
			u.mp -= K.mp
			u.rcd = K.cd
			u.calm = 0
			u.wind = {left = K.dur, next = 1.0, pow = K.pow}
			draw_on(u, RAID.tankDraw.wind, in_earshot(u, aggro))
			return
	if bash(u):
		return
	var T: Dictionary = RAID.skill.tank  # raidTaunt
	if u.scd > 0 or u.mp < T.mp:
		return
	var near: Array[Body] = []
	var loose := false
	for g in aggro:
		if rdist(g, u) < RAID.tauntR:
			near.append(g)
			loose = loose or g.tgt != u
	if not loose:
		return
	for g in near:
		g.taunt = RAID.tauntTime
		g.tgt = u
		g.threat[u] = g.threat.get(u, 0.0) + 50.0
	u.mp -= T.mp
	u.scd = T.cd


func casting_near(u: Body, list: Array[Body], reach: float) -> Body:
	var got: Array[Body] = []
	for g in list:
		if g.chant >= 0 and t - g.chant_from >= RAID.breakLate:
			got.append(g)
	return nearest(u, got, reach)


func break_cast(g: Body) -> void:
	if g.chant < 0 or g.dead:
		return
	g.chant = -1.0
	g.chant_at = t + RAID.chant.every


func bash(u: Body) -> bool:
	var B: Dictionary = RAID.bash
	if u.kcd > 0.05 or u.mp < B.mp:
		return false
	var near: Array[Body] = []
	for g in gobs:
		if g.chant >= 0 and not g.dead and rdist(g, u) <= float(B.r) + wider(g):
			near.append(g)
	var g := casting_near(u, near, INF)
	if not g:
		return false
	u.mp -= B.mp
	u.kcd = B.cd
	u.calm = 0
	u.face = angle(u, g)
	break_cast(g)
	if not g.boss and not g.dead:  # daze, js/classskills.js
		g.daze = maxf(g.daze, B.daze)
		if g.fuse < 0:
			g.windup = null
	skill_blow(u, g, B.pow)
	draw_on(u, RAID.tankDraw.bash, [g] as Array[Body])
	return true


func dps_skill(u: Body, aggro: Array[Body]) -> void:  # raidDps
	if u.scd > 0:
		return
	for id: String in u.skills:
		var k: Dictionary = DPS[id]
		if u.hcd.get(id, 0.0) > 0 or u.mp < k.mp:
			continue
		match k.type:
			"bleed":
				var g: Body = null
				for o in aggro:
					if rdist(o, u) < RAID.hand and not has_dot(o, id) and o.hp > u.atk * 2 and (not g or o.hp > g.hp):
						g = o
				if not g:
					continue
				strike(u, g)
				g.dots.append({id = id, amt = u.atk * float(k.pow) * hero_dmg, left = k.dur, next = 1.0, from = u})
				g.gash = u
			"vanish":
				var hunters: Array[Body] = []
				for g in aggro:
					if g.tgt == u:
						hunters.append(g)
				if hunters.size() < 2 and u.hp / u.top > 0.5:
					continue
				u.hid = k.dur
				u.ambush = k.pow
				for g in hunters:
					g.threat.erase(u)
					g.tgt = null
			"step":
				var chanter := casting_near(u, aggro, k.reach)
				var g := chanter if chanter else step_foe(u, k, aggro)
				if not g or (g != chanter and rdist(g, u) < 60):
					continue
				var hunted := g.tgt if g.tgt else u
				var dx := g.x - hunted.x
				var dy := g.y - hunted.y
				var dd := sqrt(dx * dx + dy * dy)
				if dd == 0:
					dd = 1.0
				u.x = g.x + (dx / dd) * 18
				u.y = g.y + (dy / dd) * 18
				break_cast(g)
				skill_blow(u, g, k.pow)
			"clone":
				var near: Array[Body] = []
				for g in aggro:
					if rdist(g, u) < k.reach:
						near.append(g)
				if near.size() < 2:
					continue
				var shadow := Body.new(u.x + 16, u.y + 6)
				shadow.hero = true
				shadow.clone = true
				shadow.beh = "melee"
				shadow.hp = u.top * float(k.pow)
				shadow.top = shadow.hp
				shadow.atk = u.atk * float(k.pow)
				shadow.def = u.def
				shadow.life = k.dur
				shadow.face = u.face
				clones.append(shadow)
				for g in near:
					if dice.roll() < 0.5:
						g.threat[shadow] = 30.0
			"leech":
				var close: Array[Body] = []
				for g in aggro:
					if rdist(g, u) < 40 + wider(g):
						close.append(g)
				var g := nearest(u, close)
				if not g or u.hp / u.top >= k.at or not worth_it(u, aggro):
					continue
				u.leech = {left = k.dur, pow = k.pow}
				skill_blow(u, g, k.hit)
			"finish":
				var g: Body = null
				for o in aggro:
					if (
						not o.dead
						and rdist(o, u) < float(RAID.hand) + wider(o)
						and o.hp / o.top < k.below
						and o.hp > u.atk
						and (not g or o.hp > g.hp)
					):
						g = o
				if not g:
					continue
				skill_blow(u, g, k.big if g.hp / g.top < k.below else k.pow)
			_:
				push_error("The trial does not know the skill " + id)
				continue
		u.mp -= k.mp  # skillUsed, js/fightkit.js
		u.hcd[id] = k.cd
		u.scd = 1.0
		return


func has_dot(g: Body, id: String) -> bool:
	for d in g.dots:
		if d.id == id:
			return true
	return false


func step_foe(u: Body, k: Dictionary, foes: Array[Body]) -> Body:
	for o in foes:
		if o.tgt and o.tgt != u and o.tgt.beh != "tank" and rdist(o, u) < k.reach:
			return o
	var best: Body = null
	var far := -1.0
	for o in foes:
		var d := rdist(o, u)
		if d < k.any and d > far:
			best = o
			far = d
	return best


static func needier(a: Body, b: Body) -> bool:  # neediest
	var by := a.hp / a.top - b.hp / b.top
	return by < 0 if by else a.beh == "tank" and b.beh != "tank"


func heal_reach(k: Dictionary) -> float:
	return k.get("range", RAID.healRange)


func in_reach(u: Body, alive: Array[Body], k: Dictionary) -> Array:
	return steady(alive.filter(func(o: Body) -> bool: return not o.dead and rdist(o, u) < heal_reach(k)), needier)


func heal(u: Body, alive: Array[Body], aggro: Array[Body]) -> bool:  # raidHeal
	if u.cd > 0:
		return false
	var base := float(RAID.healBase) + u.atk * float(RAID.healAtk)
	var H: Dictionary = RAID.healAt
	var ready := {}  # the first ready spell of each type
	for id: String in u.skills:
		var s: Dictionary = HEAL[id]
		if u.hcd.get(id, 0.0) <= 0 and u.mp >= s.mp and not ready.has(s.type):
			ready[s.type] = id
	if ready.is_empty():
		return false
	var safe := true
	for g in aggro:
		if rdist(g, u) < float(RAID.kiteAt) * 1.6:
			safe = false
			break
	var li: Body = null
	var lc: Body = null
	if ready.has("instant"):
		li = in_reach(u, alive, HEAL[ready.instant]).pop_front()
	if ready.has("cast"):
		lc = in_reach(u, alive, HEAL[ready.cast]).pop_front()
	var type := ""
	var to: Body = null
	var hurt := 0
	if ready.has("group"):
		for o: Body in in_reach(u, alive, HEAL[ready.group]):
			if o.hp / o.top < H.group:
				hurt += 1
	if hurt >= (3 if units.size() > 3 else 2):
		type = "group"
	elif li and li.hp / li.top < H.urgent:
		type = "instant"
		to = li
	elif lc and lc.hp / lc.top < H.cast and safe:
		type = "cast"
		to = lc
	elif ready.has("hot"):
		var list := in_reach(u, alive, HEAL[ready.hot])
		for o in alive:
			if o.beh == "tank":
				list.push_front(o)
				break
		for o: Body in list:
			if o.dead or o.hp / o.top >= H.hot or rdist(o, u) >= heal_reach(HEAL[ready.hot]):
				continue
			if not o.hots.any(func(x: Dictionary) -> bool: return x.id == ready.hot):
				type = "hot"
				to = o
				break
	if not type and li and li.hp / li.top < H.instant:
		type = "instant"
		to = li
	if not type and lc and lc.hp / lc.top < H.instant and safe:
		type = "cast"
		to = lc
	if not type and ready.has("cleanse"):
		for o: Body in in_reach(u, alive, HEAL[ready.cleanse]):
			if not o.ails.is_empty():
				type = "cleanse"
				to = o
				break
	if not type:
		return false
	var k: Dictionary = HEAL[ready[type]]
	u.mp -= k.mp
	u.hcd[ready[type]] = k.cd
	u.cd = 0.5
	u.hgcd = 0.5
	match type:
		"instant":
			heal_unit(u, to, base * float(k.pow))
		"cleanse":
			var worst := to.ails[0]
			for a in to.ails:
				if a.left > worst.left:
					worst = a
			to.ails.erase(worst)
		"cast":
			u.cast = {tgt = to, amt = base * float(k.pow), left = k.cast}
		"hot":
			if k.has("now"):
				heal_unit(u, to, base * float(k.now))
			to.hots.append({id = ready.hot, amt = base * float(k.pow), left = k.dur, next = 1.0, from = u})
		"group":
			for o in alive:
				if not o.dead and rdist(o, u) < k.range:
					heal_unit(u, o, base * float(k.pow))
	return true


func cast_tick(u: Body, nd: float, dt: float) -> bool:  # raidCastTick, js/raidorders.js
	if u.cast.is_empty():
		return false
	if nd < RAID.kiteAt or u.cast.tgt.dead:
		u.cast = {}
		return false
	u.cast.left -= dt
	if u.cast.left <= 0:
		heal_unit(u, u.cast.tgt, u.cast.amt)
		u.cast = {}
	return true


# ---------- how they stand in a fight (js/fightstand.js) ----------
func stand_free(from: Spot, p: Spot) -> bool:
	return on_map(p, 20.0) and d_walk(p.x, p.y) and d_clear(from, p)


func awake(u: Body) -> bool:
	if not t - u.fought_at < stand.lull:
		u.notice = t + (stand.react[0] + stand.react[1] * u.react)
	u.fought_at = t
	return t >= u.notice


func close_in(u: Body, foe: Body, reach: float, alive: Array[Body], dt: float) -> bool:
	var ready := awake(u)
	var d := rdist(u, foe)
	u.fights = foe
	if not ready:
		return d <= reach
	var a := at2(u.y - foe.y, u.x - foe.x)
	var crowded := false
	var me := alive.find(u)
	for i in alive.size():
		var o := alive[i]
		if o == u or o.fights != foe or rdist(o, foe) > reach + float(stand.ring):
			continue
		if rdist(o, u) < stand.apart:
			crowded = true
		if i > me:
			continue
		var off := turn(at2(o.y - foe.y, o.x - foe.x), a)
		if absf(off) < stand.arc:
			a += (float(stand.arc) - absf(off)) * (-1.0 if off < 0 else 1.0)
	if d <= reach and not crowded:
		return true
	var p := Spot.new(foe.x + cs(a) * (reach - 3), foe.y + sn(a) * (reach - 3))
	if not stand_free(foe, p):
		p = foe
	if d > reach:
		move_to(u, p.x, p.y, u.spd, dt)
	elif rdist(u, p) > 4:
		move_to(u, p.x, p.y, u.spd * float(stand.shuffle), dt)
	return d <= reach


func way_out(u: Body, foes: Array[Body], away: Spot) -> Spot:
	var x := 0.0
	var y := 0.0
	var sense: float = stand.sense
	for g in foes:
		var d := rdist(u, g)
		if d >= sense or d < 0.01:
			continue
		var much := (sense - d) / sense / d
		x += (u.x - g.x) * much
		y += (u.y - g.y) * much
	if x * away.x + y * away.y >= 0:
		x += away.x * float(stand.home)
		y += away.y * float(stand.home)
	var a := at2(y, x)
	for by: float in [0.0, 0.6, -0.6, 1.2, -1.2]:
		var p := Spot.new(u.x + cs(a + by) * float(stand.flee), u.y + sn(a + by) * float(stand.flee))
		if stand_free(u, p):
			return p
	return null


func way_round(u: Body, foes: Array[Body], nd: float, clear_by: float) -> Spot:
	var best: Spot = null
	var most := nd
	for i in int(stand.ways):
		var a := (i / float(stand.ways)) * 2 * PI
		for far: float in [stand.flee, stand.flee / 2.0]:
			var p := Spot.new(u.x + cs(a) * far, u.y + sn(a) * far)
			if rdist(u, p) < stand.near or not stand_free(u, p):
				continue
			var mid := Spot.new((u.x + p.x) / 2, (u.y + p.y) / 2)
			var off := INF
			var blocked := false
			for g in foes:
				if rdist(mid, g) < clear_by:
					blocked = true
					break
				off = minf(off, rdist(p, g))
			if blocked:
				continue
			if not is_nan(u.way) and absf(turn(u.way, a)) < 0.01:
				off += stand.same
			if off > most:
				best = p
				most = off
				u.way = a
	if best or not clear_by:
		return best
	return way_round(u, foes, nd, 0.0)


func stand_back(u: Body, spot: Spot, near: Body, nd: float, foes: Array[Body], away: Spot, dt: float) -> void:
	var ready := awake(u)
	var kite: float = RAID.kiteAt
	var safe: float = kite + stand.clear
	if nd < kite:
		u.pressed = true
	elif nd >= safe:
		u.pressed = false
		u.round_way = false
	if u.pressed and nd < safe:
		var p := way_out(u, foes, away)
		if not p or rdist(p, near) < nd + float(stand.near):
			u.round_way = true
		if u.round_way:
			p = way_round(u, foes, nd, stand.pass)
		if p:
			move_to(u, p.x, p.y, u.spd * (float(stand.run) if nd < kite else 1.0), dt)
		u.moving = false
		return
	var out := rdist(u, spot)
	if out <= stand.near:
		u.moving = false
	elif ready and out > stand.slack:
		u.moving = true
	if not u.moving:
		return
	var from := Spot.new(u.x, u.y)
	var k := minf(1.0, float(stand.near) / out)
	var q := Spot.new(u.x + (spot.x - u.x) * k, u.y + (spot.y - u.y) * k)
	if nearing(q, u, foes, safe):
		u.moving = false
		return
	move_to(u, spot.x, spot.y, u.spd, dt)
	if nearing(u, from, foes, safe):
		u.moving = false
		u.x = from.x
		u.y = from.y


## Is p too near a monster, and nearer it than `from` was?
func nearing(p: Spot, from: Spot, foes: Array[Body], safe: float) -> bool:
	for g in foes:
		var d := rdist(p, g)
		if d < safe and d < rdist(from, g):
			return true
	return false


# ---------- red circles and lines (js/raidcasts.js) ----------
func danger_spots() -> Array[Zone]:
	var got: Array[Zone] = []
	for g in gobs:
		if g.windup and not g.dead:
			got.append(g.windup)
	for g in gobs:
		if g.aim and not g.dead:
			got.append_array(g.aim.zones)
	return got


static func spot_on(p: Spot, zones: Array[Zone]) -> Zone:
	for z in zones:
		if rdist(p, z) < z.radius:
			return z
	return null


func step_out(u: Body, zones: Array[Zone], dt: float) -> bool:
	if zones.is_empty():
		u.wary = null
		u.out = null
		return false
	var z := spot_on(u, zones)
	if not z:
		return u.out != null and zones.has(u.out)
	if u.wary != z.seen:
		u.wary = z.seen
		u.wary_at = t + float(RAID.circle.late[0]) + dice.roll() * float(RAID.circle.late[1])
	if t < u.wary_at:
		return false
	var a := angle(z, u) if rdist(u, z) > 1 else u.face + PI
	var far := z.radius + 6
	for by: float in [0.0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, PI]:
		var p := Spot.new(z.x + cs(a + by) * far, z.y + sn(a + by) * far)
		if on_map(p) and d_walk(p.x, p.y) and d_clear(u, p) and not spot_on(p, zones):
			u.out = z
			u.cast = {}
			move_to(u, p.x, p.y, u.spd, dt)
			return true
	return false


# ---------- what the goblins do (js/raidcasts.js, js/goblintricks.js) ----------
func late() -> float:
	return t + LATE[0] + dice.roll() * LATE[1]


func trick_step(g: Body, alive: Array[Body], dt: float) -> bool:
	g.fury = maxf(0, g.fury - dt)
	var dazed := g.daze > 0
	g.daze = maxf(0, g.daze - dt)
	if g.fuse >= 0:
		burn(g, alive, dt, dazed)
		return true
	match g.trick:
		"shield":
			if is_nan(g.guard):
				g.guard = angle(g, g.tgt) if g.tgt else g.face
			if not dazed and g.tgt:
				var most: float = SHIELD.turn * dt
				g.guard += clampf(turn(g.guard, angle(g, g.tgt)), -most, most)
		"snare":
			if kobold(g, dt, dazed):
				return true
		"aim":
			if archer(g, dazed):
				return true
	if dazed:
		return true
	if g.chant >= 0:
		if t >= g.chant:
			g.chant = -1.0
			g.chant_at = t + RAID.chant.every
			for o in choir(g):
				o.fury = RAID.chant.lasts
			g.fury = RAID.chant.lasts
		return true
	if g.windup or not g.tgt or g.tgt.dead:
		return false
	if g.trick == "fuse" and rdist(g, g.tgt) < RAID.fuse.from and d_clear(g, g.tgt):
		g.fuse = t + RAID.fuse.run
		return true
	if g.trick == "chant":
		if g.chant_at < 0:
			g.chant_at = t + RAID.chant.first
		if t < g.chant_at or choir(g).is_empty():
			return false
		g.chant_from = t
		g.chant = t + RAID.chant.time
		return true
	return false


func choir(g: Body) -> Array[Body]:
	var got: Array[Body] = []
	for o in gobs:
		if o != g and o.aggro and not o.dead and not o.boss and rdist(o, g) < RAID.chant.r:
			got.append(o)
	return got


func burn(g: Body, alive: Array[Body], dt: float, dazed: bool) -> void:
	var F: Dictionary = RAID.fuse
	if g.windup:
		if t >= g.windup.end:
			burst(g, alive)
	elif t >= g.fuse:
		g.windup = circle(g, F.r, null)
	elif not dazed:
		if not g.tgt or g.tgt.dead or g.tgt.hid > 0:
			g.tgt = nearest(g, unhid(alive))
		if g.tgt and rdist(g, g.tgt) > 16:
			move_to(g, g.tgt.x, g.tgt.y, g.spd * float(F.haste), dt)


func circle(at: Spot, radius: float, target: Body) -> Zone:
	var z := Zone.new(at.x, at.y)
	z.radius = radius
	z.end = t + RAID.circle.time
	z.target = target
	z.seen = Spot.new()  # (stands for the circle itself; a circle that held itself would never be freed)
	return z


func burst(g: Body, alive: Array[Body]) -> void:
	var z := g.windup
	g.windup = null
	g.fuse = -1.0
	var hit := func(o: Body) -> bool: return not o.dead and rdist(o, z) < z.radius and d_clear(z, o)
	for u: Body in (alive + clones).filter(hit):
		hurt_unit(u, monster_blow(g, RAID.fuse.blow))
	var own := (g.top / float(g.kind.get("hp", 1.0))) * float(RAID.fuse.own)
	for o: Body in gobs.filter(func(o: Body) -> bool: return o != g and hit.call(o)):
		hurt_gob(o, own, null, "crit")
	hurt_gob(g, g.hp, null, "burst")


func shielded(g: Body, o: Spot) -> bool:
	return (
		not is_nan(g.guard)
		and not g.dead
		and not g.daze > 0
		and absf(turn(g.guard, angle(g, o))) < SHIELD.arc / 2
	)


func round_shield(u: Body, foes: Array[Body], dt: float) -> bool:
	if u.beh != "melee" or u.retreat or u.hp / u.top < RAID.retreatAt:
		return false
	var g := nearest(u, foes, 150)
	if not g or is_nan(g.guard) or g.tgt == u:
		u.flank = null
		return false
	if u.flank != g:
		if not shielded(g, u):
			return false
		u.flank = g
		u.flank_from = late()
	var gone := t - u.flank_from
	if gone < 0 or gone > SHIELD.give or not shielded(g, u):
		return false
	var at := angle(g, u)
	var a := at + clampf(turn(at, g.guard + PI), -0.8, 0.8)
	var r := 24 + wider(g) + 8
	move_to(u, g.x + cs(a) * r, g.y + sn(a) * r, u.spd, dt)
	return true


func kobold(g: Body, dt: float, dazed: bool) -> bool:
	var foe := g.tgt
	if dazed:
		g.lay = -1.0
		return false
	if g.lay >= 0:
		if t >= g.lay:
			var s := Snare.new(g.x, g.y)
			s.see = late()
			s.arm = t + SNARE.arm
			s.end = t + SNARE.lasts
			snares.append(s)
			g.lay = -1.0
			g.lay_at = t + SNARE.every
			g.lurk = t + SNARE.lurk
		return true
	if g.windup or not foe or foe.dead:
		return false
	var d := rdist(g, foe)
	if t < g.lurk:
		if d < 34:
			g.lurk = 0
			return false
		if not snares.is_empty() and rdist(g, snares[-1]) < SNARE.r + 20:
			var a := angle(foe, g)
			var p := Spot.new(g.x + cs(a) * 20, g.y + sn(a) * 20)
			if d_walk(p.x, p.y):
				move_to(g, p.x, p.y, g.spd, dt)
		return true
	if d > SNARE.from or d < 45 or t < g.lay_at or snares.size() >= SNARE.most or not d_clear(g, foe):
		return false
	for s in snares:
		if rdist(s, g) < SNARE.r * 2:
			return false
	g.lay = t + SNARE.lay
	return true


func snares_step(fighting: bool) -> void:
	if snares.is_empty():
		return
	var left: Array[Snare] = []
	for s in snares:
		if fighting and t < s.end and not snap(s):
			left.append(s)
	snares = left


func snap(s: Snare) -> bool:
	if t < s.arm:
		return false
	for u in units:
		if not u.dead and rdist(u, s) < SNARE.r:
			u.held = t + SNARE.hold
			u.calm = 0
			return true
	return false


func way_round_snares(u: Body, x: float, y: float) -> Spot:  # wayRound, js/goblintricks.js
	var to := Spot.new(x, y)
	for s in snares:
		var room: float = SNARE.r + 8
		var far := rdist(u, to)
		var d := rdist(u, s)
		if t < s.see or d < SNARE.r:
			continue
		if rdist(to, s) < room:
			var a := angle(s, u)
			return Spot.new(s.x + cs(a) * room, s.y + sn(a) * room)
		var course := angle(u, to)
		var off := turn(course, angle(u, s))
		var on := d * cs(off)
		if on <= 0 or on >= far or absf(d * sn(off)) >= room:
			continue
		var side := course - (-1.0 if off < 0 else 1.0) * (PI / 2)
		var p := Spot.new(s.x + cs(side) * (room + 6), s.y + sn(side) * (room + 6))
		if d_walk(p.x, p.y):
			return p
	return to


func archer(g: Body, dazed: bool) -> bool:
	var foe := g.tgt
	if dazed:
		g.aim = null
		return false
	if g.aim:
		if t >= g.aim.end:
			loose_arrow(g)
		return true
	if g.windup or not foe or foe.dead:
		return false
	if g.aim_at < 0:
		g.aim_at = t + AIM.first
	var far := rdist(g, foe)
	if t < g.aim_at or far > g.rng + 10 or not d_clear(g, foe):
		return false
	var others := 0
	for o in gobs:
		if o.aim and not o.dead:
			others += 1
	if others >= AIM.most:
		return false
	var a := angle(g, foe)
	while far < AIM.far and d_walk(g.x + cs(a) * (far + 10), g.y + sn(a) * (far + 10)):
		far += 10
	var line := AimLine.new(g.x, g.y)
	line.a = a
	line.far = far
	line.end = t + AIM.time
	var seen := Spot.new()
	var d := 0.0
	while d < far + AIM.wide:
		var z := Zone.new(g.x + cs(a) * d, g.y + sn(a) * d)
		z.radius = AIM.wide
		z.end = line.end
		z.seen = seen
		line.zones.append(z)
		d += AIM.wide * 0.8
	g.aim = line
	g.face = a
	return true


func loose_arrow(g: Body) -> void:
	var l := g.aim
	g.aim = null
	g.aim_at = t + AIM.every
	g.cd = g.mcd
	for u: Body in raid_alive() + clones:
		if u.dead:
			continue
		var dx := u.x - l.x  # onStrip, js/fightkit.js
		var dy := u.y - l.y
		var on := dx * cs(l.a) + dy * sn(l.a)
		if on > 0 and on < l.far + 6 and absf(dy * cs(l.a) - dx * sn(l.a)) < AIM.wide:
			hurt_unit(u, monster_blow(g, AIM.blow))


# ---------- the party in the town (js/delve.js, js/tactics.js, js/raidrest.js) ----------
func delve_step(alive: Array[Body]) -> void:
	if alive.size() != formed:
		form_party(alive)
	if lead.dead:
		lead = null
		for u in alive:
			if u.name == walker:
				lead = u
		if not lead:
			for u in alive:
				if u.beh == "tank":
					lead = u
		if not lead:
			lead = alive[0]
	for c in chests:
		if c.open:
			continue
		for u in alive:
			if sqrt((u.x - c.x) ** 2 + (u.y - c.y) ** 2) < 32.0:  # DELVE.reach
				c.open = true
				if dice.roll() < 0.5:  # DELVE.chestItem; what is in it does not matter to the fight...
					dice.roll()  # ...but its dice are thrown
				break


func form_party(alive: Array[Body]) -> void:
	const RANK := {tank = 0, melee = 1, ranged = 2, healer = 3}
	var order := steady(alive, func(a: Body, b: Body) -> bool: return RANK[a.beh] < RANK[b.beh])
	var count := order.size()
	formed = count
	for u in alive:
		u.side = 0
		u.depth = 0
	if count < 2:
		return
	if formation != "ranks":
		push_error("The trial knows only the formation 'ranks'")
	@warning_ignore("integer_division")
	var front := count / 2
	for i in count:
		var rear := i >= front
		var size := count - front if rear else front
		var col := i - front if rear else i
		if size == 3:
			col = [0, 2, 1][col]
		order[i].side = (col - (size - 1) / 2.0) * 44
		order[i].depth = 56 if rear else 0


func calm_step(u: Body, aggro: Array[Body], dt: float) -> void:
	if u.mp < (u.mp if is_nan(u.mp_was) else u.mp_was):
		u.calm = 0
	else:
		for g in aggro:
			if (
				(g.tgt and not g.tgt.dead)
				or (not g.dead and rdist(g, u) <= reach_of(g) + RAID.calmReach and d_clear(g, u))
			):
				u.calm = 0
				break
	u.calm += dt
	if u.calm >= RAID.calm:
		u.mp = minf(u.mmax, u.mp + float(RAID.manaRest[u.beh]) * dt)
		u.hp = minf(u.top, u.hp + u.top * float(RAID.hpRest) * dt)
	u.mp_was = u.mp


# ---------- one step of the battle (raidStep, js/raidfight.js) ----------
func step(dt: float) -> void:
	if over:
		return
	t += dt
	var alive := raid_alive()
	if alive.is_empty():
		over = true
		return
	var aggro := raid_aggro()
	var kills := killed
	var fighting := not aggro.is_empty()
	var tank: Body = null
	for u in alive:
		if u.beh == "tank":
			tank = u
			break
	var next := -1
	for i in camps.size():
		if not camps[i].freed:
			next = i
			break
	delve_step(alive)
	snares_step(fighting)
	var first := tank if tank else alive[0]  # `lead` of raidStep: who walks in front
	var place := camps[next] if next >= 0 else camps[-1]
	var goal := Spot.new(place.x, place.y)
	var sleeper: Body = null
	if next >= 0:
		if rdist(first, goal) < 120:
			reached = next
		if reached == next:
			var asleep: Array[Body] = []
			for g in gobs:
				if g.camp == next and not g.dead and not g.aggro:
					asleep.append(g)
			sleeper = nearest(first, asleep)
			if sleeper:
				goal = sleeper
	var ec := goal
	if fighting:
		ec = Spot.new()
		for g in aggro:
			ec.x += g.x
			ec.y += g.y
		ec.x /= aggro.size()
		ec.y /= aggro.size()
	var away := Spot.new(first.x - ec.x, first.y - ec.y)
	var len := sqrt(away.x * away.x + away.y * away.y)
	if len > 0:
		away.x /= len
		away.y /= len
	for idx in alive.size():
		if kills != killed:
			aggro = aggro.filter(living)
			kills = killed
		champion(alive[idx], idx, alive, aggro, fighting, tank, first, goal, sleeper, away, dt)
	if kills != killed:
		aggro = aggro.filter(living)
	for g in gobs:
		if g.dead or g.aggro:
			continue
		for u in alive:
			if absf(u.x - g.x) < aggro_r and rdist(u, g) < aggro_r and d_clear(u, g):
				wake(g)
				break
	for k in clones:
		shadow_step(k, aggro, dt)
	clones = clones.filter(living)
	for g in gobs:
		if not g.dead:
			monster(g, alive, dt)
	apart(alive, dt)
	var dead := 0
	for u in units:
		if u.dead:
			dead += 1
	if not won:
		won = camps.all(func(k: Dictionary) -> bool: return k.freed)
	if won:
		end_t += dt
		if end_t > 1.5:
			over = true
	elif dead >= RAID.loseDead:
		over = true


static func living(o: Body) -> bool:
	return not o.dead


func champion(
	u: Body, idx: int, alive: Array[Body], aggro: Array[Body], fighting: bool, tank: Body, first: Body,
	goal: Spot, sleeper: Body, away: Spot, dt: float
) -> void:
	u.cd -= dt * ail_mul(u, "slow")
	u.scd -= dt
	calm_step(u, aggro, dt)
	u.hid = maxf(0, u.hid - dt)
	u.wall = maxf(0, u.wall - dt)
	u.wcd = maxf(0, u.wcd - dt)
	u.kcd = maxf(0, u.kcd - dt)
	for id: String in u.hcd:
		u.hcd[id] -= dt
	if not u.hots.is_empty():
		for x in u.hots:
			x.left -= dt
			x.next -= dt
			if x.next <= 0:
				x.next += 1.0
				heal_unit(x.from, u, x.amt)
		u.hots = u.hots.filter(lasting)
	if not u.ails.is_empty():
		for a in u.ails.duplicate():
			a.left -= dt
			a.next -= dt
			if a.next <= 0 and a.amt:
				a.next += 1.0
				hurt_unit(u, a.amt, true)
		u.ails = u.ails.filter(lasting)
	if u.dead:
		return
	self_heal_step(u, dt)
	u.hgcd = maxf(0, u.hgcd - dt)
	if step_out(u, danger_spots(), dt):
		return
	var side := (idx % 3 - 1) * 34.0
	if not fighting:
		if u == first:
			if rdist(u, goal) > 40 or (sleeper and not d_clear(u, sleeper)):
				move_to(u, goal.x, goal.y, u.spd * 0.9, dt)
		else:
			var back := u.depth - first.depth
			var lane := u.side - first.side
			move_to(
				u, first.x + away.x * back + away.y * lane, first.y + away.y * back - away.x * lane, u.spd, dt
			)
		return
	if aggro.is_empty():
		return
	var kills := killed
	skill(u, aggro)
	if kills != killed:
		aggro = aggro.filter(living)
	var near := nearest(u, aggro)
	if not near or round_shield(u, aggro, dt):
		return
	var nd := rdist(u, near)
	if u.beh == "tank":
		var foe := tank_foe(u, aggro)
		if not foe:
			foe = near
		if close_in(u, foe, 26 + wider(foe), alive, dt) and u.cd <= 0:
			strike(u, foe)
			u.cd = RAID.atkCd.tank
	elif u.beh == "melee":
		var healer: Body = null
		var healers: Array[Body] = []
		for o in alive:
			if o.beh == "healer":
				healers.append(o)
		healer = nearest(u, healers)
		if u.retreat and (u.hp / u.top >= RAID.returnAt or not healer):
			u.retreat = false
		if not u.retreat and healer and u.hp / u.top < RAID.retreatAt:
			u.retreat = true
		if u.retreat:
			move_to(u, healer.x + away.x * 20 + side * 0.3, healer.y + away.y * 20, u.spd * 1.1, dt)
			return
		var kept := u.fights if u.fights and not u.fights.dead and not shielded(u.fights, u) else null
		var foe := priority_target(u, aggro, tank, nd + 45, kept)
		if not foe:
			foe = near
		if close_in(u, foe, 24 + wider(foe), alive, dt) and u.cd <= 0:
			strike(u, foe)
			u.cd = RAID.atkCd.melee
	else:
		if cast_tick(u, nd, dt):
			return
		var want: float = RAID.healerBack
		var spot := Spot.new(
			first.x + away.x * want - away.y * side, first.y + away.y * want + away.x * side
		)
		stand_back(u, spot, near, nd, aggro, away, dt)
		if not heal(u, alive, aggro) and u.cd <= 0 and nd < RAID.shootRange:
			strike(u, near)
			u.cd = RAID.atkCd.ranged


static func lasting(a: Dictionary) -> bool:
	return a.left > 0


func shadow_step(k: Body, aggro: Array[Body], dt: float) -> void:
	if k.dead:
		return
	k.life -= dt
	k.cd -= dt
	if k.life <= 0:
		k.dead = true
		return
	var g := nearest(k, aggro)
	if not g:
		return
	if rdist(k, g) > 24 + wider(g):
		move_to(k, g.x, g.y, 110, dt)
	elif k.cd <= 0:
		hurt_gob(g, maxf(1.0, k.atk * hero_dmg - g.def), k, "")
		k.cd = RAID.atkCd.melee


func monster(g: Body, alive: Array[Body], dt: float) -> void:
	g.cd -= dt
	if not g.dots.is_empty():
		for d in g.dots.duplicate():
			d.left -= dt
			d.next -= dt
			if d.next <= 0 and not g.dead:
				d.next += 1.0
				hurt_gob(g, d.amt, d.from, "bleed")
		if g.dead:
			return
		g.dots = g.dots.filter(lasting)
	if not g.aggro:
		return
	g.taunt = maxf(0, g.taunt - dt)
	if trick_step(g, alive, dt):
		return
	if g.windup:
		if t >= g.windup.end:
			slam(g, alive)
		return
	if not (g.taunt > 0 and g.tgt and not g.tgt.dead):
		var best: Body = null
		var most := -1.0
		for u: Body in g.threat:
			if g.threat[u] > most and not u.dead and not u.hid > 0:
				most = g.threat[u]
				best = u
		if not best:
			best = nearest(g, unhid(alive) + clones)
		g.tgt = best
		if best and g.threat.is_empty():
			g.threat[best] = 1.0
	var foe := g.tgt
	if not foe or foe.dead:
		return
	var d := rdist(g, foe)
	if g.rng > 0 and d < 54 and not g.taunt:
		var p := Spot.new(
			g.x + ((g.x - foe.x) / maxf(1, d)) * 26, g.y + ((g.y - foe.y) / maxf(1, d)) * 26
		)
		if p.x > 20 and p.x < w - 20 and p.y > 20 and p.y < h - 20 and d_clear(g, p):
			move_to(g, p.x, p.y, g.spd * 0.65, dt)
	if d > reach_of(g):
		var wing := g.wing * 28 if g.rng <= 0 and not g.taunt and d > 52 and d < 150 else 0.0
		var aim: Spot = foe
		if wing:
			var p := Spot.new(foe.x + ((foe.y - g.y) / d) * wing, foe.y - ((foe.x - g.x) / d) * wing)
			if d_clear(g, p):
				aim = p
		move_to(g, aim.x, aim.y, g.spd, dt)
	elif g.cd <= 0 and not foe.clone and (g.boss or (g.captain and not g.warned)):
		g.windup = circle(foe, RAID.circle.boss if g.boss else RAID.circle.r, foe)
		g.warned = true
	elif g.cd <= 0:
		hurt_unit(foe, monster_blow(g, RAID.crit.foeBlow if dice.roll() < RAID.crit.foe else 1.0))
		if g.kind.has("inflict") and not foe.dead and dice.roll() < g.kind.inflict[1]:
			afflict(foe, g, g.kind.inflict[0])
		g.cd = g.mcd * (1.3 if g.boss else 1.0)


func slam(g: Body, alive: Array[Body]) -> void:
	var zone := g.windup
	g.windup = null
	g.cd = g.mcd
	for u in alive:
		if u.dead or rdist(u, zone) >= zone.radius or not d_clear(g, u):
			continue
		var times: float = RAID.circle.blow if u == zone.target else RAID.circle.beside
		hurt_unit(u, monster_blow(g, times * (float(RAID.bossBlow) if g.boss else 1.0)))
		if g.boss and g.kind.has("inflict") and not u.dead and dice.roll() < g.kind.inflict[1]:
			afflict(u, g, g.kind.inflict[0])


## Nobody stands in anybody.
func apart(alive: Array[Body], dt: float) -> void:
	var push := minf(1.0, dt / PUSH) / 2
	var bodies := alive + clones + raid_aggro()
	var n := bodies.size()
	for i in n:
		var a := bodies[i]
		for j in range(i + 1, n):
			var b := bodies[j]
			var dx := b.x - a.x
			var dy := b.y - a.y
			if absf(dx) > BOSS_APART or absf(dy) > BOSS_APART:
				continue
			var d := sqrt(dx * dx + dy * dy)
			var m := (BOSS_APART if a.boss or b.boss else APART) - d
			if m > 0 and d > 0.01:
				var px := (dx / d) * m * push
				var py := (dy / d) * m * push
				if d_walk(a.x - px, a.y - py):
					a.x -= px
					a.y -= py
				if d_walk(b.x + px, b.y + py):
					b.x += px
					b.y += py
	for o in bodies:
		o.x = clampf(o.x, 20, w - 20)
		o.y = clampf(o.y, 20, h - 20)
