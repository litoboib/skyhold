## The Mist (js/mist.js): what a party packs, where it lands, its food and hunger, what it gathers, and how the outskirts
## fill again behind it. The trip itself (its clock, who is away, coming home) is trip.gd; its numbers are Tables.TRIP.
## (Trips from before trips lasted days, which today's game still finishes, are not known here.)
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Text := preload("res://rules/core/text.gd")
const Finds := preload("res://rules/battle/finds.gd")
const MistFoes := preload("res://rules/battle/mistfoes.gd")
const Pack := preload("res://rules/battle/pack.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const RaidNews := preload("res://rules/battle/raidnews.gd")
const Mode := preload("res://rules/battle/mode.gd")
## Seconds of play in one game hour.
const HOUR := 150.0  # (3600 / CLOCK.speed)
## What a gathering site gives, and where the site keeps what did not fit in the pack.
const SITE := [["herbs", "leftHerbs"], ["ore", "leftOre"], ["wood", "leftWood"], ["stone", "leftStone"]]
static var COST: Dictionary = Tables.of("economy").COST
static var RESN: Dictionary = Tables.of("life").RESN
static var HOWFAR: Dictionary = Tables.of("findkinds").HOWFAR


static func _whole(n: Variant, low: float, high: float, or_else: float) -> float:
	return n if (n is float or n is int) and n == floorf(n) and n >= low and n <= high else or_else


## What a party of this size packs: options are the choices made at the portal, {kits, lantern, frame, region, fed, far}.
static func expedition_plan(size: int, options: Dictionary) -> Dictionary:
	var TRIP := Tables.TRIP
	var kits := _whole(options.get("kits"), 0, 3, 0)
	var lantern: bool = options.get("lantern") is bool and options.lantern
	var frame: bool = options.get("frame") is bool and options.frame
	# Days of food. A party must take at least one, and may take less than the trip needs.
	var fed := _whole(options.get("fed"), 1, TRIP.days, TRIP.days)
	return {
		duration = TRIP.days * 24 * HOUR, hour = HOUR, meal = 24 * HOUR, nap = TRIP.sleep * HOUR, kits = kits,
		lantern = lantern,
		# Whose jobs are on the notice board; where the party lands is chance (landing).
		region = "frost" if options.get("region") == "frost" else "woods", fed = fed,
		# How far out they go by themselves (finds.gd): it can be changed on the way.
		far = options.far if HOWFAR.has(options.get("far")) else "far", food = fed * size * TRIP.ration,
		frame = frame, timber = kits * 2 + (3.0 if frame else 0.0), cost = COST.lantern if lantern else 0.0,
	}


static func shortage(s: Dictionary, p: Dictionary) -> String:
	if s.res.food < p.food:
		return Text.t("map.mist.needFood")
	if s.res.wood < p.timber:
		return Text.t("map.mist.needWood")
	if s.get("manaCrystals", 0.0) < p.cost:
		return Text.t("map.mist.needCrystals")
	var bag := Pack.measure(s.champs, p)
	return Text.t("field.over") if bag.weight > bag.capacity else ""


## A chance spot just outside the wall (the field's near edge), clear of every camp.
static func landing(field: Dictionary) -> Dictionary:
	var land: Dictionary = Tables.TRIP.land
	var y: float = field.h - land.wall
	var wide: float = field.w - 2 * land.side
	for i in 100:
		var p := {x = land.side + Dice.rand() * wide, y = y}
		if field.camps.all(func(k: Dictionary) -> bool: return Num.hyp(k.x - p.x, k.y - p.y) >= land.camp):
			return p
	return {x = field.w / 2, y = y}


static func tower_cost() -> Dictionary:
	return {wood = 6.0, crystals = COST.watchtower}


static func can_build_tower(s: Dictionary) -> bool:
	return (
		not s.get("watchtower") and s.res.wood >= tower_cost().wood
		and s.get("manaCrystals", 0.0) >= tower_cost().crystals
	)


# ---------- the trip's calendar ----------
## Days and hours are counted from the landing, which is at dawn: half of each day is night.
static func hours_out(r: F.Battle) -> float:
	return r.t / r.mist.hour


## Night at this moment of the trip (seconds; now, unless said).
static func night_at(r: F.Battle, at := NAN) -> bool:
	return fmod((r.t if is_nan(at) else at) / r.mist.hour, 24) >= 12


## Whole game hours, as "5d 3h".
static func span(hours: float) -> String:
	var h := maxf(0, ceilf(hours))
	return Text.t("trip.dh", {d = floorf(h / 24), h = fmod(h, 24)}) if h >= 24 else Text.t("trip.h", {h = h})


## Something worth telling: shown in the field, and kept for the trip's page.
static func note(r: F.Battle, text: String, page := "") -> void:
	RaidNews.tell(r, text)
	var line := {h = floorf(hours_out(r)), text = page if page else text}
	r.mist.log = ([line] + r.mist.get("log", [])).slice(0, 12)


## Woken by an attack: a night's wake-ups are one line of the trip's page, however many.
static func note_woken(r: F.Battle) -> void:
	var m: Dictionary = r.mist
	var h := floorf(hours_out(r))
	# (one night's sleep and the hours awake in it)
	for line: Dictionary in m.get("log", []):
		if line.get("woke") and h - line.h < 12:
			line.woke += 1
			line.text = Text.t("raid.mist.wokenMany", {n = line.woke})
			RaidNews.tell(r, Text.t("raid.mist.woken"))
			return
	note(r, Text.t("raid.mist.woken"))
	m.log[0].woke = 1.0


# ---------- food and hunger ----------
## Food is packed once, at departure; none is found outside. A meal never restores health or mana.
static func _eat(r: F.Battle) -> void:
	var m: Dictionary = r.mist
	var missed := 0
	# The hungriest first, when there is not enough for all.
	var us := r.units.filter(func(u: F.Body) -> bool: return not u.dead)
	for u: F.Body in Num.steady(us, func(a: F.Body, b: F.Body) -> bool: return a.hunger < b.hunger):
		if m.rations >= Tables.TRIP.ration:
			m.rations -= Tables.TRIP.ration
			u.unfed = false
			u.hunger = 100.0
		else:
			u.unfed = true
			missed += 1
	if missed:
		note(r, Text.t("trip.foodShort" if m.rations > 0 else "trip.foodGone"))


static func _hunger(r: F.Battle, dt: float) -> void:
	for u in r.units:
		if u.dead or not u.unfed:
			continue
		u.hunger = maxf(0, u.hunger - (Tables.TRIP.hunger * dt) / r.mist.hour)
		if u.hunger <= 0:
			var line := Text.t("hurt.starved" if Mode.is_normal() else "trip.starved", {name = u.name})
			RaidHits.raid_fall(u, line)
			note(r, line)


## How many more days the food lasts everyone still standing.
static func food_days(r: F.Battle) -> float:
	var n := r.units.filter(func(u: F.Body) -> bool: return not u.dead).size()
	return floorf(r.mist.rations / (Tables.TRIP.ration * maxi(1, n)))


# ---------- crystals ----------
## What monster g carries (TRIP.crystals); it is the party's when g falls.
static func _carried(r: F.Battle, g: F.Body) -> float:
	var C: Dictionary = Tables.TRIP.crystals
	if g.boss:
		return C.boss
	return C.each * (1 + band(r.map, r.map.camps[g.camp])) if Dice.rand() < C.chance else 0.0


static func _give_crystals(r: F.Battle) -> void:
	for g in r.gobs:
		g.crystals = _carried(r, g)


# ---------- the outskirts fill again ----------
## Long after the party has moved on, a slain monster's place is taken and an emptied site has something to gather
## again. Bosses and a contract's quarry do not come back.
static func _refill(r: F.Battle) -> void:
	var m: Dictionary = r.mist
	var REFILL: Dictionary = Tables.TRIP.refill
	if r.t < m.refill:
		return
	m.refill = r.t + m.hour / 5
	var wait: float = REFILL.hours * m.hour
	var lonely := func(x: float, y: float) -> bool:
		return r.units.all(func(u: F.Body) -> bool: return u.dead or Num.hyp(u.x - x, u.y - y) >= REFILL.far)
	for g in r.gobs:
		if not g.dead or g.boss or g.elite or g.called:  # (called: by the warchief's horn)
			continue
		if is_nan(g.downAt):
			g.downAt = r.t
		if r.t - g.downAt < wait or not lonely.call(g.hx, g.hy):
			continue
		_back(g)
		g.crystals = _carried(r, g)
		r.map.camps[g.camp].freed = false
	for c: Dictionary in r.map.chests:
		if not c.open:
			continue
		if c.get("openAt") == null:
			c.openAt = r.t
		if r.t - c.openAt < wait or not lonely.call(c.x, c.y):
			continue
		c.open = false
		c.blocked = false
		c.fullTold = false
		c.erase("openAt")
		for f: Array in SITE:
			c.erase(f[1])


## A monster's place is taken: as if it had never fallen.
static func _back(g: F.Body) -> void:
	g.dead = false
	g.hp = g.max
	g.x = g.hx
	g.y = g.hy
	g.tgt = null
	g.windup = null
	g.cast = null
	g.daze = 0.0
	g.aim = null
	g.lay = null
	g.aggro = false
	g.hunting = false
	g.returning = false
	g.taunt = 0.0
	g.slow = 0.0
	g.dots = []
	g.hitT = 0.0
	g.risen = false
	g.gash = null
	g.shove = null
	g.snared = 0.0
	g.pin = 0.0
	g.mire = 0.0
	g.feeble = 0.0
	g.fury = 0.0
	g.fuse = null
	g.guard = NAN
	g.threat.clear()
	g.downAt = NAN
	g.lastHit = null


## Every step of a trip: the weather where the party is, the monsters, meals, and refilling.
static func mist_meals(r: F.Battle, dt := 0.0) -> void:
	var m: Dictionary = r.mist
	if r.map.get("divide") and r.lead:
		var frost: bool = r.lead.x >= r.map.divide
		m.region = "frost" if frost else "woods"
		r.mon = "Frostborn" if frost else "Thornbound"
		# Rain or a blizzard for a third of every sixteen hours.
		var phase := fmod(hours_out(r), 16)
		m.weather = ("Blizzard" if frost else "Rain") if phase >= 4.8 and phase < 38 / 3.75 else "Clear"
	if m.get("region"):
		MistFoes.tick_foes(r, dt)
	while r.t >= m.nextMeal:
		_eat(r)
		m.nextMeal += m.meal
	_hunger(r, dt)
	_refill(r)


## How deep a point lies, 0 (by the wall) to 3.
static func band(map: Dictionary, point: Variant) -> int:
	return clampi(floori((map.h - point.y) / (map.h / 4)), 0, 3)


static func prepare_mist(r: F.Battle, plan: Dictionary) -> void:
	var TRIP := Tables.TRIP
	r.mist = plan.duplicate()
	r.mist.merge({
		crystals = 0.0, wood = 0.0, stone = 0.0, herbs = 0.0, ore = 0.0,
		# The next ambush, once one is coming, and when the dice are next rolled for it (trip.gd).
		hunt = 1e9, rollAt = TRIP.ambush.grace * plan.hour, warned = 0.0, gear = [], log = [], rations = plan.food,
		nextMeal = TRIP.mealAt * plan.hour, refill = plan.hour, fatigue = 0.0,
		auto = true,  # the party acts by itself (tripmind.gd) until the player steers it
	}, true)
	_give_crystals(r)
	for g in r.gobs:
		var depth := band(r.map, r.map.camps[g.camp])
		g.hp = ceilf(g.max * [0.65, 1.0, 1.5, 2.2][depth])
		g.max = g.hp
		g.atk *= [0.65, 1.0, 1.4, 1.9][depth]
	# Place a cache on the road through each camp, visible on the exploration map.
	r.map.chests = r.map.camps.map(
		func(k: Dictionary) -> Dictionary: return {x = k.x, y = k.y + 65, open = false}
	)
	for region: String in ["woods", "frost"]:
		var camps: Array = r.map.camps.filter(
			func(k: Dictionary) -> bool: return (k.x >= r.map.divide) == (region == "frost")
		)
		var ids := camps.map(func(k: Dictionary) -> int: return int(k.i))
		var gobs := r.gobs.filter(func(g: F.Body) -> bool: return ids.has(g.camp))
		var family := MistFoes.prepare_foes(region, camps, gobs)
		if region == plan.region:
			r.mon = family
			r.mist.bossIndex = r.gobs.find_custom(func(g: F.Body) -> bool: return g.boss and ids.has(g.camp))
	Finds.deal_finds(r)


static func gather_mist(r: F.Battle, c: Dictionary) -> String:
	var m: Dictionary = r.mist
	var n := band(r.map, c) + 1.0
	var frost: bool = c.x >= r.map.divide if r.map.get("divide") else m.region == "frost"
	var wood := (1 if frost else 3) * n
	var full := {
		herbs = Tables.TRIP.finds.herbs * n, ore = floorf(Tables.TRIP.finds.ore * n), wood = wood,
		stone = 5 * n - wood,
	}
	# Keep uncollected materials at the site, including after a reload.
	if c.get("leftWood") == null:
		for f: Array in SITE:
			c[f[1]] = full[f[0]]
	# One at a time, whatever there is most of still: a pack with little room left takes some of everything, not only what
	# is rare. (Wood and stone count as one thing, the wood first.)
	var got := {herbs = 0.0, ore = 0.0, wood = 0.0, stone = 0.0}
	var share := func(f: Array) -> float:
		if f[0] == "wood" or f[0] == "stone":
			return (c.leftWood + c.leftStone) / (5 * n)
		return c.get(f[1], 0.0) / full[f[0]] if full[f[0]] else 0.0
	var weighs := func(f: Array) -> float:
		var more := m.duplicate()
		more[f[0]] += 1
		return Pack.field_weight(more) - Pack.field_weight(m)
	var room: float = Pack.load_info(r).free
	while true:
		var next: Variant = null
		for f: Array in SITE:
			if c.get(f[1], 0.0) > 0 and weighs.call(f) <= room and (next == null or share.call(f) > share.call(next)):
				next = f
		if next == null:
			break
		room -= weighs.call(next)
		m[next[0]] += 1
		got[next[0]] += 1
		c[next[1]] -= 1
	c.open = not SITE.any(func(f: Array) -> bool: return c.get(f[1], 0.0) > 0)
	if not c.open:
		c.blocked = true
	var what := []
	for k: String in ["wood", "stone", "herbs", "ore"]:
		if got[k]:
			what.append("+%s %s" % [Num.shown(got[k]), RESN[k].to_lower()])
	return Text.t("raid.mist.gathered", {what = Text.joined(what, " · ")}) if what else Text.t("field.full")


## What the trip's page and the field's own line tell of it.
static func mist_status(r: F.Battle) -> Dictionary:
	var m: Dictionary = r.mist
	var left := maxf(0, m.duration - r.t)
	var got := {
		left = span(left / m.hour),
		day = minf(ceilf(m.duration / m.hour / 24), floorf(hours_out(r) / 24) + 1), night = night_at(r),
		foodDays = food_days(r), rank = band(r.map, r.lead if r.lead else r.units[0]) + 1,
	}
	got.merge(m, true)
	return got
