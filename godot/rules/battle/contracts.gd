## The notice board's jobs (js/contracts.js): one optional objective per departure, kept as plain data so that a trip read
## back from the save can go on with an unfinished defence and the player's choice.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Text := preload("res://rules/core/text.gd")
const MistFoes := preload("res://rules/battle/mistfoes.gd")
const Pack := preload("res://rules/battle/pack.gd")
const RaidNews := preload("res://rules/battle/raidnews.gd")
const POOL := ["hunt", "relic", "trade", "defend"]
const CHOICES := {
	rescue = ["escort", "salvage"], relic = ["recover", "release"], trade = ["barter", "guide"], defend = ["stand"],
	hunt = [],
}
# What a choice may cost: hunters, or room in the pack.
const CALLS := ["stand", "recover"]
const ROOM := {salvage = 4.0, barter = 3.0, guide = 2.0}


static func board(s: Dictionary, region: String) -> Array:
	var TRIP := Tables.TRIP
	var i := (int(s.get("noticeRoll", 0.0)) + (2 if region == "frost" else 0)) % 4
	return ["rescue", POOL[i], POOL[(i + 1) % 4]].map(
		func(kind: String) -> Dictionary: return {
			kind = kind, title = Text.t(("job.ice." if region == "frost" else "job.wood.") + kind),
			brief = Text.t("job.brief." + kind),
			reward = TRIP.jobs[kind] + TRIP.scout * minf(s.get("scoutsSaved", 0.0), 2),
		}
	)


## The job taken from one region's notice board: its place is there, wherever the party lands.
static func start_contract(s: Dictionary, r: F.Battle, kind: Variant, region: String) -> void:
	var offer: Variant = null
	for q: Dictionary in board(s, region):
		if q.kind == kind:
			offer = q
	# Rotate on departure only. Reopening the board never rerolls a job.
	s.noticeRoll = float((int(s.get("noticeRoll", 0.0)) + 1 + Dice.rnd(3)) % 4)
	if not offer:
		return
	var local: Array = r.map.camps.filter(
		func(k: Dictionary) -> bool: return (k.x >= r.map.divide) == (region == "frost")
	)
	var site: Dictionary = local[1 + Dice.rnd(2)]
	var c: Dictionary = offer
	c.merge({x = site.x + 85, y = site.y + 54, done = false})
	r.mist.contract = c
	if kind == "hunt":
		var target: F.Body = F.first(
			r.gobs, func(g: F.Body) -> bool: return g.camp == site.i and not g.boss
		)
		c.target = target
		target.elite = c.title
		target.max = ceilf(target.max * 1.6)
		target.hp = target.max
		target.atk *= 1.15
		c.x = target.x
		c.y = target.y


## Holding champions can briefly chase an attacker beyond the circle. A movement order clears the anchor. The party must
## then reach the site again.
static func _holding(r: F.Battle, c: Dictionary) -> bool:
	var far := F.rdist(r.lead, c)
	if far <= 105:
		return true
	var anchor: Variant = r.lead.home if r.lead.stance == "hold" and not r.dest else null
	return anchor != null and Num.hyp(anchor.x - c.x, anchor.y - c.y) <= 105 and far <= 225


static func tick_contract(r: F.Battle, dt: float) -> void:
	var c: Variant = r.mist.get("contract")
	if not c or c.done:
		return
	if c.get("target"):
		c.x = c.target.x
		c.y = c.target.y
		c.done = c.target.dead
	if c.get("hold", 0.0) > 0 and _holding(r, c) and not r.mist.get("sleepUntil"):
		c.hold = maxf(0, c.hold - dt)
		c.done = not c.hold


## The job's own question, for the card (findask.gd), wherever the party is: [] once it is answered. why: what is missing
## for that answer, or ''.
static func job_choices(r: F.Battle) -> Array:
	var c: Variant = r.mist.get("contract")
	if not c or r.over or c.done or c.get("hold") or c.get("action"):
		return []
	var out := []
	for k: String in CHOICES[c.kind]:
		var why := ""
		if k == "barter" and r.mist.wood < 3:
			why = Text.t("job.short")
		elif ROOM.get(k, 0.0) > Pack.load_info(r).free:
			why = Text.t("field.free", {n = ROOM[k]})
		out.append({
			k = k, label = Text.t("job.act." + k),
			sub = Text.t("job.act." + k + ".why", {n = Tables.TRIP.part, pay = c.reward}), danger = CALLS.has(k),
			why = why,
		})
	return out


static func contract_view(r: F.Battle) -> Variant:
	var c: Variant = r.mist.get("contract") if r and r.mist else null
	if not c or r.over:
		return null
	var d := F.rdist(r.lead, c)
	var turn := int(Num.jsround((Num.at2(c.y - r.lead.y, c.x - r.lead.x) * 4) / PI))
	var arrow: String = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"][(8 + turn) % 8]
	var hint := Text.t("job.here." + c.kind)
	if c.done:
		hint = Text.t("job.return", {n = c.reward})
	elif not (_holding(r, c) if c.get("hold") else d <= 80):
		hint = Text.t("job.range", {arrow = arrow, n = ceilf(d / 10)})
	elif c.get("hold"):
		hint = Text.t("job.hold", {n = ceilf(c.hold)})
	return {title = c.title, hint = hint, x = c.x, y = c.y, done = c.done}


## The player's choice on the card (findask.gd); false when it cannot be made.
static func choose_event(r: F.Battle, index: int) -> bool:
	var list := job_choices(r)
	if index < 0 or index >= list.size():
		return false
	var m: Dictionary = r.mist
	var c: Dictionary = m.contract
	if list[index].why:
		RaidNews.tell(r, list[index].why)
		return false
	c.action = list[index].k
	match c.action:
		"escort":
			m.fatigue = minf(100, m.fatigue + 15)
		"salvage":
			m.stone += 4
			c.reward = Tables.TRIP.part
		"release":
			m.fatigue = maxf(0, m.fatigue - 40)
			c.reward = Tables.TRIP.part
		"barter":
			m.wood -= 3
			m.stone += 6
		"guide":
			m.kits += 1
			c.reward = Tables.TRIP.part
	if CALLS.has(c.action):
		MistFoes.dispatch_hunt(r, r.units.filter(func(u: F.Body) -> bool: return not u.dead), 2)
		c.hold = 12.0 if c.action == "stand" else 6.0
	else:
		c.done = true
	State.save()
	return true


static func settle_contract(s: Dictionary, r: F.Battle, win: bool) -> String:
	var c: Variant = r.mist.get("contract")
	if not c:
		return ""
	if not win or not c.done:
		return Text.t("job.failed", {title = c.title})
	r.mist.crystals += c.reward  # shared out with the rest of what they bring (trip.gd)
	s.contractsDone = s.get("contractsDone", 0.0) + 1
	var action: String = c.get("action", "")
	if action == "escort":
		s.scoutsSaved = s.get("scoutsSaved", 0.0) + 1
	if action == "recover":
		s.mistRelics = s.get("mistRelics", 0.0) + 1
	return (
		Text.t("job.paid", {title = c.title, n = c.reward}) + " "
		+ Text.t("job.end." + (action if action else "hunt"), {n = Tables.TRIP.scout})
	)
