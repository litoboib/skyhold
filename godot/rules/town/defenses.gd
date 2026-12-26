extends RefCounted
## The town's defenses (js/defenses.js): walls, guards, patrols, and when the dungeon
## breaks open. Who defends the town then, and what the invaders do to it: rules/battle/defenses.gd.

const D = preload("data.gd")
const J = preload("js.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const Lodge = preload("lodge.gd")
const Town = preload("town.gd")
const Wild = preload("wildgate.gd")
const Fight = preload("res://rules/battle/defenses.gd")

const LIMIT := 5 * Clock.DAY  ## the dungeon breaks open this long after the last clear


static func watch_n() -> float:
	return St.S.plots.filter(func(p): return p != null and p.k == "watch" and p.hp > 0).size()


## How many guards there can be.
static func g_slots() -> float:
	return D.WORKS.posts + D.WORKS.towerPosts * watch_n()


static func wall_cost(n: float) -> Dictionary:
	return {"wood": 40 * n, "stone": 80 * n, "crystals": D.COST.wall * n}


static func def_fix() -> void:
	var S := St.S
	if not S.has("def"):
		S.def = {"wall": 0.0, "guards": [], "found": {}}
	S.def.guards = S.def.guards.filter(func(g): return (
		St.champion(g.n) != null
		and not (S.has("lodge") and S.lodge.chefs.has(g.n))
		and not Wild.is_out(g.n)
		and not Wild.is_worker(g.n))).slice(0, g_slots())


static func guard_eligible() -> Array:
	return J.sort_by(Wild.job_eligible(), func(a, b): return a.get("rs", 50.0) - b.get("rs", 50.0))


## The time left before the dungeon breaks open, as "4d 3h 20m".
static func left() -> String:
	var ms: float = maxf(0, LIMIT - (Clock.world_now() - St.S.clearedAt))
	return "%dd %dh %dm" % [
		J.down(ms / Clock.DAY), J.down(fmod(ms, Clock.DAY) / Clock.HOUR), J.down(fmod(ms, Clock.HOUR) / 60000)]


## When the break timer runs out, monsters invade. Breaks wait in S.breakQ and are fought one after
## another. True when there is a new one.
static func check_break() -> bool:
	var S := St.S
	if not S.get("started", false) or St.busy or not S.clearedAt:
		return false
	Lodge.lodge_fix()
	Town.hp_fix()
	def_fix()
	Town.calc_b()
	var n := 0.0
	while Clock.world_now() - S.clearedAt >= LIMIT and n < 6:
		n += 1
		S.clearedAt += LIMIT
	if n == 0:
		return false
	S.clearedAt = maxf(S.clearedAt, Clock.world_now() - LIMIT + Clock.DAY)
	S.breakQ = minf(6, S.get("breakQ", 0.0) + n)
	St.save()
	return true


# ---------- moved ----------
# (Who defends the town and what the invaders do: rules/battle/defenses.gd.)

## moved: call rules/battle/defenses.gd
static func g_bonus(c: Dictionary, g: Dictionary) -> float:
	return Fight.g_bonus(c, g)


## moved: call rules/battle/defenses.gd
static func dmul() -> float:
	return Fight.dmul()
