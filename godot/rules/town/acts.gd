extends RefCounted
## What the player does on the town's screens, for those deeds that have no rule function of their own in
## js/ (there the screens do them: townview, lodgeview, defensesview, unitspage, invview, store,
## lobbymenu, townwalkwho, hero and interiortalk). Each saves the town when something changed, and gives
## "" or why not (or what to tell the player, where it says so).

const D = preload("data.gd")
const J = preload("js.gd")
const Dice = preload("res://rules/core/dice.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const Defenses = preload("defenses.gd")
const Hold = preload("hold.gd")
const Homes = preload("homes.gd")
const Inv = preload("res://rules/core/inventory.gd")
const Jail = preload("jail.gd")
const Lodge = preload("lodge.gd")
const Money = preload("money.gd")
const Opening = preload("opening.gd")
const Tactics = preload("res://rules/battle/tactics.gd")
const Posts = preload("posts.gd")
const Rel = preload("res://rules/core/relationships.gd")
const Town = preload("town.gd")
const Trip = preload("res://rules/battle/trip.gd")
const Units = preload("units.gd")
const Weather = preload("weather.gd")
const Wild = preload("wildgate.gd")
const Words = preload("res://rules/core/text.gd")


static func _can_work(name: String) -> bool:
	return Wild.job_eligible().any(func(c): return c.name == name)


# ---------- work ----------

## Name works in building i. seat: the place that was tapped (one kept for someone out on a trip is given
## away with it).
static func hire(i: int, name: String, seat := -1) -> bool:
	var p: Dictionary = St.S.plots[i]
	var here: Array = p.get("w", [])
	if not _can_work(name) or here.size() >= Town.slots(p):
		return false
	_give_away("plot", i, seat - here.size())
	p.w = here + [name]
	St.save()
	return true


static func _give_away(at: String, i: Variant, n: int) -> void:
	var kept := Posts.waiting(at, i)
	Posts.drop_post(kept[n].n if n >= 0 and n < kept.size() else null)


static func relieve(i: int, name: String) -> void:
	var p: Dictionary = St.S.plots[i]
	p.w = p.get("w", []).filter(func(x): return x != name)
	St.save()


## Name cooks in place i of the inn's kitchen (whoever cooked there stops).
static func hire_cook(i: int, name: String) -> bool:
	var L: Dictionary = St.S.lodge
	if not _can_work(name) or i >= L.chefs.size():
		return false
	var r: int = L.rooms.find(name)
	if r >= 0:
		L.rooms[r] = null
	L.chefs[i] = name
	St.save()
	return true


static func relieve_cook(i: int) -> void:
	St.S.lodge.chefs[i] = null
	St.save()


## Name guards the town.
static func hire_guard(name: String, seat := -1) -> bool:
	var guards: Array = St.S.def.guards
	if not _can_work(name) or guards.size() >= Defenses.g_slots():
		return false
	_give_away("guard", null, seat - guards.size())
	guards.append({"n": name, "pat": false})
	St.save()
	return true


static func relieve_guard(i: int) -> void:
	St.S.def.guards.remove_at(i)
	St.save()


## Guard i sets out on patrol, or stands watch again.
static func patrol(i: int) -> bool:
	var g: Dictionary = St.S.def.guards[i]
	g.pat = not g.get("pat", false)
	St.save()
	return g.pat


static func raise_wall() -> bool:
	var W: Dictionary = St.S.def
	var n: float = W.wall + 1
	if St.busy or n > 5 or not Money.spend(Defenses.wall_cost(n)):
		return false
	W.wall = n
	St.save()
	return true


# ---------- the party ----------

## Champion c, of the reserve, joins the party.
static func join_party(c: Dictionary) -> String:
	if St.busy or St.S.champs.size() >= D.PARTY_MAX or not J.has(St.S.get("bench", []), c):
		return Words.t("hero.why.full")
	var why := Wild.no_party(c)
	if why:
		return why
	St.S.bench.remove_at(J.index_of(St.S.bench, c))
	St.S.champs.append(c)
	St.save()
	return ""


## Two champions change places: `out` of the party and `c` of the reserve.
static func swap_party(out: Dictionary, c: Dictionary) -> String:
	var i := J.index_of(St.S.champs, out)
	var j := J.index_of(St.S.bench, c)
	if St.busy or i < 0 or j < 0:
		return ""
	var why := Wild.no_party(c, out)
	if why:
		return why
	St.S.champs[i] = c
	St.S.bench[j] = out
	St.save()
	return ""


## plan: "formation" or "priority" (their choices: party.gd).
static func set_plan(plan: String, choice: String) -> bool:
	var options: Array = Tactics.FORMATIONS if plan == "formation" else Tactics.PRIORITIES
	if (
		St.busy
		or not options.has(choice)
		or not plan in ["formation", "priority"]
		or Tactics.party_plan(St.S)[plan] == choice
	):
		return false
	St.S[plan] = choice
	St.save()
	return true


# ---------- one champion ----------

## A mage's element changes, for the town's crystals.
static func retrain(c: Dictionary, el: String) -> bool:
	if St.busy or Wild.is_out(c.name) or not D.ELS.has(el) or not Money.town_pay(D.RETRAIN):
		return false
	c.el = el
	St.save()
	return true


static func buy_skin(id: String) -> bool:
	for k in D.SKINS:
		if k.id == id:
			if St.S.get("skins", []).has(id) or not Money.town_pay(k.p):
				return false
			St.S.get_or_add("skins", []).append(id)
			St.save()
			return true
	return false


static func wear_skin(c: Dictionary, id: String) -> void:
	c.skin = id
	St.save()


## How they look (the tailor's page).
static func set_look(c: Dictionary, look: Dictionary) -> void:
	c.look = look
	St.save()


## The champion the player walks as.
static func walk_as(c: Dictionary) -> void:
	St.S.walker = c.name
	St.save()


## Why nobody can hand gear to, or take it from, champion c now, or "".
static func no_change(c: Dictionary) -> String:
	# (The hurt are in town: they can be dressed in bed.)
	if not Jail.jailed(c) and not Wild.is_away(c.name):
		return ""
	return Words.t(
		"jail.noChange" if Jail.jailed(c) else "trip.noChange" if Trip.in_mist(c.name) else "work.noChange",
		{"name": c.name})


## Gear changes hands: what is "equip" (bag place at), "unequip" (slot at), "stash" (bag place at, to the
## stash) or "give" (stash place at, to the bag). Gives what stopped it, or "".
static func gear(what: String, c: Dictionary, at: Variant) -> String:
	var why := no_change(c)
	if why:
		return why
	var said := ""
	match what:
		"equip":
			said = Inv.equip(c, at)
		"unequip":
			said = Inv.unequip(c, at)
		"stash":
			said = Inv.to_stash(c, at)
		"give":
			said = Inv.from_stash(c, at)
	St.save()
	return said


# ---------- a hero for a town that has none ----------

## A name for the page that makes a hero.
static func hero_name() -> String:
	var n := ""
	for i in 50:
		n = Dice.pick(D.SYL1) + Dice.pick(D.SYL2)
		if not Opening.name_why(n) == Words.t("hero.why.taken", {"name": n}):
			break
	return n


## Why the hero h ({ name, role, cls, el, skills, pers, crest, col, look }) cannot be made, or "".
static func hero_why(h: Dictionary) -> String:
	var knows: float = D.SUPPORT_LEARN[D.HERO.star]
	var why := Opening.name_why(h.name.strip_edges())
	if why:
		return why
	if h.role == "damage" and not h.get("cls", ""):
		return Words.t("hero.why.class")
	if h.get("cls", "") == "Mage" and not h.get("el", ""):
		return Words.t("hero.why.element")
	if D.SKILLS.has(h.role) and h.get("skills", []).size() < knows:
		return Words.t("hero.why.skill", {"n": knows})
	if St.S.champs.size() >= D.PARTY_MAX and St.S.get("bench", []).size() >= 10:
		return Words.t("hero.why.full")
	return ""


static func make_hero(h: Dictionary) -> String:
	var why := hero_why(h)
	if why:
		return why
	var S := St.S
	var c := {
		"name": h.name.strip_edges(),
		"role": h.role,
		"star": D.HERO.star,
		"tier": D.HERO.tier,
		"v": 1.0,
		"fl": 0.0,
		"lv": 1.0,
		"hero": true,
		"look": h.get("look"),
		"crest": h.crest,
		"col": h.col,
		"pers": h.pers,
	}
	if h.get("cls", ""):
		c.cls = h.cls
	if h.get("el", ""):
		c.el = h.el
	if h.get("skills", []).size():
		c.sskills = h.skills
	J.lean(c)
	Units.add_cls(c)
	S.get_or_add("used", []).append(c.name)
	S.walker = c.name
	S.heroName = c.name
	S.heroAsked = true
	Inv.ensure_inv(c)
	if S.champs.size() < D.PARTY_MAX:
		S.champs.append(c)
	else:
		S.get_or_add("bench", []).append(c)
	St.save()
	return ""


## The question whether to make a hero was put off.
static func hero_later() -> void:
	St.S.heroAsked = true
	St.save()


## Word of the hero's death, once, in the town's report. True when there was some to tell.
static func hero_news() -> bool:
	var S := St.S
	var n: String = S.get("heroName", "")
	if (
		not n
		or St.busy
		or S.get("heroGone", "") == n
		or St.all_c().any(func(c): return c.get("hero", false))
	):
		return false
	S.heroGone = n
	# (With nobody left, the empty town's own screen says it all.)
	if St.all_c().size():
		var had: String = S.get("report", "")
		S.report = (had + " " if had else "") + Words.t("hero.lost", {"name": n})
	St.save()
	return true


# ---------- talking ----------

## The player, walking as `hero`, talks with champion c. action: "chat", "plans", "feel", "meal",
## "recall", "askquest", "promise" or "rumor". r: why they are out (townsfolk.gd). talk keeps what this
## walk has seen (start with {}). Gives { line, note, icon }.
static func talk_to(
		talk: Dictionary, hero: Dictionary, c: Dictionary, action: String, r := "") -> Dictionary:
	var day := Clock.date_of(Clock.world_now())
	var chats: Dictionary = talk.get_or_add("chats", {})
	var key := Rel.rk(hero.name, c.name)
	var history: Array = c.get("memories", [])
	var life: Dictionary = c.get("life", {})
	var line := ""
	var note := ""
	var icon := "💬"
	match action:
		"askquest":
			var q := Hold.ambition(c)
			line = Words.t("soc.quest", {"past": q.past, "goal": q.goal})
			if not life.has("quest"):
				note = Words.t("soc.quest.help")
			else:
				note = Words.t(
					"soc.quest.ready" if life.quest.get("done", false) else "soc.quest.underway")
		"promise":
			line = Words.t("soc.quest.thanks")
			note = Hold.town_action("accept", c, null)
			St.save()
		"rumor":
			# (Nobody tells news of themselves as if it were of someone else.)
			line = Words.t("soc.noRumor")
			for n in [life.get("rumor", "")] + Hold.ledger().news.map(func(x): return x.line):
				if n and not n.contains(c.name):
					line = n
					break
		"recall":
			if history.size():
				var i: int = int(talk.get("cursor", 0.0)) % history.size()
				talk.cursor = i + 1
				line = Rel.recall(history[i])
				note = Words.t("soc.position", {"index": i + 1, "count": history.size()})
				icon = "📖"
		"chat":
			var bad := Rel.clash(hero, c)
			var shared := history.filter(func(m): return m.get("who") == hero.name)
			var asks: String = "soc.voice." + c.get("pers", "")
			var voice := Words.t(asks)
			if c.has("grief"):
				line = Rel.recall({"kind": "grief", "who": c.grief.n})
			elif c.get("missedRuns", 0.0) == 3:
				line = Words.t("soc.recall.wait")
			elif shared.size() and not chats.has(key):
				line = Rel.recall(shared[0])
			elif not bad and not chats.has(key) and voice != asks:
				line = voice
			else:
				# (Only what is said: not the game's dice.)
				line = (D.ROOMTALK.clash if bad else D.ROOMTALK.warm).pick_random()
			if bad:
				icon = "😤"
			if not chats.has(key):
				chats[key] = 1
				Rel.rel_add(hero.name, c.name, -1.0 if bad else 1.5)
				c.hap = clampf(c.get("hap", 50.0) + (-1 if bad else 1), 0, 100)
				note = Words.t("walk.clash" if bad else "walk.closer")
				if not bad and not life.has("quest") and Hold.ledger().rep >= 3:
					note += " " + Words.t("soc.quest.trust")
				St.save()
		"plans":
			var wx := Weather.wx_now()
			if r == "wander":
				note = wx.w.e + " " + wx.w.n
			# (Whoever has a home of their own does not turn in at the inn.)
			var phase: String = (
				"home" if Homes.is_home(c) and wx.phase in ["dusk", "night"] else wx.phase)
			line = Words.t(
				"walk.plans." + (phase if r in ["", "wander"] else r), {"weather": wx.w.n})
		"feel":
			var h: float = c.get("hap", 50.0)
			var bond := Rel.rel_v(hero.name, c.name)
			var how := (
				"low" if h < 25
				else "tired" if h < 50
				else "cold" if bond <= -30
				else "friend" if bond >= 30
				else "high" if h >= 80
				else "fine")
			icon = Lodge.mood(c).e
			line = Words.t("walk.feel." + how, {"name": hero.name})
			note = Lodge.mood(c).n + " · " + Rel.rel_lab(bond).n
		"meal":
			if c.get("mealDay", 0.0) >= day:
				line = Words.t("walk.fed")
			elif not St.S.res.get("food", 0.0) >= 2:
				line = Words.t("walk.short")
			else:
				St.S.res.food -= 2
				c.mealDay = day
				Hold.town_meal(hero, c)
				Rel.remember(c, {"kind": "meal", "who": hero.name})
				Rel.remember(hero, {"kind": "meal", "who": c.name})
				var before: float = c.get("hap", 50.0)
				c.hap = minf(100, before + 5)
				var old := Rel.rel_v(hero.name, c.name)
				Rel.rel_add(hero.name, c.name, 2)
				St.save()
				icon = "🥖"
				line = Words.t("walk.thanks", {"name": hero.name})
				note = Words.t("walk.gain", {
					"happy": J.rounded(c.hap - before),
					"bond": J.rounded(Rel.rel_v(hero.name, c.name) - old),
				})
	return {"line": line, "note": note, "icon": icon}
