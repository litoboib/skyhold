## The Red Doctor (js/reddoctor.js; a healer's path, js/pathtables3.js): part of the harm they do heals the most hurt
## friend. Only health a monster really had counts: nothing for what a shield took, for more than was left, or for harm
## that comes later by itself. All of one cast or shot counts as one heal, and has a limit by the healer's strength, never
## by the blow.
##
## What is given is counted in plain heals (one_heal, pathheals.gd) for each time the healer's own attack that was taken:
## `share`, at most `cap`.
##
## On a champion, while one cast or shot of theirs lands: drew, the health it has taken so far. On a monster: vein {u,
## left, K, paid}, paid: from champion to when their next blow pays. In the battle: R.hearts {u, left, next, P}, the Glass
## Heart's beats.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Aim := preload("res://rules/battle/aim.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHeals := preload("res://rules/battle/raidheals.gd")
const Crumble := preload("res://rules/battle/crumble.gd")
const RED := "#ff5a6e"


static func _heals() -> GDScript:
	return load("res://rules/battle/pathheals.gd")


static func _rule(u: F.Body) -> Variant:
	var path: Variant = GuardPath.path_of(u.c) if u.c and not u.clone else null
	return path.passive if path and path.passive.type == "exchange" else null


static func _share(o: F.Body) -> float:
	return o.hp / o.max


# What `lost` health of a monster is worth, in health for a friend.
static func _worth(u: F.Body, lost: float, part: float, most: float) -> float:
	return minf(lost / u.atk * part, most) * _heals().one_heal(u)


# The friend champion u's red thread goes to: the most hurt in reach; null if nobody is hurt.
static func _patient(u: F.Body) -> F.Body:
	for o: F.Body in _heals().in_reach(u):
		if o.hp < o.max:
			return o
	return null


## One cast or shot of champion u begins: what it returns is called when it has landed. K: its row. shot: a plain blow
## or shot, which open veins pay for.
static func drawing(u: F.Body, K := {}, shot := false) -> Callable:
	var P: Variant = _rule(u)
	var open := []
	if shot and u.c and not u.clone:
		for g: F.Body in F.R.gobs:
			if g.vein and not g.dead:
				open.append([g, g.hp])
	if P:
		u.drew = 0.0
	return func() -> void:
		if P:
			_exchange(u, P, K)
		for one: Array in open:
			_pays(u, one[0], one[1] - maxf(0, one[0].hp))


static func _exchange(u: F.Body, P: Dictionary, K: Dictionary) -> void:
	var lost: float = u.drew if u.drew != null else 0.0
	var o := _patient(u)
	u.drew = null
	if not lost > 0 or not o:
		return
	var twice := 2.0 if K.get("doubles") and _share(o) < K.doubles else 1.0
	RaidHeals.raid_heal_unit(u, o, _worth(u, lost, P.share[GuardPath.path_rank(u.c) - 1] * twice, P.cap))
	if K.get("cures") and ClassSkills.ailing(o):
		ClassSkills.cleanse(o)


## Champion u took so much health from a monster, by a hit of their own.
static func drew(u: F.Body, n: float) -> void:
	if u and u.drew != null:
		u.drew += n


# ---------- Open Vein ----------
## Champion u opens a vein on monster g: one for each Red Doctor.
static func open_vein(u: F.Body, g: F.Body, K: Dictionary) -> void:
	for o: F.Body in F.R.gobs:
		if o.vein and o.vein.u == u:
			o.vein = null
	if not g.dead:
		g.vein = {u = u, left = K.veins.last, K = K.veins, paid = {}}


# Champion u's plain blow took health from a monster with an open vein: once a second it heals a friend.
static func _pays(u: F.Body, g: F.Body, lost: float) -> void:
	var V: Variant = g.vein
	if not V or lost <= 0 or V.u.dead or F.R.t < V.paid.get(u, 0.0):
		return
	var o := _patient(V.u)
	if not o:
		return
	V.paid[u] = F.R.t + 1
	var M: Variant = GuardPath.mastery_of(V.u.c)
	RaidHeals.raid_heal_unit(V.u, o, _worth(V.u, lost, V.K.share, M.cap if M and M.get("cap") != null else V.K.cap))


# ---------- by themselves ----------
## Whether the skill of row K is worth using now by one who acts by themselves, as far as friends go: some wait for a
## friend `below` a share of health, and a cleansing one for somebody who ails.
static func called_for(u: F.Body, K: Dictionary) -> bool:
	var o := _patient(u)
	if K.get("below") and not (o and _share(o) < K.below):
		return false
	return not (K.get("cures") and not (o and ClassSkills.ailing(o)))


# ---------- what goes on meanwhile ----------
## Champion u's heart beats as row P says.
static func heart_beats(u: F.Body, P: Dictionary) -> void:
	F.R.hearts.append({u = u, left = P.times, next = F.R.t + P.every, P = P})


## Once in every step of a battle.
static func red_step(dt: float) -> void:
	var R := F.R
	for g: F.Body in R.gobs:
		if not g.vein:
			continue
		if g.dead:
			g.vein = null
			continue
		g.vein.left -= dt
		if g.vein.left <= 1e-6:
			g.vein = null
		elif Crumble.glimmer(dt):
			R.fx.append({k = "ring", x = g.x, y = g.y, r = 20.0, t = 0.5, col = RED})
	if not R.hearts:
		return
	for h: Dictionary in R.hearts:
		if h.u.dead:
			h.left = 0.0
		if not h.left or R.t + 1e-6 < h.next:
			continue
		h.next += h.P.every
		h.left -= 1
		_beat(h.u, h.P)
	R.hearts = R.hearts.filter(func(h: Dictionary) -> bool: return h.left > 0)


# One beat: all near are struck, and the harm of the hardest hit heals everybody a little.
static func _beat(u: F.Body, P: Dictionary) -> void:
	var most := 0.0
	F.R.fx.append({k = "ring", x = u.x, y = u.y, r = P.r, t = 0.5, col = RED})
	var near := Kit.by_key(Aim.in_area(u, P.r).filter(func(g: F.Body) -> bool: return g.aggro), func(g: F.Body) -> float: return F.rdist(g, u)).slice(0, 6)
	var Spells: GDScript = load("res://rules/battle/pathspells.gd")
	for g: F.Body in near:
		var had := g.hp
		if Spells.spell_hit(u, g, P["pow"]):
			most = maxf(most, had - maxf(0, g.hp))
	if most > 0:
		for o: F.Body in RaidHeals.neediest(RaidFight.raid_alive()):
			if o.hp < o.max:
				RaidHeals.raid_heal_unit(u, o, _worth(u, most, P.share, P.cap), true)
