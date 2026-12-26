## "They found something" (js/finds.js): what lies out in the Mist for the party to find, the question it stops to ask
## (r.mist.ask). What each answer does: findask.gd. The job from the notice board asks its one question the same way
## (contracts.gd). Numbers are in js/findkinds.js.
##
## Everything a find can bring is settled by its own seed, dealt as the party sets out and kept in the save: closing the
## game over an open card brings back the same card with the same outcome.
## A find: {kind, x, y, day, seed, camp (of a pack)}.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Text := preload("res://rules/core/text.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Contracts := preload("res://rules/battle/contracts.gd")
const FindAsk := preload("res://rules/battle/findask.gd")
const FindLast := preload("res://rules/battle/findlast.gd")
const FindMore := preload("res://rules/battle/findmore.gd")
const FindWait := preload("res://rules/battle/findwait.gd")
const Mist := preload("res://rules/battle/mist.gd")
const Pack := preload("res://rules/battle/pack.gd")
const LEAVE := ["stone", "wood", "ore", "herbs"]
static var ASK: Dictionary = Tables.of("findkinds").ASK
static var FINDS: Dictionary = Tables.of("findkinds").FINDS
static var HOWFAR: Dictionary = Tables.of("findkinds").HOWFAR


static func living(r: F.Battle) -> Array:
	return r.units.filter(func(u: F.Body) -> bool: return not u.dead)


static func _between(span: Array, k: float) -> float:
	return (span[0] + (span[1] - span[0]) * k) * 60


# ---------- how far out ----------
## How far out the party goes by itself: 'near', 'half' or 'far'.
static func how_far(r: F.Battle) -> String:
	var far: Variant = r.mist.get("far")
	return far if HOWFAR.has(far) else "far"


## Whether a point this far down the land (y) is within what the party was told.
static func within(r: F.Battle, y: float) -> bool:
	return y >= r.h * (1 - HOWFAR[how_far(r)])


static func set_far(r: F.Battle, far: String) -> void:
	if not r or not r.mist or r.over or not HOWFAR.has(far) or how_far(r) == far:
		return
	r.mist.merge({far = far, goal = null, think = 0.0, site = null}, true)
	if r.mist.auto:
		r.dest = null
	Mist.note(r, Text.t("far.told." + far))
	State.save()


# ---------- dealt as they set out ----------
## Lays the finds over the land, some for every day.
static func deal_finds(r: F.Battle) -> void:
	var m: Dictionary = r.mist
	var dice := Dice.Seeded.new(Dice.rnd(2147483648))
	var kinds := []
	for k: String in FINDS:
		for i in int(FINDS[k].often):
			kinds.append(k)
	var zone := r.h / 4
	var finds := []
	for day in int(Tables.TRIP.days):
		for z in 4:
			var camps: Array = r.map.camps.filter(
				func(c: Dictionary) -> bool: return mini(3, floori((r.h - c.y) / zone)) == z
			)
			for i in int(ASK.each):
				var kind: String = kinds[floori(dice.roll() * kinds.size())]
				var find := {kind = kind, x = 0.0, y = 0.0, day = float(day), seed = floorf(dice.roll() * 2147483648)}
				# (A pack is wherever one sleeps in that camp on the day.)
				var camp: Variant = null
				if kind == "pack":
					var at := floori(dice.roll() * camps.size())
					camp = camps[at] if camps else null
				if camp:
					find.x = camp.x
					find.y = camp.y
					find.camp = camp.i
				else:
					_place(r, dice, z, zone, find)
				finds.append(find)
	m.finds = finds
	m.askIn = _between(ASK.first, dice.roll())


## Somewhere in quarter z of the land, clear of every monster's post.
static func _place(r: F.Battle, dice: Dice.Seeded, z: int, zone: float, find: Dictionary) -> void:
	var best := -1.0
	for n in 60:
		if best >= ASK.clear:
			return
		var x := 80 + dice.roll() * (r.w - 160)
		best = _try_at(r, x, r.h - 60 - (z + dice.roll()) * zone, best, find)
	# Where every try was too near a post (a crowded part of the land), the freest spot in all of that part, not the last one
	# tried.
	if best >= ASK.clear:
		return
	var x := 80.0
	while x <= r.w - 80:
		var y := 0.0
		while y < zone:
			best = _try_at(r, x, r.h - 60 - z * zone - y, best, find)
			y += 20
		x += 20


static func _try_at(r: F.Battle, x: float, y: float, best: float, find: Dictionary) -> float:
	x = Num.jsround(x)
	y = Num.jsround(y)
	if y <= 60:
		return best
	var d := INF
	for g in r.gobs:
		var dx := g.hx - x
		var dy := g.hy - y
		d = minf(d, dx * dx + dy * dy)
		if d <= best * best and best > 0:
			return best
	d = sqrt(d)
	if d > best:
		find.x = x
		find.y = y
		return d
	return best


# ---------- what lies ready ----------
## The living of a pack that sleeps in camp i: enough of them, and nobody up and about. Empty without one.
static func _pack_of(r: F.Battle, i: int) -> Array:
	var packs := {}
	for g in r.gobs:
		if g.camp == i and not g.dead and not g.boss:
			if not packs.has(g.pack):
				packs[g.pack] = []
			packs[g.pack].append(g)
	for p: Array in packs.values():
		if p.size() >= FINDS.pack.least and p.all(
			func(g: F.Body) -> bool: return not g.aggro and not g.hunting and not g.returning and not g.elite
		):
			return p
	return []


static func _middle(list: Array) -> Dictionary:
	var x := 0.0
	var y := 0.0
	for g: F.Body in list:
		x += g.x
		y += g.y
	return {x = x / list.size(), y = y / list.size()}


## Where the party stands to ask about pack p: on its own side of it, just out of its sight.
static func _stand_off(r: F.Battle, p: Array) -> Dictionary:
	var c := _middle(p)
	var d := maxf(1, F.rdist(r.lead, c))
	var far := 0.0
	for g: F.Body in p:
		far = maxf(far, F.rdist(g, c))
	far += FINDS.pack.stand
	return {x = c.x + ((r.lead.x - c.x) / d) * far, y = c.y + ((r.lead.y - c.y) / d) * far}


## Where the party goes to ask about find f now, or null while it cannot be found.
static func _spot(r: F.Battle, f: Dictionary) -> Variant:
	if f.day * 24 > Mist.hours_out(r):
		return null
	# (Not the same thing twice running, unless nothing else has come for a while.)
	if f.kind == r.mist.get("last") and r.mist.askIn > -ASK.same * 60:
		return null
	# Only where both answers mean something: tired enough to sleep, and room for the wood; room for the strongbox.
	if f.kind == "box" and room(r, FINDS.box.weighs) < FINDS.box.weighs:
		return null
	if not FindMore.ready(r, f.kind):
		return null
	var C: Dictionary = FINDS.camp
	if f.kind == "camp" and (r.mist.fatigue < C.tired or room(r, C.wood, ["stone"]) < C.least):
		return null
	if f.kind != "pack":
		return f
	var p := _pack_of(r, int(f.get("camp", -1)))
	if not p:
		return null
	# (Not from a place off the land: they would stop too near, and wake the pack.)
	var at := _stand_off(r, p)
	return at if at.x > 40 and at.x < r.w - 40 and at.y > 40 and at.y < r.h - 40 else null


static func _asking(r: F.Battle) -> bool:
	return r.mist.get("ask") != null or r.mist.get("held") != null


static func _free(r: F.Battle) -> bool:
	return not _asking(r) and not r.mist.askIn > 0


## The finds the party could go to now: {f, x, y}. None until it is time for a question.
static func finds_now(r: F.Battle) -> Array:
	var out := []
	if _free(r):
		for f: Dictionary in r.mist.finds:
			var p: Variant = _spot(r, f)
			if p:
				out.append({f = f, x = p.x, y = p.y})
	return out


## Time to ask about the job: as for any question, but it may be the trip's first at any time, since it is what they set
## out for. And whether the job's place is worth going to: its question is open, and it is time to ask.
static func job_waits(r: F.Battle) -> bool:
	var c: Variant = r.mist.get("contract")
	return (
		c != null and not c.get("target") and not c.done and not c.get("hold") and not c.get("action")
		and (_free(r) or (not _asking(r) and not r.mist.get("met"))) and not r.t < c.get("again", -INF)
	)


# ---------- asking ----------
static func asked_pack(r: F.Battle, a: Dictionary) -> Array:
	return r.gobs.filter(func(g: F.Body) -> bool: return not g.dead and g.camp == a.camp and g.pack == a.pack)


static func _open(r: F.Battle, a: Dictionary) -> void:
	var m: Dictionary = r.mist
	m.ask = {step = 0}
	m.ask.merge(a)
	m.ask.until = r.t + ASK.wait * m.hour
	m.askIn = _between(ASK.again, Dice.Seeded.new(int(a.seed) + 1).roll())
	m.met = m.get("met", 0.0) + 1
	m.last = a.kind
	if m.auto:
		r.dest = null
	Mist.note(r, Text.t("find.met." + a.kind, {title = _title(m)}))
	State.save()


static func _title(m: Dictionary) -> String:
	return m.contract.title if m.get("contract") else ""


## Whether this was their last question about the job: no time for another, or they go less far.
static func last_job(r: F.Battle) -> bool:
	return not within(r, r.mist.contract.y) or r.t + (ASK.jobAgain + ASK.wait) * r.mist.hour > r.mist.duration


## They walk on. (Of the job: they will ask again, if there is still time to and they go that far.)
static func pass_by(r: F.Battle) -> void:
	var kind: String = r.mist.ask.kind
	var ends := kind == "job" and last_job(r)
	Mist.note(r, Text.t("find.passed.last" if ends else "find.passed." + kind, {title = _title(r.mist)}))
	shut(r)


static func shut(r: F.Battle) -> void:
	var m: Dictionary = r.mist
	if m.ask.kind == "pack":
		for g: F.Body in asked_pack(r, m.ask):
			g.asleep = false
	if m.ask.kind == "job":
		m.contract.again = r.t + ASK.jobAgain * m.hour
	m.ask = null
	m.goal = null
	m.think = 0.0
	m.askIn = maxf(m.askIn, ASK.rest * 60)


## Each step of a trip: they come upon something, or have waited long enough.
static func tick_finds(r: F.Battle, dt: float) -> void:
	var m: Dictionary = r.mist
	var L := r.lead
	# (Below nothing it goes on: how long they have looked for something.)
	m.askIn -= dt / Tables.TRIP.sleepSpeed if m.get("sleepUntil") or FindLast.going_round(r) else dt
	var fight := r.gobs.any(func(g: F.Body) -> bool: return g.aggro and not g.dead)
	if FindWait.hold_ask(r, fight):
		State.save()
	# (A pack that is up, or killed, in the fight is no question any more: see below.)
	var a: Variant = m.get("ask")
	if a:
		# (Woken by something else, or killed: there is nobody left to creep past.)
		var gone: bool = a.kind == "pack" and not asked_pack(r, a).any(
			func(g: F.Body) -> bool: return g.asleep and not g.aggro
		)
		if gone or (not m.auto and F.rdist(L, a.from) > ASK.leave):
			pass_by(r)
		elif r.t >= a.until:
			FindAsk.choose_own(r)
		else:
			return
		State.save()
		return
	if fight or m.get("sleepUntil") or m.get("round") or r.t + ASK.wait * m.hour > m.duration:
		return
	if _ask_job(r) or not _free(r):
		return
	var from := {x = L.x, y = L.y}
	for i in m.finds.size():
		var f: Dictionary = m.finds[i]
		# (Cheap first: this runs at every step.)
		if F.rdist(L, f) > (700.0 if f.kind == "pack" else ASK.see):
			continue
		var p: Variant = _spot(r, f)
		if not p or F.rdist(L, p) > ASK.see:
			continue
		var foes := _pack_of(r, int(f.get("camp", -1))) if f.kind == "pack" else []
		# (Never with anyone so near that the pack wakes as they ask.)
		if living(r).any(
			func(u: F.Body) -> bool:
				return foes.any(func(g: F.Body) -> bool: return F.rdist(u, g) <= Tables.RAID.aggroR)
		):
			continue
		for g: F.Body in foes:
			g.asleep = true
		m.finds.remove_at(i)
		var ask := {kind = f.kind, seed = f.seed, from = from}
		if foes:
			ask.merge(_middle(foes))
			ask.camp = foes[0].camp
			ask.pack = foes[0].pack
		else:
			ask.merge(f)
		_open(r, ask)
		return


## The player may lead them to the job's place at any time: then they ask at once. True when they did.
static func _ask_job(r: F.Battle) -> bool:
	var c: Variant = r.mist.get("contract")
	if not c:
		return false
	var far := F.rdist(r.lead, c)
	if far > 160:
		c.asked = false
	if (
		c.get("asked") or c.get("hold") or far > 80 or not Contracts.job_choices(r)
		or not (job_waits(r) or not r.mist.auto)
	):
		return false
	c.asked = true
	c.seen = true
	_open(
		r, {kind = "job", x = c.x, y = c.y, from = {x = r.lead.x, y = r.lead.y}, seed = floorf(c.x * 31 + c.y)}
	)
	return true


# ---------- room in the pack ----------
## Makes room in the pack for w, leaving stone behind, then wood, ore and herbs. Without `now` it only says how much room
## there could be. m: another trip's own things to try it on.
static func room(r: F.Battle, w: float, kinds := LEAVE, now := false, m: Variant = null) -> float:
	if m == null:
		m = r.mist if now else r.mist.duplicate()
	var team := r.units.map(func(u: F.Body) -> Dictionary: return u.c)
	for k: String in kinds:
		while m[k] > 0 and Pack.measure(team, m).free < w:
			m[k] -= 1
	return minf(w, Pack.measure(team, m).free)


# ---------- at home ----------
## What is in the strongboxes they carried home: one good piece each, settled when it was dealt.
static func open_boxes(r: F.Battle) -> Array:
	var got := []
	for one: float in r.mist.get("boxes", []):
		got.append(Dice.with_dice(int(one), func() -> Dictionary:
			var best: float = r.LS + Tables.of("gear").QUALITY.size()
			var it := Inventory.new_item(r.LS)
			for i in 500:
				if it.get("g") and it.p >= best:
					break
				it = Inventory.new_item(r.LS)
			return it
		))
	return got
