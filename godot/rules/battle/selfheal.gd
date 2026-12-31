## Health that comes back in a fight without a healer or a potion (js/selfheal.js). The owner's rule: only what a
## champion's own class skill or worn gear gives, all of it in the tables: the tank's Second Wind (TANK_SKILLS), a skill
## of type leech (DPS_SKILLS), and gear with regen among its stats.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Aggro := preload("res://rules/battle/aggro.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")


## Never above full, and nothing for the fallen. It draws no monster's attention. Gives what really came back.
static func _regain(u: F.Body, amt: float) -> float:
	var got := 0.0 if u.dead else minf(u.max - u.hp, amt)
	if not got > 0:
		return 0.0
	u.hp += got
	F.R.regained += got
	return got


static func _show(u: F.Body, got: float) -> void:
	if got >= 0.5:
		F.R.txt.append({x = u.x, y = u.y - 18, s = "+" + Num.shown(Num.jsround(got)), col = "#7dffa8", t = 0.9})


## Once in every step of a battle, for each champion standing.
static func self_heal_step(u: F.Body, dt: float) -> void:
	u.rcd = maxf(0, u.rcd - dt)
	if u.wind:
		var w: Dictionary = u.wind
		w.left -= dt
		w.next -= dt
		if w.next <= 1e-6:
			w.next += 1.0
			_show(u, _regain(u, u.max * w["pow"]))
		if w.left <= 1e-6:
			u.wind = null
	if u.leech:
		# What the blows of the last second took shows as one number.
		var l: Dictionary = u.leech
		l.left -= dt
		l.next -= dt
		if l.next <= 0 or l.left <= 0:
			_show(u, l.got)
			l.got = 0.0
			l.next = 1.0
		if l.left <= 0:
			u.leech = null
	var every: float = Tables.GEAR_REGEN.every
	u.regenIn = (every if is_nan(u.regenIn) else u.regenIn) - dt
	if u.regenIn <= 0:
		u.regenIn += every
		_show(u, _regain(u, Inventory.eq_bonus(u.c).regen))


## The id of the skill of their own a tank has learned that brings health back, or ''.
static func wind_of(c: Dictionary) -> String:
	if c.role == "tank" and c.get("tskills"):
		for id: String in c.tskills:
			if Tables.TANK_SKILLS.get(id, {}).get("type") == "regen":
				return id
	return ""


## Tank: catches their breath. force: the player asked for it; by themselves they wait until they are hurt and the
## fight is worth it. True if used.
static func raid_wind(u: F.Body, aggro: Array, force := false) -> bool:
	var id := wind_of(u.c)
	if id == "":
		return false
	var K: Dictionary = Tables.TANK_SKILLS[id]
	if u.rcd > 0.05 or u.mp < K.mp:
		return false
	if not force and (u.hp / u.max >= K.at or not worth_it(u, aggro)):
		return false
	u.mp -= K.mp
	u.rcd = K.cd
	u.calm = 0.0
	wind_blows(u, K, aggro)
	u.tag = K.n
	u.tagT = 1.2
	return true


## Second Wind (its row K) begins on tank u: their own, or the ultimate's of a path (pathskills.gd).
static func wind_blows(u: F.Body, K: Dictionary, aggro: Array) -> void:
	var R := F.R
	u.wind = {left = K.dur, next = 1.0, pow = K["pow"]}
	Aggro.draw_on(u, Tables.RAID.tankDraw.wind, Aggro.in_earshot(u, aggro))
	R.fx.append({k = "ring", x = u.x, y = u.y, r = 24, t = 0.6, col = "#7dffa8"})
	if not R.auto:
		Hooks.emit("sound", "wind")


## A real fight: a boss, or monsters close by with more health left than a few blows take.
static func worth_it(u: F.Body, aggro: Array) -> bool:
	var all := 0.0
	for g: F.Body in aggro:
		if not g.dead and F.rdist(g, u) < 150:
			if g.boss:
				return true
			all += g.hp
	return all > u.atk * 5


## Champion u begins to steal life (skill k), if there is a use for it. Gives the monster the first blow is for, or null.
static func start_leech(u: F.Body, k: Dictionary, aggro: Array, force: bool) -> F.Body:
	var near := aggro.filter(func(g: F.Body) -> bool: return F.rdist(g, u) < 40 + RaidFight.wider(g))
	var g := RaidMove.raid_nearest_gob(u, near)
	if not g or (not force and (u.hp / u.max >= k.at or not worth_it(u, aggro))):
		return null
	u.leech = {id = k.id, left = k.dur, next = 1.0, pow = k["pow"], got = 0.0}
	F.R.fx.append({k = "ring", x = u.x, y = u.y, r = 24, t = 0.6, col = "#ff5a6a"})
	if not F.R.auto:
		Hooks.emit("sound", "leech")
	return g


## Champion u has struck monster g for d, before it is taken off: what it had left is all that counts. (Blows only.)
static func leech_hit(u: F.Body, g: F.Body, d: float, kind: String) -> void:
	if not u or not u.leech or kind == "bleed":
		return
	u.leech.got += _regain(u, minf(d, maxf(0, g.hp)) * u.leech["pow"])


## What works on champion u now, for the signs by their portrait: [name, seconds left, id].
static func self_heals(u: F.Body) -> Array:
	var got := []
	if u.wind:
		var own := wind_of(u.c)
		got.append([Tables.TANK_SKILLS[own if own else "wind"].n, u.wind.left, "wind"])
	if u.leech:
		got.append([Tables.DPS_SKILLS[u.leech.id].n, u.leech.left, "leech"])
	return got
