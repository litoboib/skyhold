## What champions do on the player's orders in a battle (js/raidorders.js): a healer's long heal, carrying out an order,
## using a bag item, the abilities a champion can cast by hand (with the reach each shows) and casting them.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const PathSkills := preload("res://rules/battle/pathskills.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Text := preload("res://rules/core/text.gd")
const Units := preload("res://rules/core/units.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Aim := preload("res://rules/battle/aim.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")
const Delve := preload("res://rules/battle/delve.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const FreeShot := preload("res://rules/battle/freeshot.gd")
const GoblinTricks := preload("res://rules/battle/goblintricks.gd")
const Pack := preload("res://rules/battle/pack.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHeals := preload("res://rules/battle/raidheals.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const RaidSkills := preload("res://rules/battle/raidskills.gd")
const SelfHeal := preload("res://rules/battle/selfheal.gd")
const SupportPick := preload("res://rules/battle/supportpick.gd")
const SupportSkills := preload("res://rules/battle/supportskills.gd")


## A healer's long heal: keeps casting, or is interrupted by a monster in reach (nd away).
static func raid_cast_tick(u: F.Body, nd: float, dt: float) -> bool:
	if not u.cast:
		return false
	if nd < Tables.RAID.kiteAt or u.cast.tgt.dead:
		u.tag = Text.t("raid.tag.interrupted")
		u.tagT = 1.0
		u.cast = null
		return false
	u.cast.left -= dt
	u.state = "cast"
	if u.cast.left <= 0:
		RaidHeals.raid_heal_unit(u, u.cast.tgt, u.cast.amt)
		u.cast = null
	return true


static func _by_hand(u: F.Body) -> bool:
	return u.beh == "tank" or u.beh == "melee"


static func _reach(u: F.Body, g: F.Body) -> float:
	return 26 + RaidFight.wider(g) if _by_hand(u) else Tables.RAID.shootRange


## Carries out a player's order. False when the champion should act on their own.
static func raid_order(u: F.Body, aggro: Array, alive: Array, fighting: bool, dt: float) -> bool:
	var R := F.R
	var o: Dictionary = u.order
	if o.k == "attack":
		var g: F.Body = o.g
		if g.dead:
			u.order = null
			return false
		# (Healers go on healing: "everyone on that one" is for their shots.)
		var heals := u.beh == "healer" and RaidCasts.casts_alone(u)
		if heals:
			var close := RaidMove.raid_nearest_gob(u, aggro)
			if raid_cast_tick(u, F.rdist(u, close) if close else INF, dt):
				return true
		u.cast = null
		if o.get("bash"):
			RaidCasts.bash_on_arrival(u, o)
		if RaidCasts.casts_alone(u) and fighting:
			RaidSkills.raid_skill(u, aggro)
		if g.dead:
			u.order = null
			return true
		if GoblinTricks.round_shield(u, [g], dt):
			return true
		if heals and RaidHeals.raid_heal(u, alive, aggro):
			return true
		if F.rdist(u, g) > _reach(u, g) * 0.9 or (not _by_hand(u) and not DelveWalk.d_clear(u, g)):
			RaidMove.raid_move_to(u, g.x, g.y, u.spd, dt)
		elif u.cd <= 0:
			RaidHits.raid_strike(u, g)
			u.cd = PathFight.pace_of(u)
		u.state = "attack"
		return true
	if o.k == "move":
		u.cast = null
		if RaidMove.raid_move_to(u, o.x, o.y, u.spd * 1.05, dt):
			o.k = "hold"
			o.idle = 0.0
		u.state = "move"
		return true
	# Hold: fight from this spot without chasing; let go once the area is quiet for a while.
	o.idle = 0.0 if fighting else o.get("idle", 0.0) + dt
	# While exploring, a champion holds where you put them until the party moves on. So does one placed before a town's
	# defense began, until told otherwise.
	if o.idle > 3 and not o.get("placed") and not (R.ex and not R.auto):
		u.order = null
		return false
	if F.rdist(u, o) > 12:
		RaidMove.raid_move_to(u, o.x, o.y, u.spd, dt)
	u.state = "holdpos"
	if not fighting:
		return true
	var near := RaidMove.raid_nearest_gob(u, aggro)
	var nd := F.rdist(u, near) if near else INF
	if raid_cast_tick(u, nd, dt):
		return true
	if RaidCasts.casts_alone(u):
		RaidSkills.raid_skill(u, aggro)
	if u.beh == "healer" and RaidCasts.casts_alone(u) and RaidHeals.raid_heal(u, alive, aggro):
		return true
	var foe := near if _by_hand(u) else RaidMove.raid_nearest_gob(u, RaidMove.unblocked(u, aggro))
	if u.cd <= 0 and foe and not foe.dead and F.rdist(u, foe) <= _reach(u, foe):
		RaidHits.raid_strike(u, foe)
		u.cd = PathFight.pace_of(u)
	return true


## Uses the consumable in bag slot i. Gives '' or why it could not be used.
static func raid_use_item(u: F.Body, i: int) -> String:
	var R := F.R
	var RAID := Tables.RAID
	var it: Variant = u.c.inv[i]
	if not it or not Tables.CONSUMABLE.has(it.k) or u.dead or R.over:
		return ""
	var k: Dictionary = Tables.CONSUMABLE[it.k]
	if u.bagCd > 0:
		return Text.t("raid.moment", {name = u.name})
	if k.get("heal") and u.hp >= u.max:
		return Text.t("raid.fullHp", {name = u.name})
	if k.get("mana") and u.mp >= u.mmax:
		return Text.t("raid.fullMp", {name = u.name})
	if k.get("bomb"):
		var g := RaidMove.raid_nearest_gob(u, Aim.in_area(u, RAID.shootRange))
		if not g:
			return Text.t("raid.noMonster")
		for o: F.Body in Aim.in_area(g, k.range):
			RaidHits.raid_hurt_gob(o, u.atk * k.bomb * RAID.heroDmg, u, "crit")
		R.fx.append({k = "bolt", x = u.x, y = u.y, x2 = g.x, y2 = g.y, t = 0.25, col = "#ff7b22"})
		R.fx.append({k = "ring", x = g.x, y = g.y, r = k.range, t = 0.5, col = "#ff7b22"})
	if k.get("heal"):
		var a := Num.jsround(u.max * k.heal)
		u.hp = minf(u.max, u.hp + a)
		R.txt.append({x = u.x, y = u.y - 18, s = "+" + Num.shown(a), col = "#7dffa8", t = 0.9})
		R.fx.append({k = "heal", x = u.x, y = u.y, t = 0.6})
	if k.get("mana"):
		var was := u.mp
		u.mp = minf(u.mmax, u.mp + k.mana)
		# (A spell cast in the same moment still shows as mana spent: calm_step.)
		if not is_nan(u.mpWas):
			u.mpWas += u.mp - was
		R.txt.append({x = u.x, y = u.y - 18, s = "+" + Num.shown(k.mana), col = "#8ab8ff", t = 0.9})
	if k.get("ward"):
		u.wall = maxf(u.wall, k.ward)
		R.fx.append({k = "ring", x = u.x, y = u.y, r = 24, t = 0.6, col = "#c9b48a"})
	R.used[it.k] = R.used.get(it.k, 0) + 1
	it.q -= 1
	Pack.repack(F.R)
	if it.q <= 0:
		u.c.inv[i] = null
	u.bagCd = Tables.BAG.cd
	u.tag = k.n
	u.tagT = 1.2
	return ""


## Where a damage skill reaches (r, around the champion) and the area it hits (area, around its target), for the ring
## shown on the ground; null: none.
static func raid_dps_ring(u: F.Body, k: Dictionary) -> Variant:
	const COL := "#ff8a5a"
	if k.type == "cleave":
		return {r = k.range, col = COL}
	var own: Variant = ClassSkills.class_ring(u, k)
	if not own:
		if k.type == "volley" or k.get("aim"):
			own = {r = Tables.RAID.hand if u.beh == "melee" else Tables.RAID.shootRange, area = k.get("range"), col = COL}
		elif k.type == "clone":
			return {r = k.reach, col = "#b69cff"}
		else:
			return null
	own.merge(Aim.aim_ring(k), true)
	return own


## The ring shown under a selected champion when no ability is being previewed, or null.
static func raid_base_ring(u: F.Body) -> Variant:
	if u.beh == "healer":
		var r := 0.0
		for id: String in u.c.heals if u.c.get("heals") else ["mend"]:
			r = maxf(r, RaidHeals.heal_reach(Tables.HEAL_SKILLS.get(id, {})))
		return {r = r, col = "#7dffa8", heal = 1}
	return {r = Tables.RAID.shootRange, col = "#ffe9a8"} if u.beh == "ranged" else null


static func raid_item_ring(u: F.Body, i: int) -> Variant:
	var it: Variant = u.c.inv[i]
	var k: Dictionary = Tables.CONSUMABLE.get(it.k, {}) if it else {}
	return {r = Tables.RAID.shootRange, area = k.range, col = "#ff7b22"} if k.get("bomb") else null


## Where an aimed ability points before the player moves their thumb: at the nearest monster in sight, else where the
## champion faces.
static func raid_aim_dir(u: F.Body) -> float:
	var shown := F.R.gobs.filter(func(o: F.Body) -> bool: return not o.dead and Delve.delve_shown(o))
	var g := RaidMove.raid_nearest_gob(u, shown, Tables.RAID.sweep.r * 2)
	return Kit.angle(u, g) if g else u.face


static func _waits(u: F.Body, id: String, also: String) -> Callable:
	return func() -> float: return maxf(u.hcd.get(id, 0.0), u.get(also))


static func _wait(u: F.Body, field: String) -> Callable:
	return func() -> float: return maxf(0, u.get(field))


## Every ability this champion can cast by hand: {id, e, n, d, mp, cd, ring, breaks, wait: seconds until it can be used}.
static func raid_abilities(u: F.Body) -> Array:
	var RAID := Tables.RAID
	var c := u.c
	var out := []
	# (Whoever walks a path has its skills in place of their own, pathskills.gd.)
	var path := PathFight.walks(u) != null
	if path:
		out.append_array(PathSkills.path_abilities(u))
	match "" if path and c.role in ["healer", "enhancer", "sabotager"] else c.role:
		"healer":
			# The Shield Bubble comes first (always on the wheel): tap it, then an ally.
			out.append({
				id = "b:bubble", e = "💠", n = Text.t("raid.ab.bubble"), d = Text.t("raid.ab.bubbleNote"),
				mp = RAID.bubble.mp, cd = RAID.bubble.cd, wait = _wait(u, "bcd"),
				ring = {r = RAID.bubble.r, col = "#8fd8ff", heal = 1, pick = 1},
			})
			for id: String in c.heals if c.get("heals") else ["mend"]:
				if Tables.HEAL_SKILLS.has(id):
					var k: Dictionary = Tables.HEAL_SKILLS[id]
					out.append({
						id = "h:" + id, e = "💚", n = k.n, d = k.d, mp = k.mp, cd = k.cd,
						ring = SupportPick.heal_ring(u, k), wait = _waits(u, id, "hgcd"),
					})
		"damage":
			# (On a path, the strongest of them until its ultimate.)
			for sp: Dictionary in Units.spells_of(c):
				var ring := {
					r = RAID.shootRange, area = RAID.leap if sp.type == "chain" else sp.get("range"),
					col = F.RELEM.get(c.get("el"), "#ffffff"),
				}
				ring.merge(Aim.aim_ring(sp))
				out.append({
					id = "m:" + sp.n, e = Tables.ELS.get(c.get("el"), {e = "✨"}).e, n = sp.n, d = sp.d, mp = sp.mp,
					cd = sp.cd, breaks = sp.get("breaks", false), ring = ring, wait = _waits(u, sp.n, "scd"),
				})
			for id: String in c.dskills if c.get("dskills") and not path else []:
				if Tables.DPS_SKILLS.has(id):
					var k: Dictionary = Tables.DPS_SKILLS[id]
					out.append({
						id = "d:" + id, e = "⚔️", n = k.n, d = k.d, mp = k.mp, cd = k.cd,
						breaks = k.get("breaks", false), ring = raid_dps_ring(u, k), wait = _waits(u, id, "scd"),
					})
		"tank":
			if not path:
				out.append({
					id = "t:taunt", e = "📣", n = Text.t("raid.ab.taunt"), d = Text.t("raid.ab.tauntNote"),
					ring = {r = RAID.tauntR, col = "#ffb347"}, mp = RAID.skill.tank.mp, cd = RAID.skill.tank.cd,
					wait = _wait(u, "scd"),
				})
				out.append({
					id = "c:sweep", e = "🗡️", n = Text.t("raid.ab.sweep"), d = Text.t("raid.ab.sweepNote"),
					ring = {r = RAID.sweep.r, col = "#6fb6ff", arc = RAID.sweep.arc}, mp = 0.0, cd = RAID.sweep.cd,
					wait = _wait(u, "ccd"),
				})
				out.append({
					id = "k:bash", e = "💥", n = Text.t("raid.ab.bash"), d = Text.t("raid.ab.bashNote"),
					ring = {r = RAID.bash.r, col = "#ffe9a8"}, mp = RAID.bash.mp, cd = RAID.bash.cd, breaks = true,
					lacks = "" if RaidCasts.bashes(u) else Text.t("raid.ab.bashBare"), wait = _wait(u, "kcd"),
				})
			var wind := SelfHeal.wind_of(c)
			if wind and not (path and GuardPath.ultimate_of(c)):
				var K: Dictionary = Tables.TANK_SKILLS[wind]
				out.append({
					id = "r:" + wind, e = "💚", n = K.n, d = K.d, mp = K.mp, cd = K.cd,
					ring = SupportPick.wind_ring(u), wait = _wait(u, "rcd"),
				})
			# (Last of the tank's: where they have five, it stands beside the wheel of four.)
			if not path:
				out.append({
					id = "w:wall", e = "🛡️", n = Text.t("raid.tag.shieldWall"), d = Text.t("raid.ab.wallNote"), mp = 0.0,
					cd = RAID.wallCd, wait = _wait(u, "wcd"),
				})
		"enhancer", "sabotager":
			for k: String in SupportSkills.support_of(c):
				var use: Dictionary = Tables.SUPPORT_USE[k]
				out.append({
					id = "s:" + k, e = "✨" if c.role == "enhancer" else "🌀", n = k, d = Tables.DESC.get(k, ""),
					mp = use.mp, cd = use.cd, breaks = use.get("breaks", false), ring = SupportPick.support_ring(u, k),
					wait = _waits(u, k, "scd"),
				})
	return out


## Casts an ability the player tapped. Gives '' or why it could not be cast. dir: for an aimed ability (Sweeping
## Slash), the angle the player aimed it (NAN: it aims itself). to: for one cast on an ally (Shield Bubble), who (null:
## the most hurt in reach). at: for an area skill, the spot it was aimed at (null: it aims itself).
static func raid_cast(u: F.Body, id: String, dir := NAN, to: F.Body = null, at: Variant = null) -> String:
	if at:
		return Aim.cast_at(u, id, at)
	var a: Variant = F.first(raid_abilities(u), func(x: Dictionary) -> bool: return x.id == id)
	if not a:
		return ""
	var no: Variant = raid_cant_cast(u, a)
	if no != "":
		return no if no else ""
	var aggro := RaidFight.raid_aggro()
	var k := id.substr(2)
	var ok := false
	match id[0]:
		"h":
			ok = RaidHeals.raid_heal(u, RaidFight.raid_alive(), aggro, k)
		"m":
			ok = RaidSkills.raid_mage(u, aggro, k)
		"d":
			ok = RaidSkills.raid_dps(u, aggro, k)
		"w":
			ok = RaidSkills.raid_wall(u, true)
		"r":
			ok = SupportPick.winded(u) and SelfHeal.raid_wind(u, aggro, true)
		"c":
			ok = RaidSkills.raid_sweep(u, dir)
		"b":
			ok = RaidHeals.raid_bubble(u, to)
		"t":
			ok = RaidSkills.raid_taunt(u, aggro, true)
		"k":
			ok = RaidCasts.run_to_bash(u) or RaidCasts.raid_bash(u, true)
		"s":
			ok = SupportSkills.raid_support_cast(u, aggro, k)
		"p":
			ok = (is_nan(dir) and PathSkills.run_to_break(u, k)) or PathSkills.cast_path(u, k, true, dir)
	if ok:
		return ""
	var why := ClassSkills.class_why(id)
	if not why:
		why = SupportPick.rest_why(id)
	return why if why else Text.t("raid.noAlly" if id[0] == "h" or id[0] == "b" else "raid.noMonster")


## Why champion u cannot cast ability a now ('' if they can; null if the battle is over).
static func raid_cant_cast(u: F.Body, a: Dictionary) -> Variant:
	if u.dead or F.R.over:
		return null
	if a.get("lacks"):
		return a.lacks
	if u.cast:
		return Text.t("raid.busy", {name = u.name})
	if a.wait.call() > 0.05:
		return Text.t("raid.notReady", {skill = a.n})
	if u.mp < a.mp:
		return Text.t("raid.noMana")
	return ""


## The big attack button, tapped: one swing or shot of whoever has it, from where they stand. way: the angle the player
## steers, if they do (an Archer, a Mage or a Necromancer who leads keeps to the way they face).
static func raid_attack(u: F.Body, way := NAN) -> void:
	if u and u == FreeShot.presser() and FreeShot.raid_fire(true, NAN if FreeShot.aims_own(u) else way):
		FreeShot.raid_fire(false)


## Orders a champion to walk to a spot (the stick, or the arrow keys).
static func raid_order_move(s: F.Body, x: float, y: float) -> void:
	var to: Variant = DelveWalk.d_snap(x, y, true)
	if not to:
		RaidFight.raid_toast(Text.t("raid.noWay"))
		return
	s.retreat = false
	s.cast = null
	s.order = {k = "move", x = to.x, y = to.y, placed = F.R.brief != ""}
	s.tag = Text.t("raid.state.move")
	s.tagT = 0.8


## Picks champion u (null: nobody; raidSelect in js/raidcontrol.js). Exploring, whoever is picked leads the party at once; in
## other battles they wait for orders, and picking them again lets them go back to acting on their own.
static func raid_select(u: F.Body) -> void:
	var R := F.R
	if u and R.ex and not R.auto:
		if R.lead != u:
			RaidFight.raid_toast(Text.t("raid.leads", {name = u.name}))
		R.lead = u
		u.order = null
		u.home = null
		u.post = null
		u = null
	elif u and u == R.sel:
		u.order = null
		u = null
	R.sel = u
