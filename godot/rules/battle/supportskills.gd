## The enhancers' and sabotagers' skills in a battle (js/supportskills.js): when they use one by themselves, what each
## does, and the two that are laid on the ground (the War Banner and the Snare). None of them heals or gives mana back.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Combat := preload("res://rules/battle/combat.gd")
const Aim := preload("res://rules/battle/aim.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const GOLD := "#ffd34d"
const VIOLET := "#a77be0"
const ALLIES := 260.0  # how far off friends still count when choosing where a banner goes


## The skills champion c knows, those the game still has.
static func support_of(c: Dictionary) -> Array:
	var all: Array = c.sskills if c.get("sskills") else []
	return all.filter(func(k: String) -> bool: return Tables.SUPPORT_USE.has(k))


## A fight worth spending mana on: three monsters, or a captain or a boss.
static func real_fight(aggro: Array) -> bool:
	return aggro.size() >= Tables.RAID.real or aggro.any(func(g: F.Body) -> bool: return g.captain or g.boss)


## Uses one of u's skills. only: the one the player tapped, used whatever the fight; by themselves they take the first
## that is ready and has a use now. True if one was used.
static func raid_support_cast(u: F.Body, aggro: Array, only := "") -> bool:
	if u.scd > 0 or not aggro:
		return false
	for k: String in support_of(u.c):
		var use: Dictionary = Tables.SUPPORT_USE[k]
		if (only and k != only) or u.hcd.get(k, 0.0) > 0 or u.mp < use.mp:
			continue
		if not only and not _has_use(u, aggro, k):
			continue
		if not (_lay(u, aggro, k) if k == Tables.BANNER or k == "Snare" else _works(u, aggro, k)):
			continue
		Kit.skill_used(u, use, k, k, "s:" + k)
		if not F.R.auto:
			Hooks.emit("sound", "s:" + k)
		return true
	return false


## Whether one who acts by themselves would spend their mana on skill k now.
static func _has_use(u: F.Body, aggro: Array, k: String) -> bool:
	var R := F.R
	if k == "Silence":
		if RaidCasts.casting_near(u, aggro, INF, true):
			return true
		# (Kept for the chant, while a shaman stands among them.)
		if aggro.any(func(g: F.Body) -> bool: return Combat.kind_of(g).get("trick") == "chant"):
			return false
	if not real_fight(aggro):
		return false
	# (Someone under attack has no shield left.)
	if k == "Vigor":
		return aggro.any(func(g: F.Body) -> bool: return g.tgt and not g.tgt.clone and not g.tgt.sh > 0)
	if k == Tables.BANNER:
		return not R.laid.any(func(l: Dictionary) -> bool: return l.k == k)
	if k == "Snare":
		var at: Variant = snare_spot(u, aggro)
		return at and (at.n > 1 or at.g.captain or at.g.boss)
	# (Nor what still works on them, from another who knows the same.)
	return not (R.buff.get(k, 0.0) > 0 or R.debuff.get(k, 0.0) > 0)


## On the whole party, or on every monster.
static func _works(u: F.Body, aggro: Array, k: String) -> bool:
	var R := F.R
	var use: Dictionary = Tables.SUPPORT_USE[k]
	if u.c.role == "enhancer":
		if k == "Vigor":
			for o in RaidFight.raid_alive():
				o.sh = maxf(o.sh, ceilf(o.max * Tables.SUPPORT.Vigor))
				R.fx.append({k = "ring", x = o.x, y = o.y, r = 18, t = 0.6, col = "#9fc4ff"})
		else:
			R.buff[k] = use.time
		R.fx.append({"k": "ring", "x": u.x, "y": u.y, "r": 120, "t": 0.6, "col": GOLD, "as": k})
		return true
	R.debuff[k] = use.get("time", NAN)
	if k == "Silence":
		R.mute = R.t + Tables.SUPPORT.Silence
		for g: F.Body in aggro:
			RaidCasts.break_cast(g)
	var g := RaidMove.raid_nearest_gob(u, aggro)
	if not g:
		g = u
	R.fx.append({"k": "ring", "x": g.x, "y": g.y, "r": 140, "t": 0.6, "col": VIOLET, "as": k, "foe": true})
	return true


## Whether a Silence keeps monsters from casting now.
static func silenced() -> bool:
	return F.R.t < F.R.mute


static func _lay(u: F.Body, aggro: Array, k: String) -> bool:
	var R := F.R
	var at: Variant = snare_spot(u, aggro) if k == "Snare" else banner_spot(u)
	if not at:
		return false
	var use: Dictionary = Tables.SUPPORT_USE[k]
	var r: float = use.get("r", 0.0)
	# (left: how many it still holds; -1: it does not count.)
	R.laid.append({
		k = k, x = at.x, y = at.y, r = r, left = use.get("most", -1.0), from = R.t, end = R.t + use.time, had = []
	})
	R.fx.append({
		"k": "ring", "x": at.x, "y": at.y, "r": r, "t": 0.6, "col": VIOLET if k == "Snare" else GOLD, "as": k,
		"foe": k == "Snare",
	})
	return true


## In the middle of the friends close by, so that as many as can be stand beside it.
static func banner_spot(u: F.Body) -> Dictionary:
	var x := 0.0
	var y := 0.0
	var n := 0
	for o in RaidFight.raid_alive():
		if F.rdist(o, u) < ALLIES:
			x += o.x
			y += o.y
			n += 1
	return {x = x / n, y = y / n} if DelveWalk.d_walk(x / n, y / n) else {x = u.x, y = u.y}


## Under whichever monster in reach has the most others round it (n: how many it would hold), or null.
static func snare_spot(u: F.Body, aggro: Array) -> Variant:
	# (Where the player put it.)
	if Aim.aimed_at(u):
		return Aim.aimed_at(u)
	var use: Dictionary = Tables.SUPPORT_USE.Snare
	var free := aggro.filter(func(g: F.Body) -> bool: return not g.dead and not g.snared > 0)
	var best: Variant = null
	for g: F.Body in free:
		var d := F.rdist(g, u)
		if d > Tables.RAID.shootRange:
			continue
		var n := 0
		for o: F.Body in free:
			if F.rdist(o, g) <= use.r:
				n += 1
		n = mini(int(use.most), n)
		if not best or n > best.n or (n == best.n and d < best.d):
			best = {x = g.x, y = g.y, g = g, n = n, d = d}
	return best


## Once in every step of a battle.
static func support_step(dt: float) -> void:
	var R := F.R
	for g in R.gobs:
		if g.snared > 0:
			g.snared -= dt
	if not R.laid:
		return
	for l: Dictionary in R.laid:
		if l.k != "Snare":
			continue
		for g in R.gobs:
			if not l.left:
				break
			if g.dead or not g.aggro or g.snared > 0 or F.rdist(g, l) > l.r:
				continue
			# (Each once: whoever gets loose while it still lies there is not caught again.)
			if l.had.has(g):
				continue
			l.had.append(g)
			g.snared = Tables.SUPPORT.Snare
			l.left -= 1
			R.txt.append({x = g.x, y = g.y - 30, s = Text.t("raid.snared"), col = "#d9b3ff", t = 0.9})
	R.laid = R.laid.filter(func(l: Dictionary) -> bool: return R.t < l.end and l.left != 0)


## Held fast in a snare: it does nothing. (A boss is only kept from walking. A heavy blow already begun still lands.)
static func in_snare(g: F.Body) -> bool:
	return g.snared > 0 and not g.boss and not g.windup


## The War Banner champion u stands beside, the one that lasts longest, or null.
static func banner_by(u: F.Body) -> Variant:
	var got: Variant = null
	for l: Dictionary in F.R.laid:
		if l.k == Tables.BANNER and F.rdist(l, u) <= l.r and not (got and got.end > l.end):
			got = l
	return got


## How many times as fast u attacks for it.
static func banner_pace(u: F.Body) -> float:
	return Tables.SUPPORT[Tables.BANNER] if F.R.laid and banner_by(u) else 1.0
