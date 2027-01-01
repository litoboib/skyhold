# The pages of the town's houses, told from the save: a workshop with its workers (js/townview.js, brewview.js),
# the inn (js/lodgeview.js), the homes (js/homesview.js), the town hall with its jail (js/defensesview.js,
# jailview.js) and the summoning hall (js/mappanel.js, chamberParts). Each gives ui/pages/sheet.gd its parts.
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const Ui := preload("res://ui/real/ui.gd")
const Packs := preload("res://ui/real/packs.gd")
const D := preload("res://rules/town/data.gd")
const J := preload("res://rules/town/js.gd")
const St := preload("res://rules/town/state.gd")
const Units := preload("res://rules/town/units.gd")
const CoreUnits := preload("res://rules/core/units.gd")
const Inv := preload("res://rules/core/inventory.gd")
const Tables := preload("res://rules/core/tables.gd")
const Clock := preload("res://rules/core/clock.gd")
const Town := preload("res://rules/town/town.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Homes := preload("res://rules/town/homes.gd")
const Defenses := preload("res://rules/town/defenses.gd")
const Guards := preload("res://rules/battle/defenses.gd")
const Jail := preload("res://rules/town/jail.gd")
const Money := preload("res://rules/town/money.gd")
const Portal := preload("res://rules/town/portal.gd")
const Posts := preload("res://rules/town/posts.gd")
const Potions := preload("res://rules/town/potions.gd")
const Weather := preload("res://rules/town/weather.gd")
const Wild := preload("res://rules/town/wildgate.gd")
const Moments := preload("res://rules/town/moments.gd")

static var SKL: Dictionary = Tables.of("jobtables").SKL


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


static func back(what: String) -> Dictionary:
	return C.tap(t("wild.backToTown"), what)


## "a farmer", "an apprentice".
static func an(who: String) -> String:
	return ("an " if who.left(1).to_lower() in ["a", "e", "i", "o", "u"] else "a ") + who.to_lower()


# ---------- cards of people ----------

static func card(c: Dictionary, lines: Array, what := "", with := {}, stars := false) -> Dictionary:
	var out := {c = C.who(c), t = c.name, lines = lines.filter(func(l: String) -> bool: return l != "")}
	if stars:
		out.stars = int(c.star)
	if what:
		out.what = what
		out.with = with
	return out


## An empty place for someone.
static func place(sign: String, line: String, what: String, i: int, on: bool) -> Dictionary:
	var out := {ic = sign, lines = [line], empty = true, what = what, with = {k = str(i)}}
	if on:
		out.on = true
	return out


static func waits(p: Variant) -> String:
	return t("work.waits", {name = p.n}) if p else ""


static func waits_note(p: Variant) -> Array:
	return [C.words(t("work.waitsNote", {name = p.n}), true)] if p else []


static func at(list: Array, i: int) -> Variant:
	return list[i] if i >= 0 and i < list.size() else null


## Who could take a post, to be picked from.
static func choose(line: String, note: Array, list: Array, what: String, says: Callable, after: Array, none: String) -> Dictionary:
	var parts := [C.words("<b>%s</b>" % line)] + note
	if list.is_empty():
		parts.append(C.words(none, true))
	else:
		parts.append(C.cards(list.map(func(c: Dictionary) -> Dictionary: return card(c, says.call(c) + [Town.job_note(c)], what, {k = c.name}, true))))
		parts.append_array(after)
	return C.box(parts)


static func told(line: String) -> Array:
	return [C.box([C.words(line)])] if line else []


# ---------- a workshop ----------

static func work() -> Dictionary:
	var p: Variant = at(St.S.plots, int(Ui.wk)) if Ui.wk.is_valid_int() else null
	if p == null or not D.JOB.has(p.k):
		return {parts = [C.title(t("work.gone"), back("wkb"))]}
	var job: Dictionary = D.JOB[p.k]
	var skill: String = D.JSK[p.k]
	var ws := []
	for name: String in p.get("w", []):
		var c: Variant = St.champion(name)
		if c:
			ws.append(c)
	var waiting := Posts.waiting("plot", int(Ui.wk))
	var room := int(Town.slots(p))
	var speed := 0.0
	if job.get("steady"):
		speed = ws.size()
	else:
		for c: Dictionary in ws:
			speed += Town.w_speed(c, skill)
		speed *= (1 + Town.LEVEL_WORK * (p.l - 1)) * Weather.wx_mul(p.k)
	var rate: Dictionary = job.rate
	var made: Dictionary = job.made
	var so_far: float = p.get("made", 0.0)
	var out := [C.title("%s %s · %s" % [D.BLD[p.k].e, D.BLD[p.k].n, t("walk.lv", {l = p.l})], back("wkb")), C.words(job.info, true)]
	out.append_array(told(Ui.wmsg))
	out.append(
		C.facts(
			[
				["%d/%d" % [ws.size(), room], t("work.workers")],
				[rate.text if rate.get("text") else fixed(rate.x * speed, int(rate.get("dec", 0))) + rate.get("unit", ""), t("work.output")],
				[J.num(floorf(so_far) if made.get("floor") else so_far) + made.get("unit", ""), t("work.made")],
			]
		)
	)
	out.append(C.title(job.t + "s"))
	var cards := []
	for i in room:
		if i < ws.size():
			var one := card(ws[i], ["%s %s %s" % [job.e, SKL[skill].n, J.num(Town.j_lv(ws[i], skill))]], "ws", {k = str(i)})
			if Ui.wsel == i:
				one.on = true
			cards.append(one)
		else:
			var held := waits(at(waiting, i - ws.size()))
			cards.append(place(job.e, held if held else t("work.hire", {who = an(job.t)}), "ws", i, Ui.wsel == i))
	out.append(C.cards(cards))
	if Ui.wsel >= 0:
		if Ui.wsel < ws.size():
			var c: Dictionary = ws[Ui.wsel]
			var line := t("work.exp", {name = c.name, h = J.down(c.get("sk", {}).get(skill, 0.0)), skill = SKL[skill].n.to_lower(), lv = Town.j_lv(c, skill)})
			out.append(C.box([C.words(line), C.go([C.tap(t("work.relieve"), "wa", {k = "fire"})])]))
		else:
			var who: Array = Wild.job_eligible().filter(func(c: Dictionary) -> bool: return p.k != "tower" or D.TOWER.classes.has(c.get("cls", "")))
			out.append(
				choose(
					t("work.choose", {who = an(job.t)}), waits_note(at(waiting, Ui.wsel - ws.size())), who, "wh",
					func(c: Dictionary) -> Array: return [("😨 " if CoreUnits.fearful(c) else "") + Units.resolve(c).n], [],
					t("work.noMages" if p.k == "tower" else "work.noneFree")
				)
			)
	if p.k == "tower":
		out.append(C.title(t("work.wings")))
		for w: Dictionary in D.TOWER.wings:
			var state := t("work.planned") if not w.get("live") else t("work.open") if p.l >= w.lv else t("work.towerLv", {lv = w.lv})
			out.append(C.words("%s <b>%s</b> · %s<br>%s" % [w.e, w.n, state, w.d], not (w.get("live") and p.l >= w.lv)))
		out.append(C.words(t("work.blueprint"), true))
		out.append_array(enchanting(p, ws))
	if p.k == "apoth":
		out.append_array(brewing(p, speed))
	var note := t("work.anyone", {wage = D.PAY.day}) + " " + t("work.steady" if job.get("steady") else "work.note")
	if room < 3 and not job.get("max"):
		note += " " + t("work.moreSlots")
	out.append(C.words(note, true))
	return {parts = out}


## A number with so many digits after the point, as the web writes it.
static func fixed(x: float, digits: int) -> String:
	return String.num(x, digits).pad_decimals(digits)


static func price(cost: Dictionary, keys: Array) -> String:
	return " · ".join(keys.filter(func(r: String) -> bool: return cost.get(r, 0.0) > 0).map(func(r: String) -> String: return "%s %s" % [D.RESI[r], J.num(cost[r])]))


static func enchanting(p: Dictionary, ws: Array) -> Array:
	var wing: Dictionary = D.TOWER.wings.filter(func(w: Dictionary) -> bool: return w.k == "enchant")[0]
	if p.l < wing.lv or p.hp <= 0:
		return []
	var out := [C.title(t("ench.title")), C.words(t("ench.note"), true)]
	if ws.is_empty():
		return out + [C.words(t("ench.noApprentice"), true)]
	var gear := []
	var stash := Packs.stash()
	for i in stash.size():
		if not Inv.is_con(stash[i]):
			var it: Dictionary = stash[i]
			var one := {pic = Packs.pic(it), t = it.n, lines = [Inv.item_sub(it)], what = "en", with = {k = str(i)}}
			if Ui.esel == i:
				one.on = true
			gear.append(one)
	if gear.is_empty():
		return out + [C.words(t("ench.noGear"), true)]
	out.append(C.cards(gear))
	out.append_array(told(Ui.emsg))
	var it: Variant = at(stash, Ui.esel)
	if it == null or Inv.is_con(it):
		return out
	var parts := [C.words("<b>%s %s</b> · %s%s" % [Inv.item_icon(it), it.n, t("ench.power", {p = it.p}), "<br>" + t("ench.now", {rune = Inv.rune_txt(it)}) if it.get("r") else ""])]
	parts.append(C.chips(D.ENCHANT.rune.keys().map(func(r: String) -> Dictionary: return C.tap(D.ELS[r].e + " " + D.ELS[r].n, "er", {k = r}, false, Ui.erune == r))))
	if Ui.erune:
		var cost: Dictionary = Town.ench_cost(it)
		var with_rune: Dictionary = it.duplicate()
		with_rune.r = Ui.erune
		parts.append(C.words("%s<br>%s %s · %s" % [Inv.rune_txt(with_rune), t("ench.cost"), price(cost, cost.keys()), t("ench.chance", {p = J.rounded(Town.ench_chance(ws, Ui.erune) * 100)})], true))
		parts.append(C.go([C.tap(t("ench.go"), "ea", {k = "go"}, not St.afford(cost) or it.get("r") == Ui.erune)]))
	out.append(C.box(parts))
	return out


# ---------- potions ----------

## How long h hours on the town's clock take with the game open: that is what the player waits.
static func play_words(h: float) -> String:
	var m := maxf(1, ceilf(h * 60 / Clock.SPEED))
	return t("brew.playMin", {m = m}) if m < 60 else t("brew.play", {h = floorf(m / 60), m = fmod(m, 60)})


static func potion_price(cost: Dictionary) -> String:
	return price(cost, ["crystals", "herbs", "food"])


static func brewing(p: Dictionary, speed: float) -> Array:
	var pack := [C.tap(t("brew.pack", {n = Potions.potions_all()}), "brewPack")] if Potions.potions_all() else []
	if p.get("brew"):
		var b: Dictionary = p.brew
		var kind: Dictionary = D.POTION[b.k]
		var left := play_words((kind.hours * b.n - b.h) / (speed if speed else 1.0))
		return [
			C.title(t("brew.title")),
			{k = "meter", t = "%s ×%s" % [kind.n, J.num(b.n)], share = minf(1, b.h / kind.hours), note = t("brew.left", {play = left}) if speed else t("brew.noBrewer")},
			C.go([C.tap(t("brew.stop"), "brewStop")]), C.words(t("brew.stopNote"), true),
		] + ([C.go(pack)] if pack else [])
	var k := Ui.brew if D.POTION.has(Ui.brew) else ""
	var cards := Potions.kinds().map(
		func(id: String) -> Dictionary:
			var kind: Dictionary = D.POTION[id]
			var shut: bool = p.l < kind.lv
			var one := {
				pic = "kind:" + id, t = kind.n, what = "brew", with = {k = id},
				lines = [kind.d, t("brew.needs", {place = D.BLD.apoth.n, lv = kind.lv}) if shut else potion_price(kind.cost), t("brew.have", {n = Potions.potion_stock(id)})],
			}
			if shut:
				one.off = true
			if k == id:
				one.on = true
			return one
	)
	var out := [C.title(t("brew.title")), C.cards(cards, 150)]
	if k and p.l >= D.POTION[k].lv:
		var most := 1
		while most < D.BREW.most and St.afford(Potions.brew_cost(k, most + 1)):
			most += 1
		var n := Packs.many_of(Ui.brew_n, most)
		var cost: Dictionary = Potions.brew_cost(k, n)
		var can := St.afford(cost)
		out.append(C.words("%s %s" % [t("brew.sum", {n = float(n), what = D.POTION[k].n, cost = potion_price(cost)}), t("brew.time", {play = play_words(D.POTION[k].hours * n / speed)}) if speed else t("brew.noBrewer")], true))
		out.append({k = "many", n = n, most = most, what = "many"})
		out.append(C.go([C.tap(t("brew.go" if can else "brew.poor"), "brewGo", {n = n}, not (can and p.hp > 0))] + pack))
	else:
		out.append(C.words(t("brew.none"), true))
		if pack:
			out.append(C.go(pack))
	return out


# ---------- the inn ----------

static func fed_mood(lv: float) -> float:
	return minf(100, Lodge.INN.mood.fed + Lodge.INN.mood.level * lv)


static func sleeper(c: Dictionary, note := "") -> Dictionary:
	var h := J.rounded(c.get("hap", 50.0))
	var out := card(c, ["%s %s" % [Lodge.mood(c).e, J.num(h)], C.purse(c), note])
	out.share = h / 100
	out.col = "3f9a62" if h >= 80 else "7fb24d" if h >= 50 else "d9a43a" if h >= 25 else "c4553c"
	return out


static func lodge() -> Dictionary:
	var inn: Dictionary = St.S.lodge
	var beds := int(Lodge.INN.beds)
	var eaters := Lodge.inn_guests().size()
	var fed := 0 if inn.get("fedOK", true) == false else mini(eaters, int(Lodge.chef_cap()))
	var out := [C.title(t("lodge.title", {lv = inn.lv}), back("lgb"))]
	out.append_array(moment("lodge.keeper", "", bowl(), "lgbowlok"))
	out.append_array(told(Ui.lmsg))
	var filled: Array = inn.rooms.filter(func(n: Variant) -> bool: return n != null)
	out.append(C.facts([["◆ " + J.num(Lodge.INN.night), t("lodge.night")], ["%d/%d" % [filled.size(), inn.rooms.size()], t("lodge.filled")], ["%d/%d" % [fed, eaters], t("lodge.fed")]]))
	out.append(C.words(t("lodge.intro", {hour = Lodge.INN.opens - 12}), true))
	for w in int(inn.lv):
		out.append(C.title(t("lodge.wing", {n = float(w + 1)})))
		var bed := func(n: Variant) -> Dictionary:
			var c: Variant = St.champion(n) if n != null else null
			if c == null:
				return {ic = "🛏️", lines = [t("lodge.empty")], empty = true}
			return sleeper(c, Lodge.home_txt(c) if Lodge.elsewhere(c) else "")
		out.append(C.cards(inn.rooms.slice(w * beds, (w + 1) * beds).map(bed)))
	var out_there := St.all_c().filter(func(c: Dictionary) -> bool: return Lodge.elsewhere(c) == "mist")
	var cold := St.all_c().filter(func(c: Dictionary) -> bool: return Lodge.sleeps(c) in ["stable", "evening"])
	if cold:
		out.append(C.title(t("lodge.noBed")))
		out.append(C.cards(cold.map(func(c: Dictionary) -> Dictionary: return sleeper(c, Lodge.home_txt(c)))))
		out.append(C.words(t("lodge.stableNote", {wage = D.PAY.day}), true))
	# (The inn's sickroom: who fell in a Normal town, rules/battle/hurt.gd.)
	var sick := C.the_hurt().filter(func(c: Dictionary) -> bool: return Lodge.elsewhere(c) == "sick")
	if sick:
		out.append(C.title(t("hurt.sickroom")))
		out.append(C.cards(sick.map(func(c: Dictionary) -> Dictionary: return sleeper(c, C.hurt_tag(c)))))
		out.append(C.words(t("hurt.sickroomNote"), true))
	if out_there:
		out.append(C.words("%s: %s" % [t("trip.away"), ", ".join(out_there.map(func(c: Dictionary) -> String: return c.name))], true))
	var pantry := t("lodge.pantry", {food = J.down(St.S.res.get("food", 0.0)), menu = D.MEALS[inn.lv - 1]})
	if inn.hp <= 0:
		pantry += " " + t("bld.lodge.wrecked")
	elif inn.get("fedOK", true) == false:
		pantry += " <b>%s</b>" % t("lodge.hungry")
	out.append(C.words("%s<br>%s" % [pantry, t("lodge.fedMood", {n = fed_mood(inn.lv)})], true))
	out.append_array([C.title(t("lodge.kitchen")), C.words(t("lodge.kitchenNote"), true)])
	var posts := Posts.waiting("kitchen")
	var held := func(i: int) -> Variant:
		var p := posts.filter(func(q: Dictionary) -> bool: return q.i == i)
		return p[0] if p else null
	var cooks := []
	for i in int(inn.lv):
		var n: Variant = at(inn.chefs, i)
		var c: Variant = St.champion(n) if n != null else null
		var one: Dictionary
		if c:
			one = {ic = "🧑‍🍳", t = c.name, lines = [t("lodge.chef", {lv = Town.j_lv(c, "cook")})]}
		else:
			var line := waits(held.call(i))
			one = {ic = "🍳", lines = [line if line else t("lodge.hire")]}
		one.merge({what = "cf", with = {k = str(i)}})
		if Ui.lsel == str(i):
			one.on = true
		cooks.append(one)
	out.append(C.cards(cooks))
	if Ui.lsel:
		var n: Variant = at(inn.chefs, int(Ui.lsel))
		if n != null:
			out.append(C.box([C.words(t("lodge.cooking", {name = n, meal = D.MEALS[inn.lv - 1].to_lower()})), C.go([C.tap(t("lodge.relieve"), "la", {k = "fire"})])]))
		else:
			out.append(
				choose(
					t("lodge.chooseChef"), waits_note(held.call(int(Ui.lsel))), Wild.job_eligible(), "hc", func(_c: Dictionary) -> Array: return [],
					[C.words("%s %s" % [t("lodge.chefMoves"), t("work.anyone", {wage = D.PAY.day})], true)], t("work.noneFree")
				)
			)
	# What the next level brings and asks.
	if inn.lv >= 5:
		out.append(C.box([C.words(t("lodge.full", {n = float(inn.rooms.size())}))]))
		return {parts = out}
	var lv: float = inn.lv + 1
	var need: float = Lodge.lodge_trips(lv)
	var home := minf(St.S.get("tripsHome", 0.0), need)
	var up := [C.title(t("bld.upgrade", {lv = lv}), null, 16), C.words(t("lodge.upNote", {n = lv, beds = Lodge.INN.beds, meal = D.MEALS[lv - 1].to_lower(), mood = fed_mood(lv)}), true)]
	up.append(C.mats(Lodge.lodge_cost(lv), t("lodge.needs"), [{ic = "🌀", t = t("lodge.trips", {have = home, need = need}), share = home / need if need else 1.0, ok = home >= need}]))
	if inn.hp < Town.lodge_max(inn):
		up.append(C.words(t("bld.repairFirst"), true))
	up.append(C.go([C.tap(t("lodge.upgrade"), "la", {k = "up"}, not Lodge.lodge_ready() or St.busy)]))
	out.append(C.box(up))
	return {parts = out}


## What somebody of the town has to say, where they do not stand in it themselves (on the map).
static func moment(who: String, post: String, lines: Array, what: String) -> Array:
	if lines.is_empty():
		return []
	var parts := [C.title(t(who) + (" · " + t(post) if post else ""), null, 16)]
	for l: String in lines:
		parts.append(C.words("“%s”" % l, true))
	parts.append(C.go([C.tap(t("open.next"), what)], "btn"))
	return [C.box(parts)]


static func bowl() -> Array:
	var home := St.all_c().filter(func(c: Dictionary) -> bool: return not Wild.is_out(c.name))
	if Ui.walks() or home.is_empty():
		return []
	return Moments.bowl_lines(walker(home).name)


## Whoever walks the town for the player, or the first there is.
static func walker(among: Array) -> Dictionary:
	for c: Dictionary in among:
		if c.name == St.S.get("walker", ""):
			return c
	return among[0]


# ---------- the homes ----------

static func homes() -> Dictionary:
	var list: Array = St.S.get("quarter", {}).get("homes", [])
	var out := [C.title(t("homes.title"), back("hmb")), C.words(t("homes.town", {n = Money.town_money()}), true)]
	out.append_array(told(Ui.hmsg))
	var cards := []
	var free := false
	for i in list.size():
		var h: Variant = list[i]
		var who: Array = h.get("who", []) if h is Dictionary else []
		var cost: Variant = Homes.home_cost(i)
		var one := {ic = "🏡" if who else "🏠", t = t("homes.house", {i = float(i + 1)})}
		if cost == null:
			one.lines = [Homes.home_names(who)]
		else:
			free = true
			one.lines = [t("homes.sale", {n = cost}) if cost else t("homes.free")]
			one.merge({what = "hm", with = {k = str(i)}})
			if Ui.hsel == i:
				one.on = true
		cards.append(one)
	out.append(C.cards(cards))
	var seek := Homes.home_seekers()
	var cost: Variant = Homes.home_cost(Ui.hsel) if Ui.hsel >= 0 else null
	var side := []
	if seek.is_empty():
		side = [C.words(t("homes.allHoused"))]
	elif cost == null:
		side = [C.words(t("homes.about" if free else "homes.full", {n = Homes.HOMES.price}))]
	elif Money.town_money() < cost:
		side = [C.words("<b>%s</b>" % t("homes.house", {i = float(Ui.hsel + 1)})), C.words(t("homes.poor", {have = Money.town_money(), n = cost}))]
	else:
		var k := -1
		var who := []
		for pair: Array in seek:
			k += 1
			who.append({c = C.who(pair[0]), t = names(pair), lines = [" · ".join(pair.map(func(c: Dictionary) -> String: return Lodge.mood(c).e + " " + Lodge.mood(c).n))], what = "hw", with = {k = str(k)}})
		side = [C.words("<b>%s</b>" % t("homes.who", {i = float(Ui.hsel + 1)})), C.cards(who)]
	out.append(C.box(side))
	return {parts = out}


static func names(who: Array) -> String:
	return Homes.home_names(who.map(func(c: Dictionary) -> String: return c.name))


## The question before a house is given: its words, for ui/pages/ask.gd.
static func home_question(who: Array) -> Dictionary:
	var cost: float = Homes.home_cost(Ui.hsel)
	var with := {i = float(Ui.hsel + 1), who = names(who), n = cost, left = Money.town_money() - cost}
	var how := "Buy" if cost else "Give"
	return {
		title = t("homes.ask" + how, with), text = t("homes.ask%sWhy" % how, with) + " " + t("homes.forLife"),
		yes = t("homes.yes" + how, with), no = t("homes.no"), done = t("homes.done", with),
	}


# ---------- the town hall ----------

static func hall_tabs() -> Dictionary:
	return C.chips([C.tap(t("def.guards"), "hall", {k = "guard"}, false, not Ui.jail), C.tap(jail_tab(), "hall", {k = "jail"}, false, Ui.jail)])


static func jail_tab() -> String:
	return t("jail.tab", {n = float(Jail.prisoners().size() + Jail.debtors().size())})


static func hall() -> Dictionary:
	if Ui.jail:
		return jail()
	var def: Dictionary = St.S.def
	var room := int(Defenses.g_slots())
	var guards: Array = def.guards
	var waiting := Posts.waiting("guard")
	var out := [C.title(t("def.title"), back("dfb")), hall_tabs(), C.words(t("def.intro"), true)]
	out.append_array(told(Ui.dmsg))
	out.append(
		C.facts(
			[
				[t("walk.lv", {l = def.wall}), t("def.walls")], ["−%s%%" % J.num(J.rounded((1 - Guards.dmul()) * 100)), t("def.breakDmg")],
				["%d/%d" % [guards.size(), room], t("def.guards")],
			]
		)
	)
	out.append(C.title(t("def.guards")))
	var cards := []
	for i in room:
		var g: Variant = at(guards, i)
		var c: Variant = St.champion(g.n) if g else null
		if c:
			var one := card(c, ["%s · +%s%%" % [t("def.patrol" if g.get("pat") else "def.watch"), J.num(J.rounded(Guards.g_bonus(c, g) * 100))]], "ds", {k = str(i)})
			if Ui.dsel == i:
				one.on = true
			cards.append(one)
		else:
			var held := waits(at(waiting, i - guards.size()))
			cards.append(place("🛡️", held if held else t("def.post"), "ds", i, Ui.dsel == i))
	out.append(C.cards(cards))
	if Ui.dsel >= 0:
		var g: Variant = at(guards, Ui.dsel)
		var c: Variant = St.champion(g.n) if g else null
		if c:
			var pat: bool = g.get("pat", false)
			out.append(
				C.box([C.words(t("def.isPatrol" if pat else "def.isWatch", {name = c.name})), C.go([C.tap(t("def.toWatch" if pat else "def.toPatrol"), "da", {k = "mode"}), C.tap(t("def.relieve"), "da", {k = "fire"})])])
			)
		else:
			out.append(
				choose(
					t("def.choose"), waits_note(at(waiting, Ui.dsel - guards.size())), Defenses.guard_eligible(), "dh",
					func(x: Dictionary) -> Array: return ["%s %s" % [Units.resolve(x).e, Units.resolve(x).n]],
					[C.words("%s %s" % [t("def.goodGuards"), t("work.anyone", {wage = D.PAY.day})], true)], t("work.noneFree")
				)
			)
	var found: Dictionary = def.get("found", {}) if def.get("found") else {}
	if found:
		out.append(C.words(t("def.found", {list = " ".join(found.keys().map(func(r: String) -> String: return "%s %s" % [D.RESI[r], J.num(found[r])]))}), true))
	out.append(C.words(t("def.posts", {n = float(room), more = D.WORKS.towerPosts}), true))
	if def.wall >= 5:
		out.append(C.box([C.words(t("def.wallsDone"))]))
	else:
		var cost: Dictionary = Defenses.wall_cost(def.wall + 1)
		out.append(
			C.box(
				[
					C.title(t("def.wallTo", {lv = def.wall + 1}), null, 16), C.words(t("def.wallNote", {cut = J.rounded(100 * D.WORKS.wall)}), true), C.mats(cost, t("mats.need")),
					C.go([C.tap(t("def.build"), "da", {k = "wall"}, not St.afford(cost) or St.busy)]),
				]
			)
		)
	return {parts = out}


static func jail() -> Dictionary:
	var out := [C.title(t("jail.page"), back("dfb")), hall_tabs(), C.words(t("jail.rules", {days = Jail.JAIL.days}), true), C.words(t("tax.town", {n = Money.town_money()}))]
	var people := func(head: String, list: Array, says: Callable) -> void:
		if list:
			out.append(C.title(head, null, 16))
			out.append({k = "people", list = list.map(func(c: Dictionary) -> Dictionary: return {c = C.who(c), t = C.hero_tag(c) + c.name, what = says.call(c)[0], note = says.call(c)[1], button = C.pay_button(c, St.busy)})})
	var inside := Jail.prisoners()
	var owing := Jail.debtors()
	people.call(t("jail.in"), inside, func(c: Dictionary) -> Array: return [t("jail.short", {n = Jail.debt(c)}), t("jail.left", {left = C.days(c)})])
	people.call(t("debt.list"), owing, func(c: Dictionary) -> Array: return [t("debt.short", {n = Jail.debt(c)}), Town.job_txt(c) if Wild.has_job(c.name) else t("debt.noWork")])
	if inside.is_empty() and owing.is_empty():
		out.append(C.box([C.words(t("jail.empty"))]))
	return {parts = out}


# ---------- the summoning hall ----------

## What it says, on its own page and in its panel on the map: { d, body, go }.
static func chamber() -> Dictionary:
	if not St.S.get("started"):
		return {d = t("bld.chamber.first"), body = [], go = [C.tap(t("bld.chamber.hero"), "act", {k = "summon5"})]}
	var cost: float = Portal.portal_price()
	var held := J.down(Money.portal().held)
	var wait: Dictionary = Portal.portal_waits()
	var few: bool = Units.free_champions().size() < D.SUMMON.few
	var line := t("bld.chamber.soon")
	if wait.get("crystals"):
		line = t("bld.chamber.fills" if few else "bld.chamber.waits", {n = wait.crystals, day = D.SUMMON.draw})
	elif wait.get("bed"):
		line = ""
	var body := [{k = "mats", list = [{ic = "◆", t = t("bld.chamber.held", {n = held, price = cost}), share = minf(1, held / cost), ok = not wait.get("crystals")}]}]
	if line:
		body.append(C.words(line, true))
	if wait.get("bed"):
		body.append(C.words("🛏️ " + t("bld.chamber.bed." + wait.bed), true))
	body.append(C.words("%s %s" % [t("bld.chamber.odds"), " · ".join(Units.star_odds().map(func(o: Array) -> String: return "%s★ %s%%" % [J.num(o[0]), J.num(snappedf(o[1], 0.1))]))], true))
	body.append(C.words(t("bld.chamber.reserve", {n = float(St.S.get("bench", []).size())}), true))
	var go := []
	if Units.short_handed():
		body.append(C.words(t("bld.chamber.short"), true))
		go.append(C.tap(t("bld.chamber.found"), "act", {k = "found"}))
	var hurt := " " + t("bld.chamber.hurt") if C.Mode.NORMAL.crowd and C.Mode.is_normal() else ""
	return {d = t("bld.chamber.summon", {each = D.SUMMON.each, least = D.SUMMON.least}) + hurt + (" " + t("bld.chamber.legend") if Units.legend_free("emberlyn") else ""), body = body, go = go}


static func recruit() -> Dictionary:
	var c := chamber()
	return {parts = [C.box([C.title("✨ " + t("bld.chamber")), C.words(c.d, true)] + c.body + ([C.go(c.go)] if c.go else []))]}
