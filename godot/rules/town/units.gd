extends "res://rules/core/units.gd"
## Champions (js/units.js): summoning, the synthesizer, resolve and the promotion rite. Making one, their
## numbers and what they learn: core/units.gd, which this file adds to.

const D = preload("data.gd")
const J = preload("js.gd")
const St = preload("state.gd")
const Burial = preload("res://rules/battle/burial.gd")
const Mode = preload("res://rules/battle/mode.gd")
const Clock = preload("clock.gd")
const Device = preload("device.gd")
const Hold = preload("hold.gd")
const Hooks = preload("res://rules/core/hooks.gd")
const Inv = preload("res://rules/core/inventory.gd")
const Jail = preload("jail.gd")
const Lodge = preload("lodge.gd")
const Money = preload("money.gd")
const Rel = preload("res://rules/core/relationships.gd")
const Wild = preload("wildgate.gd")
const Words = preload("res://rules/core/text.gd")


## The first party of a town: the hero and the champions who answer their call, up to PARTY_MAX in
## all. The party always holds a tank and a healer, and a damage dealer too unless the hero is an
## enhancer or a sabotager. (Only for tests: the opening founds a player's town, opening.gd.)
static func summon(hero: Variant = null) -> void:
	var S := St.S
	var roles := ["tank", "healer", "damage"]
	for i in 2:
		roles.append(Dice.pick(["tank", "healer", "damage"]))
	if hero != null:
		var i := roles.find(hero.role)
		roles.remove_at(i if i >= 0 else roles.size() - 1)
	roles.resize(minf(roles.size(), D.PARTY_MAX - (1 if hero != null else 0)))
	Dice.shuffle(roles)
	var big := Dice.rnd(roles.size())
	S.champs = []
	for i in roles.size():
		var c := {"name": new_name(), "role": roles[i], "star": 3.0, "tier": 3.0}
		if i != big:
			c.star = 1.0 + Dice.rnd(2)
			c.tier = float(tier_roll())
		c.v = vr()
		S.champs.append(c)
	for c in S.champs:
		add_cls(c)
		Inv.ensure_inv(c)
	if hero != null:
		Inv.ensure_inv(hero)
		S.champs.push_front(hero)
	S.started = true
	Mode.settle_mode()
	S.clearedAt = Clock.world_now()
	St.save()
	Hooks.emit("redraw")


## A champion comes through the portal and waits in the reserve; saved at once. Nobody pays here: the
## portal calls them once it holds the price (portal.gd).
static func newcomer() -> Dictionary:
	var S := St.S
	var bench: Array = S.get_or_add("bench", [])
	if legend_free("emberlyn") and Dice.rand() < 0.015:
		var L := _make_legend("emberlyn")
		bench.append(L)
		S.legendNew = true
		St.save()
		return L
	var c := {}
	var role: String = Dice.pick(["tank", "healer", "damage", "enhancer", "sabotager"])
	c.name = new_name()
	c.role = role
	c.star = _roll_star()
	c.tier = float(tier_roll())
	c.v = vr()
	c.fl = 0.0
	c.lv = 1.0
	add_cls(c)
	Inv.ensure_inv(c)
	bench.append(c)
	St.save()
	return c


## Current summon odds as [[stars, percent], ...], given how deep the dungeon is unlocked.
static func star_odds() -> Array:
	var hi := []
	var rest: float = 100
	for h in D.SUMMON_ODDS.high:
		if St.S.get("unlocked", 1.0) >= h.at:
			hi.append([h.star, h.pct])
			rest -= h.pct
	var tot: float = J.sum(D.SUMMON_ODDS.base.map(func(b): return b[1]))
	return D.SUMMON_ODDS.base.map(func(b): return [b[0], b[1] * rest / tot]) + hi


static func _roll_star() -> float:
	var r := Dice.rand() * 100
	for o in star_odds():
		if r < o[1]:
			return o[0]
		r -= o[1]
	return 1


## Everyone in town: [{ c, loc: "Party" or "Reserve", i }].
static func all_units() -> Array:
	var out := []
	for i in St.S.champs.size():
		out.append({"c": St.S.champs[i], "loc": "Party", "i": i})
	for i in St.S.get("bench", []).size():
		out.append({"c": St.S.bench[i], "loc": "Reserve", "i": i})
	return out


## Star essence a champion dissolves into: more for higher stars, better tiers and deeper climbs.
static func ess_of(f: Dictionary) -> float:
	return J.rounded(20 * f.star * f.star * (1 + 0.25 * f.get("tier", 0.0)) + floor_of(f) * 5)


## Champion c is dissolved, gone for good: the town keeps their star essence and their gear, and
## their friends grieve. The caller saves.
static func dissolve(c: Dictionary) -> Dictionary:
	var S := St.S
	var gain := ess_of(c)
	var grief := Rel.grief_for(c.name, 0.5)
	Hold.part_ways(c)
	for it in c.get("eq", {}).values() + c.get("inv", []):
		if it != null:
			Inv.stash_add(it)
	S.champs = J.without(S.champs, [c])
	S.bench = J.without(S.get("bench", []), [c])
	S.res.essence = S.res.get("essence", 0.0) + gain
	return {"gain": gain, "grief": grief}


## Dissolves the named reserve champions into star essence; returns what to tell the player. Nobody
## is dissolved out of jail or the Mist.
static func synth(names: Array) -> String:
	var held := []
	var go := []
	for c in St.S.bench:
		if names.has(c.name) and Wild.is_out(c.name):
			held.append(Wild.out_txt(c))
	for nm in names:
		if St.S.bench.any(func(c): return c.name == nm) and not Wild.is_out(nm):
			go.append(nm)
	if St.busy:
		return ""
	if go.is_empty():
		return " ".join(held)
	var gain := 0.0
	var gm := []
	for nm in go:
		for c in St.S.bench:
			if c.name == nm:
				var gone := dissolve(c)
				gm += gone.grief
				gain += gone.gain
				break
	St.save()
	var said := [
		Words.t(
			"synth.dissolvedMany" if go.size() > 1 else "synth.dissolvedOne",
			{"n": go.size(), "gain": gain})
	]
	return " ".join(said + gm.slice(0, 2) + held)


## How brave a champion feels: { e: a sign, n: the word }.
static func resolve(c: Dictionary) -> Dictionary:
	var r: float = maxf(40 if c.get("legend", "") == "emberlyn" else 0, c.get("rs", 50.0))
	if r >= 70:
		return {"e": "🔥", "n": Words.t("mood.determined")}
	if r >= 40:
		return {"e": "🛡️", "n": Words.t("mood.steady")}
	if r >= 20:
		return {"e": "😟", "n": Words.t("mood.shaken")}
	return {"e": "😨", "n": Words.t("mood.fearful")}


static func _make_legend(id: String) -> Dictionary:
	var L: Dictionary = D.LEG[id]
	var c := {
		"name": L.name,
		"legend": id,
		"role": L.role,
		"star": 6.0,
		"tier": 4.0,
		"v": 1.05,
		"rs": 75.0,
		"hap": 60.0,
		"pers": "Hot-headed",
		"soc": 55.0,
	}
	St.S.get_or_add("used", []).append(L.name)
	add_cls(c)
	Inv.ensure_inv(c)
	return c


static func legend_free(id: String) -> bool:
	return (
		not St.all_c().any(func(x): return x.get("legend", "") == id)
		and not St.S.get("fallen", []).any(func(f): return f.n == D.LEG[id].name))


# ---------- star promotion ----------

## What the next star asks of champion c, whether they are ready and the town can pay; null for a
## legend or at the top.
static func promo_info(c: Dictionary) -> Variant:
	var p: Variant = D.PROMOTE.get(J.num(c.star))
	if c.has("legend") or p == null:
		return null
	var out: Dictionary = p.duplicate(true)
	out.ready = floor_of(c) >= p.at
	out.paid = St.afford(p.cost)
	return out


## The star promotion rite: success, failure or death. Returns what to tell the player and whether
## the champion died or, in a Normal town, was hurt (null when the rite could not start).
static func try_promote(c: Dictionary) -> Variant:
	var p: Variant = promo_info(c)
	if p == null or not p.ready or St.busy or Wild.is_out(c.name) or not Money.spend(p.cost):
		return null
	var msg := ""
	var died := false
	var hurt := false
	var roll := Dice.rand() * 100
	if roll < p.death:
		var gm := Burial.die(c, {"L": floor_of(c), "by": "rite"})
		died = not J.has(St.all_c(), c)
		hurt = not died
		msg = " ".join(
			[Words.t("promo.died" if died else "promo.hurt", {"name": c.name, "star": c.star})] + gm.slice(0, 2))
	elif roll < p.death + p.fail:
		msg = Words.t("promo.failed", {"name": c.name, "star": c.star})
	else:
		c.born = c.get("born", c.star)
		c.star += 1
		if c.role == "tank":
			learn_tank(c)
		c.rs = minf(100, c.get("rs", 50.0) + 10)
		msg = Words.t("promo.success", {"name": c.name, "star": c.star})
		if D.SKILLS.has(c.role):
			var had: float = c.get("sskills", []).size()
			learn_support(c, 1)
			if c.sskills.size() > had:
				msg += " " + Words.t("promo.learned", {"name": c.name, "skill": c.sskills[had]})
	St.save()
	return {"msg": msg, "died": died, "hurt": hurt}


## Too few champions free to fill a party.
static func short_handed() -> bool:
	return St.S.get("started", false) and not St.busy and free_champions().size() < D.PARTY_MAX


## The champions the portal counts on: with fewer than SUMMON.few of them it draws crystals by
## itself. Whoever is in jail is not one of them, but still counts for the price.
static func free_champions() -> Array:
	return St.all_c().filter(func(c): return not Jail.jailed(c))


## Only a town of an older save that had already fallen (S.fell) can be lost: a new town never is. With nobody left,
## the portal brings someone (portal.gd).
static func town_lost() -> bool:
	return St.S.get("fell", false) and not St.busy and St.all_c().is_empty()


## Starts over with a new town, which remembers those before it. (Town.tidy() after it, as after any change.)
static func found_town() -> void:
	var S := St.S
	var past: Array = S.get("towns", []) + [{
		"lv": S.get("unlocked", 1.0),
		"fallen": float(S.get("fallen", []).size()),
		"hero": S.get("heroName", ""),
		"at": Device.now(),
	}]
	if S.get("mode"):
		past[-1].mode = S.mode
	if S.get("hardened"):
		past[-1].changed = 1.0
	if Mode.town_days():
		past[-1].days = Mode.town_days()
	St.set_s(St.fresh())
	St.S.towns = past
	St.save()
	Hooks.emit("redraw")
