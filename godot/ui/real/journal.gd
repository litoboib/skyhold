# The Town Journal, told from the save (js/journal.js). What its buttons do is Hold.town_action's to say.
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const D := preload("res://rules/town/data.gd")
const J := preload("res://rules/town/js.gd")
const St := preload("res://rules/town/state.gd")
const Clock := preload("res://rules/core/clock.gd")
const Clocks := preload("res://rules/town/clock.gd")
const Wild := preload("res://rules/town/wildgate.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Hold := preload("res://rules/town/hold.gd")
const Jail := preload("res://rules/town/jail.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Market := preload("res://rules/town/market.gd")
const Money := preload("res://rules/town/money.gd")
const Mode := preload("res://rules/battle/mode.gd")
const Start := preload("res://ui/real/start.gd")

const TABS := ["Gazette", "Quests", "Bonds", "Market", "Square", "Heroes"]

static var tab := "Gazette"
static var first := ""
static var second := ""


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


static func press(line: String, key: String, value := "", off := false) -> Dictionary:
	return C.tap(line, "j", {k = key, value = value}, off)


static func card(title: String, lines: Array, buttons := [], two := false) -> Dictionary:
	var parts := [C.title(title, null, 16)]
	for l: Variant in lines:
		if l is Dictionary:
			parts.append(l)
		elif l:
			parts.append(C.words(l))
	if buttons:
		var go := C.go(buttons, "btn")
		if two:
			go.two = true
		parts.append(go)
	return C.box(parts, "plate")


static func pick(people: Array, who: Dictionary, key: String) -> Dictionary:
	return {k = "pick", list = people.map(func(c: Dictionary) -> Array: return [c.name, c.name]), at = who.name, what = "person", with = {k = key}}


static func wins(n: Variant) -> String:
	return t("journal.win" if n is float and n == 1.0 else "journal.wins", {n = n})


static func now(message := "") -> Dictionary:
	var people := St.all_c()
	var j: Dictionary = Hold.ledger()
	var day: float = Clocks.day_id()
	var c: Dictionary = {}
	for x: Dictionary in people:
		if x.name == first or c.is_empty():
			c = x
			if x.name == first:
				break
	var others := people.filter(func(x: Dictionary) -> bool: return not is_same(x, c))
	var b: Dictionary = others[0] if others else {}
	for x: Dictionary in others:
		if x.name == second:
			b = x
	first = c.get("name", "")
	second = b.get("name", "")
	var parts := []
	if people and not tab in ["Market", "Heroes"]:
		parts.append(pick(people, c, "one"))
	if message:
		parts.append(C.words(message))
	match tab:
		"Gazette": parts.append_array(gazette(people, j, day, c))
		"Heroes": parts.append_array(heroes(people, j))
		"Market": parts.append_array(market())
		"Square": parts.append_array(square(j, day))
		_:
			if c.is_empty():
				parts.append(C.words(t("journal.nobody")))
			elif tab == "Quests":
				parts.append_array(quests(c, day))
			elif b.is_empty():
				parts.append(C.words(t("journal.noBonds")))
			else:
				parts.append(pick(others, b, "two"))
				parts.append(bonds(c, b, day))
	return {
		head = t("journal.head", {season = Wild.season_now().to_upper(), n = j.rep}), title = t("journal.title"),
		hard = t("mode.hardcore") if St.S.get("started") and not Mode.is_normal() else "",
		tabs = TABS.map(func(k: String) -> Dictionary: return C.tap(t("journal.tab." + k), "j", {k = "tab", value = k}, false, k == tab)), parts = parts,
	}


static func gazette(people: Array, j: Dictionary, day: float, c: Dictionary) -> Array:
	var loose := people.filter(func(x: Dictionary) -> bool: return x.get("life", {}).get("quest", {}).get("done", false) and not x.life.quest.get("claimed", false))
	var state := t("journal.ready", {names = ", ".join(loose.map(func(x: Dictionary) -> String: return x.name))}) if loose else t("journal.countOne" if people.size() == 1 else "journal.count", {n = float(people.size())})
	state += " · " + t("journal.trusted" if j.rep >= 8 else "journal.distrusted" if j.rep < 0 else "journal.new")
	var guest: Array = Hold.visitor()
	var met: bool = not c.is_empty() and Hold.resident(c).get("visited") == day
	var there := [press(t("journal.met") if met else t("journal.introduce", {name = first}), "visit", "", c.is_empty() or met)]
	if j.get("cache") == day and j.get("found") != day:
		there.append(press(t("journal.well"), "cache"))
	var news: Array = j.news.slice(0, 24).map(
		func(x: Dictionary) -> String: return "%s %s" % [t("journal.today") if x.day == day else Time.get_date_string_from_unix_time(int(x.day) * 86400), x.line]
	)
	return [
		card(t("journal.dispatch"), [state], [press(t("journal.review"), "tab", "Quests")]),
		card(guest[0], ["“%s”" % guest[1]], there),
		card(t("journal.latest"), news if news else [t("journal.empty")]),
	]


## This town's mode and the records of each, with the way from Normal to Hardcore (js/modeview.js, modeCard).
static func mode_cards() -> Array:
	var S := St.S
	var normal := Mode.is_normal()
	var from: Variant = S.get("hardened") if S.get("hardened") else S.get("begun")
	var here := []
	if from:
		var days := floorf((Clock.world_now() - from) / 864e5)
		if days >= 0:
			here.append(t("mode.dayOne" if days == 1 else "mode.days", {n = days}))
	var unlocked: Variant = S.get("unlocked")
	here.append(t("mode.level", {n = unlocked if unlocked else 1.0}))
	here.append(t("mode.fallen", {n = float(S.get("fallen", []).size())}))
	var about := "mode.about.normal" if normal else "mode.about.hardened" if S.get("hardened") else "mode.about.hardcore"
	var town := card(t("mode.here.normal" if normal else "mode.here.hardcore"), [t(about, Start.bed()), " · ".join(here)])
	town.parts[0].hard = not normal
	if Mode.can_harden():
		var why := Mode.harden_why()
		town.parts.append(C.go([press(t("mode.harden"), "harden", "", why != "")], "btn"))
		if why:
			town.parts.append(C.words(why, true))
	var lines := []
	for m: String in ["hardcore", "normal"]:
		var all := Mode.towns(m)
		if not all:
			continue
		var bits := ["<b>%s</b>" % t("mode." + m), t("mode.townOne" if all.size() == 1 else "mode.towns", {n = float(all.size())})]
		bits.append(t("mode.deepest", {n = all.map(func(x: Dictionary) -> float: return x.lv).max()}))
		if all.any(func(x: Dictionary) -> bool: return x.get("days", 0.0) > 0):
			bits.append(t("mode.longest", {n = all.map(func(x: Dictionary) -> float: return x.get("days", 0.0)).max()}))
		lines.append(" · ".join(bits))
	return [town, card(t("mode.records"), lines + [C.words(t("mode.recordsNote"), true)])]


static func heroes(people: Array, j: Dictionary) -> Array:
	var out := mode_cards() + [card(t("journal.hall"), [t("journal.hallNote")])]
	var dead: Array = St.S.get("fallen", []).duplicate()
	dead.reverse()
	for f: Dictionary in dead:
		var h := {}
		for x: Dictionary in j.honors:
			if x.name == f.n:
				h = x
				break
		var where := t("journal.defense") if f.get("town") else t("journal.level", {n = f.get("L")})
		var lines := ["%s · %s · %s" % [D.ROLE.tank if f.r == "Tank" else f.r, where, wins(h.get("wins", "—"))], ("%s %s" % [h.get("weapon", ""), h.get("deed", "")]).strip_edges()]
		if h.get("held"):
			lines.append(t("journal.held"))
		out.append(card("✦ " + f.n, lines, [] if h.get("held") else [press(t("journal.funeral"), "honor", f.n)]))
	if dead.is_empty():
		out.append(C.words(t("journal.noNames")))
	var gear: Array = St.S.get("stash", []).duplicate()
	for c: Dictionary in people:
		gear.append_array(c.get("eq", {}).values())
		gear.append_array(c.get("inv", []))
	var told := []
	for it: Variant in gear:
		if it is Dictionary and it.get("saga") and (it.saga.get("heir") or it.saga.get("title")):
			told.append("%s · %s<br>%s" % [it.n, wins(it.saga.get("victories")), " → ".join(it.saga.get("bearers", []))])
	out.append(card(t("journal.heirlooms"), told if told else [t("journal.heirloomsHow")]))
	return out


static func market() -> Array:
	var out := [card(t("journal.post"), [t("store.trade.about", {n = Money.town_money(), goods = Hold.visitor()[2]})])]
	var lots: Dictionary = D.MARKET.lots
	for k: String in Market.goods():
		var n: float = J.down(St.S.res.get(k, 0.0))
		var list := []
		for s: Array in [[lots.sell, "store.trade.sell"], [n, "store.trade.all"]]:
			var pay: float = Market.sell_pays(k, s[0])
			list.append(press(t(s[1], {lot = s[0], n = pay}), "sell", "%s %s" % [k, J.num(s[0])], n < s[0] or not pay))
		for lot: float in lots.buy:
			var cost: float = Market.buy_costs(k, lot)
			list.append(press(t("store.trade.buy", {lot = lot, n = cost}), "buy", "%s %s" % [k, J.num(lot)], Money.town_money() < cost))
		out.append(card(t("store.trade.have", {goods = t("store.trade." + k), n = n}), [C.words(t("store.trade.level", {n = J.rounded(100 * Market.price_level(k))}), true)], list, true))
	return out


static func quests(c: Dictionary, day: float) -> Array:
	var p: Dictionary = Hold.resident(c)
	var q: Dictionary = Hold.ambition(c)
	var mine: Dictionary = p.get("quest", {})
	var how := t("soc.train.both" if D.TOURNAMENT.on else "soc.train") if q.kind == "train" else t("journal.how." + q.kind)
	var lines := ["“%s”" % q.past, "<b>%s</b>" % q.goal, how]
	var go := []
	if mine.is_empty():
		go = [press(t("journal.promise"), "accept"), press(t("journal.decline"), "decline", "", p.get("declined") == day)]
	elif mine.get("claimed"):
		lines.append(t("journal.fulfilled"))
	elif mine.get("done"):
		go = [press(t("journal.collect"), "claim")]
	else:
		lines.append(t("journal.underway"))
	var doing: String = p.get("activity", "")
	var parts := [C.title(t("journal.daily"), null, 16)]
	parts.append(C.words(t("journal.purse", {doing = t("lodge.at.jail") if Jail.jailed(c) else t("journal.doing." + (doing if doing else "none")), coin = p.coin, trust = p.trust, training = p.training})))
	var owes := C.tax_words(c)
	if owes:
		parts.append(C.words(owes))
	parts.append(C.words(p.room if p.get("room") else t("journal.noNook")))
	var life := [press(t("journal.practice"), "train", "", p.get("trained") == day)]
	if not p.get("room"):
		life.append(press(t("journal.nook"), "room", "", not Hold.can_pay("room")))
	parts.append_array([C.go(life, "btn"), C.words(t("journal.money", {wage = D.PAY.day / 2, night = Lodge.INN.night}))])
	var out := [card("%s · %s" % [c.name, c.get("pers", c.role)], lines, go), C.box(parts, "plate")]
	var until := maxf(c.get("recoveringUntil", 0.0), p.get("illUntil", 0.0))
	if until > Clock.world_now():
		var left: float = Clocks.play_min_left(until)
		out.append(card(t("journal.infirmary"), [t("journal.recoveringOne" if left == 1 else "journal.recovering", {n = left})], [press(t("journal.treat"), "treat", "", not Hold.can_pay("treat"))]))
	return out


static func bonds(c: Dictionary, b: Dictionary, day: float) -> Dictionary:
	var v: float = Rel.rel_v(c.name, b.name)
	var p: Dictionary = Hold.resident(c)
	var mate: Dictionary = Hold.resident(b)
	var love := func(x: Dictionary) -> String: return t("journal.married" if x.get("married") else "journal.courting", {name = x.partner}) if x.get("partner") else t("journal.single")
	var go := [
		press(t("journal.date"), "court", "", v < Hold.COURT or p.has("partner") or mate.has("partner")),
		press(t("journal.vows"), "vows", "", v < Hold.VOWS or p.get("partner") != b.name or p.get("married", false) or day - p.get("since", day) < Hold.VOWS_DAYS),
		press(t("journal.peace"), "peace", "", v >= 0 or not Hold.can_pay("peace") or p.get("peace") == day or mate.get("peace") == day),
	]
	if D.TOURNAMENT.on:
		go.append(press(t("journal.tournament"), "duel", "", p.get("duel") == day or mate.get("duel") == day))
	return card(
		"%s · %s" % [Rel.rel_lab(v).n, J.num(J.rounded(v))],
		["%s · %s<br>%s · %s" % [c.name, love.call(p), b.name, love.call(mate)], t("journal.vowsHow") + (" " + t("soc.tournament", {n = D.PAY.tournament}) if D.TOURNAMENT.on else "")], go
	)


static func square(j: Dictionary, day: float) -> Array:
	var r: Dictionary = St.S.res
	var out := [
		card(
			t("journal.festival", {season = Wild.season_now()}), [t("journal.stores", {food = J.down(r.food), wood = J.down(r.wood), stone = J.down(r.stone)})],
			[press(t("journal.feast"), "festival", "", j.get("festival") == day or not Hold.can_pay("festival"))]
		)
	]
	for k: String in Hold.IMPROVEMENTS:
		var cost: Array = Hold.IMPROVEMENTS[k]
		var had: bool = j.decor.has(k)
		out.append(
			card(
				t("hold.build." + k), [C.words(t("journal.cost" if cost[1] else "journal.costWood", {wood = cost[0], stone = cost[1]}), true)],
				[press(t("journal.built" if had else "journal.build"), "build", k, had or r.wood < cost[0] or r.stone < cost[1])]
			)
		)
	return out
