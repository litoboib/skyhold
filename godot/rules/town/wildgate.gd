extends RefCounted
## Who is out of the town, who has a job and who is free; the seasons, and how ingredients are found
## (js/wildgate.js).

const D = preload("data.gd")
const J = preload("js.gd")
const Dice = preload("res://rules/core/dice.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const Guards = preload("res://rules/battle/defenses.gd")
const Jail = preload("jail.gd")
const Hurt = preload("res://rules/battle/hurt.gd")
const Rel = preload("res://rules/core/relationships.gd")
const Units = preload("units.gd")
const Words = preload("res://rules/core/text.gd")

const SEASON := 168  ## hours in one
const SEASONS := ["Spring", "Summer", "Autumn", "Winter"]


## The season in hour h of the world.
static func season_at(h: float) -> String:
	return SEASONS[int(J.down(h / SEASON)) % 4]


static func season_now() -> String:
	return season_at(Clock.world_now() / Clock.HOUR)


## Finds about n ingredients gathered by skill `by` (in `land`, in `season`), weighted by how common
## each is, and puts them in the pantry (S.ing). Returns { key: count } of what was found.
static func ing_find(by: String, land: String, season: String, n: float) -> Dictionary:
	var ok := []
	var tot: float = 0
	for k in D.INGREDIENTS:
		var I: Dictionary = D.INGREDIENTS[k]
		if (
			I.get("by", "") == by
			and (not land or not I.get("use", []).has("cook"))
			and (not land or not I.has("land") or I.land == land)
			and (not I.has("season") or I.season.has(season))
		):
			ok.append(k)
			tot += I.w
	var got := {}
	if ok.is_empty():
		return got
	var cnt := J.down(n) + (1 if Dice.rand() < fmod(n, 1.0) else 0)
	for i in cnt:
		var x := Dice.rand() * tot
		var k: String = ok[0]
		for id in ok:
			x -= D.INGREDIENTS[id].w
			if x < 0:
				k = id
				break
		got[k] = got.get(k, 0.0) + 1
	var ing: Dictionary = St.S.get_or_add("ing", {})
	for k in got:
		ing[k] = ing.get(k, 0.0) + got[k]
	return got


## Away from the town, on a trip into the Mist.
static func is_away(n: String) -> bool:
	return St.S.has("trip") and St.S.trip.team.has(n)


## Whether nobody can call on this champion now: they are away, in jail or, in a Normal town, in bed
## after a fall (rules/battle/hurt.gd). Every list of who is available (work, party, defence, gear,
## walks, talks, weddings...) asks this.
static func is_out(n: String) -> bool:
	return is_away(n) or Jail.in_jail(n) or Hurt.in_bed(n)


## Where someone out of the town is.
static func out_txt(c: Dictionary) -> String:
	return Words.t("jail.isIn" if Jail.jailed(c) else "hurt.isIn" if Hurt.is_hurt(c) else "trip.isOut", {"name": c.name})


static func is_worker(n: String) -> bool:
	return St.S.plots.any(func(p): return p != null and p.get("w", []).has(n))


## Why champion c cannot join the party, or "". out: a champion leaving it (not counted).
static func no_party(c: Dictionary, out: Variant = null) -> String:
	if Units.fearful(c):
		return Words.t("units.afraid", {"name": c.name})
	if is_out(c.name):
		return out_txt(c)
	for o in St.S.champs:
		if not is_same(o, c) and not is_same(o, out) and Rel.rel_v(c.name, o.name) <= -30:
			return Words.t("units.rival", {"name": c.name, "rival": o.name})
	return ""


## Whether someone has a job: a guard, a worker or a cook.
static func has_job(n: String) -> bool:
	return (
		Guards.is_guard(n) or is_worker(n) or (St.S.has("lodge") and St.S.lodge.chefs.has(n)))


## Who of the reserve is in town with nothing to do.
static func free_reserve() -> Array:
	return St.S.get("bench", []).filter(
		func(c): return not has_job(c.name) and not is_out(c.name))


## Who can be given a job: anyone in town without one, resting from a trip or in the party too. The
## reserve comes first.
static func job_eligible() -> Array:
	return (St.S.get("bench", []) + St.S.champs).filter(
		func(c): return not has_job(c.name) and not is_out(c.name))
