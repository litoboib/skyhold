## The goblin warchief, the boss of the goblin town (js/warchief.js). To the heavy chop every boss has (the red circle,
## raidmonsters.gd) he adds three things, each with one clear answer:
##   the wide sweep fills a red half circle before him: get behind him;
##   his war horn, lifted twice as he is hurt, calls a few goblins: break it as any cast;
##   in a rage, near his end, he glows red, walks and strikes faster: finish him.
## Champions nobody steers find the answers by themselves, a little late (raidcasts.gd).
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Combat := preload("res://rules/battle/combat.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidNews := preload("res://rules/battle/raidnews.gd")
const SupportSkills := preload("res://rules/battle/supportskills.gd")
const TownWalls := preload("res://rules/battle/townwalls.gd")
## Distances are in level units, times in seconds; blow: times his attack, as a boss's chop. (What each number does:
## js/warchief.js.)
const CHIEF := {
	sweep = {first = 5.0, every = 9.0, time = 1.5, r = 70.0, blow = 2.0},
	horn = {at = [2.0 / 3, 1.0 / 3], time = 3.0, n = 2, call = "goblin", hp = 0.5},
	rage = {below = 1.0 / 3, haste = 1.3},
}


static func is_chief(g: F.Body) -> bool:
	return Combat.kind_of(g).get("trick", "") == "chief"


## How much faster than usual monster g moves and strikes.
static func haste(g: F.Body) -> float:
	return CHIEF.rage.haste if g.rage else 1.0


## The warchief's turn; false: he walks and chops as bosses do.
static func chief_step(g: F.Body) -> bool:
	var R := F.R
	if not R.ex:
		return false
	if g.cast:
		if R.t >= g.cast.end:
			_horn(g)
		return true
	if g.windup:
		if g.windup.get("half") == null:
			return false
		if R.t >= g.windup.end:
			_swept(g)
		return true
	if is_nan(g.sweepAt):
		g.sweepAt = R.t + CHIEF.sweep.first
	var left := g.hp / g.max
	if g.horns < CHIEF.horn.at.size() and left < CHIEF.horn.at[g.horns] and not SupportSkills.silenced():
		_lift(g)
		return true
	if not g.rage and left < CHIEF.rage.below:
		g.rage = true
		if not R.auto:
			Hooks.emit("sound", "warn")
		_say("raid.chief.rage")
	var foe := g.tgt
	if not foe or foe.dead or foe.clone or R.t < g.sweepAt or g.cd > 0:
		return false
	if F.rdist(g, foe) > RaidFight.reach_of(g):
		return false
	var S: Dictionary = CHIEF.sweep
	g.sweepAt = R.t + S.every
	g.windup = {
		target = null, x = g.x, y = g.y, radius = S.r, half = Kit.angle(g, foe), from = R.t, end = R.t + S.time
	}
	if R.auto:
		return true
	_say("raid.chief.sweep")
	Hooks.emit("sound", "warn")
	return true


## (Not over the news of a death.)
static func _say(what: String) -> void:
	if not RaidNews.fell_up(F.R):
		RaidFight.raid_toast(Text.t(what))


## The half circle is full: the cleaver goes through whoever stands in it.
static func _swept(g: F.Body) -> void:
	var R := F.R
	var z: Dictionary = g.windup
	g.windup = null
	g.cd = (g.mcd if g.mcd else R.mcd) / haste(g)
	if R.msg == Text.t("raid.chief.sweep"):
		R.msgT = 0.0
	Hooks.emit("fx", "shake", 3)
	if not R.auto:
		Hooks.emit("sound", "burst")
	# (Whoever is dashing: where they are going to, as with a circle in raidmonsters.gd.)
	var near: Array = RaidFight.raid_alive().duplicate()
	near.append_array(R.clones)
	for u: F.Body in near:
		var at: Variant = u.dash if u.dash else u
		if not u.dead and Kit.in_zone(at, z) and DelveWalk.d_clear(z, at):
			RaidHits.raid_hurt_unit(u, Kit.monster_blow(g, CHIEF.sweep.blow * Tables.RAID.bossBlow), g, "slam")


## The horn goes up. Broken (break_cast in raidcasts.gd), this one is lost to him.
static func _lift(g: F.Body) -> void:
	var R := F.R
	g.horns += 1
	g.cast = {from = R.t, end = R.t + CHIEF.horn.time, horn = true}
	if not R.auto:
		Hooks.emit("sound", "chant")
	# (Without a tank who holds a shield there is no Shield Bash to break it with.)
	var bash := R.units.any(func(u: F.Body) -> bool: return not u.dead and RaidCasts.bashes(u))
	RaidCasts.teach("raid.teach.horn" if bash else "raid.teach.hornKill")


static func _horn(g: F.Body) -> void:
	var R := F.R
	g.cast = null
	R.fx.append({k = "ring", x = g.x, y = g.y, r = 120.0, t = 0.6, col = "#ff5a4a"})
	if not R.auto:
		Hooks.emit("sound", "warn")
	_say("raid.chief.called")
	# They come from behind him, away from the party.
	var from: float = Kit.angle(g.tgt, g) if g.tgt else Dice.rand() * PI * 2
	var n: int = CHIEF.horn.n
	for i in n:
		R.gobs.append(_called(g, TownWalls.seat_at(R.map, {x = g.x, y = g.y}, from + (i - (n - 1) / 2.0) * 0.9, 90)))
	R.noisy = true


## One goblin the horn called, awake at once.
static func _called(g: F.Body, at: Dictionary) -> F.Body:
	var R := F.R
	var RAID := Tables.RAID
	var o := F.Body.new()
	o.k = CHIEF.horn.call
	var K := Combat.kind_of(o)
	# One like the others here; alone, he tells what they would be.
	var like: F.Body = F.first(
		R.gobs, func(m: F.Body) -> bool: return not m.boss and not m.called and m.camp == g.camp
	)
	var L := Combat.kind_of(like) if like else {}
	o.x = at.x
	o.y = at.y
	o.hx = at.x
	o.hy = at.y
	o.agi = Combat.agi_of(o.k, R.mon)
	o.hp = (like.max / L.get("hp", 1.0) if like else g.max / RAID.bossHp) * K.get("hp", 1.0) * CHIEF.horn.hp
	o.max = o.hp
	o.atk = (like.atk / L.get("atk", 1.0) if like else g.atk / RAID.bossAtk) * K.get("atk", 1.0)
	o.def = Num.jsround((like.def / L.get("def", 1.0) if like else g.def) * K.get("def", 1.0))
	o.spd = (like.spd / L.get("spd", 1.0) if like else g.spd / 0.8) * K.get("spd", 1.0)
	o.mcd = R.mcd * K.get("cd", 1.0)
	o.camp = g.camp
	o.called = true
	o.family = g.family
	o.aggro = true
	var near := g.tgt
	if not near and RaidFight.raid_alive():
		near = RaidFight.raid_alive()[0]
	if near:
		o.threat[near] = 5.0
	o.cd = Dice.rand()
	o.wob = Dice.rand() * 6
	return o
