## Healers' heals in a fight (js/raidheals.js): the bubble, what one heal gives, whom it reaches and who needs it most,
## and which of their own spells a healer casts.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")


## Healer: Shield Bubble on ally o (null: the most hurt one in reach). For RAID.bubble.time seconds they soak damage up
## to a share of their max health. True if cast.
static func raid_bubble(u: F.Body, o: F.Body = null) -> bool:
	var B: Dictionary = Tables.RAID.bubble
	if u.bcd > 0.05 or u.mp < B.mp:
		return false
	if not o:
		o = _first(F.R.units.filter(func(a: F.Body) -> bool: return not a.dead and F.rdist(a, u) <= B.r))
	if not o or o.dead or F.rdist(o, u) > B.r:
		return false
	u.mp -= B.mp
	u.bcd = B.cd
	u.calm = 0.0
	o.bub = ceilf(o.max * B["pow"])
	o.bubT = B.time
	F.R.fx.append({k = "ring", x = o.x, y = o.y, r = 22, t = 0.5, col = "#8fd8ff"})
	u.tag = Text.t("raid.ab.bubble")
	u.tagT = 0.8
	return true


static func raid_heal_unit(u: F.Body, o: F.Body, amt: float, quiet := false) -> void:
	if o.dead:
		return
	var R := F.R
	o.hp = minf(o.max, o.hp + amt)
	if not quiet:
		Hooks.emit("fx", "restore", u, o)
		R.fx.append({k = "heal", x = o.x, y = o.y, t = 0.6})
		R.fx.append({k = "beam", x = u.x, y = u.y, x2 = o.x, y2 = o.y, t = 0.25})
	R.txt.append({x = o.x, y = o.y - 18, s = "+" + Num.shown(Num.jsround(amt)), col = "#7dffa8", t = 0.9})
	R.healed += amt
	for g in RaidFight.raid_aggro():
		g.threat[u] = g.threat.get(u, 0.0) + amt * Tables.RAID.healThreat


static func heal_reach(k: Dictionary) -> float:
	var r: float = k.get("range", 0.0)
	return r if r else Tables.RAID.healRange


## Whether a comes before b for a heal: the most hurt first (by share of health), the tank first of equals.
static func needier(a: F.Body, b: F.Body) -> bool:
	var d := a.hp / a.max - b.hp / b.max
	return d < 0 or (d == 0 and a.beh == "tank" and b.beh != "tank")


## These friends, the neediest first.
static func neediest(list: Array) -> Array:
	return Num.steady(list, needier)


static func _first(list: Array) -> F.Body:
	var got: F.Body = null
	for o: F.Body in list:
		if not got or needier(o, got):
			got = o
	return got


## Chooses and uses one of this healer's own spells. True if a spell was used.
static func raid_heal(u: F.Body, alive: Array, aggro: Array, only := "") -> bool:
	var R := F.R
	var RAID := Tables.RAID
	# (On a path, their heals are its skills: pathskills.gd, in raid_skill.)
	if load("res://rules/battle/pathfight.gd").walks(u) != null:
		return false
	# A spell the player picks only waits for the short pause between spells, not for attacks.
	if (u.hgcd if only else u.cd) > 0:
		return false
	var base: float = RAID.healBase + u.atk * RAID.healAtk
	var in_reach := func(k: Dictionary) -> Array:
		var r := heal_reach(k)
		return alive.filter(func(o: F.Body) -> bool: return not o.dead and F.rdist(o, u) < r)
	var ready := []
	for id: String in u.c.heals if u.c.get("heals") else ["mend"]:
		if Tables.HEAL_SKILLS.has(id) and u.hcd.get(id, 0.0) <= 0 and u.mp >= Tables.HEAL_SKILLS[id].mp:
			ready.append(Tables.HEAL_SKILLS[id])
	if not ready:
		return false
	var by := {}
	for k: Dictionary in ready:
		if not by.has(k.type):
			by[k.type] = k
	var ins: Variant = by.get("instant")
	var cst: Variant = by.get("cast")
	var hot: Variant = by.get("hot")
	var grp: Variant = by.get("group")
	var li: F.Body = _first(in_reach.call(ins)) if ins else null
	var lc: F.Body = _first(in_reach.call(cst)) if cst else null
	# When to heal, by spell (RAID.healAt): wait until an ally is really hurt, to save mana.
	var H: Dictionary = RAID.healAt
	var pli := li.hp / li.max if li else 9.0
	var plc := lc.hp / lc.max if lc else 9.0
	var safe := not aggro.any(func(g: F.Body) -> bool: return F.rdist(g, u) < RAID.kiteAt * 1.6)
	var k: Variant = null
	var tgt: F.Body = null
	if grp and in_reach.call(grp).filter(
		func(o: F.Body) -> bool: return o.hp / o.max < H.group
	).size() >= (3 if R.units.size() > 3 else 2):
		k = grp
	elif pli < H.urgent:
		k = ins
		tgt = li
	elif plc < H.cast and safe:
		k = cst
		tgt = lc
	elif hot:
		var those := neediest(in_reach.call(hot))
		var tank: Variant = F.first(alive, func(o: F.Body) -> bool: return o.beh == "tank")
		if tank:
			those.push_front(tank)
		for o: F.Body in those:
			if (
				not o.dead and o.hp / o.max < H.hot
				and not o.hots.any(func(x: Dictionary) -> bool: return x.id == hot.id)
				and F.rdist(o, u) < heal_reach(hot)
			):
				k = hot
				tgt = o
				break
	if not k and pli < H.instant:
		k = ins
		tgt = li
	if not k and plc < H.instant and safe:
		k = cst
		tgt = lc
	var cure: Variant = by.get("cleanse")
	var sick: Variant = null
	if cure:
		sick = F.first(neediest(in_reach.call(cure)), ClassSkills.ailing)
	if not k and sick:
		k = cure
		tgt = sick
	# The player picked the spell: it goes to whoever in its reach is most hurt.
	if only:
		k = F.first(ready, func(x: Dictionary) -> bool: return x.id == only)
		if not k:
			return false
		tgt = sick if k.type == "cleanse" else _first(in_reach.call(k))
		if not tgt and k.type != "group":
			return false
	if not k:
		return false
	u.mp -= k.mp
	u.hcd[k.id] = k.cd
	u.cd = 0.5
	u.hgcd = 0.5
	u.tag = k.n
	u.tagT = 1.2
	Kit.counted(k.type)
	_cast(u, k, tgt, base, alive)
	return true


static func _cast(u: F.Body, k: Dictionary, tgt: F.Body, base: float, alive: Array) -> void:
	var R := F.R
	match k.type:
		"instant":
			raid_heal_unit(u, tgt, base * k["pow"])
		"cleanse":
			ClassSkills.cleanse(tgt)
		"cast":
			u.cast = {tgt = tgt, amt = base * k["pow"], left = k.cast, n = k.n, full = k.cast}
			u.tag = Text.t("raid.tag.casting", {skill = k.n})
			u.tagT = k.cast
		"hot":
			if k.get("now"):
				raid_heal_unit(u, tgt, base * k.now, true)
			tgt.hots.append({id = k.id, amt = base * k["pow"], left = k.dur, next = 1.0, from = u})
			Hooks.emit("fx", "restore", u, tgt)
			R.fx.append({k = "heal", x = tgt.x, y = tgt.y, t = 0.6})
			R.fx.append({k = "ring", x = tgt.x, y = tgt.y, r = 22, t = 0.5, col = "#7dffa8"})
		"group":
			Hooks.emit("fx", "restore", u, u)
			for o: F.Body in alive:
				if not o.dead and F.rdist(o, u) < k.range:
					raid_heal_unit(u, o, base * k["pow"], true)
					R.fx.append({k = "heal", x = o.x, y = o.y, t = 0.6})
			R.fx.append({k = "ring", x = u.x, y = u.y, r = k.range, t = 0.7, col = "#7dffa8"})
