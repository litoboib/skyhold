## What every part of a battle asks, answered in one place (js/fightkit.js): angles, the map's edge, the red marks on
## the ground, who stands on a line, how hard a skill or a monster hits, and what a used skill costs.
##
## Kept from walking, there are three kinds, on purpose (raid_move_to stops them all):
##   u.held (until, battle time)   a champion in a kobold's snare: strikes and casts, tears loose with a dash
##   g.snared (seconds left)       a monster in a sabotager's snare: does nothing; a boss only cannot walk
##   g.pin (seconds left)          a monster nailed by a Pinning Arrow: strikes whoever it reaches
## And g.daze (seconds left): a monster that does nothing for a moment (never a boss).
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Combat := preload("res://rules/battle/combat.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")


## The angle from a to b.
static func angle(a: Variant, b: Variant) -> float:
	return Num.at2(b.y - a.y, b.x - a.x)


## The smaller way round from angle a to angle b.
static func turn(a: float, b: float) -> float:
	return Num.turned(a, b)


## Whether p is on the map, at least `edge` inside it.
static func on_map(p: Variant, edge := 18.0) -> bool:
	return p.x >= edge and p.x <= F.R.w - edge and p.y >= edge and p.y <= F.R.h - edge


## Whether o stands within `wide` of a line from `from` at angle a, before it and nearer than `far`.
static func on_strip(o: Variant, from: Variant, a: float, wide: float, far := INF) -> bool:
	var dx: float = o.x - from.x
	var dy: float = o.y - from.y
	var on := dx * Num.cs(a) + dy * Num.sn(a)
	return on > 0 and on < far and absf(dy * Num.cs(a) - dx * Num.sn(a)) < wide


## The circles about to be struck: {x, y, radius, from, end}, half ones with `half`. (An archer's line is a row of them.)
static func danger_spots() -> Array:
	var got := []
	for g: Variant in RaidMove.danger_zones():
		got.append(g.windup)
	return got


## The first of these circles that holds p, or comes within `room` of it, or null.
static func spot_on(p: Variant, spots: Array, room := 0.0) -> Variant:
	for z: Dictionary in spots:
		if in_zone(p, z, room):
			return z
	return null


## Whether p is on red mark z, or within `room` of it. A half circle (z.half: which way it lies) ends at the line through
## its middle.
static func in_zone(p: Variant, z: Dictionary, room := 0.0) -> bool:
	return F.rdist(p, z) < z.radius + room and (z.get("half") == null or ahead_of(p, z) > -room)


## How far p stands before the straight side of half circle z (less than none: behind it).
static func ahead_of(p: Variant, z: Dictionary) -> float:
	return (p.x - z.x) * Num.cs(z.half) + (p.y - z.y) * Num.sn(z.half)


## One blow of a skill: `pow` times champion u's attack on monster g, its armor taken off.
static func skill_blow(u: F.Body, g: F.Body, times: float, kind := "crit") -> void:
	var of: Variant = u.c.get("el")
	var el := Combat.el_mul(of, g.family if g.family else F.R.mon) if of else 1.0
	RaidHits.raid_hurt_gob(
		g,
		maxf(1, u.atk * times * el * RaidHits.raid_buff_mul() * Tables.RAID.heroDmg - RaidHits.armor_of(g)),
		u, kind
	)


## `times` monster g's attack: more under a shaman's chant, less withered or under a Hex.
static func monster_blow(g: F.Body, times := 1.0) -> float:
	return (
		g.atk * times * (1.0 + Tables.RAID.chant.more if g.fury > 0 else 1.0) * ClassSkills.feeble(g)
		* (Tables.SUPPORT.Hex if F.R.debuff.get("Hex", 0.0) > 0 else 1.0)
	)


## The share of its speed and attack rate monster g has left: chilled, or under a Slow.
static func slowed(g: F.Body) -> float:
	return Tables.SUPPORT.Slow if g.slow > 0 or F.R.debuff.get("Slow", 0.0) > 0 else 1.0


## Counts it, for the checks and the balance reports.
## The list in the order of what `key` says of each, the lowest first; equals stay in the order they came (as a sort does
## in today's game).
static func by_key(list: Array, key: Callable) -> Array:
	var rows := []
	for i in list.size():
		rows.append([key.call(list[i]), i])
	rows.sort_custom(func(a: Array, b: Array) -> bool: return a[0] < b[0] if a[0] != b[0] else a[1] < b[1])
	return rows.map(func(r: Array) -> Variant: return list[r[1]])


static func counted(name: String) -> void:
	F.R.casts[name] = F.R.casts.get(name, 0) + 1


## Champion u has used the skill of this row: it is in combat, with the row's wait, a short pause before the next, and its name over
## their head.
static func skill_used(u: F.Body, row: Dictionary, id: String, name: String, as_name: String) -> void:
	u.calm = 0.0
	u.hcd[id] = row.cd
	u.scd = 1.0
	u.tag = name
	u.tagT = 1.0
	counted(as_name)
