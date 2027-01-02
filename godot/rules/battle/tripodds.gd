## The guild's warning (js/tripodds.js): how dangerous a trip looks for these champions, this far out. It comes from
## measured trips (scripts/tripodds.js), not from the party's own guess before each fight, which is poor. The numbers are
## what that script fitted; copy them here again when it is run after a change to fights, monsters or trips (the check of
## the Mist tells when they differ).
extends RefCounted

const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Units := preload("res://rules/core/units.gd")
const Tactics := preload("res://rules/battle/tactics.gd")
const ODDS := {
	safe = 0.15,  # someone dies on fewer trips than this: "Safe"
	doomed = 0.5,  # on more than this, so more likely than not: "They will likely die"
	fit = {
		near = [12.153, 1.265, -2.275, 0.134, -1.752, 0.282, 1.941, 0.558, -3.099, 0.209, -1.738, -0.361, -0.225],
		half = [13.921, 1.265, -2.275, 0.134, -1.752, 0.282, 1.941, 0.558, -3.099, 0.209, -1.738, -0.361, -0.225],
		far = [15.375, 1.265, -2.275, 0.134, -1.752, 0.282, 1.941, 0.558, -3.099, 0.209, -1.738, -0.361, -0.225],
	},
}


## What the warning looks at.
static func trip_signs(team: Array) -> Array:
	var hp := 0.0
	var hit := 0.0
	var def := 0.0
	var weak := INF
	var strong := -INF
	var bare := INF
	var has := {}
	for c: Dictionary in team:
		var s := Units.stats(c)
		var beh := Tactics.raid_beh(c)
		var bond := Rel.bond_mul(c, team)
		has[beh] = 1.0
		hp += s.hp * bond
		hit += (s.atk * bond * Tables.RAID.heroDmg) / Tables.RAID.atkCd.get(beh, 1.2)
		def += s.def
		weak = minf(weak, s.hp * bond)
		strong = maxf(strong, s.hp * bond)
		bare = minf(bare, s.def)
	var whole: float = has.get("tank", 0.0) * has.get("healer", 0.0) * (1.0 if team.size() > 2 else 0.0)
	return [
		1.0, log(hp), log(hit), def / team.size(), has.get("healer", 0.0), has.get("tank", 0.0),
		has.get("melee", 0.0), 1.0 if team.size() < 3 else 0.0,
		# The weakest of them: a strong leader does not keep a weak companion alive.
		log(weak), bare,
		# How far the strongest stands above the weakest: such a party goes where the weak one dies.
		log(strong / weak),
		# A whole party, a tank, a healer and a third, is worth more than each alone...
		whole,
		# ...and its blows count for more: what they kill soon, the healer need not mend.
		whole * log(hit),
	]


## How likely someone of this team dies on a trip this far out, 0 to 1.
static func trip_risk(team: Array, far: String) -> float:
	var fit: Array = ODDS.fit.get(far, ODDS.fit.far)
	var signs := trip_signs(team)
	var n := 0.0
	for i in signs.size():
		n += signs[i] * fit[i]
	return 1 / (1 + exp(-n))


## Whether food for this many days lasts: 'full', 'thin' (hungry, but alive) or 'starve'.
static func food_lasts(fed: float) -> String:
	var TRIP := Tables.TRIP
	if fed >= TRIP.days:
		return "full"
	return "thin" if 24 * (TRIP.days - fed) - TRIP.mealAt < ceilf(100 / TRIP.hunger) else "starve"


## The warning in one word: 'safe', 'risky' or 'doomed' (js/text.js: 'odds.'), and why. With less food than the trip needs
## it is never safe, whoever goes.
static func trip_odds(team: Array, far: String, fed: float) -> Dictionary:
	var p := trip_risk(team, far)
	var food := food_lasts(fed)
	var k := "risky"
	if p > ODDS.doomed or food == "starve":
		k = "doomed"
	elif p < ODDS.safe and food == "full":
		k = "safe"
	return {k = k, p = p, why = k if food == "full" else "hungry"}


## Where a party is sent when the player has not said, and why it is not the far edge ('' when it is; js/farstart.js): only
## halfway while the town has yet to bring a trip home, and whenever nobody going has more than 1 star; else to the far
## edge. The owner's choice.
static func far_start(s: Dictionary) -> Dictionary:
	if not s.get("tripsHome"):
		return {far = "half", why = "first"}
	if s.champs and s.champs.all(func(c: Dictionary) -> bool: return c.star <= 1):
		return {far = "half", why = "weak"}
	return {far = "far", why = ""}
