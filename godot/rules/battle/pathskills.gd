## The skills of a Guardian's path that have a button (js/pathskills.js): what each does when it is used, by the player
## (raidorders.gd) or by the Guardian's own sense (raidskills.gd), and what the button says of itself. Tables:
## js/pathtables.js.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Aim := preload("res://rules/battle/aim.gd")
const Aggro := preload("res://rules/battle/aggro.gd")
const ClassPick := preload("res://rules/battle/classpick.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")
const Delve := preload("res://rules/battle/delve.gd")
const GoblinTricks := preload("res://rules/battle/goblintricks.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const RaidOrders := preload("res://rules/battle/raidorders.gd")
const RaidSkills := preload("res://rules/battle/raidskills.gd")
const SelfHeal := preload("res://rules/battle/selfheal.gd")
const SupportPick := preload("res://rules/battle/supportpick.gd")
const PathSpells := preload("res://rules/battle/pathspells.gd")
const PathHeals := preload("res://rules/battle/pathheals.gd")
const RedDoctor := preload("res://rules/battle/reddoctor.gd")
const SPIN := PI * 2
const COLOR := {
	vanguard = "#ffd98a", revenant = "#ff6b6b", gravewarden = "#b9a8ff", veilweaver = "#c9d2dc", hellbinder = "#ff7a3c",
	storm_thief = "#8fe3ff", sun_cantor = "#ffe08a", briarsage = "#8fdc7a", red_doctor = "#ff5a6e",
}
const SIGN := {
	"taunt": "📣", "break": "💥", "area": "🗡️", "line": "🌫️", "focus": "⏳", "bind": "⛓️", "name": "⚡", "guard": "🛡️",
	"last": "💚", "heal": "💚", "cleanse": "✨", "circle": "🕯️", "march": "👣", "row": "💚", "seed": "🌱", "vein": "🎯",
	"rescue": "💚",
}


static func _sound(s: String) -> void:
	if not F.R.auto:
		Hooks.emit("sound", s)


static func _circle(at: Variant, r: float, col: String) -> void:
	F.R.fx.append({k = "ring", x = at.x, y = at.y, r = r, t = 0.5, col = col})


static func color_of(u: F.Body) -> String:
	return COLOR.get(u.c.path.id, "#ffd98a")


# ---------- whom a skill takes ----------
static func _live() -> Array:
	var R := F.R
	return R.gobs.filter(func(g: F.Body) -> bool: return not g.dead and R.t >= g.spawnAt and Delve.delve_shown(g))


static func _within(u: F.Body, r: float) -> Array:
	return _live().filter(func(g: F.Body) -> bool: return F.rdist(g, u) <= r + RaidFight.wider(g))


# In a swing `arc` wide the way dir; with no arc, all round.
static func _swung(u: F.Body, K: Dictionary, dir: float) -> Array:
	var arc: float = K.get("arc", SPIN)
	return _within(u, K.r + 6).filter(func(g: F.Body) -> bool: return absf(Kit.turn(dir, Kit.angle(u, g))) <= arc / 2)


# The one a single blow is for: one that casts, then the one they were told to attack, then the nearest. By themselves
# only one that casts.
static func _mark(u: F.Body, K: Dictionary, force: bool) -> F.Body:
	var near := RaidMove.unblocked(u, _within(u, K.r))
	var casting := RaidCasts.casting_near(u, near, INF, not force)
	if casting or not force:
		return casting
	if u.order and u.order.k == "attack" and near.has(u.order.g):
		return u.order.g
	return RaidMove.raid_nearest_gob(u, near)


# (Bosses too lose a cast; only the daze passes them by.)
static func _broken(g: F.Body, K: Dictionary) -> void:
	if K.get("breaks"):
		RaidCasts.break_cast(g)
	if K.get("daze"):
		ClassSkills.daze(g, K.daze)


# ---------- the skills, by job ----------
# (Only a tank's blow that breaks a cast draws the monster onto them.)
static func _angers(u: F.Body, hit: Array) -> void:
	if u.beh == "tank":
		Aggro.draw_on(u, Tables.RAID.tankDraw.bash, hit)


static func _taunt(u: F.Body, K: Dictionary, id: String, force: bool) -> bool:
	var RAID := Tables.RAID
	var aggro := RaidFight.raid_aggro()
	if not RaidSkills.raid_taunt(u, aggro, force):
		return false
	var near := aggro.filter(func(g: F.Body) -> bool: return F.rdist(g, u) < RAID.tauntR)
	for g: F.Body in near:
		if K.has("cow"):
			g.cowed = K.last
			g.cowedBy = u
			g.cowedTo = K.cow
		if K.has("slow"):
			PathFight.drag(g, K.slow, K.last)
	if K.has("pulls"):
		var far := Num.steady(
			near.filter(func(g: F.Body) -> bool: return not g.boss and F.rdist(g, u) > 40),
			func(a: F.Body, b: F.Body) -> bool: return F.rdist(a, u) < F.rdist(b, u)
		)
		for g: F.Body in far.slice(0, int(K.pulls)):
			ClassSkills.shove(g, u, -F.rdist(g, u))
	if K.has("pact"):
		u.pact = {id = id, left = K.last, share = K.pact, room = u.max * K.most, r = K.r}
	return true


static func _break(u: F.Body, K: Dictionary, id: String, force: bool, dir: float) -> bool:
	var R := F.R
	var RAID := Tables.RAID
	if K.has("dash"):
		if GoblinTricks.held_fast(u):
			return false  # (caught in a snare nobody runs)
		var foes := _live()
		var g: F.Body = RaidCasts.casting_near(u, RaidMove.unblocked(u, foes), K.dash, not force)
		if not g and force:
			var got: Variant = ClassPick.takes(u, {type = "rush", reach = K.dash}, foes, Aim.aimed_at(u), true)
			g = got.g if got else null
		if not g:
			return false
		if u == R.lead:
			Delve.walk_over()
		# (classskills.gd runs them there; what lands with the blow: rush_lands.)
		u.rush = {"g": g, "pow": K["pow"], "push": 0.0, "from": {x = u.x, y = u.y}, "end": R.t + 0.8, "as": id}
		_sound("rush")
		return true
	if K.has("arc"):
		var at: F.Body = null if force else _mark(u, K, false)
		if not force and not at:
			return false
		var way := dir if not is_nan(dir) else Kit.angle(u, at) if at else RaidOrders.raid_aim_dir(u)
		var hit := _swung(u, K, way)
		if not hit:
			return false
		u.face = way
		for g: F.Body in hit:
			_broken(g, K)
			Kit.skill_blow(u, g, K["pow"])
		_angers(u, hit)
		_swing(u, K, way)
		return true
	var one := _mark(u, K, force)
	if not one:
		return false
	u.face = Kit.angle(u, one)
	Hooks.emit("fx", "lunge", u, one)
	if K.has("marks"):
		one.marked = K.last
		one.markedBy = u
		one.markedFor = K.marks
	_broken(one, K)
	if K.get("pull"):
		ClassSkills.shove(one, u, -F.rdist(one, u))
	Kit.skill_blow(u, one, K["pow"])
	_angers(u, [one])
	_circle(one, 20, color_of(u))
	return true


static func _area(u: F.Body, K: Dictionary, id: String, force: bool, dir: float) -> bool:
	# (As Sweeping Slash: the player's alone.)
	if not force:
		return false
	var way := dir if not is_nan(dir) else RaidOrders.raid_aim_dir(u)
	var hit := _swung(u, K, way)
	var more: Variant = K.get("also") if hit and not (u.hcd.get("+" + id, 0.0) > 0) else null
	var push: Variant = K.get("always", {}).get("push")
	u.face = way
	for g: F.Body in hit:
		Kit.skill_blow(u, g, K["pow"], "")
		g.threat[u] = g.threat.get(u, 0.0) + Tables.RAID.sweep.threat
		g.tgt = u
		if push:
			ClassSkills.shove(g, u, push)
		if more and more.has("slow"):
			PathFight.drag(g, more.slow, more.last)
		if more and more.has("root") and not g.boss:
			g.pin = maxf(g.pin, more.root)
		Hooks.emit("fx", "burst", g.x, g.y - 6, color_of(u), 8, 190, Kit.angle(u, g))
	if hit:
		Hooks.emit("fx", "shake", 1.5)
		Hooks.emit("fx", "freeze", 0.05)
	if more:
		u.hcd["+" + id] = K.rest
		if more.has("clear"):
			PathFight.clear_debt(u, u.max * more.clear * minf(more.most, hit.size()))
		if more.has("barrier"):
			PathFight.barrier(u, more.barrier, more.last, id)
		if more.has("bells"):
			PathFight.ring(u, int(more.bells))
	_swing(u, K, way)
	return true


static func _guard(u: F.Body, K: Dictionary, id: String, force: bool) -> bool:
	var RAID := Tables.RAID
	if not force and u.hp / u.max >= RAID.wallAt:
		return false
	var M: Variant = GuardPath.mastery_of(u.c)
	if K.has("takes"):
		var wide: Dictionary = M if M and M.id == "vanguard_bulwark" else K
		u.fort = {id = id, left = K.last, takes = K.takes, ally = wide.ally if K.has("ally") else 0.0, r = wide.get("r", 0.0)}
		if u.fort.ally:
			_circle(u, u.fort.r, color_of(u))
	if K.has("undo"):
		PathFight.clear_debt(u, PathFight.debt_of(u) * K.undo)
	if K.has("barrier"):
		var n := u.bells
		var each: float = GuardPath.path_of(u.c).passive.each[GuardPath.path_rank(u.c) - 1]
		u.bells = 0
		PathFight.barrier(u, K.barrier + n * each, K.last, id)
		if M and M.id == "gravewarden_shelter" and n >= M.bells:
			for o: F.Body in RaidFight.raid_alive():
				if o != u and F.rdist(o, u) <= M.r:
					PathFight.barrier(o, M.barrier, M.last, id)
	Aggro.draw_on(u, RAID.tankDraw.wall, Aggro.in_earshot(u, RaidFight.raid_aggro()))
	_circle(u, 24, "#9fc4ff")
	_sound("grit")
	return true


static func _last(u: F.Body, K: Dictionary, id: String, force: bool) -> bool:
	var R := F.R
	var W: Dictionary = Tables.TANK_SKILLS.wind
	if not force and (u.hp / u.max >= W.at or not SelfHeal.worth_it(u, RaidFight.raid_aggro())):
		return false
	# (Second Wind once, as it is for every Guardian: its wait is this skill's.)
	SelfHeal.wind_blows(u, W, RaidFight.raid_aggro())
	if K.has("takes"):
		u.firm = {id = id, left = K.last, takes = K.takes}
	if K.has("undo"):
		PathFight.clear_debt(u, PathFight.debt_of(u) * K.undo)
	if K.has("saves"):
		u.refuse = {id = id, left = K.saves}
	if K.has("pow"):
		var n := u.bells
		var M: Variant = GuardPath.mastery_of(u.c)
		u.bells = 0
		for g: F.Body in _within(u, K.r):
			Kit.skill_blow(u, g, K["pow"] + n * K.bell)
		_circle(u, K.r, color_of(u))
		if M and M.id == "gravewarden_last_toll" and n >= M.bells:
			R.tolls.append({"u": u, "x": u.x, "y": u.y, "r": K.r, "at": R.t + M.after, "pow": M["pow"]})
	return true


static func _swing(u: F.Body, K: Dictionary, dir: float) -> void:
	Hooks.emit("fx", "lunge", u, {x = u.x + Num.cs(dir) * 30, y = u.y + Num.sn(dir) * 30})
	F.R.fx.append({k = "sweep", x = u.x, y = u.y, a = dir, r = K.r, arc = K.get("arc", SPIN), t = 0.35})


## A run at monster g (Shield Rush, Grave Step) has reached it; the blow itself follows.
static func rush_lands(u: F.Body, g: F.Body, id: String) -> void:
	var K: Dictionary = GuardPath.skills()[id]
	_broken(g, K)
	if K.has("clear"):
		PathFight.clear_debt(u, u.max * K.clear)
	_angers(u, [g])


# ---------- using one ----------
## Seconds until champion u can use skill id again (their taunt waits as every Taunt does).
static func path_wait(u: F.Body, id: String) -> float:
	var K: Dictionary = GuardPath.skills()[id]
	return maxf(maxf(maxf(0, u.scd if K.job == "taunt" else u.hcd.get(id, 0.0)), u.scd if K.get("spell") else 0.0), u.hgcd if K.get("mend") else 0.0)


## Champion u uses skill id of their path. force: the player asked for it; dir: the way they aimed a swing (NAN: it
## aims itself). True if it was used.
static func cast_path(u: F.Body, id: String, force: bool, dir := NAN) -> bool:
	var K: Dictionary = GuardPath.skills()[id]
	if (K.get("shield") and not RaidCasts.has_shield(u)) or path_wait(u, id) > 0.05:
		return false
	if not force and not RedDoctor.called_for(u, K):
		return false
	var used := false
	match "mend" if K.get("mend") else "spell" if K.get("spell") else K.job:
		"mend":
			used = PathHeals.cast_mend(u, id, K, force)
		"spell":
			# (A spell's harm may heal a friend: one cast, one heal, reddoctor.gd.)
			var landed := RedDoctor.drawing(u, K)
			used = PathSpells.cast_spell(u, id, force, color_of(u), dir)
			landed.call()
		"taunt":
			used = _taunt(u, K, id, force)
		"break":
			used = _break(u, K, id, force, dir)
		"area":
			used = _area(u, K, id, force, dir)
		"guard":
			used = _guard(u, K, id, force)
		"last":
			used = _last(u, K, id, force)
	if not used:
		return false
	if K.job != "taunt":
		u.hcd[id] = K.cd
	if K.job != "guard":
		u.calm = 0.0
	u.tag = K.n
	u.tagT = 1.2
	Kit.counted("path:" + id)
	return true


## What one with a path does by themselves, in the order of their class (`turn` in PATH_CLASSES).
static func path_turn(u: F.Body, aggro: Array) -> bool:
	var bar := GuardPath.path_slots(u.c)
	var last := GuardPath.ultimate_of(u.c)
	for job: String in GuardPath.classes()[GuardPath.path_of(u.c).of].turn:
		# (Until the ultimate, what stood in its place: a Guardian's Second Wind, a Mage's great spell. A healer's Choir
		# of Dawn is cast with their heals: raidheals.gd.)
		if job == "last":
			if cast_path(u, last, false) if last else (SelfHeal.raid_wind(u, aggro) or RaidSkills.raid_mage(u, aggro)):
				return true
		elif bar.any(func(id: String) -> bool: return GuardPath.skills()[id].job == job and cast_path(u, id, false)):
			return true
	return false


## The player tapped a skill that breaks casts, and the monster casting is out of its reach: the guardian goes up to it.
static func run_to_break(u: F.Body, id: String) -> bool:
	var K: Dictionary = GuardPath.skills()[id]
	if K.job != "break" or K.get("spell"):
		return false
	var g := RaidCasts.casting_near(u, _live(), Tables.RAID.bash.seek)
	if not g or F.rdist(g, u) <= K.get("dash", K.get("r")) + RaidFight.wider(g):
		return false
	u.order = {k = "attack", g = g, bash = id}
	return true


## Under such an order: uses it once there.
static func break_on_arrival(u: F.Body, order: Dictionary) -> void:
	var K: Dictionary = GuardPath.skills()[order.bash]
	if F.rdist(order.g, u) > K.get("dash", K.get("r")) + RaidFight.wider(order.g):
		return
	if cast_path(u, order.bash, true, Kit.angle(u, order.g) if K.has("arc") else NAN):
		order.bash = false


# ---------- on the wheel ----------
## The buttons of one with a path: its signature, the three they chose, the ultimate. (A Guardian's Second Wind, until
## then, is raidorders.gd's.)
static func path_abilities(u: F.Body) -> Array:
	var ids := GuardPath.path_slots(u.c).slice(1)
	ids.append(GuardPath.ultimate_of(u.c))
	var out := []
	for id: String in ids:
		if id == "":
			continue
		var K: Dictionary = GuardPath.skills()[id]
		var r: Variant = Tables.RAID.tauntR if K.job == "taunt" else K.get("dash", K.get("r"))
		var a := {
			id = "p:" + id, e = SIGN[K.job], n = K.n, d = K.d, cd = K.cd, breaks = K.get("breaks", false),
			lacks = Text.t("raid.ab.bare", {skill = K.n}) if K.get("shield") and not RaidCasts.has_shield(u) else "",
			wait = func() -> float: return path_wait(u, id),
		}
		var spell: Variant = K.get("spell")
		if spell == "ward" and PathSpells.walled(u, K):
			a.lacks = Text.t("raid.ab.walled")
		if K.get("mend"):
			var ring: Variant = PathHeals.mend_ring(K, color_of(u))
			if ring:
				a.ring = ring
		elif spell and not spell in ["ward", "cone"]:
			a.ring = {r = K.r if spell == "self" else Tables.RAID.shootRange, col = color_of(u)}
			if spell == "area":
				a.ring.merge({area = K.r, spot = true, across = K.get("across")})
			if spell == "line":
				a.ring.merge({wide = K.wide, spot = "line"})
			a.ring.look = func(at: Variant) -> Variant: return PathSpells.spell_takes(u, K, true, at, true)
		elif r:
			a.ring = {r = r, col = color_of(u)}
			if K.has("arc"):
				a.ring.arc = K.arc
		elif K.job == "last":
			a.ring = SupportPick.wind_ring(u)
		out.append(a)
	return out
