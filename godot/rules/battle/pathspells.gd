## What the paths of those who cast from afar share (js/pathspells.js): how a path's spell finds whom it strikes, what one
## hit of it does, strikes that come later or one after another, a shot that takes several, and the burst of a barrier
## that a blow broke (docs/proposals/MAGE_HEALER_FIT.md, section 6).
##
## A skill's row says it with these:
##   spell: "one"  one monster: one that casts (if it `breaks`), then the one told to attack, then the nearest. "area":
##          all within `r` of a spot. "self": all within `r` of the champion. "chains": all in the champion's chains,
##          which snap. "line": all in a strip, `wide` to each side, as far as a shot flies. "ward": no monster: a
##          `barrier` (a share of health) on the champion for `last` seconds. "cone": all within `r` in an arc `arc`
##          before the champion.
##   veins, doubles, cures: the Red Doctor's (reddoctor.gd): it opens a vein; twice the healing for a friend below this
##   share of health; an ailment goes from whom it heals.
##   blooms: so much more for each open flower of theirs, `upTo` so many (buds.gd).
##   pow: the hit at once (none: nothing at once). late: [[seconds, pow], ...]: the same again, later, where it was cast.
##        rides: the later ones go with the monster it was cast on, or strike where it fell.
##   slow, root, daze: a share and how long (`last`), or seconds. breaks: ends casts.
##   burns: the ground burns to look at for so many seconds (`late` does the harm).
##   binds: chains on it and those near it. chained: so much more on a monster in chains (chains.gd).
##   seeks: a name that lights up on it. lit: so much more on who bears it (stormname.gd).
##   across: an area's hit only in a strip so wide to each side, across the way it was cast.
##   cracked: so much more on a monster about to crumble. crumbles: all it hits do (crumble.gd).
## A basic attack's: most: how many monsters a shot takes, in a fan `arc` wide. pierces: every so many shots one goes
## through all in its way, `wide` to each side.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Aim := preload("res://rules/battle/aim.gd")
const Combat := preload("res://rules/battle/combat.gd")
const ClassPick := preload("res://rules/battle/classpick.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const RaidSkills := preload("res://rules/battle/raidskills.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const Crumble := preload("res://rules/battle/crumble.gd")
const Chains := preload("res://rules/battle/chains.gd")
const StormName := preload("res://rules/battle/stormname.gd")
const Buds := preload("res://rules/battle/buds.gd")
const RedDoctor := preload("res://rules/battle/reddoctor.gd")
# One strike takes no more monsters than this (the package's rule).
const MOST := 6


static func _ring(at: Variant, r: float, col: String) -> void:
	F.R.fx.append({k = "ring", x = at.x, y = at.y, r = r, t = 0.5, col = col})


## Monster g cannot walk for `secs` seconds (never a boss).
static func root_gob(g: F.Body, secs: float) -> void:
	if not g.boss and not g.dead:
		g.pin = maxf(g.pin, secs)


## What a spell of pow by champion u does to monster g. (A Mage's element stays their own, whatever the path.)
static func spell_dmg(u: F.Body, g: F.Body, pow: float) -> float:
	var el: Variant = u.c.get("el")
	var em: float = Combat.el_mul(el, g.family if g.family else F.R.mon) if el else 1.0
	return maxf(
		1,
		u.atk * pow * em * RaidHits.raid_buff_mul() * RaidSkills.arc_mul(u.c) * Tables.RAID.heroDmg
		- (0.0 if u.c.get("cls") == "Mage" else RaidHits.armor_of(g))  # (a mage's magic passes armor by)
	)


## One hit of a path's spell on monster g, which may dodge it as any shot. True if it landed. K: the skill's row.
static func spell_hit(u: F.Body, g: F.Body, pow: float, K := {}) -> bool:
	if g.dead or not RaidHits.raid_shot_lands(u, g):
		return false
	var more: float = (
		(K.cracked if K.get("cracked") and Crumble.cracked(u, g) else 0.0)
		+ (K.chained if K.get("chained") and Chains.bound(u).has(g) else 0.0)
		+ (K.lit if K.get("lit") and StormName.named(u) == g else 0.0)
	)
	RaidHits.raid_hurt_gob(g, spell_dmg(u, g, pow + more), u, "")
	if K.get("crumbles"):
		Crumble.crumble(u, g)
	else:
		Crumble.count_hit(u, g)
	return true


static func _touch(g: F.Body, K: Dictionary) -> void:
	if K.get("slow"):
		PathFight.drag(g, K.slow, K.last)
	if K.get("root"):
		root_gob(g, K.root)
	if K.get("breaks"):
		RaidCasts.break_cast(g)
	if K.get("daze"):
		ClassSkills.daze(g, K.daze)


# The monsters round a spot that one strike takes, the nearest first. across, a: only those in a strip so wide, which lies
# across the way a. all: those asleep too (only where the player aimed it there).
static func _round(at: Variant, r: float, across: Variant = 0.0, a: Variant = 0.0, all := false) -> Array:
	var wide: float = across if across else 0.0
	var way: float = a if a else 0.0
	var ok := func(g: F.Body) -> bool:
		return (all or g.aggro) and (
			not wide
			or absf((g.x - at.x) * Num.cs(way) + (g.y - at.y) * Num.sn(way)) <= wide + RaidFight.wider(g)
		)
	return Kit.by_key(Aim.in_area(at, r).filter(ok), func(g: F.Body) -> float: return F.rdist(g, at)).slice(0, MOST)


# Where it struck: its circle, or the strip's line.
static func _shown(p: Variant, r: float, col: String, across: Variant = 0.0, a: Variant = 0.0) -> void:
	if not across:
		_ring(p, r, col)
		return
	var x: float = -Num.sn(a) * r
	var y: float = Num.cs(a) * r
	F.R.fx.append({k = "bolt", x = p.x - x, y = p.y - y, x2 = p.x + x, y2 = p.y + y, t = 0.4, col = col})


# ---------- strikes that come later ----------
## Champion u's strike of pow on all within r of (x, y) comes in `secs` seconds. on: the monster it goes with. again: so
## much more on those hit before. R.strikes: {u, x, y, r, pow, at, on, again, K, col, across, a, all}
static func strike_later(u: F.Body, s: Dictionary, secs: float) -> void:
	var one := {u = u, at = F.R.t + secs, K = {}, col = "#9fd8ff", on = null, again = null, across = 0.0, a = 0.0, all = false}
	one.merge(s, true)
	F.R.strikes.append(one)


## Once in every step of a battle.
static func strike_step() -> void:
	var R := F.R
	if not R.strikes:
		return
	for s: Dictionary in R.strikes:
		if s.on and not s.on.dead:
			s.x = s.on.x
			s.y = s.on.y
	var due: Array = R.strikes.filter(func(s: Dictionary) -> bool: return s.at <= R.t + 1e-6)
	if not due:
		return
	R.strikes = R.strikes.filter(func(s: Dictionary) -> bool: return s.at > R.t + 1e-6)
	for s: Dictionary in due:
		for g: F.Body in _round(s, s.r, s.across, s.a, s.all):
			var more: float = s.again.pow if s.again and s.again.hit.has(g) else 0.0
			if spell_hit(s.u, g, s.pow + more):
				_touch(g, s.K)
		_shown(s, s.r, s.col, s.across, s.a)


# ---------- a spell with a button ----------
## Whether a barrier stronger than that of row K holds already.
static func walled(u: F.Body, K: Dictionary) -> bool:
	return u.bar > K.barrier * u.max


static func _hunted(u: F.Body) -> bool:
	return RaidFight.raid_aggro().any(
		func(g: F.Body) -> bool:
			return g.tgt == u and F.rdist(g, u) <= (g.rng if g.rng else Tables.RAID.hand) + RaidFight.wider(g)
	)


static func _worth(p: Dictionary, force: bool) -> Variant:
	var need := 1 if force or p.hit.any(func(g: F.Body) -> bool: return g.boss) else 2
	return p if p.hit.size() >= need else null


## Whom the spell of row K takes, used now: where, and who. Null: nobody. By themselves (not force) an area only for two
## or more, or for a boss, one that breaks casts only for one that casts, and a barrier only when a monster close enough
## to strike is after them. way: where a line or an area is aimed (aimed: it is given; else where the player aims now).
## Returns {at, g, a, hit} or null.
static func spell_takes(u: F.Body, K: Dictionary, force: bool, way: Variant = null, aimed := false) -> Variant:
	if not aimed:
		way = Aim.aimed_at(u)
	var RAID := Tables.RAID
	if K.spell == "ward":
		if walled(u, K):
			return null
		return {at = u, hit = []} if force or _hunted(u) else null
	if K.spell == "chains":
		var held := Chains.bound(u)
		return {at = u, hit = held} if held and (force or Chains.ripe(u)) else null
	if K.spell == "line":
		var p: Variant = ClassPick.takes(u, {type = "line", wide = K.wide}, RaidFight.raid_aggro(), way, force)
		if not p or not p.hit:
			return p if way else null
		var q: Dictionary = p.duplicate()
		q.hit = Kit.by_key(p.hit, func(g: F.Body) -> float: return F.rdist(g, u)).slice(0, MOST)
		return _worth(q, force)
	if K.spell == "cone":
		var near := _round(u, K.r, 0.0, 0.0, way != null)
		var swept := func(a: float) -> Array:
			return near.filter(func(g: F.Body) -> bool: return absf(Kit.turn(a, Kit.angle(u, g))) <= K.arc / 2)
		if way:
			return {at = u, a = Kit.angle(u, way), hit = swept.call(Kit.angle(u, way))}
		var ways: Array = near.map(func(g: F.Body) -> Dictionary: return {at = u, a = Kit.angle(u, g), hit = swept.call(Kit.angle(u, g))})
		ways = Kit.by_key(ways, func(p: Dictionary) -> float: return -float(p.hit.size()))
		return _worth(ways[0], force) if ways else null
	if K.spell == "self":
		return _worth({at = u, hit = _round(u, K.r)}, force)
	if K.spell == "area" and way:
		var a := Kit.angle(u, way)
		return {at = way, a = a, hit = _round(way, K.r, K.get("across"), a, true)}
	var seen: Array = RaidMove.unblocked(u, RaidFight.raid_aggro()).filter(
		func(g: F.Body) -> bool: return F.rdist(g, u) <= RAID.shootRange + RaidFight.wider(g)
	)
	var told: F.Body = u.order.g if u.order and u.order.get("k") == "attack" and seen.has(u.order.get("g")) else null
	var caster: F.Body = RaidCasts.casting_near(u, seen, INF, not force) if K.get("breaks") else null
	if K.get("breaks") and not caster and not force:
		return null
	if K.spell == "one":
		var lit: F.Body = StormName.named(u) if K.get("lit") and seen.has(StormName.named(u)) else null
		var g: F.Body = caster if caster else told if told else lit if lit else RaidMove.raid_nearest_gob(u, seen)
		return {at = g, g = g, hit = [g]} if g else null
	var best: Variant = null
	# (With as many here as there, a player means the one they are at, then the nearest.)
	if force:
		seen = Kit.by_key(seen, func(g: F.Body) -> float: return -1.0 if g == told else F.rdist(g, u))
	for g: F.Body in [caster] if caster else seen:
		var a := Kit.angle(u, g)
		var hit := _round(g, K.r, K.get("across"), a)
		if not best or hit.size() > best.hit.size():
			best = {at = g, g = g, a = a, hit = hit}
	if not best:
		return null
	return best if caster else _worth(best, force)


## Champion u casts their path's spell id. True if there was somebody for it.
## dir: the way a cone was aimed (NAN: it aims itself).
static func cast_spell(u: F.Body, id: String, force: bool, col: String, dir := NAN) -> bool:
	if u.scd > 0.05:
		return false
	var R := F.R
	var K: Dictionary = GuardPath.skills()[id]
	var aimed := not is_nan(dir)
	var p: Variant = spell_takes(u, K, force, {x = u.x + Num.cs(dir) * 40, y = u.y + Num.sn(dir) * 40}, true) if aimed else spell_takes(u, K, force)
	if not p or (aimed and not p.hit):
		return false
	# (A mastery of this very spell, which makes its later part wider and harder on those hit twice.)
	var M: Variant = GuardPath.mastery_of(u.c)
	var wide: Variant = M if M and M.needs == id and M.get("again") else null
	var own: bool = p.at is F.Body and p.at == u
	if own and K.get("arc") and p.get("a") != null:
		u.face = p.a
	if not own:
		u.face = Kit.angle(u, p.at)
		R.fx.append({k = "bolt", x = u.x, y = u.y, x2 = p.at.x, y2 = p.at.y, t = 0.25, col = col})
	var a := Kit.angle(u, p.at)
	var all: bool = K.spell == "area" and Aim.aimed_at(u) != null
	if K.get("arc"):
		R.fx.append({k = "sweep", x = u.x, y = u.y, a = u.face, r = K.r, arc = K.arc, t = 0.35})
	elif K.get("r"):
		_shown(p.at, K.r, col, K.get("across"), a)
	var x: float = p.at.x
	var y: float = p.at.y
	if K.get("barrier"):
		PathFight.barrier(u, K.barrier, K.last, id)
	var snap: bool = K.spell == "chains"
	var pow: float = K.get("pow", 0.0) + (Chains.seals_broken(u) if snap else 0.0) + (K.blooms * minf(K.upTo, Buds.open_buds(u)) if K.get("blooms") else 0.0)
	var hit: Array = p.hit.filter(func(g: F.Body) -> bool: return not pow or spell_hit(u, g, pow, K))
	for g: F.Body in hit:
		_touch(g, K)
	if snap:
		u.chains = null
	if K.get("binds") and hit:
		Chains.bind(u, hit[0], K.binds)
	if K.get("veins") and hit:
		RedDoctor.open_vein(u, hit[0], K)
	if K.get("seeks") and p.get("g"):
		StormName.name_it(u, p.g, K.seeks)
	if K.get("burns"):
		ClassSkills.spell_ground(u, {ground = {dur = K.burns}, range = K.r}, {x = x, y = y})
	# (What it does besides hitting it does once, at the first.)
	for late: Array in K.get("late", []):
		strike_later(
			u,
			{
				x = x, y = y, r = wide.r if wide and wide.get("r") != null else K.get("r", 0.0), pow = late[1],
				on = p.get("g") if K.get("rides") else null, col = col, across = K.get("across", 0.0), a = a, all = all,
				again = {hit = hit, pow = wide.again} if wide else null,
			},
			late[0]
		)
	u.scd = 1.0  # (a short pause before the next, as after any spell)
	return true


# ---------- a shot that takes several ----------
## Who else a shot of the basic attack of row K at monster g takes: those in its fan nearest to g.
static func also_shot(u: F.Body, g: F.Body, K: Variant) -> Array:
	if not K:
		return []
	if K.get("pierces"):
		u.shots += 1
		if u.shots % int(K.pierces):
			return []
		var through: Variant = ClassPick.takes(u, {type = "line", wide = K.wide}, RaidFight.raid_aggro(), g, true)
		return (through.hit if through else []).filter(func(o: F.Body) -> bool: return o != g and o.aggro).slice(0, int(K.get("most", MOST)) - 1)
	if not K.get("most", 0.0) > 1:
		return []
	var way := Kit.angle(u, g)
	var fan: Array = RaidFight.raid_aggro().filter(
		func(o: F.Body) -> bool:
			return (
				o != g and F.rdist(o, u) <= Tables.RAID.shootRange and absf(Kit.turn(way, Kit.angle(u, o))) <= K.arc / 2
				and DelveWalk.d_clear(u, o)
			)
	)
	return Kit.by_key(fan, func(o: F.Body) -> float: return F.rdist(o, g)).slice(0, int(K.most) - 1)


# ---------- a barrier that a blow broke ----------
## A blow used up the barrier on champion o: what its maker had it do (`burst`: {u, pow, r}). It strikes in this same
## moment of the battle, once the blow itself is done with.
static func ward_broke(o: F.Body) -> void:
	var B: Variant = o.barBurst
	o.barBurst = null
	if not B:
		return
	strike_later(B.u, {x = o.x, y = o.y, r = B.r, pow = B.pow, col = "#ffe08a"}, 0.0)
	load("res://rules/battle/pathheals.gd").note_answers(B)
