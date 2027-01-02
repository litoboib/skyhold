## The skills each class has of its own (js/classskills.js): the damage dealers', what only one element of mage does, the
## necromancer's dead, and Cleanse. raidskills.gd casts them; class_step() carries on what lasts: whirling, running at a
## monster, being pushed, held or weakened, and what lies on the ground.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const PathSkills := preload("res://rules/battle/pathskills.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Combat := preload("res://rules/battle/combat.gd")
const Aim := preload("res://rules/battle/aim.gd")
const ClassPick := preload("res://rules/battle/classpick.gd")
const Delve := preload("res://rules/battle/delve.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const GoblinTricks := preload("res://rules/battle/goblintricks.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const SHOVE := 0.22  # seconds a push takes
const RUN_SPEED := 390.0  # Shoulder Charge, in level units a second


static func _sound(s: String) -> void:
	if not F.R.auto:
		Hooks.emit("sound", s)


static func _say(o: F.Body, id: String, col := "#ffe9a8") -> void:
	F.R.txt.append({x = o.x, y = o.y - 34, s = Text.t("skill." + id), col = col, big = true, t = 1.0})


static func _mark(at: Variant, as_name: String, r := 20.0, secs := 0.5, more := {}) -> void:
	var m := {"k": "ring", "x": at.x, "y": at.y, "r": r, "t": secs, "full": secs, "col": "#ffe9a8", "as": as_name}
	m.merge(more, true)
	F.R.fx.append(m)


# ---------- what skills do to a monster ----------
static func _heavy(g: F.Body) -> bool:
	return Combat.fam_of(g.family if g.family else F.R.mon).get("size", 1.0) * Combat.kind_of(g).get("size", 1.0) >= 1.15


## Pushes monster g `far` away from a spot (drawn to it: a minus). Big ones half as far, bosses not.
static func shove(g: F.Body, from: Variant, far: float) -> void:
	if g.boss or g.dead or not far:
		return
	var d := Num.hyp(g.x - from.x, g.y - from.y)
	# (Drawn together, they stop side by side.)
	var go := (0.5 if _heavy(g) else 1.0) * (-minf(-far, maxf(0, d - 14)) if far < 0 else far)
	var a := Num.at2(g.y - from.y, g.x - from.x) if d > 0.5 else 0.0
	g.shove = {x = (Num.cs(a) * go) / SHOVE, y = (Num.sn(a) * go) / SHOVE, left = SHOVE}


## Dazes monster g, which loses the heavy blow it was winding up. One that casts, casts on.
static func daze(g: F.Body, secs: float) -> void:
	if g.boss or g.dead or g.cast:
		return
	g.daze = maxf(g.daze, secs)
	if not g.fuse:
		g.windup = null


## The share of its speed monster or champion o walks at: none if pinned, half among grave hands, less where a
## guardian's path slows it (pathfight.gd).
static func pace(o: F.Body) -> float:
	return 0.0 if o.pin > 0 else minf(o.mirePace if o.mire > 0 else 1.0, o.dragPace if o.drag > 0 else 1.0)


## The share of its damage a monster deals under a Wither Touch.
static func feeble(g: F.Body) -> float:
	return 1.0 - g.feebleBy if g.feeble > 0 else 1.0


## The share of a blow a champion under Grit takes.
static func gritted(u: F.Body) -> float:
	return 1.0 - u.gritBy if u.grit > 0 else 1.0


## Whether u's blow on g is a sure critical: their own Bleed is still open. Once for each Bleed.
static func open_wound(u: F.Body, g: F.Body) -> bool:
	if g.gash != u:
		return false
	g.gash = null
	return g.dots.any(func(d: Dictionary) -> bool: return d.id == "bleed" and d.from == u)


## What only one element does to a monster its spell has hit. at: where the spell struck.
static func spell_touch(u: F.Body, sp: Dictionary, g: F.Body, at: Variant) -> void:
	if sp.get("daze"):
		daze(g, sp.daze)
	if sp.get("push"):
		shove(g, u, sp.push)
	if sp.get("pull"):
		shove(g, at, -sp.pull)


## The ground a spell leaves behind: Fireball's burns on.
static func spell_ground(u: F.Body, sp: Dictionary, at: Variant) -> void:
	if sp.get("ground"):
		_lay("burn", u, at, sp.ground, sp.range, {col = F.RELEM.fire})


# ---------- what lies on the ground ----------
## R.zones: {k: rain | burn | hands, u, x, y, r, pow, pace, left, next}
static func _lay(k: String, u: F.Body, at: Variant, d: Dictionary, r: float, more := {}) -> void:
	F.R.zones.append({
		k = k, u = u, x = at.x, y = at.y, r = r, pow = d.get("pow", 0.0), pace = d.get("pace", 1.0), left = d.dur,
		next = 0.35 if k == "rain" else 1.0,
	})
	_mark(at, k, r, d.dur, more)


static func _zone_step(z: Dictionary, dt: float) -> void:
	var R := F.R
	z.left -= dt
	z.next -= dt
	var inside := R.gobs.filter(
		func(g: F.Body) -> bool:
			return not g.dead and R.t >= g.spawnAt and F.rdist(g, z) < z.r + RaidFight.wider(g)
	)
	if z.k == "hands":
		for g: F.Body in inside:
			# (Bosses too: they walk like anyone.)
			g.mire = 0.2
			g.mirePace = z.pace
	if not z["pow"] or z.next > 0:
		return
	z.next += 1.0
	for g: F.Body in inside:
		if z.k == "burn":
			Kit.skill_blow(z.u, g, z["pow"], "bleed")
		elif RaidHits.raid_shot_lands(z.u, g):
			Kit.skill_blow(z.u, g, z["pow"], "")


# ---------- the necromancer's dead ----------
static func risen() -> Array:
	return F.R.clones.filter(func(k: F.Body) -> bool: return k.minion and not k.dead)


static func corpse(g: F.Body) -> bool:
	return g.dead and not g.breach and not g.risen and not g.boss


## One of the dead who was left far behind: they cross a whole level to the next fight.
static func _strayed(u: F.Body) -> F.Body:
	return F.first(risen(), func(k: F.Body) -> bool: return F.rdist(k, u) > Tables.RAID.risen.stray)


## Whether there is room for another of the dead beside necromancer u.
static func may_raise(u: F.Body) -> bool:
	return risen().size() < Tables.RAID.risen.most or _strayed(u) != null


## Fallen monster g gets up to fight for necromancer u, unless there are enough near them (one left far behind crumbles
## for it).
static func raise_dead(u: F.Body, g: F.Body) -> bool:
	var K: Dictionary = Tables.RAID.risen
	if risen().size() >= K.most:
		var k := _strayed(u)
		if not k:
			return false
		k.dead = true
	g.risen = true
	var o := F.Body.new()
	o.clone = true
	o.minion = true
	o.c = u.c
	o.name = Text.t("raid.risen", {name = Combat.kind_of(g).get("n", "monster").to_lower()})
	o.beh = "melee"
	o.x = g.x
	o.y = g.y
	o.hp = g.max * K.hp
	o.max = o.hp
	o.atk = maxf(2, u.atk * K.atk)
	o.life = 1e9
	o.cd = 0.5
	F.R.clones.append(o)
	return true


## Some of those a necromancer kills get up by themselves.
static func raise_by_chance(u: F.Body, g: F.Body) -> void:
	if not u or u.clone or u.c.get("cls") != "Necromancer" or risen().size() >= Tables.RAID.risen.most:
		return
	if Dice.rand() < Tables.RAID.risen.chance:
		raise_dead(u, g)


# ---------- casting ----------
## Champion u uses skill k, one of those below. foes: the awake monsters. force: the player asked for it; by themselves
## champions wait for a moment that is worth the mana. True if it was used.
static func class_skill(u: F.Body, k: Dictionary, foes: Array, force: bool) -> bool:
	match k.type:
		"spin":
			return _spin(u, k, foes, force)
		"rush":
			return _rush(u, k, foes, force)
		"grit":
			return _grit(u, k, foes, force)
		"finish":
			return _finish(u, k, foes, force)
		"pin":
			return _pin(u, k, foes, force)
		"line":
			return _line(u, k, foes, force)
		"rain":
			return _rain(u, k, foes, force)
		"blink":
			return _blink(u, k, foes, force)
		"repel":
			return _repel(u, k, foes, force)
		"raise":
			return _raise(u, k)
		"bones":
			return _bones(u, k, foes, force)
		"hands":
			return _hands(u, k, foes, force)
		"touch":
			return _touch(u, k, foes, force)
	return false


static func _spin(u: F.Body, k: Dictionary, foes: Array, force: bool) -> bool:
	if ClassPick.monsters_near(u, foes, k.range).size() < (1 if force else 2):
		return false
	u.spin = {left = k.dur, next = 0.15, pow = k["pow"], r = k.range}
	_mark(u, "spin", k.range, k.dur, {on = u, col = "#ff6b5a"})
	_sound("spin")
	return true


static func _rush(u: F.Body, k: Dictionary, foes: Array, force: bool) -> bool:
	# By themselves: only while healthy.
	if not force and u.hp / u.max < 0.5:
		return false
	if GoblinTricks.held_fast(u):
		return false  # (caught in a snare nobody runs)
	var g := ClassPick.takes_one(u, k, foes, Aim.aimed_at(u), force)
	if not g:
		return false
	u.rush = {g = g, pow = k["pow"], push = k.push, from = {x = u.x, y = u.y}, end = F.R.t + 0.8}
	if u == F.R.lead:
		Delve.walk_over()
	_sound("rush")
	return true


static func _grit(u: F.Body, k: Dictionary, foes: Array, force: bool) -> bool:
	var on := foes.filter(func(g: F.Body) -> bool: return g.tgt == u and F.rdist(g, u) < 60 + g.rng).size()
	if not force and not (on and u.hp / u.max < 0.65) and on < 3:
		return false
	u.grit = k.dur
	u.gritBy = k.less
	_mark(u, "grit", 26, 0.6)
	_sound("grit")
	return true


static func _finish(u: F.Body, k: Dictionary, foes: Array, force: bool) -> bool:
	var g := ClassPick.takes_one(u, k, foes, null, force)
	if not g:
		return false
	Hooks.emit("fx", "lunge", u, g)
	var sure: bool = g.hp / g.max < k.below
	Kit.skill_blow(u, g, k.big if sure else k["pow"])
	_mark(g, "finish", 24, 0.45, {sure = sure})
	if sure and g.dead:
		_say(g, "finished", "#ff8a6a")
	_sound("finish")
	return true


static func _pin(u: F.Body, k: Dictionary, foes: Array, force: bool) -> bool:
	var g := ClassPick.takes_one(u, k, foes, Aim.aimed_at(u), force)
	if not g:
		return false
	F.R.fx.append({k = "arrow", x = u.x, y = u.y, x2 = g.x, y2 = g.y, t = 0.18, n = 1})
	_sound("pin")
	if not RaidHits.raid_shot_lands(u, g):
		return true
	Kit.skill_blow(u, g, k["pow"])
	if g.boss or g.dead:
		return true
	g.pin = k.dur
	_mark(g, "pin", 20, k.dur, {on = g})
	_say(g, "pinned")
	return true


static func _line(u: F.Body, k: Dictionary, foes: Array, force: bool) -> bool:
	var p: Variant = ClassPick.takes(u, k, foes, Aim.aimed_at(u), force)
	if not p:
		return false
	var few := 1 if force or p.hit.any(func(g: F.Body) -> bool: return g.boss) else 2
	if p.hit.size() < few:
		return false
	u.face = p.a
	_mark(u, "line", k.wide, 0.45, {x2 = p.at.x, y2 = p.at.y})
	_sound("line")
	for g: F.Body in p.hit:
		if RaidHits.raid_shot_lands(u, g):
			Kit.skill_blow(u, g, k["pow"])
	return true


static func _rain(u: F.Body, k: Dictionary, foes: Array, force: bool) -> bool:
	var p: Variant = ClassPick.takes(u, k, foes, Aim.aimed_at(u), force)
	if not p or (not force and p.hit.size() < 3):
		return false
	_lay("rain", u, p.at, k, k.range)
	_sound("rain")
	return true


static func _blink(u: F.Body, k: Dictionary, foes: Array, force: bool) -> bool:
	# By themselves: from a monster that has reached them, or out of a blow about to land.
	if not force:
		var close := ClassPick.monsters_near(u, foes, 48).any(
			func(g: F.Body) -> bool: return g.tgt == u and not g.rng
		)
		if not close and not Kit.spot_on(u, Kit.danger_spots()):
			return false
	var p: Variant = ClassPick.takes(u, k, foes, Aim.aimed_at(u), force)
	if not p:
		return false
	var to: Dictionary = p.at
	var from := {x = u.x, y = u.y}
	F.R.fx.append({k = "puff", x = from.x, y = from.y, t = 0.5})
	if u == F.R.lead:
		Delve.leapt(u, from)
	# (Out of a snare too.)
	u.x = to.x
	u.y = to.y
	u.home = to
	u.cast = null
	u.dash = null
	u.rush = null
	u.held = 0.0
	# (Told to stand where the trouble is, they would walk right back.)
	if u.order and u.order.k != "attack":
		u.order = null
	_mark(from, "blink", 24, 0.5, {x2 = to.x, y2 = to.y})
	_sound("blink")
	return true


static func _repel(u: F.Body, k: Dictionary, foes: Array, force: bool) -> bool:
	var hit := ClassPick.monsters_near(u, foes, k.range)
	var pressed := hit.any(func(g: F.Body) -> bool: return F.rdist(g, u) < 45 and g.tgt == u)
	if not hit or (not force and not pressed and hit.size() < 3):
		return false
	_mark(u, "repel", k.range, 0.5, {col = F.RELEM.get(u.c.get("el"), "#cfd8ff")})
	_sound("repel")
	for g: F.Body in hit:
		Kit.skill_blow(u, g, k["pow"])
		shove(g, u, k.push)
	return true


static func _raise(u: F.Body, k: Dictionary) -> bool:
	var g := ClassPick.takes_one(u, k, [], null, true)
	if not g or not raise_dead(u, g):
		return false
	_mark(g, "raise", 26, 0.8)
	_say(g, "raised", "#9dff9a")
	_sound("raise")
	return true


static func _bones(u: F.Body, k: Dictionary, foes: Array, force: bool) -> bool:
	var best: Variant = ClassPick.takes(u, k, foes, null, force)
	if not best or best.hit.size() < (1 if force else 2):
		return false
	best.g.dead = true
	_mark(best.g, "bones", k.range, 0.6)
	_sound("bones")
	for g: F.Body in best.hit:
		Kit.skill_blow(u, g, k["pow"])
	return true


static func _hands(u: F.Body, k: Dictionary, foes: Array, force: bool) -> bool:
	var p: Variant = ClassPick.takes(u, k, foes, Aim.aimed_at(u), force)
	if not p:
		return false
	# By themselves: for a crowd that still has a way to go to someone.
	var come: bool = p.hit.any(func(o: F.Body) -> bool: return not o.rng and o.tgt and F.rdist(o, o.tgt) > 50)
	if not force and (p.hit.size() < 2 or not come):
		return false
	_lay("hands", u, p.at, k, k.range)
	_sound("hands")
	return true


static func _touch(u: F.Body, k: Dictionary, foes: Array, force: bool) -> bool:
	var g := ClassPick.takes_one(u, k, foes, Aim.aimed_at(u), force)
	if not g:
		return false
	if not g.aggro:
		RaidMove.raid_wake(g)
	g.feeble = k.dur
	g.feebleBy = k.less
	u.calm = 0.0
	F.R.fx.append({k = "bolt", x = u.x, y = u.y, x2 = g.x, y2 = g.y, t = 0.25, col = "#9aa84a"})
	_mark(g, "touch", 22, 0.6, {col = "#9aa84a", on = g})
	_say(g, "withered", "#c3d06a")
	_sound("touch")
	return true


## The open spot `far` from u, or on the way there, that is furthest from every monster, or null.
static func dangerless(u: F.Body, far: float, foes: Array) -> Variant:
	var zones := Kit.danger_spots()
	var best: Variant = null
	var most := -1.0
	for d: float in [far, far * 0.6]:
		for i in 12:
			var a := u.face + (i * PI) / 6
			var p := {x = u.x + Num.cs(a) * d, y = u.y + Num.sn(a) * d}
			if not Kit.on_map(p, 20):
				continue
			if not DelveWalk.d_walk(p.x, p.y, true) or not DelveWalk.d_clear(u, p):
				continue
			if Kit.spot_on(p, zones, 4):
				continue
			var free := 400.0
			for g: F.Body in foes:
				if not g.dead:
					free = minf(free, F.rdist(g, p))
			if free > most + 1:
				best = p
				most = free
	return best


# ---------- the healer ----------
## Whether ally o has something Cleanse takes away.
static func ailing(o: F.Body) -> bool:
	return not o.ails.is_empty()


## Takes the ailment with the longest to go off ally o.
static func cleanse(o: F.Body) -> void:
	var worst: Dictionary = F.least(o.ails, func(a: Dictionary) -> float: return -a.left)
	o.ails = o.ails.filter(func(a: Dictionary) -> bool: return not is_same(a, worst))
	_mark(o, "cleanse", 24, 0.6, {col = "#d8fff0", on = o})
	F.R.txt.append({
		x = o.x, y = o.y - 34, col = "#d8fff0", big = true, t = 1.0,
		s = Text.t("skill.cleansed", {ail = Tables.AILMENTS[worst.id].n}),
	})
	_sound("cleanse")


# ---------- step by step ----------
## Once in every step of a battle: what the skills above left going.
static func class_step(dt: float) -> void:
	var R := F.R
	for g in R.gobs:
		if g.dead or not (g.pin or g.mire or g.feeble or g.shove):
			continue
		if g.pin:
			g.pin = maxf(0, g.pin - dt)
		if g.mire:
			g.mire = maxf(0, g.mire - dt)
		if g.feeble:
			g.feeble = maxf(0, g.feeble - dt)
		if g.shove:
			var s := minf(dt, g.shove.left)
			var x: float = g.x + g.shove.x * s
			var y: float = g.y + g.shove.y * s
			g.shove.left -= dt
			var open := DelveWalk.d_walk(x, y)
			if open:
				g.x = x
				g.y = y
			if g.shove.left <= 0 or not open:
				g.shove = null
	for u in R.units:
		if u.dead:
			u.spin = null
			u.rush = null
		u.grit = maxf(0, u.grit - dt)
		if u.spin:
			_whirl(u, dt)
		if u.rush:
			_run(u, dt)
	if R.zones:
		for z: Dictionary in R.zones:
			_zone_step(z, dt)
		R.zones = R.zones.filter(func(z: Dictionary) -> bool: return z.left > 0.001)


static func _whirl(u: F.Body, dt: float) -> void:
	var s: Dictionary = u.spin
	s.left -= dt
	s.next -= dt
	if s.next <= 0:
		s.next += 1.0
		for g: F.Body in ClassPick.monsters_near(u, RaidFight.raid_aggro(), s.r):
			Kit.skill_blow(u, g, s["pow"], "")
	if s.left <= 0.001:
		u.spin = null


## Shoulder Charge: after the monster until it is met. It is no dash: blows land on them all the way, and a dash the
## player steers calls it off.
static func _run(u: F.Body, dt: float) -> void:
	var r: Dictionary = u.rush
	var g: F.Body = r.g
	if g.dead or u.dash or F.R.t >= r.end:
		u.rush = null
		return
	RaidMove.raid_move_to(u, g.x, g.y, RUN_SPEED, dt)
	if F.rdist(u, g) >= Tables.RAID.hand + RaidFight.wider(g):
		return
	u.rush = null
	u.home = {x = u.x, y = u.y}
	Hooks.emit("fx", "lunge", u, g)
	_mark(g, "rush", 26, 0.5, {x2 = r.from.x, y2 = r.from.y})
	if r.get("as"):
		PathSkills.rush_lands(u, g, r["as"])
	Kit.skill_blow(u, g, r["pow"])
	shove(g, u, r.push)
	_sound("crash")


# ---------- on the wheel ----------
## The reach shown on the ground while the player holds a skill's button, or null. look(at) is what it would take there
## and then; ripe and idle: it is worth most, or nothing, just now.
static func class_ring(u: F.Body, k: Dictionary) -> Variant:
	var far: float = Tables.RAID.shootRange
	var hand: float = Tables.RAID.hand
	const DARK := "#a6c47a"
	var ring := {}
	match k.type:
		"spin":
			ring = {r = k.range, col = "#ff8a5a"}
		"rush":
			ring = {r = k.reach, col = "#ff8a5a"}
		"finish":
			ring = {r = hand, col = "#ff8a5a"}
		"bleed":
			ring = {r = hand if u.beh == "melee" else far, col = "#ff8a5a"}
		"step":
			ring = {r = k.reach, col = "#b69cff"}
		"pin":
			ring = {r = far, col = "#ffe9a8"}
		"line":
			ring = {r = far, col = "#ffe9a8", wide = k.wide}
		"rain":
			ring = {r = far, area = k.range, col = "#ffe9a8"}
		"blink":
			ring = {r = k.reach, col = "#cfd8ff"}
		"repel":
			ring = {r = k.range, col = "#cfd8ff"}
		"raise":
			ring = {r = k.reach, col = DARK}
		"bones":
			ring = {r = 0.0, area = k.range, col = DARK}
		"hands":
			ring = {r = far, area = k.range, col = DARK}
		"touch":
			ring = {r = far, col = DARK}
		_:
			return null
	# (A function that held the ring it belongs to would never be freed.)
	var look := func(at: Variant = null) -> Variant: return ClassPick.takes(u, k, RaidFight.raid_aggro(), at, true)
	ring.look = look
	ring.ripe = func() -> bool:
		if k.type != "finish":
			return false
		var got: Variant = look.call(null)
		return got and got.hit.any(func(g: F.Body) -> bool: return g.hp / g.max < k.below)
	ring.idle = func() -> bool: return (k.type == "raise" or k.type == "bones") and not look.call(null)
	return ring


## Why a skill of the necromancer or a healer's Cleanse found nothing to do ('' for any other).
static func class_why(id: String) -> String:
	match id:
		"d:raise":
			return Text.t("skill.no.more" if risen().size() >= Tables.RAID.risen.most else "skill.no.fallen")
		"d:boneburst":
			return Text.t("skill.no.risen")
		"h:cleanse", "p:sun_cantor_clear_voice", "p:briarsage_bitter_sap":
			return Text.t("skill.no.ailing")
		"r:wind":
			return Text.t("skill.no.unhurt")
		"d:blink":
			return Text.t("skill.no.room")
		"d:charge":
			return Text.t("skill.no.way")
		"d:pin", "d:longshot":
			return Text.t("skill.no.sight")
		"d:withertouch":
			return Text.t("skill.no.strong")
	return ""
