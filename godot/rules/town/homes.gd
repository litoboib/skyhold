extends RefCounted
## A home of their own (js/homes.js): the six houses round the well in the Inn Quarter. It is closed
## until the first party comes home after all 7 days in the Mist. From then on the player chooses a
## house and who moves in, and the town pays for it. A home costs nothing a night, and is its
## people's for as long as they live; a husband or wife lives there too and keeps it after a death.
## A house with nobody left in it stays the town's.
##
## Everything is in S.quarter, which is missing while the quarter is closed.

const D = preload("data.gd")
const J = preload("js.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const Hold = preload("hold.gd")
const Jail = preload("jail.gd")
const Hurt = preload("res://rules/battle/hurt.gd")
const Money = preload("money.gd")
const Wild = preload("wildgate.gd")
const Words = preload("res://rules/core/text.gd")

const HOMES := {
	"count": 6.0,
	"price": 1500.0,  # crystals for a house, once, from the town (nobody in town gets them)
	"mood": 100.0,  # what the mood of those who live in one moves toward...
	"hungry": 40.0,  # ...and while the pantry cannot feed them: as in the stable
}


static func _homes() -> Array:
	return St.S.get("quarter", {}).get("homes", [])


# ---------- the quarter opens ----------

static func quarter_open() -> bool:
	return St.S.has("quarter")


## A trip is over, after so many hours out: the first party home after all 7 days brings the page
## that opens the quarter. Gives the line for their report, or "".
static func quarter_trip(home: bool, hours: float) -> String:
	if quarter_open() or not home or hours < D.TRIP.days * 24 - 1e-6:
		return ""
	St.S.quarter = {"day": Clock.day_id(), "homes": J.repeat(null, HOMES.count)}
	Hold.report_town(Words.t("homes.open", {"n": HOMES.count}))
	return Words.t("homes.page", {"n": HOMES.count})


# ---------- who lives where ----------

## Which house someone lives in (0 to 5), or -1.
static func home_of(name: String) -> float:
	var homes := _homes()
	for i in homes.size():
		if homes[i] != null and homes[i].who.has(name):
			return i
	return -1


static func is_home(c: Dictionary) -> bool:
	return home_of(c.name) >= 0


## What the mood of a champion at home moves toward; null for everyone else.
static func home_mood(c: Dictionary) -> Variant:
	if not is_home(c):
		return null
	return HOMES.hungry if St.S.quarter.get("fed", true) == false else HOMES.mood


## Where they live, in words; "" for someone with no home.
static func home_text(c: Dictionary) -> String:
	var i := home_of(c.name)
	if i < 0:
		return ""
	for n in _homes()[i].who:
		if n != c.name:
			return Words.t("homes.with", {"name": n})
	return Words.t("homes.at")


# A champion's husband or wife, if they live; else null.
static func _spouse(c: Dictionary) -> Variant:
	var life: Dictionary = c.get("life", {})
	if not life.get("married", false):
		return null
	var mate: Variant = St.champion(life.get("partner"))
	return null if is_same(mate, c) else mate


# Someone no longer lives in house h. The last one out leaves it to the town.
static func _leave(h: Dictionary, name: String, when: Variant = null) -> void:
	if not h.who.has(name):
		return
	h.who = h.who.filter(func(n): return n != name)
	if h.who.is_empty():
		Hold.report_town(Words.t("homes.empty"), when)


## Someone has died (before the marriage is struck off). Their husband or wife keeps the home, even
## if they had not moved in yet; with nobody left it stands empty.
static func home_loss(c: Dictionary) -> void:
	var i := home_of(c.name)
	if i < 0:
		return
	var h: Dictionary = _homes()[i]
	var mate: Variant = _spouse(c)
	if mate != null and not is_home(mate):
		h.who.append(mate.name)
	_leave(h, c.name)


# Newlyweds share the home one of them has; if both have one, the one lived in longest, and the other
# stands empty. Whoever has left town in some other way than by dying is gone from theirs.
static func _settle(time: float) -> void:
	var homes := _homes().filter(func(h): return h != null)
	J.sort_by(homes, func(a, b): return a.day - b.day)
	for h in homes:
		for n in h.who.duplicate():
			if St.champion(n) == null:
				_leave(h, n, time)
	for h in homes:
		for n in h.who.duplicate():
			var c: Variant = St.champion(n)
			var mate: Variant = _spouse(c) if c != null else null
			if mate == null or h.who.has(mate.name):
				continue
			h.who.append(mate.name)
			for o in homes:
				if not is_same(o, h):
					_leave(o, mate.name, time)
			Hold.report_town(Words.t("homes.movedIn", {"name": mate.name, "mate": n}), time)


# ---------- the player gives someone a home ----------

## What it costs the town to give house i (0 to 5) to someone: the price if nobody ever bought it,
## nothing if it is the town's and stands empty, null if someone lives there or it is not for sale.
static func home_cost(i: float) -> Variant:
	var homes := _homes()
	if i < 0 or i >= homes.size():
		return null
	if homes[i] == null:
		return HOMES.price
	return 0 if homes[i].who.is_empty() else null


## Who can be given a home: every champion without one, each with their husband or wife, but not
## someone in jail alone. Gives lists of one or two champions.
static func home_seekers() -> Array:
	var all := St.all_c()
	var out := []
	for c in all:
		var two := [c]
		var mate: Variant = _spouse(c)
		if mate != null:
			two.append(mate)
			if J.index_of(all, mate) < J.index_of(all, c):
				continue
		if not two.any(is_home) and not two.all(Jail.jailed):
			out.append(two)
	return out


## The player gives house i to champion c, whose husband or wife moves in too. The town pays, if the
## house is not its own yet. False, and nothing is paid, when it cannot be done. The caller saves.
static func give_home(i: float, c: Dictionary) -> bool:
	var cost: Variant = home_cost(i)
	if cost == null:
		return false
	for two in home_seekers():
		if J.has(two, c):
			if not Money.town_pay(cost):
				return false
			var who: Array = two.map(func(x): return x.name)
			_homes()[i] = {"who": who, "day": Clock.day_id()}
			Hold.report_town(Words.t(
				"homes.bought" if cost else "homes.given", {"who": home_names(who), "n": cost}))
			return true
	return false


## The people of a house in words: "Aria", "Aria and Bo".
static func home_names(who: Array) -> String:
	if who.size() > 1:
		return Words.t("homes.two", {"a": who[0], "b": who[1]})
	return who[0] if who.size() else ""


## An hour in the quarter: newlyweds move in, and those at home eat from the town's pantry (1 food an
## hour, as a guest at the inn, but no cook is needed).
static func homes_hour(time: float) -> void:
	if not quarter_open():
		return
	_settle(time)
	var eat := St.all_c().filter(func(c): return is_home(c) and (not Wild.is_out(c.name) or Hurt.is_hurt(c))).size()
	St.S.quarter.fed = St.S.res.get("food", 0.0) >= eat
	if St.S.quarter.fed:
		St.S.res.food = St.S.res.get("food", 0.0) - eat
