## What champions do with their turn in a fight (js/raidskills.js): damage dealers' and mages' skills, the tank's wall,
## sweep and taunt. Each class's own skills are in classskills.gd, enhancers' and sabotagers' in supportskills.gd.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const PathSkills := preload("res://rules/battle/pathskills.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Units := preload("res://rules/core/units.gd")
const Aggro := preload("res://rules/battle/aggro.gd")
const Combat := preload("res://rules/battle/combat.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Delve := preload("res://rules/battle/delve.gd")
const ClassPick := preload("res://rules/battle/classpick.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")
const SelfHeal := preload("res://rules/battle/selfheal.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidOrders := preload("res://rules/battle/raidorders.gd")
const Aim := preload("res://rules/battle/aim.gd")
const SupportSkills := preload("res://rules/battle/supportskills.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const SPELL_LANDS := 0.2  # seconds from a spell's cast until it hurts: just before its bolt is there


static func _within(aggro: Array, o: Variant, r: float) -> Array:
	return aggro.filter(func(g: F.Body) -> bool: return F.rdist(g, o) < r)


## A damage dealer uses one of their own skills (DPS_SKILLS). only: the id the player tapped. True if used.
static func raid_dps(u: F.Body, aggro: Array, only := "") -> bool:
	if u.scd > 0:
		return false
	var force := only != ""
	var ready := []
	for id: String in u.c.dskills if u.c.get("dskills") else []:
		if Tables.DPS_SKILLS.has(id) and (not force or id == only):
			if u.hcd.get(id, 0.0) <= 0 and u.mp >= Tables.DPS_SKILLS[id].mp:
				ready.append(Tables.DPS_SKILLS[id])
	for k: Dictionary in ready:
		if _use(u, k, aggro, force):
			Kit.skill_used(u, k, k.id, k.n, k.type)
			return true
	return false


static func _use(u: F.Body, k: Dictionary, aggro: Array, force: bool) -> bool:
	var R := F.R
	var RAID := Tables.RAID
	match k.type:
		"cleave":
			var near := _within(aggro, u, k.range)
			if near.size() < (1 if force else 2):
				return false
			for g: F.Body in near:
				Kit.skill_blow(u, g, k["pow"])
			R.fx.append({"k": "ring", "x": u.x, "y": u.y, "r": k.range, "t": 0.3, "col": "#ff6b5a", "as": "cleave"})
		"volley":
			var spot: Variant = Aim.aimed_at(u)
			var g: Variant = spot
			if not g:
				g = RaidMove.raid_nearest_gob(u, RaidMove.unblocked(u, aggro), RAID.hand if u.beh == "melee" else RAID.shootRange)
			if not g:
				return false
			var group := Aim.in_area(spot, k.range) if spot else _within(aggro, g, k.range)
			if group.size() < (1 if force else 3):
				return false
			for o: F.Body in group.filter(func(o: F.Body) -> bool: return RaidHits.raid_shot_lands(u, o)):
				Kit.skill_blow(u, o, k["pow"])
			R.fx.append({"k": "ring", "x": g.x, "y": g.y, "r": k.range, "t": 0.4, "col": "#ff9a3c", "as": "volley"})
		"bleed":
			var g := ClassPick.takes_one(u, k, aggro, null, force)
			if not g:
				return false
			RaidHits.raid_strike(u, g)
			g.dots.append({
				id = k.id, amt = u.atk * k["pow"] * RaidHits.raid_buff_mul() * RAID.heroDmg, left = k.dur, next = 1.0,
				from = u,
			})
			g.gash = u
			R.fx.append({"k": "ring", "x": g.x, "y": g.y, "r": 16, "t": 0.4, "col": "#b3122a", "as": "rend"})
		"vanish":
			var hunters := aggro.filter(func(g: F.Body) -> bool: return g.tgt == u)
			if not force and hunters.size() < 2 and u.hp / u.max > 0.5:
				return false
			u.hid = k.dur
			u.ambush = k["pow"]
			for g: F.Body in hunters:
				g.threat.erase(u)
				g.tgt = null
			R.fx.append({k = "puff", x = u.x, y = u.y, t = 0.6})
		"step":
			if not force and u.retreat:
				return false  # (hurt and on the way back: not in among them again)
			var g := ClassPick.takes_one(u, k, aggro, Aim.aimed_at(u), force)
			var chanter: F.Body = null
			if k.get("breaks"):
				chanter = RaidCasts.casting_near(u, aggro, k.reach, not force)
			# (By themselves not for a short hop, but to break a cast.)
			if not g or (not force and g != chanter and F.rdist(g, u) < 60):
				return false
			R.fx.append({k = "puff", x = u.x, y = u.y, t = 0.4})
			var to := ClassPick.land_by(g, g.tgt if g.tgt else u, 18)
			u.x = to.x
			u.y = to.y
			R.fx.append({k = "puff", x = u.x, y = u.y, t = 0.4})
			if k.get("breaks"):
				RaidCasts.break_cast(g)
			Kit.skill_blow(u, g, k["pow"])
		"clone":
			if _within(aggro, u, k.reach).size() < (1 if force else 2):
				return false
			_shadow(u, k)
			for g: F.Body in aggro:
				if F.rdist(g, u) < k.reach and Dice.rand() < 0.5:
					g.threat[R.clones[-1]] = 30.0
			R.fx.append({k = "puff", x = u.x + 16, y = u.y + 6, t = 0.5})
		"leech":
			var g := SelfHeal.start_leech(u, k, aggro, force)
			if not g:
				return false
			Kit.skill_blow(u, g, k.hit)
		_:
			return ClassSkills.class_skill(u, k, aggro, force)
	return true


static func _shadow(u: F.Body, k: Dictionary) -> void:
	var o := F.Body.new()
	o.clone = true
	o.c = u.c
	o.name = u.name + "’s shadow"
	o.beh = "melee"
	o.x = u.x + 16
	o.y = u.y + 6
	o.hp = u.max * k["pow"]
	o.max = o.hp
	o.atk = u.atk * k["pow"]
	o.def = u.def
	o.life = k.dur
	o.face = u.face
	F.R.clones.append(o)


## The spells whose bolts have now reached their monsters do their work (every step of a battle).
static func raid_land() -> void:
	var R := F.R
	if not R.landing:
		return
	var due := R.landing.filter(func(l: Dictionary) -> bool: return l.at <= R.t)
	if not due:
		return
	R.landing = R.landing.filter(func(l: Dictionary) -> bool: return l.at > R.t)
	for l: Dictionary in due:
		var g: Variant = l.g
		# (The mark on the ground shows even where every monster dodged.)
		if l.has("mark"):
			var m := {"k": "ring", "x": g.x, "y": g.y, "t": 0.45, "as": "spell"}
			m.merge(l.mark, true)
			R.fx.append(m)
			ClassSkills.spell_ground(l.u, l.ground, g)
		elif not g.dead:
			RaidHits.raid_hurt_gob(g, l.dmg, l.u, "")
			if g.dead:
				continue
			if l.get("dot"):
				g.dots.append(l.dot)
			if l.get("slow"):
				g.slow = maxf(g.slow, l.slow)
			if l.get("breaks"):
				RaidCasts.break_cast(g)
			if l.get("touch"):
				ClassSkills.spell_touch(l.u, l.touch, g, l.from)


## How strong u's element is on monster g now.
static func _strong(u: F.Body, g: F.Body) -> float:
	var el: Variant = u.c.get("el")
	return (
		(Combat.el_mul(el, g.family if g.family else F.R.mon) if el else 1.0) * RaidHits.raid_buff_mul()
		* arc_mul(u.c)
	)


## Extra magic damage from arcane study: times this (arcMul of js/town.js).
static func arc_mul(c: Dictionary) -> float:
	return 1.0 + Tables.of("buildings").TOWER.spellPow * (Units.j_lv(c, "arcane") - 1.0)


## Spells can miss like any ranged shot: each monster dodges on its own. One that does not is hurt as the bolt reaches
## it (raid_land); more: what else the spell leaves on it.
static func _throw_at(u: F.Body, g: F.Body, p: float, more: Dictionary) -> void:
	if RaidHits.raid_shot_lands(u, g):
		more.merge({
			at = F.R.t + SPELL_LANDS, u = u, g = g,
			dmg = maxf(1, u.atk * p * _strong(u, g) * Tables.RAID.heroDmg),
		})
		F.R.landing.append(more)


## A mage casts the strongest ready spell from their elemental path that fits the fight.
static func raid_mage(u: F.Body, aggro: Array, only := "") -> bool:
	if u.scd > 0:
		return false
	var R := F.R
	var RAID := Tables.RAID
	var force := only != ""
	# By themselves they keep back the mana to Blink out of trouble (which no path has).
	var kept := 0.0
	if not force and PathFight.walks(u) == null and u.c.get("dskills") and u.c.dskills.has("blink"):
		kept = Tables.DPS_SKILLS.blink.mp
	var ready := Units.spells_of(u.c).filter(
		func(sp: Dictionary) -> bool:
			return (not force or sp.n == only) and u.hcd.get(sp.n, 0.0) <= 0 and u.mp >= sp.mp + kept
	)
	ready.reverse()
	var col: String = F.RELEM.get(u.c.get("el"), "#fff")
	var seen := RaidMove.unblocked(u, aggro)
	for sp: Dictionary in ready:
		var wide: float = sp.get("range", 0.0)
		var breaks: bool = sp.get("breaks", false)
		var spot: Variant = Aim.aimed_at(u)
		var g: Variant = spot
		if not g and breaks:
			g = RaidCasts.casting_near(u, seen, RAID.shootRange, not force)
		if not g:
			g = RaidMove.raid_nearest_gob(u, seen, RAID.shootRange)
		if not g:
			return false
		var many: bool = sp.type == "volley" or sp.type == "slow"
		var group := [g]
		if spot:
			group = Aim.in_area(spot, wide)
		elif wide:
			group = _within(aggro, g, wide)
		if not force and many and wide > 40 and group.size() < 2:
			continue
		if sp.type == "dot":
			if not force and g.dots.any(func(d: Dictionary) -> bool: return d.id == sp.n):
				continue
			# A dodged spell leaves no burn behind.
			var burn := {
				id = sp.n, amt = u.atk * sp["pow"] * _strong(u, g) * RAID.heroDmg, left = sp.dur, next = 1.0, from = u
			}
			_throw_at(u, g, 1.0, {dot = burn})
		elif many:
			for o: F.Body in group:
				_throw_at(u, o, sp["pow"], {touch = sp, from = g, slow = sp.dur if sp.type == "slow" else 0.0})
		elif sp.type == "chain":
			var hit := [g]
			var cur: Variant = g
			for j in int(sp.jumps):
				var left := aggro.filter(func(o: F.Body) -> bool: return not hit.has(o))
				var nx := RaidMove.raid_nearest_gob(cur, RaidMove.unblocked(cur, left), RAID.leap)
				if not nx:
					break
				hit.append(nx)
				R.fx.append({k = "bolt", x = cur.x, y = cur.y, x2 = nx.x, y2 = nx.y, t = 0.25, col = col})
				cur = nx
			for o: F.Body in hit:
				_throw_at(u, o, sp["pow"], {touch = sp, from = g, breaks = breaks})
		else:
			continue
		R.fx.append({k = "bolt", x = u.x, y = u.y, x2 = g.x, y2 = g.y, t = 0.25, col = col})
		R.landing.append({
			at = R.t + SPELL_LANDS, u = u, g = g, ground = sp,
			mark = {r = maxf(20, wide), col = col, el = u.c.get("el")},
		})
		Kit.skill_used(u, sp, sp.n, sp.n, "spell:" + sp.type)
		return true
	return false


static func raid_skill(u: F.Body, aggro: Array) -> bool:
	# (Whoever walks a path has its skills in place of their own.)
	if PathFight.walks(u) != null:
		return PathSkills.path_turn(u, aggro)
	# (A mage's own two skills are a way out of trouble: they come before the spells.)
	if u.c.role == "damage":
		return raid_dps(u, aggro) or (u.c.get("cls") == "Mage" and raid_mage(u, aggro))
	# (Shield Wall is free: neither an empty mana bar nor a Taunt just now holds it back.)
	if u.beh == "tank":
		return raid_wall(u) or SelfHeal.raid_wind(u, aggro) or RaidCasts.raid_bash(u) or raid_taunt(u, aggro)
	return SupportSkills.raid_support_cast(u, aggro) if u.c.role == "enhancer" or u.c.role == "sabotager" else false


## Tank: Shield Wall halves damage taken for a while. force: the player asked for it.
static func raid_wall(u: F.Body, force := false) -> bool:
	var RAID := Tables.RAID
	if u.wcd > 0 or (not force and u.hp / u.max >= RAID.wallAt):
		return false
	u.wall = RAID.wallTime
	Aggro.draw_on(u, RAID.tankDraw.wall, Aggro.in_earshot(u, RaidFight.raid_aggro()))
	u.wcd = RAID.wallCd
	F.R.fx.append({k = "ring", x = u.x, y = u.y, r = 24, t = 0.6, col = "#9fc4ff"})
	u.tag = Text.t("raid.tag.shieldWall")
	u.tagT = 1.5
	return true


## Tank: Sweeping Slash, a half circle of sword in direction dir (NAN: it aims itself). Every monster inside is hit,
## knocked back a little and turns on the tank. Free, on a short cooldown (RAID.sweep). True if swung.
static func raid_sweep(u: F.Body, dir := NAN) -> bool:
	var W: Dictionary = Tables.RAID.sweep
	if u.ccd > 0.05:
		return false
	var live := F.R.gobs.filter(func(g: F.Body) -> bool: return not g.dead and Delve.delve_shown(g))
	if is_nan(dir):
		dir = RaidOrders.raid_aim_dir(u)
	u.face = dir
	u.ccd = W.cd
	u.calm = 0.0
	var hit := live.filter(
		func(g: F.Body) -> bool:
			return (
				F.rdist(g, u) <= W.r + (14 if g.boss else 6)
				and absf(Kit.turn(dir, Kit.angle(u, g))) <= W.arc / 2
			)
	)
	for g: F.Body in hit:
		Kit.skill_blow(u, g, W["pow"], "")
		g.threat[u] = g.threat.get(u, 0.0) + W.threat
		g.tgt = u
		ClassSkills.shove(g, u, W.push)
		# The blade's edge bursts where it lands, thrown the way the monster is knocked.
		Hooks.emit("fx", "burst", g.x, g.y - 6, "#e6ff8c", 8, 190, Kit.angle(u, g))
	if hit:
		Hooks.emit("fx", "shake", 1.5)
		Hooks.emit("fx", "freeze", 0.05)
	# The tank swings as for a blow of their own, the way they aimed.
	Hooks.emit("fx", "lunge", u, {x = u.x + Num.cs(dir) * 30, y = u.y + Num.sn(dir) * 30})
	F.R.fx.append({k = "sweep", x = u.x, y = u.y, a = dir, r = W.r, arc = W.arc, t = 0.35})
	u.tag = Text.t("raid.ab.sweep")
	u.tagT = 0.8
	return true


## Tank: pulls every monster nearby onto themselves.
static func raid_taunt(u: F.Body, aggro: Array, force := false) -> bool:
	var RAID := Tables.RAID
	var K: Dictionary = RAID.skill.tank
	if u.scd > 0 or u.mp < K.mp:
		return false
	var near := _within(aggro, u, RAID.tauntR)
	if not near or (not force and not near.any(func(g: F.Body) -> bool: return g.tgt != u)):
		return false
	for g: F.Body in near:
		g.taunt = RAID.tauntTime
		g.tgt = u
		g.threat[u] = g.threat.get(u, 0.0) + 50
	F.R.fx.append({"k": "ring", "x": u.x, "y": u.y, "r": RAID.tauntR, "t": 0.6, "col": "#ffb347", "as": "taunt"})
	u.tag = Text.t("raid.tag.taunt")
	u.tagT = 1.2
	u.mp -= K.mp
	u.scd = K.cd
	return true
