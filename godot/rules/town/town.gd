extends RefCounted
## Town buildings and jobs (js/town.js): costs, workers, hourly production, building health and
## repairs.

const D = preload("data.gd")
const J = preload("js.gd")
const Dice = preload("res://rules/core/dice.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const CoreUnits = preload("res://rules/core/units.gd")
const Defenses = preload("defenses.gd")
const Guards = preload("res://rules/battle/defenses.gd")
const Hold = preload("hold.gd")
const Homes = preload("homes.gd")
const Inv = preload("res://rules/core/inventory.gd")
const Jail = preload("jail.gd")
const Hurt = preload("res://rules/battle/hurt.gd")
const Lodge = preload("lodge.gd")
const Mist = preload("res://rules/battle/mist.gd")
const Money = preload("money.gd")
const Portal = preload("portal.gd")
const Posts = preload("posts.gd")
const Potions = preload("potions.gd")
const Rel = preload("res://rules/core/relationships.gd")
const Trip = preload("res://rules/battle/trip.gd")
const Wander = preload("wander.gd")
const Weather = preload("weather.gd")
const Wild = preload("wildgate.gd")
const Words = preload("res://rules/core/text.gd")

const LEVEL_WORK := 0.15  ## how much more each level of a workshop, after the first, makes of the same work


## What building k costs from level l to the next.
static func bcost(k: String, l: float) -> Dictionary:
	var b: Dictionary = D.BLD[k].c
	var m := pow(1.5, l)
	var o := {}
	for r in b:
		# Crystals go up in fives, to keep prices round.
		o[r] = 5 * J.rounded(b[r] / 5.0 * m) if r == "crystals" else J.rounded(b[r] * m)
	return o


## How many can work in building p.
static func slots(p: Dictionary) -> float:
	return minf(D.JOB.get(p.k, {}).get("max", 3.0), p.l)


## The highest level a building can reach.
static func top_level(k: String) -> float:
	return D.BLD[k].get("top", 10.0)


## Why a building can't be built yet, or "" when it can.
static func bld_locked(k: String) -> String:
	if k == "tower" and St.S.get("unlocked", 1.0) < D.TOWER.unlock:
		return Words.t("work.towerLocked", {"level": D.TOWER.unlock})
	return ""


## A champion's level in a job's skill, 1 to 10: one more for each 24 hours of it.
static func j_lv(c: Dictionary, k: String) -> float:
	return CoreUnits.j_lv(c, k)


static func w_speed(c: Dictionary, k: String) -> float:
	return (1 + 0.1 * (c.star - 1)) * (1 + 0.1 * (j_lv(c, k) - 1))


static func job_fix() -> void:
	var seen := {}
	for p in St.S.plots:
		if p == null or not D.JOB.has(p.k):
			continue
		var stay := []
		for n in p.get("w", []):
			if (
				St.champion(n) != null
				and not St.S.lodge.chefs.has(n)
				and not Guards.is_guard(n)
				and not Wild.is_out(n)
				and not seen.has(n)
			):
				seen[n] = true
				stay.append(n)
		p.w = stay.slice(0, slots(p))
	Posts.back_to_work()


## What to know before giving champion c a job: resting, or in the party.
static func job_note(c: Dictionary) -> String:
	var rest := Trip.rest_left(c)
	if rest:
		return Words.t("trip.resting", {"left": rest})
	return Words.t("work.inParty") if J.has(St.S.champs, c) else ""


## What champion c does all day, in words.
static func job_txt(c: Dictionary) -> String:
	var gd: Variant = Guards.guard_of(c.name)
	if gd != null:
		return Words.t("work.guardPatrol" if gd.get("pat") else "work.guardWatch")
	if St.S.has("lodge") and St.S.lodge.chefs.has(c.name):
		return Words.t("work.chef")
	if Jail.jailed(c):
		return Words.t("lodge.at.jail")
	if Hurt.is_hurt(c):
		return Words.t("hurt.at")
	if Wild.is_out(c.name):
		return Words.t("trip.away")
	for p in St.S.plots:
		if p != null and p.get("w", []).has(c.name):
			return Words.t("work.at", {"job": D.JOB[p.k].t, "place": D.BLD[p.k].n.to_lower()})
	return Words.t("work.free", {"what": Wander.leisure_txt(c)})


static func _practise(c: Dictionary, k: String) -> void:
	var sk: Dictionary = c.get_or_add("sk", {})
	sk[k] = sk.get(k, 0.0) + 1


## One hour of the town.
static func prod_hour(time: Variant = null) -> void:
	var S := St.S
	if time == null:
		time = Clock.world_now()
	Hold.social_hour(time)
	Lodge.inn_night(time)
	Rel.rel_hour()
	Rel.grief_hour()
	Wander.wander_hour()
	Rel.bf_events()
	Homes.homes_hour(time)
	if S.has("lodge") and S.lodge.hp > 0:
		for n in S.lodge.chefs:
			var c: Variant = St.champion(n)
			if c != null:
				_practise(c, "cook")
	for g in S.get("def", {}).get("guards", []):
		var c: Variant = St.champion(g.n)
		if c == null:
			continue
		_practise(c, "guard")
		c.rs = minf(100, c.get("rs", 50.0) + (0.5 if g.get("pat") else 0.2))
		if g.get("pat") and not Weather.wx_now().w.has("nopat") and Dice.rand() < 0.2 / 3:
			var r: String = Dice.pick(["wood", "stone"])
			var v := 3 + Dice.rnd(6)
			S.res[r] += v
			S.def.found[r] = S.def.found.get(r, 0.0) + v
	S.get_or_add("stash", [])
	for p in S.plots:
		if p != null and D.JOB.has(p.k) and p.hp > 0:
			_work_hour(p, time)
	if S.has("lodge"):
		var L: Dictionary = S.lodge
		L.fedOK = false
		if L.hp > 0:
			var f := minf(Lodge.inn_guests().size(), Lodge.chef_cap())
			if S.res.get("food", 0.0) >= f:
				S.res.food = S.res.get("food", 0.0) - f
				L.fedOK = true
	Portal.portal_hour()


static func _work_hour(p: Dictionary, time: float) -> void:
	var S := St.S
	var r := 0.0
	for n in p.get("w", []):
		var c: Variant = St.champion(n)
		if c == null:
			continue
		r += w_speed(c, D.JSK[p.k])
		c.wx = c.get("wx", 0.0) + 1
		_practise(c, D.JSK[p.k])
	# Steady work (the herb garden, the quarry): a day of it is 24 hours on the world's clock, and
	# brings JOB.steady, spread evenly over those hours.
	var job: Dictionary = D.JOB[p.k]
	if job.has("steady") and job.has("res"):
		if r:
			S.res[job.res] = S.res.get(job.res, 0.0) + job.steady / 24.0
			p.made = p.get("made", 0.0) + job.steady / 24.0
		return
	r *= (1 + LEVEL_WORK * (p.l - 1)) * Weather.wx_mul(p.k)
	if not r:
		return
	match p.k:
		"tower":
			p.made = p.get("made", 0.0) + p.w.size()
		"farm":
			S.res.food = S.res.get("food", 0.0) + 3 * r
			p.made = p.get("made", 0.0) + 3 * r
			# Farmers also bring in ingredients for the pantry, by season.
			Wild.ing_find("farm", "", Wild.season_now(), 3 * r * D.ING_RATE.farm)
		"apoth":
			# It makes only what the player has ordered, and paid for.
			Potions.brew_hour(p, r, time)
		_:
			var cost: Dictionary = D.WORKS.gear
			p.prog = minf(5, p.get("prog", 0.0) + r / 3)
			while p.prog >= 1 and St.afford(cost):
				for k in cost:
					S.res[k] -= cost[k]
				p.prog -= 1
				p.made = p.get("made", 0.0) + 1
				S.stash.append(Inv.new_item(p.l * 2 + J.down(S.get("unlocked", 1.0) / 2.0)))


# ---------- the Magic Tower ----------

## The success chance of a rune of element r, with these apprentices.
static func ench_chance(ws: Array, r: String) -> float:
	if ws.is_empty():
		return 0
	var best: float = ws.map(func(c): return j_lv(c, "arcane")).max()
	var m: float = (
		D.ENCHANT.match
		if ws.any(func(c): return c.get("el", "") == r and j_lv(c, "arcane") == best)
		else 0.0)
	return minf(D.ENCHANT.max, D.ENCHANT.base + D.ENCHANT.perLv * (best - 1) + m)


static func ench_cost(it: Dictionary) -> Dictionary:
	return {
		"crystals": Money.price(D.ENCHANT.crystals[0] + D.ENCHANT.crystals[1] * it.p),
		"ore": J.rounded(D.ENCHANT.ore[0] + D.ENCHANT.ore[1] * it.p),
	}


## Tries to put rune r on item `it` at tower p: pays the cost, then true if it took, false if it
## fizzled, null if it could not be tried (no apprentice, or not enough to pay).
static func enchant(p: Dictionary, it: Dictionary, r: String) -> Variant:
	var ws: Array = p.get("w", []).map(St.champion).filter(func(c): return c != null)
	# (Nor for a rune it already has: that would change nothing.)
	if ws.is_empty() or it.get("r") == r or not Money.spend(ench_cost(it)):
		return null
	if Dice.rand() >= ench_chance(ws, r):
		return false
	it.r = r
	return true


# ---------- health and repairs ----------

static func max_hp(p: Dictionary) -> float:
	return 100 + 40 * (p.l - 1)


static func lodge_max(L: Dictionary) -> float:
	return 200 + 100 * (L.lv - 1)


static func lodge_base(L: Dictionary) -> Dictionary:
	return Lodge.lodge_cost(L.lv) if L.lv >= 2 else {"wood": 100.0, "stone": 70.0}


## What mending costs, from what the thing cost to build.
static func rep_cost(base: Dictionary, hp: float, mx: float) -> Dictionary:
	var f := 0.5 * (mx - hp) / mx
	var o := {}
	for r in base:
		var v := J.up(base[r] * f)
		if v > 0:
			o[r] = v
	return o


static func hp_fix() -> void:
	for p in St.S.plots:
		if p != null and not p.has("hp"):
			p.hp = max_hp(p)
	if St.S.has("lodge") and not St.S.lodge.has("hp"):
		St.S.lodge.hp = lodge_max(St.S.lodge)


## Adds up the levels of the buildings that stand (S.b).
static func calc_b() -> void:
	var b := {}
	for k in ["forge", "barracks", "workshop", "farm", "smithy", "apoth", "watch", "memorial", "tower"]:
		b[k] = 0.0
	for p in St.S.plots:
		if p != null and p.hp > 0:
			b[p.k] = b.get(p.k, 0.0) + p.l
	St.S.b = b


## The checks a drawing of the town makes first (draw() in js/main.js): whoever is gone leaves their
## bed, their post and their work, and S.b is added up. Screens call it after a change.
static func tidy() -> void:
	Rel.rel_fix()
	Lodge.lodge_fix()
	hp_fix()
	Defenses.def_fix()
	job_fix()
	calc_b()


# ---------- what a tap on a place's panel pays for ----------
# Each says whether it was done: false when it may not be, or the town cannot pay.

static func repair_lodge() -> bool:
	var L: Dictionary = St.S.lodge
	var m := lodge_max(L)
	if not Money.spend(rep_cost(lodge_base(L), L.hp, m)):
		return false
	L.hp = m
	St.save()
	return true


static func repair_plot(i: float) -> bool:
	var p: Variant = St.S.plots[i]
	if p == null:
		return false
	var m := max_hp(p)
	if not Money.spend(rep_cost(bcost(p.k, p.l - 1), p.hp, m)):
		return false
	p.hp = m
	St.save()
	return true


## Building k goes up on the empty plot i, or the one standing there rises a level.
static func build_or_raise(i: float, k: String) -> bool:
	var p: Variant = St.S.plots[i]
	if p != null and (p.hp < max_hp(p) or p.l >= top_level(k)) or p == null and bld_locked(k):
		return false
	if not Money.spend(bcost(k, p.l if p != null else 0)):
		return false
	if p != null:
		p.l += 1
		p.hp += 40
	else:
		St.S.plots[i] = {"k": k, "l": 1.0, "hp": 100.0}
	St.save()
	return true


## The watchtower that looks into the Mist.
static func build_watchtower() -> bool:
	if not Mist.can_build_tower(St.S):
		return false
	St.S.res.wood -= Mist.tower_cost().wood
	Money.town_pay(D.COST.watchtower)
	St.S.watchtower = true
	St.save()
	return true
