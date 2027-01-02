## Crumble, what a Veilweaver has without a button (js/crumble.js): each monster keeps count of the hits this Mage landed
## on it, and the third one bursts. Every hit counts one: a shot, a spell, each part of a spell that strikes twice. What
## the burst itself does counts for nothing, so bursts never set each other off.
##
## On a monster: crumbs, from the champion to 0, 1 or 2 hits (each Veilweaver has a count of their own).
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const Kit := preload("res://rules/battle/fightkit.gd")
const Aim := preload("res://rules/battle/aim.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const ASH := "#c9d2dc"


static func _rule(u: F.Body) -> Variant:
	var P: Variant = GuardPath.path_of(u.c)
	return P.passive if P and P.passive.type == "crumble" else null


static func _count(u: F.Body, g: F.Body) -> float:
	return g.crumbs.get(u, 0.0) if g.crumbs else 0.0


## Whether champion u's next hit on monster g makes it crumble.
static func cracked(u: F.Body, g: F.Body) -> bool:
	return _count(u, g) >= GuardPath.paths().veilweaver.passive.hits - 1


## Monster g bursts under champion u's hand, and begins at none again.
static func crumble(u: F.Body, g: F.Body) -> void:
	var P: Variant = _rule(u)
	if not P:
		return
	if g.crumbs:
		g.crumbs.erase(u)
	var rank := GuardPath.path_rank(u.c) - 1
	var others: Array = Kit.by_key(
		Aim.in_area(g, P.r).filter(func(o: F.Body) -> bool: return o != g), func(o: F.Body) -> float: return F.rdist(o, g)
	).slice(0, int(P.most))
	var M: Variant = GuardPath.mastery_of(u.c)
	var alone: float = M.pow if M and M.id == "veilweaver_pale_thread" and not others else 0.0
	var PathSpells: GDScript = load("res://rules/battle/pathspells.gd")
	F.R.fx.append({k = "ring", x = g.x, y = g.y, r = P.r, t = 0.5, col = ASH})
	RaidHits.raid_hurt_gob(g, PathSpells.spell_dmg(u, g, P.pow[rank] + alone), u, "")
	for o: F.Body in others:
		RaidHits.raid_hurt_gob(o, PathSpells.spell_dmg(u, o, P.near[rank]), u, "")


## A hit of champion u has landed on monster g.
static func count_hit(u: F.Body, g: F.Body) -> void:
	if not _rule(u):
		return
	if cracked(u, g):
		crumble(u, g)
		return
	if g.crumbs == null:
		g.crumbs = {}
	g.crumbs[u] = _count(u, g) + 1


## Whether a mark that stays on a monster is drawn anew in this step: twice a second.
static func glimmer(dt: float) -> bool:
	return floorf(F.R.t * 2) != floorf((F.R.t - dt) * 2)


## Once in every step of a battle: cracks show on those the next hit makes crumble.
static func crack_step(u: F.Body, dt: float) -> void:
	if not _rule(u) or not glimmer(dt):
		return
	for g: F.Body in F.R.gobs:
		if not g.dead and cracked(u, g):
			F.R.fx.append({k = "ring", x = g.x, y = g.y, r = 16.0, t = 0.5, col = ASH})
