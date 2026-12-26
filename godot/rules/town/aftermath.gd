extends RefCounted
## MOVED: what a battle's end means for the town is in rules/battle/ (afterbattle.gd, raidresults.gd,
## raiddefense.gd, openingstreet.gd, combat.gd), who may go through the portal in rules/battle/raid.gd (js/combat.js). Only one-line forwards for the screens are left here;
## this file goes when they call the other themselves.

const Combat = preload("res://rules/battle/combat.gd")
const Raid = preload("res://rules/battle/raid.gd")
const Posts = preload("posts.gd")
const St = preload("state.gd")


## moved: call rules/battle/combat.gd
static func party_cap() -> float:
	return Combat.party_cap()


## moved: call rules/battle/combat.gd
static func relic_of(L: float) -> Array:
	return Combat.relic_of(L)


## moved: Raid.fight(L, mist) of rules/battle/raid.gd does all of it
static func can_fight(L: float) -> bool:
	return Raid.can_fight(L)


## moved: Raid.fight(L, mist) of rules/battle/raid.gd does all of it
static func party_leaves() -> void:
	St.S.last = ""
	St.S.report = ""
	Posts.leave_jobs(St.S.champs.map(func(c): return c.name))
