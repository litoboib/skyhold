## The question of a find (js/findask.js): what the card can answer (ask_view), and what each answer does (ask_choose).
## The answers of the later finds: findmore.gd.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Camping := preload("res://rules/battle/camping.gd")
const Contracts := preload("res://rules/battle/contracts.gd")
const FindMore := preload("res://rules/battle/findmore.gd")
const Finds := preload("res://rules/battle/finds.gd")
const FindWait := preload("res://rules/battle/findwait.gd")
const Mist := preload("res://rules/battle/mist.gd")
const MistFoes := preload("res://rules/battle/mistfoes.gd")
const Pack := preload("res://rules/battle/pack.gd")
const TripMind := preload("res://rules/battle/tripmind.gd")
static var ASK: Dictionary = Tables.of("findkinds").ASK
static var FINDS: Dictionary = Tables.of("findkinds").FINDS


## What the card says of it: "12 wood and 3 stone stay behind", or '' when nothing has to.
static func _behind(r: F.Battle, w: float, kinds := Finds.LEAVE) -> String:
	var m: Dictionary = r.mist.duplicate()
	Finds.room(r, w, kinds, true, m)
	var what := []
	for k: String in kinds:
		if m[k] < r.mist[k]:
			what.append(Text.t("find.left." + k, {n = r.mist[k] - m[k]}))
	return Text.t("find.left", {what = Text.joined(what)}) if what else ""


static func _creep_odds(u: F.Body) -> float:
	var C: Dictionary = FINDS.pack.creep
	return C.get(u.c.get("cls"), C.get(u.beh, 0.5))


## Who creeps best.
static func _creeper(r: F.Battle) -> F.Body:
	var who: F.Body = null
	for u: F.Body in Finds.living(r):
		if who == null or _creep_odds(u) > _creep_odds(who):
			who = u
	return who


static func _one_in(p: float) -> String:
	return Text.t("find.odds", {n = Num.jsround(p * 10)})  # "3 times in 10"


## What the card can answer, by kind of find: the big buttons, in order. An answer that can bring a fight says so
## (danger); no other may.
static func _answers(r: F.Battle, a: Dictionary) -> Array:
	match a.kind:
		"vein":
			var V: Dictionary = FINDS.vein
			var heard: float = V.heard[int(a.step)]
			return [
				FindMore.answer(
					"strike", Text.t("find.vein.again" if a.step else "find.vein.strike", {n = V.pays}),
					Text.t("find.vein.heard", {odds = _one_in(heard)}) if heard else Text.t("find.vein.quiet"),
					{danger = heard > 0, odds = 1 - heard}
				),
				FindMore.answer(
					"stop", Text.t("find.vein.stop" if a.step else "find.vein.leave"), Text.t("find.safe")
				),
			]
		"box":
			var B: Dictionary = FINDS.box
			var fits: bool = Finds.room(r, B.weighs) >= B.weighs
			return [
				FindMore.answer(
					"carry", Text.t("find.box.carry"),
					Text.t("find.box.weighs", {n = B.weighs}) + _behind(r, B.weighs) if fits
					else Text.t("find.box.full", {n = B.weighs}),
					{off = not fits}
				),
				FindMore.answer("break", Text.t("find.box.break", {n = B.breaks}), Text.t("find.box.now")),
			]
		"camp":
			var C: Dictionary = FINDS.camp
			var wood := Finds.room(r, C.wood, ["stone"])
			return [
				# (C.found comes on top of any night's own ambushes: together they came on 47 nights of 48.)
				FindMore.answer("sleep", Text.t("find.camp.sleep"), Text.t("find.camp.found"), {
					danger = true, odds = 0.0, off = r.mist.duration - r.t < r.mist.nap or Camping.disturbed(r),
				}),
				FindMore.answer(
					"strip", Text.t("find.camp.strip", {n = wood}),
					Text.t("find.safe") + _behind(r, C.wood, ["stone"]) if wood else Text.t("field.full"),
					{off = not wood}
				),
			]
		"pack":
			var who := _creeper(r)
			var n: float = FINDS.pack.pays
			var loss := TripMind.risk(r, Finds.asked_pack(r, a))
			return [
				FindMore.answer(
					"creep", Text.t("find.pack.creep", {name = who.name, n = n}),
					Text.t("find.pack.well", {odds = _one_in(_creep_odds(who))}),
					{danger = true, odds = _creep_odds(who)}
				),
				FindMore.answer(
					"strike", Text.t("find.pack.strike", {n = n}),
					Text.t("find.pack.win" if loss < 0.3 else "find.pack.hard" if loss < 0.6 else "find.pack.lose"),
					{danger = true, odds = maxf(0, 1 - loss)}
				),
			]
		"job":
			return Contracts.job_choices(r).map(
				func(c: Dictionary) -> Dictionary:
					return FindMore.answer(
						c.k, c.label, c.why if c.why else c.sub, {danger = c.danger, off = c.why != ""}
					)
			)
	return FindMore.answers(r, a.kind)


## The question that is open, as the card shows it, or null.
static func ask_view(r: F.Battle) -> Variant:
	var a: Variant = r.mist.get("ask") if r and r.mist else null
	if not a or r.over or not Finds.living(r):
		return null
	var job: bool = a.kind == "job"
	var c: Variant = r.mist.get("contract")
	var n: float = Finds.asked_pack(r, a).size() if a.kind == "pack" else a.step * FINDS.vein.pays
	return {
		kind = "job_" + c.kind if job else a.kind, title = c.title if job else Text.t("find.title." + a.kind),
		text = Text.t("job.ask." + c.kind) if job
		else Text.t("find.more.vein" if a.kind == "vein" and a.step else "find.text." + a.kind, {n = n}),
		answers = _answers(r, a), left = maxf(0, a.until - r.t),  # seconds of play they still wait
		wait = ASK.wait * r.mist.hour, step = a.step,
	}


static func _do(r: F.Battle, k: String, a: Dictionary, roll: float) -> void:
	var m: Dictionary = r.mist
	match k:
		"strike":
			if a.kind == "pack":
				_strike_first(r, a)
			else:
				_strike_vein(r, a, roll)
			return
		"stop":
			Mist.note(
				r, Text.t("find.vein.took", {n = a.step * FINDS.vein.pays}) if a.step else Text.t("find.passed.vein")
			)
		"carry":
			Finds.room(r, FINDS.box.weighs, Finds.LEAVE, true)
			m.boxes = m.get("boxes", []) + [a.seed]
			Pack.repack(r)
			Mist.note(r, Text.t("find.box.took"))
		"break":
			m.crystals += FINDS.box.breaks
			Hooks.emit("loot", a, FINDS.box.breaks)
			Mist.note(r, Text.t("find.box.broke", {n = FINDS.box.breaks}))
		"sleep":
			Mist.note(r, Text.t("find.camp.slept"))
			Finds.shut(r)
			m.camp = {x = r.lead.x, y = r.lead.y, wake = r.t + m.nap}
			m.sleepUntil = m.camp.wake
			r.dest = null
			# They come some time in the night: when, is the same dice.
			if roll < FINDS.camp.found:
				m.hunt = minf(m.hunt, r.t + m.nap * (0.2 + (0.6 * roll) / FINDS.camp.found))
			return
		"strip":
			var n := Finds.room(r, FINDS.camp.wood, ["stone"], true)
			m.wood += n
			Mist.note(r, Text.t("find.camp.took", {n = n}))
		"creep":
			var who := _creeper(r)
			if roll < _creep_odds(who):
				m.crystals += FINDS.pack.pays
				Hooks.emit("loot", a, FINDS.pack.pays)
				Mist.note(r, Text.t("find.pack.crept", {name = who.name, n = FINDS.pack.pays}))
			else:
				Mist.note(r, Text.t("find.pack.woke", {name = who.name}))
				_rouse(r, Finds.asked_pack(r, a), who)
	Finds.shut(r)


static func _strike_vein(r: F.Battle, a: Dictionary, roll: float) -> void:
	var V: Dictionary = FINDS.vein
	r.mist.crystals += V.pays
	Hooks.emit("loot", a, V.pays)
	var heard: bool = (
		roll < V.heard[int(a.step)]
		and MistFoes.dispatch_hunt(r, Finds.living(r), int(V.hunters)).size() > 0
	)
	a.step += 1
	if not heard and a.step < V.heard.size():
		a.until = r.t + ASK.wait * r.mist.hour
		return
	Mist.note(r, Text.t("find.vein.drew" if heard else "find.vein.empty", {n = a.step * V.pays}))
	Finds.shut(r)


static func _rouse(r: F.Battle, foes: Array, at: F.Body) -> void:
	r.noisy = true
	for g: F.Body in foes:
		g.aggro = true
		g.returning = false
		g.asleep = false
		g.threat[at] = 5.0


## Everyone's first blow, then the fight; the toughest of them lies on the cache.
static func _strike_first(r: F.Battle, a: Dictionary) -> void:
	var foes := Finds.asked_pack(r, a)
	for g: F.Body in foes:
		g.hp = maxf(1, g.hp - g.max * FINDS.pack.blow)
	_rouse(r, foes, r.lead)
	var on: F.Body = foes[0]
	for g: F.Body in foes:
		if g.hp > on.hp:
			on = g
	on.crystals += FINDS.pack.pays
	Mist.note(r, Text.t("find.pack.struck"))
	Finds.shut(r)


## The player's answer: the key of one of the card's answers, or 'leave' to walk on at once. From the field or from town,
## it does the same. own: nobody answered, and they chose it themselves. False when it cannot be done now.
static func ask_choose(r: F.Battle, k: String, own := false) -> bool:
	var v: Variant = ask_view(r)
	if not v:
		return false
	var a: Dictionary = r.mist.ask
	var at: int = v.answers.find_custom(func(x: Dictionary) -> bool: return x.k == k)
	if k != "leave" and (at < 0 or v.answers[at].off):
		return false
	# (Nobody strikes a vein or a camp's tent while monsters are at them.)
	if r.awake():
		return false
	if k == "leave":
		Finds.pass_by(r)
	else:
		if not a.step and not own:
			r.mist.answered = r.mist.get("answered", 0.0) + 1
		if a.kind == "job":
			if not Contracts.choose_event(r, at):
				return false
			Mist.note(r, Text.t("find.job.chose", {title = v.title, what = v.answers[at].label}))
			Finds.shut(r)
		elif ["traveler", "stone", "thick"].has(a.kind):
			Mist.note(r, FindMore.do_answer(r, k, a))
			Finds.shut(r)
		else:
			_do(r, k, a, Dice.Seeded.new(int(a.seed) + 7919 * (int(a.step) + 1)).roll())
	State.save()
	return true


## Nobody has answered: they take the careful answer by themselves (findwait.gd), or walk on.
static func choose_own(r: F.Battle) -> void:
	var kind: String = r.mist.ask.kind
	var own := func() -> String:
		var v: Variant = ask_view(r)
		return FindWait.own_way(kind, v.answers if v else [])
	if (kind == "job" and not Finds.last_job(r)) or not own.call():
		Finds.pass_by(r)
		return
	Mist.note(r, Text.t("find.own"))
	# (The vein asks again after each blow: they go on until they stop.)
	while r.mist.get("ask"):
		if not ask_choose(r, own.call(), true):
			Finds.pass_by(r)
			return
