extends RefCounted
## The life of the town (js/hold.js): what residents do hour by hour, promises, courting and
## marriage, visitors, the Gazette, the memorial and what the journal's buttons do. Never the dice.

const D = preload("data.gd")
const J = preload("js.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const Homes = preload("homes.gd")
const Jail = preload("jail.gd")
const Lodge = preload("lodge.gd")
const Market = preload("market.gd")
const Money = preload("money.gd")
const Rel = preload("res://rules/core/relationships.gd")
const Wild = preload("wildgate.gd")
const Words = preload("res://rules/core/text.gd")

# Each personality: what they would like (hold.goal.), and the kind of thing it is.
const WANTS := {
	"Cheerful": "festival",
	"Brave": "victory",
	"Shy": "meal",
	"Hot-headed": "train",
	"Calm": "garden",
	"Proud": "banner",
	"Kind": "meal",
	"Loner": "room",
	"Curious": "visit",
	"Stubborn": "train",
}
const GUESTS := ["herbs", "stone", "wood", "food"]
## What the town can build for everyone: [wood, stone].
const IMPROVEMENTS := {"garden": [4, 2], "banner": [4, 0], "road": [2, 6], "fountain": [2, 8]}
## What the journal's buttons cost the town: [what, how much].
const COSTS := {"room": ["wood", 3.0], "treat": ["herbs", 2.0], "festival": ["food", 6.0], "peace": ["food", 2.0]}
const COURT := 60.0  ## how fond two must be of each other to start courting...
const VOWS := 75.0  ## ...and to marry,
const VOWS_DAYS := 2.0  ## so many days after that at the soonest
const ILL_EVERY := 6  # days from one chill in town to the next


## Where a personality comes from and what it would like: [past, goal, kind].
static func origin(pers: String) -> Array:
	if not WANTS.has(pers):
		pers = "Curious"
	return [
		Words.t("hold.past." + pers.replace("Hot-headed", "HotHeaded")),
		Words.t("hold.goal." + WANTS[pers]),
		WANTS[pers],
	]


## Today's visitor: [who, what they say, the good they trade].
static func visitor() -> Array:
	var k: String = GUESTS[int(Clock.day_id()) % GUESTS.size()]
	return [Words.t("hold.guest." + k), Words.t("hold.says." + k), k]


## The town's journal: { rep, news, decor, honors, ... }.
static func ledger() -> Dictionary:
	if not St.S.has("journal"):
		St.S.journal = {"rep": 0.0, "news": [], "decor": [], "honors": []}
	return St.S.journal


## A champion's life in town: { coin, trust, training, ... }.
static func resident(c: Dictionary) -> Dictionary:
	if not c.has("life"):
		c.life = {"coin": 0.0, "trust": 0.0, "training": 0.0}
	return c.life


## A line for the Gazette.
static func report_town(line: String, when: Variant = null) -> String:
	var j := ledger()
	j.news.push_front({"day": Clock.day_id(when), "line": line})
	if j.news.size() > 50:
		j.news.resize(50)
	return line


static func _favor(c: Dictionary, value: float) -> void:
	var j := ledger()
	var p := resident(c)
	j.rep = clampf(j.rep + value, -100, 100)
	p.trust = clampf(p.trust + value, -20, 20)


static func _is_fallen(name: Variant) -> bool:
	return St.S.get("fallen", []).any(func(f): return f.n == name)


# A promise nobody can keep any more: a meal with, or a service for, someone who was dissolved.
static func _out_of_reach(q: Dictionary) -> bool:
	if q.get("done", false) or not q.has("who"):
		return false
	if q.kind == "meal":
		return St.champion(q.who) == null
	return q.kind == "honor" and not _is_fallen(q.who)


## What champion c would like: { past, kind, goal, who?, done?, claimed? }.
static func ambition(c: Dictionary) -> Dictionary:
	var o := origin(c.get("pers", ""))
	var p := resident(c)
	if p.has("quest") and _out_of_reach(p.quest):
		p.erase("quest")
	var out := {"past": o[0]}
	if p.has("quest"):
		out.merge(p.quest)
		return out
	if c.has("grief") and _is_fallen(c.grief.n):
		out.kind = "honor"
		out.goal = Words.t("hold.goal.honorFor", {"name": c.grief.n})
		out.who = c.grief.n
		return out
	if c.get("missedRuns", 0.0) >= 3:
		out.kind = "victory"
		out.goal = Words.t("hold.goal.run")
		return out
	for m in c.get("memories", []):
		if m.kind == "rescue":
			if St.champion(m.who) == null:
				break
			out.kind = "meal"
			out.goal = Words.t("hold.goal.mealWith", {"name": m.who})
			out.who = m.who
			return out
	out.kind = o[2]
	out.goal = o[1]
	return out


## Champion c has done something of this kind: a promise may be kept by it.
static func progress(c: Dictionary, kind: String, who := "") -> void:
	var q: Dictionary = resident(c).get("quest", {})
	if q.is_empty() or q.get("done", false) or q.kind != kind or (q.has("who") and q.who != who):
		return
	q.done = true
	report_town(Words.t("hold.news.promise", {"name": c.name, "goal": q.goal}))


## Two champions share a meal.
static func town_meal(a: Dictionary, b: Dictionary) -> void:
	progress(a, "meal", b.name)
	progress(b, "meal", a.name)
	var partner: Variant = resident(b).get("partner")
	if partner != null and partner != a.name and Rel.rel_v(a.name, b.name) >= 30:
		var mate: Variant = St.champion(partner)
		if mate != null:
			Rel.rel_add(a.name, mate.name, -2)
			report_town(Words.t("hold.news.left", {"mate": mate.name, "a": a.name, "b": b.name}))


## Champion c has left the town for good: whoever they were courting or married to is single.
static func part_ways(c: Dictionary) -> void:
	Homes.home_loss(c)  # (before the marriage is struck off)
	var partner: Variant = c.get("life", {}).get("partner")
	for x in St.all_c():
		if x.name == partner and not is_same(x, c):
			if x.get("life", {}).get("partner") == c.name:
				x.life.erase("partner")
				x.life.erase("married")
			return


## Champion c has died: the memorial and the Gazette remember them.
static func record_loss(c: Dictionary) -> void:
	var j := ledger()
	var p := resident(c)
	part_ways(c)
	for other in St.all_c():
		var q: Dictionary = other.get("life", {}).get("quest", {})
		if q.get("who") == c.name and q.kind == "meal" and not q.get("done", false):
			q.kind = "honor"
			q.goal = Words.t("hold.goal.memorial", {"name": c.name})
	var weapon: Variant = c.get("eq", {}).get("main")
	j.honors.append({
		"name": c.name,
		"wins": c.get("wins", 0.0),
		"weapon": weapon.n if weapon != null else "",
		"deed": p.quest.goal if p.get("quest", {}).get("claimed", false) else "",
	})
	report_town(Words.t("hold.news.fallen", {"name": c.name}))


## What a battle leaves in the town's stories.
static func legend_after(c: Dictionary, win: bool) -> void:
	if not win:
		return
	progress(c, "victory")
	var w: Variant = c.get("eq", {}).get("main")
	if w != null and w.has("saga") and w.saga.get("title", "") and w.saga.victories == 5:
		report_town(Words.t("hold.news.five", {"name": c.name, "weapon": w.n}))


# A piece of furniture for their room, which goes to storage.
static func _furnish(p: Dictionary, key: String) -> void:
	p.room = Words.t("hold.nook." + key)
	var stock: Dictionary = St.S.get_or_add("furn", {})
	stock[key] = stock.get(key, 0.0) + 1


## One hour in town, for everyone at home: work and its pay, meals, sleep, training, visits, and a
## scene between two of them.
static func social_hour(time: float) -> void:
	var S := St.S
	var list := St.all_c().filter(func(c): return not Wild.is_out(c.name))
	if list.is_empty() or St.busy:
		return
	var hr := Clock.hour_of(time)
	var day := Clock.day_id(time)
	var here := list.map(func(c): return c.name)
	var on_duty := list.filter(func(c): return Wild.has_job(c.name)).map(func(c): return c.name)
	for c in list:
		var p := resident(c)
		if p.has("partner") and not here.has(p.partner) and not Wild.is_out(p.partner):
			p.erase("partner")
			p.erase("married")
		var shift: bool = on_duty.has(c.name)
		if p.get("illUntil", 0.0) > time:
			p.activity = "Resting"
		elif shift and hr >= 7 and hr < 18:
			p.activity = "Working"
			# Wages come from local customers, never silently spend the town's crystals.
			if D.PAY.at.has(hr):
				Jail.wage(c, D.PAY.day / float(D.PAY.at.size()), time)
		elif hr < 6 or hr >= 22:
			p.activity = "Sleeping"
		elif hr == 7 or hr == 18:
			p.activity = "Eating"
		elif hr == 10 or hr == 16:
			p.activity = "Training"
			p.training = minf(100, p.training + 1)
		elif (
			hr == 14
			and Lodge.spare(c, Lodge.keep_for_tax(c, time)) >= D.COST.nook
			and not p.has("room")
			and Money.pays(c, D.COST.nook)
		):
			p.activity = "Shopping"
			_furnish(p, ["lamp", "plant", "rug"][J.length(c.name) % 3])
			progress(c, "room")
			report_town(Words.t(
				"hold.news.bought", {"name": c.name, "thing": p.room.to_lower()}), time)
		else:
			# (A key, saved with them: "journal.doing." in the wording.)
			p.activity = "Visiting friends"
	# One pair gets a scene each hour, bounded even for a large reserve.
	var i := int(day + hr) % list.size()
	var a: Dictionary = list[i]
	var b: Dictionary = list[(i + 1) % list.size()]
	if hr == 8 and int(day) % ILL_EVERY == 0:
		# Each in turn.
		@warning_ignore("integer_division")
		var ill: Dictionary = list[int(day / ILL_EVERY) % list.size()]
		var p := resident(ill)
		if p.get("illUntil", 0.0) < time:
			p.illUntil = time + 4 * Clock.HOUR
			p.activity = "Resting"
			report_town(Words.t("hold.news.ill", {"name": ill.name}), time)
	if is_same(a, b) or hr < 7 or hr > 21:
		return
	var pa := resident(a)
	var pb := resident(b)
	var bond: float = Rel.rel_v(a.name, b.name)
	var names := {"a": a.name, "b": b.name}
	if hr == 19 and bond >= 60 and not pa.has("partner") and not pb.has("partner") and not Rel.clash(a, b):
		pa.partner = b.name
		pb.partner = a.name
		pa.since = day
		pb.since = day
		report_town(Words.t("hold.news.court", names), time)
	elif hr == 20 and pa.has("partner") and not pa.get("married", false):
		var mate: Variant = St.champion(pa.partner) if here.has(pa.partner) else null
		if (
			mate != null
			and mate.get("life", {}).get("partner") == a.name
			and day - pa.since >= 2
			and Rel.rel_v(a.name, mate.name) >= 75
		):
			pa.married = true
			mate.life.married = true
			report_town(Words.t("hold.news.vows", {"a": a.name, "b": mate.name}), time)
	elif hr == 17 and Rel.clash(a, b):
		Rel.rel_add(a.name, b.name, -3)
		report_town(Words.t("hold.news.argued", names), time)
	elif hr == 13 or hr == 20:
		Rel.rel_add(a.name, b.name, 1)
		var news: Array = ledger().news
		if news.size():
			pa.rumor = news[0].line
			pb.rumor = news[0].line


## What a button of the journal does, told in a line. c, b: the champions it is about (or null); key:
## what it is about; n: how many of it. The caller saves.
static func town_action(action: String, c: Variant, b: Variant, key := "", n := 0) -> String:
	var S := St.S
	if St.busy or not S.get("started", false):
		return Words.t("hold.no.battle")
	var people := St.all_c()
	var j := ledger()
	var d := Clock.day_id()
	var r: Dictionary = S.res
	match action:
		"buy":
			if not Market.goods().has(key):
				return Words.t("hold.no.item")
			return Words.t(
				"store.trade.bought" if Market.buy(key, n) else "store.trade.short", {"n": n, "goods": key})
		"sell":
			if not Market.goods().has(key):
				return Words.t("hold.no.item")
			# (The town may have eaten some of it since the button was drawn.)
			var lot := minf(n, J.down(r.get(key, 0)))
			var pay := Market.sell(key, lot)
			return Words.t(
				"store.trade.sold" if pay else "store.trade.none", {"n": lot, "goods": key, "pay": pay})
		"build" when IMPROVEMENTS.has(key):
			var cost: Array = IMPROVEMENTS[key]
			if j.decor.has(key) or r.wood < cost[0] or r.stone < cost[1]:
				return Words.t("hold.no.build")
			r.wood -= cost[0]
			r.stone -= cost[1]
			j.decor.append(key)
			for member in people:
				progress(member, key)
			return report_town(Words.t("hold.news.built", {"name": Words.t("hold.build." + key)}))
		"honor":
			return _honor(key)
	if c == null or not J.has(people, c):
		return Words.t("hold.no.champion")
	if Jail.jailed(c):
		return Words.t("jail.isIn", {"name": c.name})
	var p := resident(c)
	if action == "accept" and not p.has("quest"):
		var want := ambition(c)
		want.erase("past")
		p.quest = want
		var who: String = want.get("who", "")
		if (
			j.decor.has(want.kind)
			or (want.kind == "room" and p.has("room"))
			or (want.kind == "honor" and j.honors.any(
				func(h): return h.name == who and h.get("held", false)))
		):
			progress(c, want.kind, who)
		return report_town(Words.t("hold.news.asked", {"name": c.name, "goal": want.goal}))
	if action == "claim" and p.has("quest") and p.quest.get("done", false) and not p.quest.has("claimed"):
		p.quest.claimed = true
		p.coin += D.PAY.promise
		_favor(c, 3)
		c.rs = minf(100, c.get("rs", 50.0) + 5)
		return report_town(Words.t("hold.news.earned", {"name": c.name, "n": D.PAY.promise}))
	if action == "decline" and not p.has("quest") and p.get("declined") != d:
		p.declined = d
		_favor(c, -1)
		return report_town(Words.t("hold.news.away", {"name": c.name}))
	if Wild.is_out(c.name):
		return Words.t("trip.isOut", {"name": c.name})
	if action == "visit" and p.get("visited") != d:
		p.visited = d
		progress(c, "visit")
		var guest := visitor()
		if guest[2] == "wood":
			j.cache = d
		return report_town(Words.t(
			"hold.news.met", {"name": c.name, "guest": guest[0].split(" · ")[0], "says": guest[1]}))
	if action == "cache" and j.get("cache") == d and j.get("found") != d:
		j.erase("cache")
		j.found = d
		Money.town_gain(D.PAY.well)
		return report_town(Words.t("hold.news.well", {"name": c.name, "n": D.PAY.well}))
	if action == "train" and p.get("trained") != d:
		p.trained = d
		p.training = minf(100, p.training + 1)
		progress(c, "train")
		return report_town(Words.t("hold.news.bout", {"name": c.name}))
	if action == "room" and not p.has("room") and _pays("room"):
		_furnish(p, ["lamp", "plant", "rug", "chair"][J.length(c.name) % 4])
		progress(c, "room")
		return report_town(Words.t("hold.news.picked", {"name": c.name, "thing": p.room.to_lower()}))
	var now := Clock.world_now()
	if (
		action == "treat"
		and (c.get("recoveringUntil", 0.0) > now or p.get("illUntil", 0.0) > now)
		and _pays("treat")
	):
		c.erase("recoveringUntil")
		p.erase("illUntil")
		return report_town(Words.t("hold.news.treated", {"name": c.name}))
	if action == "festival" and j.get("festival") != d and _pays("festival"):
		j.festival = d
		for member in people:
			if not Wild.is_out(member.name):
				member.hap = minf(100, member.get("hap", 50.0) + 4)
				progress(member, "festival")
		_favor(c, 1)
		return report_town(Words.t("hold.news.feast", {"name": c.name, "season": Wild.season_now()}))
	return _pair_action(action, c, b, d)


## Whether the town has what such a button costs.
static func can_pay(action: String) -> bool:
	return St.S.res.get(COSTS[action][0], 0.0) >= COSTS[action][1]


# Pays for it, if the town can (asked last: everything else must allow it).
static func _pays(action: String) -> bool:
	if not can_pay(action):
		return false
	St.S.res[COSTS[action][0]] -= COSTS[action][1]
	return true


static func _honor(key: String) -> String:
	if not _is_fallen(key):
		return Words.t("hold.no.memorial")
	var j := ledger()
	var h: Variant = null
	for x in j.honors:
		if x.name == key:
			h = x
			break
	if h == null:
		h = {"name": key, "wins": 0.0, "weapon": "", "deed": ""}
		j.honors.append(h)
	if h.get("held", false):
		return Words.t("hold.no.service")
	h.held = true
	j.vigilUntil = Clock.world_now() + Clock.play_ms(600000)
	# (A service is held once: those away keep their promise by it too.)
	var guests := []
	for member in St.all_c():
		progress(member, "honor", key)
		if not Wild.is_out(member.name):
			guests.append(member.name)
			if member.get("grief", {}).get("n") == key:
				member.rs = minf(100, member.get("rs", 50.0) + 3)
	return report_town(Words.t(
		"hold.news.candles", {"names": ", ".join(guests.slice(0, 4)), "name": key}))


# What takes two of them.
static func _pair_action(action: String, c: Dictionary, b: Variant, d: float) -> String:
	if b != null and Jail.jailed(b):
		return Words.t("jail.isIn", {"name": b.name})
	if b == null or is_same(b, c) or not J.has(St.all_c(), b) or Wild.is_out(b.name):
		return Words.t("hold.no.now")
	var p := resident(c)
	var other := resident(b)
	var v: float = Rel.rel_v(c.name, b.name)
	var names := {"a": c.name, "b": b.name}
	if action == "court" and not p.has("partner") and not other.has("partner") and v >= COURT:
		p.partner = b.name
		other.partner = c.name
		p.since = d
		other.since = d
		return report_town(Words.t("hold.news.date", names))
	if (
		action == "vows"
		and p.get("partner") == b.name
		and other.get("partner") == c.name
		and not p.get("married", false)
		and v >= VOWS
		and d - p.since >= VOWS_DAYS
	):
		p.married = true
		other.married = true
		return report_town(Words.t("hold.news.married", names))
	if (
		action == "peace"
		and v < 0
		and p.get("peace") != d
		and other.get("peace") != d
		and _pays("peace")
	):
		p.peace = d
		other.peace = d
		Rel.rel_add(c.name, b.name, 10)
		_favor(c, 1)
		return report_town(Words.t("hold.news.peace", names))
	if action == "duel" and D.TOURNAMENT.on and p.get("duel") != d and other.get("duel") != d:
		p.duel = d
		other.duel = d
		var mine: float = p.training + c.get("rs", 50.0) / 10.0
		var c_wins: bool = mine >= other.training + b.get("rs", 50.0) / 10.0
		resident(c if c_wins else b).coin += D.PAY.tournament
		Rel.rel_add(c.name, b.name, -2 if Rel.clash(c, b) else 3)
		progress(c, "train")
		progress(b, "train")
		return report_town(Words.t("hold.news.won", {
			"a": c.name if c_wins else b.name,
			"b": b.name if c_wins else c.name,
			"n": D.PAY.tournament,
		}))
	return Words.t("hold.no.now")
