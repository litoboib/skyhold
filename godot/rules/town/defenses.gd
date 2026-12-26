extends RefCounted
## The town's defenses (js/defenses.js): walls, guards, patrols, and the dungeon breaking open.

const D = preload("data.gd")
const J = preload("js.gd")
const Dice = preload("res://rules/core/dice.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const Lodge = preload("lodge.gd")
const Town = preload("town.gd")
const Wild = preload("wildgate.gd")
const Words = preload("res://rules/core/text.gd")

const LIMIT := 5 * Clock.DAY  ## the dungeon breaks open this long after the last clear


static func watch_n() -> float:
	return St.S.plots.filter(func(p): return p != null and p.k == "watch" and p.hp > 0).size()


## How many guards there can be.
static func g_slots() -> float:
	return D.WORKS.posts + D.WORKS.towerPosts * watch_n()


static func guard(n: String) -> Variant:
	for g in St.S.get("def", {}).get("guards", []):
		if g.n == n:
			return g
	return null


static func is_guard(n: String) -> bool:
	return guard(n) != null


## Guards fight harder when the dungeon breaks open: a share added to their health and attack.
static func g_bonus(c: Dictionary, g: Dictionary) -> float:
	return (D.BREAK.guard + 0.01 * (Town.j_lv(c, "guard") - 1)) * (0.5 if g.get("pat") else 1.0)


## The share of an attack on the town that walls and watchtowers let through.
static func dmul() -> float:
	return maxf(
		0.4, (1 - D.WORKS.wall * St.S.def.wall) * (1 - D.WORKS.watch * St.S.b.get("watch", 0.0)))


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


## Champions who defend the town: the party, and the reserve except cooks and workers.
static func defenders() -> Array:
	var S := St.S
	return St.all_c().filter(func(c): return (
		not Wild.is_out(c.name)
		and (
			J.has(S.champs, c)
			or not (Wild.is_worker(c.name) or (S.has("lodge") and S.lodge.chefs.has(c.name))))))


## What the invaders who got through do: kill residents and damage buildings. f: the share of them
## that reached the gate. Returns a sentence for the report.
static func break_damage(f: float) -> String:
	if f <= 0:
		return ""
	var S := St.S
	var lost: float = minf(S.pop - 1, J.up(S.pop * D.BREAK.residents * f))
	var hit := {}
	var ruin := 0.0
	S.pop = maxf(1, S.pop - lost)
	var tg := []
	for p in S.plots:
		if p != null and p.hp > 0:
			tg.append({"o": p, "n": D.BLD[p.k].n})
	if S.lodge.hp > 0:
		tg.append({"o": S.lodge, "n": Words.t("in.lodge")})
	for j in maxf(1, J.rounded(D.BREAK.hits * f)):
		if tg.is_empty():
			break
		var b: Dictionary = Dice.pick(tg)
		var d := J.rounded((40 + 8 * S.unlocked) * (0.7 + Dice.rand() * 0.6) * dmul())
		var rd := minf(b.o.hp, d)
		b.o.hp -= rd
		hit[b.n] = hit.get(b.n, 0.0) + rd
		if b.o.hp <= 0:
			ruin += 1
			tg.remove_at(J.index_of(tg, b))
	var parts := hit.keys().map(func(k): return Words.t("def.took", {"name": k, "n": hit[k]}))
	if ruin:
		parts.append(Words.t("def.wreckedMany" if ruin > 1 else "def.wreckedOne", {"n": ruin}))
	var head := "def.killedNone" if not lost else "def.killedOne" if lost == 1 else "def.killedMany"
	return Words.t(head, {"n": lost}) + (". " + ", ".join(parts) if parts.size() else "") + "."
