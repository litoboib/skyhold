## Three finds whose best answer hangs on how the party stands (js/findmore.js): the hungry traveler, the standing stone
## and the bank of thick mist. When they can be asked about, what their cards say and what each answer does; the question
## itself is findask.gd, and what lasts a while is felt through findlast.gd.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Mist := preload("res://rules/battle/mist.gd")
const TripMind := preload("res://rules/battle/tripmind.gd")
const PACE := 22.0  # slow going: they feel their way (their time runs faster meanwhile: trip.gd)
const FAR := 700.0  # led further than this from it, they give it up
static var FINDS: Dictionary = Tables.of("findkinds").FINDS


## One big button of a card: {k, label, sub, danger, odds, off}.
static func answer(k: String, label: String, sub: String, more := {}) -> Dictionary:
	var a := {k = k, label = label, sub = sub, danger = false, odds = 1.0, off = false}
	a.merge(more, true)
	return a


static func _day_meals(r: F.Battle) -> float:
	return r.units.filter(func(u: F.Body) -> bool: return not u.dead).size() * Tables.TRIP.ration


static func _to_dawn(r: F.Battle) -> float:
	return 24 - fmod(Mist.hours_out(r), 24)


## How the food holds out to the end of the trip if `less` of it is given away: the day of the first missed meal (0: none),
## and the day somebody starves (0: nobody; all: whether none of them lives to the end). The very meals of mist.gd.
static func food_ahead(r: F.Battle, less := 0.0) -> Dictionary:
	var m: Dictionary = r.mist
	var us := []
	for u in r.units:
		if not u.dead:
			us.append({hunger = u.hunger, unfed = u.unfed})
	var day := func(at: float) -> float: return floorf(at / m.hour / 24) + 1
	var lasting := func(u: Dictionary) -> float: return (u.hunger * m.hour) / Tables.TRIP.hunger
	var food: float = m.rations - less
	var at := r.t
	var missed := 0.0
	var meal: float = m.nextMeal
	while true:
		var to := minf(meal, m.duration)
		var all := us.all(func(u: Dictionary) -> bool: return u.unfed and lasting.call(u) <= m.duration - at)
		for u: Dictionary in us:
			if not u.unfed:
				continue
			if lasting.call(u) <= to - at:
				return {
					missed = missed if missed else day.call(at), starves = day.call(at + lasting.call(u)), all = all
				}
			u.hunger -= (Tables.TRIP.hunger * (to - at)) / m.hour
		if meal >= m.duration:
			break
		at = to
		us = Num.steady(us, func(a: Dictionary, b: Dictionary) -> bool: return a.hunger < b.hunger)
		for u: Dictionary in us:
			u.unfed = food < Tables.TRIP.ration
			if u.unfed:
				if not missed:
					missed = day.call(at)
			else:
				food -= Tables.TRIP.ration
				u.hunger = 100.0
		meal += m.meal
	return {missed = missed, starves = 0.0, all = false}


## Whether both answers would mean something now, for this kind of find.
static func ready(r: F.Battle, kind: String) -> bool:
	var m: Dictionary = r.mist
	match kind:
		"traveler":
			return m.rations >= _day_meals(r)
		"stone":
			# (Not while an earlier stone's gift is on them: a second would take its crystals for nothing.)
			return (
				not m.get("gift", 0.0) > r.t and m.crystals >= FINDS.stone.asks and _to_dawn(r) >= FINDS.stone.least
			)
		"thick":
			return not m.get("thick", 0.0) > r.t and m.duration - r.t > FINDS.thick.lasts * m.hour
	return true


## What each card can answer.
static func answers(r: F.Battle, kind: String) -> Array:
	match kind:
		"traveler":
			return _traveler(r)
		"stone":
			var S: Dictionary = FINDS.stone
			return [
				answer(
					"give", Text.t("find.stone.give", {n = S.asks}),
					Text.t("find.stone.gift", {n = Num.jsround(S.harder * 100), left = Mist.span(_to_dawn(r))}),
					{off = r.mist.crystals < S.asks}
				),
				answer("pass", Text.t("find.stone.pass"), Text.t("find.safe")),
			]
	var K: Dictionary = FINDS.thick
	return [
		answer(
			"through", Text.t("find.thick.through", {n = K.pays}), Text.t("find.thick.blind", {left = K.lasts}),
			{danger = true, odds = 0.5}
		),
		answer(
			"round", Text.t("find.thick.round", {n = K.pays}), Text.t("find.thick.slow", {left = K.round}),
			{off = r.mist.duration - r.t < K.round * r.mist.hour}
		),
	]


static func _traveler(r: F.Battle) -> Array:
	var n := _day_meals(r)
	var off: bool = r.mist.rations < n
	var ahead := food_ahead(r, 0.0 if off else n)
	var sub := Text.t("find.traveler.enough")
	if off:
		sub = Text.t("find.traveler.none")
	elif ahead.starves:
		sub = Text.t("find.traveler.starveAll" if ahead.all else "find.traveler.starve", {day = ahead.starves})
	elif ahead.missed:
		sub = Text.t("find.traveler.hungry", {day = ahead.missed})
	return [
		answer(
			"share", Text.t("find.traveler.share", {food = n, n = FINDS.traveler.pays}), sub,
			{off = off, danger = ahead.starves > 0, odds = 0.0 if ahead.starves else 1.0}
		),
		answer(
			"keep", Text.t("find.traveler.keep"),
			Text.t("find.traveler.short" if food_ahead(r).starves else "find.safe")
		),
	]


## Does answer k of find a; gives back what the trip's page says of it, or '' when k is none of these.
static func do_answer(r: F.Battle, k: String, a: Dictionary) -> String:
	var m: Dictionary = r.mist
	match k:
		"share":
			m.rations -= _day_meals(r)
			m.crystals += FINDS.traveler.pays
			Hooks.emit("loot", a, FINDS.traveler.pays)
			return Text.t("find.traveler.shared", {n = FINDS.traveler.pays})
		"keep":
			return Text.t("find.passed.traveler")
		"give":
			m.crystals -= FINDS.stone.asks
			m.gift = r.t + _to_dawn(r) * m.hour
			return Text.t("find.stone.gave", {n = Num.jsround(FINDS.stone.harder * 100)})
		"pass":
			return Text.t("find.passed.stone")
		"through":
			m.crystals += FINDS.thick.pays
			m.thick = r.t + FINDS.thick.lasts * m.hour
			Hooks.emit("loot", a, FINDS.thick.pays)
			return Text.t("find.thick.went", {n = FINDS.thick.pays})
		"round":
			# (Wherever they were being led before the card: this answer is the newer word.)
			r.dest = null
			m.sleepUntil = 0.0  # (nobody walks asleep)
			# (After a fight that led them far off they go round from where they are: _tick_round gives up beyond FAR.)
			var at: Variant = r.lead if Num.hyp(r.lead.x - a.x, r.lead.y - a.y) > FAR / 2 else a
			m.round = {x = at.x, y = at.y, until = r.t + FINDS.thick.round * m.hour}
			return Text.t("find.thick.going", {left = FINDS.thick.round})
	return ""


# ---------- the long way round ----------
## The next bit of the way round the bank: as wide as they can go and meet nobody.
static func _next_leg(r: F.Battle, c: Dictionary) -> Variant:
	var from := Num.at2(r.lead.y - c.y, r.lead.x - c.x)
	for wide: float in [170.0, 110.0, 50.0]:
		for turn: float in [0.7, 1.2]:
			var p := {x = c.x + Num.cs(from + turn) * wide, y = c.y + Num.sn(from + turn) * wide}
			if (
				p.x > 40 and p.x < r.w - 40 and p.y > 40 and p.y < r.h - 40
				and not TripMind.on_the_way(r, p)
			):
				return p
	return null


static func _tick_round(r: F.Battle) -> void:
	var m: Dictionary = r.mist
	var c: Dictionary = m.round
	var to: Variant = c.get("to")
	var led: bool = r.dest and not m.auto and (not to or r.dest.x != to.x or r.dest.y != to.y)
	# Led elsewhere, or put to bed: they gave it up.
	if m.get("sleepUntil") or led or Num.hyp(r.lead.x - c.x, r.lead.y - c.y) > FAR:
		m.round = null
		Mist.note(r, Text.t("find.thick.gaveUp"))
		return
	if r.t >= c.until:
		m.round = null
		r.dest = null
		m.crystals += FINDS.thick.pays
		Hooks.emit("loot", r.lead, FINDS.thick.pays)
		Mist.note(r, Text.t("find.thick.reached", {n = FINDS.thick.pays}))
		return
	if r.dest or r.packing:  # (they stand still while their pack is open)
		return
	c.to = _next_leg(r, c)
	if not c.to:
		return
	r.dest = c.to.duplicate()
	var d := maxf(1, Num.hyp(c.to.x - r.lead.x, c.to.y - r.lead.y))
	r.dir = {x = (c.to.x - r.lead.x) / d, y = (c.to.y - r.lead.y) / d}
	r.pace = PACE


## Each step of a trip: the way round, and the end of what lasted a while.
static func tick_more(r: F.Battle) -> void:
	var m: Dictionary = r.mist
	if m.get("gift") and r.t >= m.gift:
		m.gift = 0.0
		Mist.note(r, Text.t("find.stone.over"))
	if m.get("thick") and r.t >= m.thick:
		m.thick = 0.0
		Mist.note(r, Text.t("find.thick.over"))
	if m.get("round") and not r.awake():
		_tick_round(r)
