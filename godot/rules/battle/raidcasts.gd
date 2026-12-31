## Fights where watching pays (js/raidcasts.js): who the player leads and whose skills wait for them, how the others
## step out of the red circles, the monsters' casts and what breaks them, the tank's Shield Bash, and the goblins with a
## trick of their own (`trick` in js/monsters.js). Numbers: RAID.circle, bash, chant and fuse.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const PathSkills := preload("res://rules/battle/pathskills.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Aggro := preload("res://rules/battle/aggro.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Combat := preload("res://rules/battle/combat.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")
const Delve := preload("res://rules/battle/delve.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const GoblinTricks := preload("res://rules/battle/goblintricks.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const RoadSide := preload("res://rules/battle/roadside.gd")
const SupportSkills := preload("res://rules/battle/supportskills.gd")
const READ := 3.5  # a lesson another message wiped away before it could be read (game seconds) is told again


# ---------- who the player leads ----------
## Whether the player steers champion u: the one picked, else (exploring) the party's leader. Nobody, in a battle on auto
## and on a trip whose party is left to itself.
static func by_hand(u: F.Body) -> bool:
	var R := F.R
	if R.auto or (R.mist and R.mist.get("auto")):
		return false
	return u == R.sel if R.sel and not R.sel.dead else R.ex and u == R.lead


## Whether u casts by themselves. The one the player leads waits for a tap, unless Settings say otherwise (SET.lead).
static func casts_alone(u: F.Body) -> bool:
	return not u.manual and (State.SET.get("lead") == "self" or not by_hand(u))


static func _learnt(id: String) -> bool:
	return State.SET.has("taught") and State.SET.taught.has(id)


## Tells the player something new, once ever on this phone: id: its line in the wording.
static func teach(id: String) -> void:
	var R := F.R
	# (The opening's street has its own lessons, one at a time.)
	if R.mode == "street" or R.auto or (R.mist and R.mist.get("auto")) or _learnt(id):
		return
	# (One lesson at a time, and none over a red circle's warning or the news that the leader fell: it waits for its
	# next chance.)
	if R.msgT > 0 and [R.lesson, R.fellMsg, Text.t("raid.circle")].has(R.msg):
		return
	taught(id)
	R.lesson = Text.t(id)
	RaidFight.raid_toast(R.lesson)
	R.msgT = 6.0
	R.telling = {id = id, read = R.t + READ}


static func _lesson_step() -> void:
	var R := F.R
	var l: Variant = R.telling
	if not l or (R.t < l.read and R.msg == R.lesson):
		return
	R.telling = null
	if R.t >= l.read:
		return
	State.SET.taught.erase(l.id)
	State.save_set()


## The player has just learned this another way: teach() need not say it.
static func taught(id: String) -> void:
	if _learnt(id):
		return
	if not State.SET.has("taught"):
		State.SET.taught = {}
	State.SET.taught[id] = 1
	State.save_set()


## Once in every step of a battle.
static func casts_step(fighting: bool) -> void:
	var R := F.R
	_lesson_step()
	# (Not over other news, such as who fell: it can wait.)
	if (
		fighting and not R.msgT > 0 and State.SET.get("lead") != "self"
		and R.units.any(func(u: F.Body) -> bool: return not u.dead and by_hand(u))
	):
		teach("raid.teach.lead")


# ---------- stepping out of a red circle ----------
## Whoever the player does not lead sees a circle a little late, differently late each time, then steps out and waits
## there until the blow has landed. Returns true while that is all they do.
static func step_out(u: F.Body, dt: float) -> bool:
	var R := F.R
	var zones := [] if by_hand(u) or (u.order and u.order.k == "move") else Kit.danger_spots()
	if not zones:
		u.wary = null
		u.out = null
		return false
	var z: Variant = Kit.spot_on(u, zones)
	if not z:
		return u.out != null and zones.any(func(o: Dictionary) -> bool: return is_same(o, u.out))
	# (An archer's line is a row of circles, seen once.)
	var late: Array = Tables.RAID.circle.late
	var seen: Dictionary = z.line if z.has("line") else z
	if not u.wary or not is_same(u.wary.z, seen):
		u.wary = {z = seen, at = R.t + late[0] + Dice.rand() * late[1]}
	if R.t < u.wary.at:
		return false
	var p: Variant = _way_out(u, z, zones)
	if not p:
		return false
	u.out = z
	u.cast = null
	RaidMove.raid_move_to(u, p.x, p.y, u.spd, dt)
	u.state = "move"
	return true


## The nearest spot just outside circle z that is in no other circle and can be walked to.
static func _way_out(u: F.Body, z: Dictionary, zones: Array) -> Variant:
	var a := Kit.angle(z, u) if F.rdist(u, z) > 1 else u.face + PI
	var far: float = z.radius + 6
	var free := func(p: Dictionary) -> bool:
		return (
			Kit.on_map(p) and DelveWalk.d_walk(p.x, p.y, true) and DelveWalk.d_clear(u, p)
			and not Kit.spot_on(p, zones)
		)
	# (Out of a half circle there is a second way: back past its straight side.)
	if z.get("half") != null:
		var back := Kit.ahead_of(u, z) + 8
		var p := {x = u.x - Num.cs(z.half) * back, y = u.y - Num.sn(z.half) * back}
		if back < far - F.rdist(u, z) and free.call(p):
			return p
	for turn: float in [0.0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, PI]:
		var p := {x = z.x + Num.cs(a + turn) * far, y = z.y + Num.sn(a + turn) * far}
		if free.call(p):
			return p
	return null


# ---------- casts, and breaking them ----------
## The nearest of these monsters within r of u that is casting. late: seen by one who acts by themselves, so only once
## it has gone on for a while.
static func casting_near(u: F.Body, list: Array, r: float, late := false) -> F.Body:
	var now := F.R.t
	var casts := func(g: F.Body) -> bool:
		return g.cast != null and (not late or now - g.cast.from >= Tables.RAID.breakLate)
	return RaidMove.raid_nearest_gob(u, list.filter(casts), r)


## A skill that breaks casts has landed on monster g.
static func break_cast(g: F.Body) -> void:
	var R := F.R
	if not g.cast or g.dead:
		return
	g.cast = null
	g.chantAt = R.t + Tables.RAID.chant.every
	R.broken += 1
	R.txt.append({x = g.x, y = g.y - 34, s = Text.t("raid.broken"), col = "#d9b3ff", big = true, t = 1.0})
	if not R.auto:
		Hooks.emit("sound", "broken")


## Whether u can use Shield Bash: a tank who holds a shield (the owner, 31 December 2026).
static func bashes(u: F.Body) -> bool:
	return u.beh == "tank" and has_shield(u)


static func has_shield(u: F.Body) -> bool:
	var off: Variant = u.c.get("eq", {}).get("off") if u.c else null
	return off != null and off.k == "shield"


## Tank: Shield Bash, struck with the shield. It goes for a casting monster in reach first, then the one they are told to attack, then the
## nearest. force: the player asked for it; by themselves they keep it for casts. True if it landed.
static func raid_bash(u: F.Body, force := false) -> bool:
	var R := F.R
	var B: Dictionary = Tables.RAID.bash
	if not bashes(u) or u.kcd > 0.05 or u.mp < B.mp:
		return false
	var near := R.gobs.filter(
		func(g: F.Body) -> bool: return not g.dead and R.t >= g.spawnAt and Delve.delve_shown(g) and _in_bash(u, g)
	)
	var g := casting_near(u, near, INF, not force)
	if not g and force:
		if u.order and u.order.k == "attack" and near.has(u.order.g):
			g = u.order.g
		if not g:
			g = RaidMove.raid_nearest_gob(u, near)
	if not g:
		return false
	u.mp -= B.mp
	u.kcd = B.cd
	u.calm = 0.0
	u.face = Kit.angle(u, g)
	Hooks.emit("fx", "lunge", u, g)
	break_cast(g)
	ClassSkills.daze(g, B.daze)
	Kit.skill_blow(u, g, B["pow"])
	Aggro.draw_on(u, Tables.RAID.tankDraw.bash, [g])
	R.fx.append({k = "ring", x = g.x, y = g.y, r = 20, t = 0.4, col = "#ffe9a8"})
	u.tag = Text.t("raid.ab.bash")
	u.tagT = 0.8
	return true


static func _in_bash(u: F.Body, g: F.Body) -> bool:
	return F.rdist(g, u) <= Tables.RAID.bash.r + RaidFight.wider(g)


## The player tapped Shield Bash and the monster casting is out of reach: the tank runs up to it.
static func run_to_bash(u: F.Body) -> bool:
	var g := casting_near(u, F.R.gobs.filter(Delve.delve_shown), Tables.RAID.bash.seek)
	if not g or not bashes(u) or _in_bash(u, g) or u.kcd > 0.05:
		return false
	u.order = {k = "attack", g = g, bash = true}
	return true


## Under such an order: bashes once there.
static func bash_on_arrival(u: F.Body, order: Dictionary) -> void:
	# (A skill of their path: pathskills.gd.)
	if order.bash is String:
		PathSkills.break_on_arrival(u, order)
		return
	if _in_bash(u, order.g) and raid_bash(u, true):
		order.bash = false


# ---------- monsters with a trick ----------
## Monster g's turn when it is dazed, casting or up to its trick; false: it fights as usual.
static func trick_step(g: F.Body, alive: Array, dt: float) -> bool:
	var R := F.R
	var RAID := Tables.RAID
	g.fury = maxf(0, g.fury - dt)
	var dazed := g.daze > 0
	g.daze = maxf(0, g.daze - dt)
	if g.fuse:
		return _burn(g, alive, dt, dazed)
	var trick: String = Combat.kind_of(g).get("trick", "")
	# (Held in a sabotager's Snare it begins no trick; one it was at already goes on.)
	if SupportSkills.in_snare(g) and not (g.cast or g.aim or g.lay) and trick != "shield":
		return true
	if GoblinTricks.own_trick(g, dt, dazed) or dazed:
		return true
	if g.cast:
		if R.t >= g.cast.end:
			_sung(g)
		return true
	var foe := g.tgt
	if g.windup or trick == "" or not foe or foe.dead:
		return false
	if trick == "fuse" and F.rdist(g, foe) < RAID.fuse.from and DelveWalk.d_clear(g, foe):
		g.fuse = {stop = R.t + RAID.fuse.run}
		if not R.auto:
			Hooks.emit("sound", "fuse")
		teach("raid.teach.fuse")
		return true
	if trick == "chant":
		if is_nan(g.chantAt):
			g.chantAt = R.t + RAID.chant.first
		if R.t < g.chantAt or SupportSkills.silenced() or not _choir(g):
			return false
		g.cast = {from = R.t, end = R.t + RAID.chant.time}
		if not R.auto:
			Hooks.emit("sound", "chant")
		# (Without a tank who holds a shield there is no Shield Bash to break it with.)
		var bash := R.units.any(func(u: F.Body) -> bool: return not u.dead and bashes(u))
		teach("raid.teach.chant" if bash else "raid.teach.chantKill")
		return true
	return false


## The other awake goblins a shaman's chant reaches.
static func _choir(g: F.Body) -> Array:
	return F.R.gobs.filter(
		func(o: F.Body) -> bool:
			return o != g and not o.dead and not o.boss and o.aggro and F.rdist(o, g) < Tables.RAID.chant.r
	)


static func _sung(g: F.Body) -> void:
	var R := F.R
	var C: Dictionary = Tables.RAID.chant
	g.cast = null
	g.chantAt = R.t + C.every
	var lasts: float = C.lasts * RoadSide.chant_lasts(g)
	for o: F.Body in _choir(g):
		o.fury = lasts
	g.fury = lasts
	R.fx.append({k = "ring", x = g.x, y = g.y, r = C.r, t = 0.6, col = "#ff5a4a"})
	if not R.auto:
		Hooks.emit("sound", "warn")


## A lit powder goblin: runs, then stands on its circle, then bursts.
static func _burn(g: F.Body, alive: Array, dt: float, dazed: bool) -> bool:
	var R := F.R
	var K: Dictionary = Tables.RAID.fuse
	if g.windup:
		if R.t >= g.windup.end:
			_burst(g, alive)
	elif R.t >= g.fuse.stop:
		g.windup = {target = null, x = g.x, y = g.y, radius = K.r, from = R.t, end = R.t + Tables.RAID.circle.time}
	elif not dazed:
		if not g.tgt or g.tgt.dead or g.tgt.hid > 0:
			g.tgt = RaidMove.raid_nearest_gob(g, alive.filter(func(u: F.Body) -> bool: return not u.hid > 0))
		if g.tgt and F.rdist(g, g.tgt) > 16:
			RaidMove.raid_move_to(g, g.tgt.x, g.tgt.y, g.spd * K.haste * Kit.slowed(g), dt)
	return true


static func _burst(g: F.Body, alive: Array) -> void:
	var R := F.R
	var K: Dictionary = Tables.RAID.fuse
	var z: Dictionary = g.windup
	# (Whoever is dashing: where they are going to.)
	var hit := func(o: F.Body) -> bool:
		var at: Variant = o.dash if o.dash else o
		return not o.dead and F.rdist(at, z) < z.radius and DelveWalk.d_clear(z, at)
	g.windup = null
	g.fuse = null
	Hooks.emit("fx", "slam", z.x, z.y, z.radius)
	Hooks.emit("fx", "burst", z.x, z.y, "#ff9a3c", 22, 150)
	if not R.auto:
		Hooks.emit("sound", "burst")
	var near := alive.duplicate()
	near.append_array(R.clones)
	for u: F.Body in near.filter(hit):
		RaidHits.raid_hurt_unit(u, Kit.monster_blow(g, K.blow), g, "slam")
	var tough: float = Combat.kind_of(g).get("hp", 1.0)
	var own: float = (g.max / tough) * K.own
	for o: F.Body in R.gobs.filter(func(o: F.Body) -> bool: return o != g and R.t >= o.spawnAt and hit.call(o)):
		RaidHits.raid_hurt_gob(o, own, null, "crit")
	RaidHits.raid_hurt_gob(g, g.hp, null, "burst")
