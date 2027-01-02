## What a healer's paths do for friends (js/pathheals.js): the skills of a path whose row says `mend` (js/pathtables.js),
## cast like the others (pathskills.gd), and the Sun Cantor's Held Note. Every heal here is a healer's own ("No healing in
## combat") and has a limit: it is counted in a healer's plain heal, which goes by the healer's strength (one_heal).
##
## A row's mend, and what goes with it:
##   "one"     heals one friend by `heal`, and the path's passive comes with it. Who: of a friend about to be struck by a
##             great blow and the most hurt one, the one who needs it more.
##   "cure"    takes one ailment off a friend, and heals them by `heal` if there was one.
##   "circle"  a circle of `r` where friends take `takes` of each blow, for `last` seconds.
##   "march"   the whole party walks `faster`, and only `slows` of what slows them holds, for `last` seconds.
##   "row"     heals by `heal` the healer and all in a strip, `wide` to each side, as far as the friend.
##   "graft"   plants a bud (buds.gd) on everybody who has neither bud nor flower.
##   "peal"    heals everybody living in `times` parts of `heal`, one each `every` seconds; the first brings the passive
##             to all of them. thorns: each part also strikes the monsters in an arc before the healer, {pow, r, arc}.
##
## On a champion: march {left, faster, slows}. In the battle: R.candles {x, y, r, takes, left}, R.peals {u, left, next, K,
## id, cast}.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Aim := preload("res://rules/battle/aim.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHeals := preload("res://rules/battle/raidheals.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const PathSpells := preload("res://rules/battle/pathspells.gd")
const Buds := preload("res://rules/battle/buds.gd")
const RedDoctor := preload("res://rules/battle/reddoctor.gd")
const SUN := "#ffe08a"


## What one plain heal of champion u gives (Mending Light's).
static func one_heal(u: F.Body) -> float:
	return Tables.RAID.healBase + u.atk * Tables.RAID.healAtk


## The healing spells champion u has beside a path: all their own on none; on one Choir of Dawn, until the path's
## ultimate takes its place.
static func heals_of(u: F.Body) -> Array:
	if GuardPath.path_of(u.c) != null:
		return [] if GuardPath.ultimate_of(u.c) else ["chorus"]
	return u.c.heals if u.c.get("heals") else ["mend"]


static func _share(o: F.Body) -> float:
	return o.hp / o.max


## The friends champion u's heals reach, the neediest first.
static func in_reach(u: F.Body) -> Array:
	var reach: float = Tables.RAID.healRange
	return RaidHeals.neediest(RaidFight.raid_alive().filter(func(o: F.Body) -> bool: return F.rdist(o, u) < reach))


# Whether a great blow (a red circle) comes down on friend o within a second.
static func _doomed(o: F.Body) -> bool:
	var t := F.R.t
	return Kit.spot_on(o, Kit.danger_spots().filter(func(z: Dictionary) -> bool: return z.end - t <= 1)) != null


## The awake monsters that can strike friend o from where they stand.
static func foes_on(o: F.Body) -> Array:
	return RaidFight.raid_aggro().filter(
		func(g: F.Body) -> bool:
			return g.tgt == o and F.rdist(g, o) <= (g.rng if g.rng else Tables.RAID.hand) + RaidFight.wider(g)
	)


static func _most_beset(list: Array) -> Variant:
	var got := Kit.by_key(list, func(o: F.Body) -> float: return -float(foes_on(o).size()))
	return got[0] if got else null


static func _ring(o: Variant, r: float, t := 0.5) -> void:
	F.R.fx.append({k = "ring", x = o.x, y = o.y, r = r, t = t, col = SUN})


# ---------- Held Note ----------
static func _note(u: F.Body) -> Variant:
	var path: Variant = GuardPath.path_of(u.c)
	return path.passive if path and path.passive.type == "note" else null


# Champion u's note holds round friend o: a barrier that strikes back if a blow breaks it. cast: one dictionary for all
# the notes of one casting.
static func _hold_note(u: F.Body, o: F.Body, id: String, cast: Dictionary) -> void:
	var P: Variant = _note(u)
	if not P:
		return
	var M: Variant = GuardPath.mastery_of(u.c)
	var burst := {u = u, pow = P["pow"], r = P.r}
	if M and M.get("heal"):
		burst.answer = M.heal
		burst.cast = cast
	PathFight.barrier(
		o, one_heal(u) * P.holds[GuardPath.path_rank(u.c) - 1] / o.max, M.last if M and M.get("last") != null else P.last, id,
		burst
	)


## A blow broke a note: with Answering Choir the weakest friend is healed, once for each casting. B: what the barrier was
## to do (barBurst).
static func note_answers(B: Dictionary) -> void:
	if not B.get("answer") or B.cast.get("answered") or B.u.dead:
		return
	var all := RaidHeals.neediest(RaidFight.raid_alive())
	if not all:
		return
	B.cast.answered = true
	RaidHeals.raid_heal_unit(B.u, all[0], one_heal(B.u) * B.answer)


# ---------- the skills ----------
# Champion u and the friends in the strip of row K from them to friend o.
static func _in_row(u: F.Body, o: F.Body, K: Dictionary) -> Array:
	var long := F.rdist(u, o)
	if not long:
		long = 1.0
	var x := (o.x - u.x) / long
	var y := (o.y - u.y) / long
	return RaidFight.raid_alive().filter(
		func(a: F.Body) -> bool:
			var on := (a.x - u.x) * x + (a.y - u.y) * y
			return a == u or (on > 0 and on <= long + 1 and absf((a.y - u.y) * x - (a.x - u.x) * y) <= K.wide)
	)


# Whom a skill of this kind is for, used now; null: nobody. By themselves (not force) only when it is worth it.
static func _for(u: F.Body, K: Dictionary, force: bool) -> Variant:
	var H: Dictionary = Tables.RAID.healAt
	match K.mend:
		"one":
			var near := in_reach(u)
			var low: F.Body = near[0] if near else null
			# (Nobody waits for a second note while one holds.)
			var struck: F.Body = null
			if _note(u):
				for o: F.Body in near:
					if _doomed(o) and not o.bar > 0:
						struck = o
						break
			if struck and not (low and _share(low) < H.urgent):
				return struck
			if not force:
				return low if low and _share(low) < H.hot else null
			# (Nobody hurt: whoever has most monsters on them.)
			return low if low and low.hp < low.max else _most_beset(near)
		"cure":
			for o: F.Body in in_reach(u):
				if ClassSkills.ailing(o):
					return o
			return null
		"row":
			var rows := []
			for o: F.Body in in_reach(u):
				if o != u:
					rows.append({o = o, hurt = _in_row(u, o, K).filter(func(a: F.Body) -> bool: return _share(a) < H.group)})
			rows = Kit.by_key(rows, func(r: Dictionary) -> float: return -float(r.hurt.size()))
			var best: Variant = rows[0] if rows else null
			if force:
				return best.o if best else u
			# (By themselves for two or more; whoever is near death gets their heal for one first.)
			var one: String = GuardPath.path_of(u.c).signature
			var dying: bool = in_reach(u).any(func(a: F.Body) -> bool: return _share(a) < H.urgent) and not u.hcd.get(one, 0.0) > 0
			return best.o if best and best.hurt.size() > 1 and not dying else null
		"graft":
			# (By themselves as a fight begins, not for one friend alone.)
			var n := Buds.unseeded(u).size()
			return u if n and (force or (n > 1 and RaidFight.raid_aggro().size() > 0)) else null
		"circle":
			var spot: Variant = Aim.aimed_at(u)
			if spot:
				return spot
			var o: Variant = _most_beset(in_reach(u))
			var foes: Array = foes_on(o) if o else []
			return o if o and (force or foes.size() > 1 or foes.any(func(g: F.Body) -> bool: return g.boss)) else null
		"march":
			var spots := Kit.danger_spots()
			return u if force or RaidFight.raid_alive().any(func(o: F.Body) -> bool: return o.ails.size() > 0 or Kit.spot_on(o, spots) != null) else null
		"peal":
			var all := RaidFight.raid_alive()
			var low := all.filter(func(o: F.Body) -> bool: return _share(o) < H.group).size()
			return u if force or low >= mini(2, all.size()) else null
	return null


## Champion u casts skill id of their path, which is for friends. True if there was somebody for it. K: its row.
static func cast_mend(u: F.Body, id: String, K: Dictionary, force: bool) -> bool:
	var R := F.R
	var o: Variant = _for(u, K, force)
	if not o:
		return false
	match K.mend:
		"one":
			var M: Variant = GuardPath.mastery_of(u.c)
			var more: float = M.extra if M and M.get("extra") and M.needs == id and _share(o) < M.under else 0.0
			RaidHeals.raid_heal_unit(u, o, one_heal(u) * (K.heal + more))
			_hold_note(u, o, id, {})
			Buds.finish(o)
		"cure":
			ClassSkills.cleanse(o)
			if K.get("heal"):
				RaidHeals.raid_heal_unit(u, o, one_heal(u) * K.heal)
			if K.get("buds"):
				Buds.plant(u, o)
		"row":
			for a: F.Body in _in_row(u, o, K):
				RaidHeals.raid_heal_unit(u, a, one_heal(u) * K.heal, a != o)
		"graft":
			for a: F.Body in Buds.unseeded(u):
				Buds.plant(u, a)
		"circle":
			R.candles.append({x = o.x, y = o.y, r = K.r, takes = K.takes, left = K.last})
			_ring(o, K.r, 0.7)
		"march":
			for a: F.Body in RaidFight.raid_alive():
				a.march = {left = K.last, faster = K.faster, slows = K.slows}
				_ring(a, 20)
		_:
			R.peals.append({u = u, left = K.times, next = R.t + K.every, K = K, id = id, cast = null})
			if K.get("beats"):
				RedDoctor.heart_beats(u, K.beats)
			_ring(u, 60, 0.7)
	Hooks.emit("fx", "restore", u, o if o is F.Body else u)
	# (A short pause before the next of their spells or shots, as after any heal.)
	u.hgcd = 0.5
	u.cd = maxf(u.cd, 0.5)
	return true


# ---------- what goes on meanwhile ----------
## The share of a blow that champion u takes where candles burn; of several circles only the best counts.
static func candled(u: F.Body) -> float:
	var m := 1.0
	for c: Dictionary in F.R.candles:
		if F.rdist(u, c) <= c.r:
			m = minf(m, c.takes)
	return m


## How much faster (or slower) than usual champion o walks: slow is what their ailments leave of it.
static func march_pace(o: F.Body, slow: float) -> float:
	return (1 + o.march.faster) * (1 - (1 - slow) * o.march.slows) if o.march else slow


# Thorns fly the way the nearest awake monster is, or ahead.
static func _thorns(u: F.Body, T: Dictionary) -> void:
	var near := Kit.by_key(Aim.in_area(u, T.r).filter(func(g: F.Body) -> bool: return g.aggro), func(g: F.Body) -> float: return F.rdist(g, u))
	var way: float = Kit.angle(u, near[0]) if near else u.face
	F.R.fx.append({k = "sweep", x = u.x, y = u.y, a = way, r = T.r, arc = T.arc, t = 0.35})
	for g: F.Body in near.filter(func(g: F.Body) -> bool: return absf(Kit.turn(way, Kit.angle(u, g))) <= T.arc / 2).slice(0, 6):
		PathSpells.spell_hit(u, g, T["pow"])


## Once in every step of a battle.
static func mend_step(dt: float) -> void:
	var R := F.R
	Buds.bud_step(dt)
	RedDoctor.red_step(dt)
	for o: F.Body in R.units:
		if o.march:
			if o.dead:
				o.march = null
			else:
				o.march.left -= dt
				if o.march.left <= 1e-6:
					o.march = null
	if R.candles:
		var blink := floorf(R.t * 2) != floorf((R.t - dt) * 2)
		for c: Dictionary in R.candles:
			c.left -= dt
			if blink and c.left > 0:
				_ring(c, c.r)
		R.candles = R.candles.filter(func(c: Dictionary) -> bool: return c.left > 1e-6)
	if not R.peals:
		return
	for p: Dictionary in R.peals:
		# (The bells fall silent with whoever rang them.)
		if p.u.dead:
			p.left = 0.0
		if not p.left or R.t + 1e-6 < p.next:
			continue
		if p.cast == null:
			p.cast = {}
		for o: F.Body in RaidFight.raid_alive():
			RaidHeals.raid_heal_unit(p.u, o, one_heal(p.u) * p.K.heal, true)
			R.fx.append({k = "heal", x = o.x, y = o.y, t = 0.6})
			if p.left == p.K.times:
				_hold_note(p.u, o, p.id, p.cast)
		if p.K.get("thorns"):
			_thorns(p.u, p.K.thorns)
		p.next += p.K.every
		p.left -= 1
	R.peals = R.peals.filter(func(p: Dictionary) -> bool: return p.left > 0)


## The ring the button of row K shows, or null.
static func mend_ring(K: Dictionary, col: String) -> Variant:
	var reach: float = Tables.RAID.healRange
	if K.mend == "circle":
		return {r = reach, area = K.r, col = col, heal = 1, spot = "ground"}
	return null if K.mend in ["peal", "march", "graft"] else {r = reach, col = col, heal = 1}
