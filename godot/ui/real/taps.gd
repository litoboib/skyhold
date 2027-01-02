# What each button of the screens does: the player's choice goes to the rules, what they say is kept for the
# page, and the page is shown again (the bind... functions of js/*view.js, js/map.js, js/buttons.js).
# g: the game (game.gd). A tap that pays, or cannot be undone, is never the second of a double tap (g.twice()).
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const Ui := preload("res://ui/real/ui.gd")
const Prefs := preload("res://ui/real/prefs.gd")
const PathView := preload("res://ui/real/pathview.gd")
const Front := preload("res://ui/real/front.gd")
const Packs := preload("res://ui/real/packs.gd")
const Work := preload("res://ui/real/work.gd")
const Guild := preload("res://ui/real/guild.gd")
const Map := preload("res://ui/real/map.gd")
const Journal := preload("res://ui/real/journal.gd")
const Start := preload("res://ui/real/start.gd")
const Roads := preload("res://ui/real/roads.gd")
const Trips := preload("res://ui/real/trips.gd")
const OpeningStreet := preload("res://rules/battle/openingstreet.gd")
const Raid := preload("res://rules/battle/raid.gd")
const Road := preload("res://rules/battle/road.gd")

const D := preload("res://rules/town/data.gd")
const St := preload("res://rules/town/state.gd")
const Inv := preload("res://rules/core/inventory.gd")
const Acts := preload("res://rules/town/acts.gd")
const Combat := preload("res://rules/battle/combat.gd")
const Defenses := preload("res://rules/town/defenses.gd")
const Hold := preload("res://rules/town/hold.gd")
const Homes := preload("res://rules/town/homes.gd")
const Jail := preload("res://rules/town/jail.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Moments := preload("res://rules/town/moments.gd")
const Opening := preload("res://rules/town/opening.gd")
const Mode := preload("res://rules/battle/mode.gd")
const Hurt := preload("res://rules/battle/hurt.gd")
const Potions := preload("res://rules/town/potions.gd")
const Tax := preload("res://rules/town/tax.gd")
const Town := preload("res://rules/town/town.gd")
const Units := preload("res://rules/town/units.gd")
const Wear := preload("res://rules/battle/wear.gd")
const Wild := preload("res://rules/town/wildgate.gd")

static var _paid := ""  # the building last paid for, and when
static var _paid_at := -9999


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


static func go(g: Node, what: String, with: Dictionary) -> void:
	if what == "trip" and not g.stage.shown_over[0]:
		Trips.tap()
		return g._show_over()
	if g.stage.shown_over[0] in ["notice", "find"] and Trips.over_page():
		return Trips.asked(g, what, with)
	if what == "phone_back":
		return back(g, with)
	match g.stage.shown_over[0]:
		"told": return shut_told(g)
		"settings": return settings(g, what, with)
		"paths":
			if PathView.tapped(what, with):
				return g._show_over()
			return g.draw()
		"journal": return journal(g, what, with)
		"road": return road(g, what, with)
		"creator": return creator(g, what, with)
		"looks":
			if Start.looks_tap(what, with):
				return g.draw()
			return g._show_over()
		"notice": return tax(g, what, with)
	match g.stage.shown[0]:
		"lobby": lobby(g, what, with)
		"opening": opening(g, what, with)
		"units": units(g, what, with)
		"champion": champion(g, what, with)
		"party": party(g, what, with)
		"store": store(g, what, with)
		"inventory": inventory(g, what, with)
		"sheet": sheet(g, what, with)
		"town": town(g, what, with)
		"street": g.streets.tapped(what, with)


## Android's own back button: what is open closes, a page goes back to the one before it, and the start
## screen puts the game away.
static func back(g: Node, with: Dictionary) -> void:
	match with.over:
		"ask", "notice": return  # (a question is answered with its own buttons)
		"told": return shut_told(g)
		"settings", "journal", "road": g.over = ""
		"paths": PathView.back()
		"creator": return creator(g, "later", {})
		"looks": Start.looks_tap("cancel", {})
		_:
			match with.page:
				"lobby":
					g.get_tree().root.propagate_notification(Node.NOTIFICATION_WM_CLOSE_REQUEST)
					return g.get_tree().quit()
				"champion": Ui.ugrid = true
				"sheet", "party", "store": Ui.tab = "town"
				"street" when g.streets.close(): return
				"town" when Ui.msel: Ui.msel = ""
				_: Ui.view = "lobby"
	g.draw()


static func shut_told(g: Node) -> void:
	g.told = {}
	g.draw()


## The way of the tabs on the left, and of the start screen's menu.
static func tab(g: Node, to: String) -> void:
	if to == "lobby":
		Ui.view = "lobby"
	else:
		Ui.view = "game"
		Ui.tab = to
		Ui.isel = null
		Ui.imsg = ""
		Ui.ugrid = true
		Ui.usw = false
		Ui.scf = ""
		Ui.smsg = ""
		if to == "units":
			seen_units()
	g.draw()


# (Those who came and the news of a bond have now been seen: js/unitspage.js.)
static func seen_units() -> void:
	St.S.erase("legendNew")
	St.S.erase("evNew")
	St.S.get("portal", {}).erase("came")


# ---------- the start screen, settings ----------

static func lobby(g: Node, what: String, with: Dictionary) -> void:
	if St.problem == "newer":
		return
	match what:
		"town": tab(g, "town")
		"go": tab(g, with.tab)
		"settings":
			g.over = "settings"
			g.draw()
		"journal":
			open_journal(g)
		"restart":
			if not St.busy:
				g.ask({title = t("ask.reset"), text = t("ask.resetWhy"), yes = t("ask.resetYes"), no = t("ask.resetNo")}, func() -> void: start_over(g))


## The town is given up, and a new one starts.
static func start_over(g: Node) -> void:
	var old: Dictionary = St.S
	St.set_s(St.fresh())
	if not St.save():
		St.set_s(old)
		return g.draw()
	Ui.reset()
	Guild.reset()
	g.draw()


## A new town, which remembers those before it (the rules' found_town()).
static func found(g: Node) -> void:
	if St.busy:
		return
	Units.found_town()
	Ui.reset()
	Guild.reset()
	g.draw()


static func settings(g: Node, what: String, with: Dictionary) -> void:
	if what == "set":
		Prefs.put(with.key, with.value)
		if with.key == "ts":
			g.stage.set_text_size(Prefs.text_size())
	elif what == "restart":
		# (Start over: asked first, as on the start page.)
		g.over = ""
		if St.busy:
			return g.draw()
		return g.ask({title = t("ask.reset"), text = t("ask.resetWhy"), yes = t("ask.resetYes"), no = t("ask.resetNo")}, func() -> void: start_over(g))
	elif what in ["close", "away", "trial_go", "trial_room", "trial_big", "trial_rise", "trial_heath"]:
		if what == "trial_go" and Prefs.trial_go:
			Prefs.trial_go[1].call()
		elif what == "trial_room" and Prefs.trial_room:
			Prefs.trial_room[1].call()
		elif what == "trial_big" and Prefs.trial_big:
			Prefs.trial_big[1].call()
		elif what == "trial_rise" and Prefs.trial_rise:
			Prefs.trial_rise[1].call()
		elif what == "trial_heath" and Prefs.trial_heath:
			Prefs.trial_heath[1].call()
		g.over = ""
		return g.draw()
	g._show_over()


# ---------- the road to the goblin town ----------

## The South Gate was asked for: the road's map opens.
static func open_road(g: Node) -> void:
	if Roads.on_foot() and not St.busy:
		g.over = "road"
		g.draw()


static func road(g: Node, what: String, with: Dictionary) -> void:
	if what == "set_out" and (g.twice() or not Road.road_ready()):
		return
	g.over = ""
	if what == "set_out" and Road.road_set_out(int(with.i)):
		return
	g.draw()


# ---------- the journal ----------

static func open_journal(g: Node, page := "Gazette") -> void:
	if not St.S.get("started") or St.busy:
		return
	Journal.tab = page
	g.journal_said = ""
	g.over = "journal"
	g._show_over()


static func journal(g: Node, what: String, with: Dictionary) -> void:
	g.journal_said = ""
	if what in ["close", "away"]:
		g.over = ""
		return g.draw()
	if what == "person":
		if with.k == "one":
			Journal.first = with.v
		else:
			Journal.second = with.v
	elif what == "j" and with.k == "tab":
		Journal.tab = with.value
	elif what == "j" and with.k == "harden":
		# (Asked before a Normal town becomes Hardcore, for good: js/modeview.js, askHarden.)
		return g.ask(
			{title = t("mode.ask"), text = t("mode.askWhy"), yes = t("mode.askYes"), no = t("mode.askNo")},
			func() -> void:
				if Mode.harden():
					g.journal_said = t("mode.news.hard")
				g.draw()
		)
	elif what == "j":
		if g.twice():
			return
		var of: PackedStringArray = str(with.value).split(" ") if with.k in ["buy", "sell"] else PackedStringArray([with.value])
		var said: String = Hold.town_action(with.k, St.champion(Journal.first), St.champion(Journal.second), of[0], int(of[1]) if of.size() > 1 else 0)
		g.journal_said = said if St.save() else t("journal.unsaved", {message = said})
	g._show_over()


# ---------- a new town, a new hero ----------

static func opening(g: Node, what: String, with: Dictionary) -> void:
	if what == "lobby":
		Ui.view = "lobby"
		return g.draw()
	var five: Array = St.S.get("opening", {}).get("five", [])
	match what:
		"who": opening_who(g, int(with.i))
		"mode": Start.mode = with.m
		"remode":
			Opening.opening_bells()
			Mode.unchoose_mode()
		"name":
			Start.typed = with.v
			var why: String = Opening.name_why(with.v.strip_edges(), five.filter(func(c: Dictionary) -> bool: return not is_same(c, five[Start.pick])))
			if why != Start.why:
				Start.why = why
				g.draw()
				refocus(g.stage.page)
			return
		"dice":
			Start.typed = Units.new_name()
			Start.why = ""
		"op":
			match with.k:
				"line":
					if Start.step == "bells":
						Start.line += 1
						if Start.line >= Start.BELLS:
							Opening.opening_choose()
					else:
						Start.line += 1
				"skipLines": Opening.opening_choose()
				"found":
					if g.twice() or not Mode.choose_mode(Start.mode):
						return
				"take": return take(g)
				"naming":
					Start.naming = true
					Start.typed = five[Start.pick].name
					Start.why = ""
				"named": Start.naming = not rename()
				"looks":
					if rename():
						Start.looks_open(five[Start.pick], true, func() -> void: St.save())
				"gift":
					Opening.opening_gift()
					g.sound.play("linked")
					Start.line = 2
				"fight":
					if g.twice():
						return
					Opening.opening_on()
					OpeningStreet.start_street()
				"skipFight": Opening.opening_on(true)
				"go":
					if g.twice() or not Opening.opening_set_out(Start.duo):
						return
					Raid.start_dungeon(1)
				"wait": Opening.opening_wait()
				"guild", "done":
					Opening.opening_end()
					if with.k == "guild":
						# (To the Guild Master, who has something to say; or to the guild's page.)
						if g.streets and Ui.walks():
							Ui.tab = "town"
							g.draw()
							return g.streets.see("wild")
						Ui.tab = "wild"
	g.draw()


static func rename() -> bool:
	Start.why = Opening.opening_rename(Start.pick, Start.typed)
	return Start.why == ""


static func take(g: Node) -> void:
	if g.twice() or Opening.opening_take(Start.pick) == null:
		return
	Ui.tab = "town"
	Ui.usel = 0
	g.sound.play("cheer")
	g.draw()


# The first tap on one of them shows who they are, the next one chooses.
static func opening_who(g: Node, i: int) -> void:
	if Start.step == "choose":
		if Start.naming and not rename():
			return
		Start.naming = false
		if Start.pick == i:
			return take(g)
		Start.pick = i
		return
	var c: Dictionary = Opening.opening_friends()[i]
	if Start.duo.has(c.name):
		Start.duo.erase(c.name)
	else:
		Start.duo = (Start.duo + [c.name]).slice(-int(Opening.opening_along()))


## The line being typed in goes on being typed in after the page was made anew.
static func refocus(page: Node) -> void:
	for l: LineEdit in page.find_children("*", "LineEdit", true, false):
		if not l.is_queued_for_deletion():
			l.grab_focus()
			l.caret_column = l.text.length()
			return


static func creator(g: Node, what: String, with: Dictionary) -> void:
	match what:
		"name":
			var why: String = Acts.hero_why(Start.hero)
			Start.hero.name = with.v
			if why != Acts.hero_why(Start.hero):
				g._show_over()
				refocus(g.stage.over)
			return
		"dice": Start.hero.name = Acts.hero_name()
		"h": Start.hero_set(with.k, with.v)
		"appearance": Start.looks_open(Start.hero, true)
		"later", "away":
			if what == "away":
				return
			g.skipped = St.S
			Acts.hero_later()
			g.hero = false
		"go":
			if g.twice() or Acts.make_hero(Start.hero) != "":
				return g._show_over()
			g.hero = false
	g.draw()


# ---------- champions, the party ----------

## The picked champion, or null.
static func picked() -> Variant:
	var all := Units.all_units()
	return all[Ui.usel].c if Ui.usel < all.size() else null


static func units(g: Node, what: String, with: Dictionary) -> void:
	match what:
		"go": return tab(g, with.tab)
		"hero":
			if St.S.get("started"):
				g.hero = true
				Start.new_hero()
		"swap_off": Ui.usw = false
		"legends": Ui.legends = not Ui.legends
		"card":
			var all := Units.all_units()
			var u: Dictionary = all[Ui.usel]
			var v: Dictionary = all[int(with.i)]
			if Ui.usw and not St.busy and v.loc != u.loc:
				var out: Dictionary = v.c if u.loc == "Reserve" else u.c
				var into: Dictionary = u.c if u.loc == "Reserve" else v.c
				Ui.swmsg = Acts.swap_party(out, into)
				Ui.ugrid = false
				Ui.usw = false
				var said := Ui.swmsg
				pick(u.c)
				g.draw()
				Ui.swmsg = said
			else:
				Ui.usel = int(with.i)
				Ui.ugrid = false
				Ui.usw = false
				Ui.isel = null
				Ui.imsg = ""
				Ui.promo_msg = ""
	g.draw()


## The page of champion c, wherever they stand in the list now.
static func pick(c: Dictionary) -> void:
	var all := Units.all_units()
	for i in all.size():
		if is_same(all[i].c, c):
			Ui.usel = i


static func champion(g: Node, what: String, with: Dictionary) -> void:
	var c: Variant = picked()
	if c == null:
		return g.draw()
	match what:
		"go": return tab(g, with.tab)
		"back":
			Ui.ugrid = true
			Ui.usw = false
		"looks": Start.looks_open(c)
		"paths":
			PathView.open(c)
			return g._show_over()
		"tab":
			Ui.utab = with.k
			Ui.imsg = ""
		"swap", "sw":
			Ui.swmsg = ""
			if Units.all_units()[Ui.usel].loc == "Reserve" and St.S.champs.size() < D.PARTY_MAX and not Ui.usw:
				Ui.swmsg = Acts.join_party(c)
				if not Ui.swmsg:
					pick(c)
				Ui.imsg = ""
			else:
				Ui.usw = not Ui.usw
		"promo": return promote(g, c)
		"el":
			if g.twice() or not Acts.retrain(c, with.k):
				return
		"skin": Acts.wear_skin(c, with.k)
		"gostore":
			Ui.tab = "store"
			Ui.sf = c.role
			Ui.scf = ""
			Ui.smsg = ""
		_:
			if not gear(g, c, what, with):
				return
	g.draw()


static func promote(g: Node, c: Dictionary) -> void:
	var info: Dictionary = Units.promo_info(c)
	g.ask(
		{title = C.tm("ask.promo", {name = c.name, star = c.star + 1}), text = C.tm("ask.promoWhy", {death = info.death, name = c.name, days = Mode.NORMAL.hurt}), yes = t("ask.promoYes"), no = t("ask.promoNo")},
		func() -> void:
			if St.busy or St.champion(c.name) == null:
				return
			var r: Variant = Units.try_promote(c)
			if r:
				Ui.promo_msg = r.msg
				if r.get("died"):
					Ui.usel = 0
			g.draw()
	)


static func party(g: Node, what: String, with: Dictionary) -> void:
	match what:
		"go": return tab(g, with.tab)
		"plan": Acts.set_plan(with.k, with.choice)
		"card", "swap":
			Ui.usel = int(with.i)
			Ui.tab = "units"
			Ui.ugrid = what == "swap"
			Ui.usw = what == "swap"
			Ui.isel = null
			Ui.imsg = ""
		"add":
			Ui.tab = "units"
			Ui.ugrid = true
			Ui.usw = false
	g.draw()


static func store(g: Node, what: String, with: Dictionary) -> void:
	match what:
		"go": return tab(g, with.tab)
		"kind":
			Ui.sf = with.k
			Ui.scf = ""
			Ui.smsg = ""
		"buy":
			# (The first tap asks, the second pays; a double tap confirms nothing.)
			if Ui.scf != with.k:
				Ui.scf = with.k
				Ui.smsg = ""
			elif g.twice() or not Acts.buy_skin(with.k):
				return
			else:
				Ui.scf = ""
				for k: Dictionary in D.SKINS:
					if k.id == with.k:
						Ui.smsg = t("store.bought", {name = k.n})
	g.draw()


# ---------- gear ----------

static func inventory(g: Node, what: String, with: Dictionary) -> void:
	var c: Variant = picked()
	match what:
		"close":
			Ui.view = "lobby"
			Ui.isel = null
			Ui.imsg = ""
		"who":
			Ui.usel = int(with.i)
			Ui.isel = null
			Ui.imsg = ""
		"tab":
			Ui.dbag = "stash" if with.k == "stash" else "bag"
			Ui.isel = null
			Ui.imsg = ""
		"cell": pick_piece("inv" if Ui.dbag == "bag" else "st", int(with.i) if Ui.dbag == "bag" else Packs.PAGE * Ui.stash_page + int(with.i))
		_:
			if c == null or not gear(g, c, {pot = "pk"}.get(what, what), with):
				return
	g.draw()


static func pick_piece(from: String, i: int) -> void:
	var c: Dictionary = picked()
	var list: Array = c.get("inv", []) if from == "inv" else Packs.stash()
	Ui.imsg = ""
	if i >= list.size() or list[i] == null or (Ui.isel != null and Ui.isel.src == from and Ui.isel.i == i):
		Ui.isel = null
	else:
		Ui.isel = {src = from, i = i}


## A button of the gear pages. False when nothing came of it.
static func gear(g: Node, c: Dictionary, what: String, with: Dictionary) -> bool:
	match what:
		"slot":
			if not c.get("eq", {}).get(with.k):
				return false
			Ui.imsg = Acts.gear("unequip", c, with.k)
			Ui.isel = null
		"bag": pick_piece("inv", int(with.i))
		"stash": pick_piece("st", Packs.PAGE * Ui.stash_page + int(with.i))
		"page":
			Ui.stash_page = clampi(Ui.stash_page + int(with.by), 0, Packs.pages() - 1)
			Ui.isel = null
			Ui.imsg = ""
		"many": Ui.potions = int(with.n)
		"big": Ui.isel = null
		"pk":
			Ui.potion = with.k
			Ui.potions = 1
			Ui.imsg = ""
		"eq", "st2":
			if g.twice() or Ui.isel == null:
				return false
			Ui.imsg = Acts.gear("equip" if what == "eq" else "stash", c, Ui.isel.i)
			Ui.isel = null
		"gv":
			if Ui.isel == null:
				return false
			var it: Dictionary = St.S.stash[Ui.isel.i]
			Ui.imsg = Acts.gear("give", c, Ui.isel.i)
			# (Gear in the bag is not worn yet: it stays picked, with Equip at hand, and that is said.)
			Ui.isel = null
			if not Inv.is_con(it):
				for i in c.inv.size():
					if is_same(c.inv[i], it):
						Ui.isel = {src = "inv", i = i}
						Ui.imsg = t("inv.inBag", {name = c.name})
		"pack":
			if g.twice():
				return false
			var why: String = Acts.no_change(c)
			Ui.imsg = why if why else Potions.pack_potion(c, int(with.n), with.kind)
			Ui.potions = 1
			St.save()
		"rt":
			var why: String = Acts.no_change(c)
			if why:
				Ui.imsg = why
			elif Ui.isel != null:
				if not Potions.return_potion(c, Ui.isel.i):
					Ui.isel = null
				Ui.imsg = ""
				St.save()
		"repairEquipped", "repairItem":
			var from: String = "inv" if what == "repairEquipped" or Ui.isel == null else Ui.isel.src
			var why: String = Acts.no_change(c) if from == "inv" else ""
			var items: Array = Packs.worn_items(c) if what == "repairEquipped" else [Packs.picked_item(c)]
			if why:
				Ui.imsg = why
			elif g.twice() or not Wear.town_repair(items):
				return false
			else:
				Ui.imsg = t("wear.done")
				St.save()
		"taxpay":
			if g.twice() or not pay(with.k):
				return false
		_: return false
	return true


# ---------- the tax ----------

static func pay(name: String) -> bool:
	var c: Variant = St.champion(name)
	if c == null:
		return false
	return Jail.debt_pay(c) if Jail.debt(c) else Tax.tax_help(c)


static func tax(g: Node, what: String, with: Dictionary) -> void:
	var list := Tax.tax_ask()
	if what == "taxpay":
		pay(with.k)
	elif what == "tax" and with.k == "all":
		for c: Dictionary in list:
			pay(c.name)
	elif what == "tax":
		var work := Front.can_earn(list)
		Tax.tax_told(list)
		if work:
			to_work(g, list)
	else:
		return
	g.since = Time.get_ticks_msec()
	g.draw()


## To a place with work to give, when someone has none.
static func to_work(g: Node, list: Array) -> void:
	var free := Wild.job_eligible()
	if not list.any(func(c: Dictionary) -> bool: return free.any(func(x: Dictionary) -> bool: return is_same(x, c))):
		return
	g.rooms.leave()
	Ui.view = "game"
	Ui.wsel = -1
	Ui.dsel = -1
	Ui.lsel = ""
	Ui.wmsg = ""
	Ui.dmsg = ""
	Ui.lmsg = ""
	Ui.jail = false
	Ui.wk = ""
	for i in St.S.plots.size():
		var p: Variant = St.S.plots[i]
		if p and D.JOB.has(p.k) and p.k != "tower" and p.hp > 0 and p.get("w", []).size() < Town.slots(p):
			Ui.wk = str(i)
			Ui.tab = "work"
			return
	Ui.tab = "def" if St.S.def.guards.size() < Defenses.g_slots() else "lodge" if St.S.lodge.chefs.has(null) else "town"


# ---------- the pages of the houses ----------

static func to_town() -> void:
	Ui.tab = "town"
	Ui.wsel = -1
	Ui.wmsg = ""
	Ui.lsel = ""
	Ui.lmsg = ""
	Ui.dsel = -1
	Ui.dmsg = ""
	Ui.jail = false
	Ui.sym = ""


static func sheet(g: Node, what: String, with: Dictionary) -> void:
	match what:
		"go": return tab(g, with.tab)
		"wkb", "lgb", "hmb", "dfb", "syb", "wdb": to_town()
		"act": return act(g, with.k)
		"taxpay":
			if g.twice() or not pay(with.k):
				return
		_:
			var done := false
			match Ui.tab:
				"work": done = work(g, what, with)
				"lodge": done = lodge(g, what, with)
				"homes": done = homes(g, what, with)
				"def": done = hall(g, what, with)
				"wild": done = guild(g, what, with)
				"synth": done = synth(g, what, with)
			if not done:
				return
	g.draw()


static func turn(now: int, k: String) -> int:
	return -1 if now == int(k) else int(k)


static func work(g: Node, what: String, with: Dictionary) -> bool:
	var i := int(Ui.wk)
	var p: Dictionary = St.S.plots[i]
	match what:
		"ws":
			Ui.wsel = turn(Ui.wsel, with.k)
			Ui.wmsg = ""
		"wh":
			if not Acts.hire(i, with.k, Ui.wsel):
				return false
			Ui.wmsg = t("work.started", {name = with.k, who = Work.an(D.JOB[p.k].t)})
			Ui.wsel = -1
		"wa":
			var name: String = p.w[Ui.wsel]
			Acts.relieve(i, name)
			Ui.wmsg = t("work.stopped", {name = name})
			Ui.wsel = -1
		"en":
			Ui.esel = turn(Ui.esel, with.k)
			Ui.erune = ""
			Ui.emsg = ""
		"er": Ui.erune = with.k
		"ea":
			if g.twice() or Ui.esel < 0 or not Ui.erune:
				return false
			var it: Dictionary = Packs.stash()[Ui.esel]
			var took: Variant = Town.enchant(p, it, Ui.erune)
			if took == null:
				return false
			Ui.emsg = t("ench.took", {el = D.ELS[Ui.erune].n.to_lower(), item = it.n}) if took else t("ench.fizzled", {item = it.n})
			St.save()
		"brew":
			Ui.brew = "" if Ui.brew == with.k else with.k
			Ui.brew_n = 1
		"many": Ui.brew_n = int(with.n)
		"brewGo":
			if g.twice() or not Potions.brew_start(p, Ui.brew, with.n):
				return false
			Ui.brew = ""
			Ui.brew_n = 1
			St.save()
		"brewStop":
			if g.twice():
				return false
			Potions.brew_stop(p)
			St.save()
		"brewPack":
			Ui.tab = "inv"
			Ui.dbag = "bag"
			Ui.isel = null
			Ui.imsg = ""
		_: return false
	return true


static func lodge(g: Node, what: String, with: Dictionary) -> bool:
	var inn: Dictionary = St.S.lodge
	match what:
		"cf":
			Ui.lsel = "" if Ui.lsel == with.k else with.k
			Ui.lmsg = ""
		"hc":
			if not Acts.hire_cook(int(Ui.lsel), with.k):
				return false
			Ui.lmsg = t("lodge.moved", {name = with.k})
			Ui.lsel = ""
		"la" when with.k == "fire":
			Ui.lmsg = t("lodge.relieved", {name = inn.chefs[int(Ui.lsel)]})
			Acts.relieve_cook(int(Ui.lsel))
			Ui.lsel = ""
		"la":
			if St.busy or g.twice() or not Lodge.lodge_raise():
				return false
			Ui.lmsg = t("lodge.upgraded", {n = inn.lv})
			St.save()
		"lgbowlok": Moments.bowl_told()
		_: return false
	return true


static func homes(g: Node, what: String, with: Dictionary) -> bool:
	if what == "hm":
		Ui.hsel = turn(Ui.hsel, with.k)
		Ui.hmsg = ""
		return true
	if what != "hw":
		return false
	var who: Array = Homes.home_seekers()[int(with.k)]
	var i := Ui.hsel
	var words := Work.home_question(who)
	g.ask(
		words,
		func() -> void:
			if St.busy or not Homes.give_home(i, who[0]):
				return
			Ui.hmsg = words.done
			Ui.hsel = -1
			St.save()
			g.draw()
	)
	return false


static func hall(g: Node, what: String, with: Dictionary) -> bool:
	var guards: Array = St.S.def.guards
	match what:
		"hall":
			Ui.jail = with.k == "jail"
			Ui.dsel = -1
			Ui.dmsg = ""
		"ds":
			Ui.dsel = turn(Ui.dsel, with.k)
			Ui.dmsg = ""
		"dh":
			if not Acts.hire_guard(with.k, Ui.dsel):
				return false
			Ui.dmsg = t("def.posted", {name = with.k})
			Ui.dsel = -1
		"da" when with.k == "mode":
			var name: String = guards[Ui.dsel].n
			Ui.dmsg = t("def.setOut" if Acts.patrol(Ui.dsel) else "def.standing", {name = name})
		"da" when with.k == "fire":
			Ui.dmsg = t("def.relieved", {name = guards[Ui.dsel].n})
			Acts.relieve_guard(Ui.dsel)
			Ui.dsel = -1
		"da":
			if g.twice() or not Acts.raise_wall():
				return false
			Ui.dmsg = t("def.raised", {n = St.S.def.wall})
		_: return false
	return true


static func guild(g: Node, what: String, with: Dictionary) -> bool:
	match what:
		"wdt": Moments.thirty_told()
		"wdp": Ui.tab = "party"
		"far": Guild.said = with.k
		_: return false
	return true


static func synth(g: Node, what: String, with: Dictionary) -> bool:
	if what == "syf":
		if Ui.syf.has(with.k):
			Ui.syf.erase(with.k)
		else:
			Ui.syf.append(with.k)
		Ui.sym = ""
		return true
	if what != "sygo" or Ui.syf.is_empty():
		return false
	var names := Ui.syf.duplicate()
	var many := names.size() > 3
	g.ask(
		{
			title = t("ask.dissolveMany", {n = float(names.size())}) if many else t("ask.dissolve", {names = ", ".join(names)}), text = t("synth.gone"),
			yes = t("ask.dissolveYes"), no = t("ask.dissolveNo"),
		},
		func() -> void:
			if St.busy:
				return
			Ui.sym = Units.synth(names)
			Ui.syf = []
			g.draw()
	)
	return false


# ---------- the map, and a place's panel ----------

static func town(g: Node, what: String, with: Dictionary) -> void:
	match what:
		"go": return tab(g, with.tab)
		"act": return act(g, with.k)
		"pin":
			Ui.msel = "" if Ui.msel == with.k else str(with.k)
			Ui.bk = ""
			Map.talk = {}
		"build": Ui.bk = "" if Ui.bk == with.k else with.k
		"mt": talk(with.k)
		"tale":
			Map.tale += 1
			if Map.tale >= Moments.doorstop_lines().size():
				Moments.doorstop_told()
				Map.tale = 0
		"find": Map.find = with.v
		"find_go":
			if g.streets == null or not Map.find:
				return
			act(g, "walk")
			g.streets.lead_to(Map.find)
			return
	g.draw()


static func talk(action: String) -> void:
	var c: Variant = St.champion(Ui.msel.substr(2))
	var you := Map.you_are()
	if c == null or you.is_empty() or is_same(c, you):
		return
	var said: Dictionary = Acts.talk_to(Map.talked, you, c, action, "wander")
	Map.talk = {with = c.name, msg = said.line + ("<br>" + said.note if said.get("note") else "")}
	St.save()


## A button of a place's panel, on the map or in the streets, by its name in js/buttons.js.
static func act(g: Node, k: String) -> void:
	var pays := k in ["build", "up", "repair", "watchtower"]
	# (Paid, and under the same finger is by then a new button, with the next level and its price.)
	if pays or k == "inside":
		if _paid == Ui.msel and (Time.get_ticks_msec() - _paid_at < 500 or g.twice()):
			return
	if pays:
		_paid = Ui.msel
		_paid_at = Time.get_ticks_msec()
	if k.begins_with("pack-"):
		Guild.pack(k.substr(5))
		return g.draw()
	match k:
		"close", "leave":
			Ui.msel = ""
			Ui.bk = ""
		"walk":
			Ui.town = "walk"
			Ui.msel = ""
			keep_view()
		"lvm": Ui.sel = maxf(1, Ui.sel - 1)
		"lvp": Ui.sel = minf(Combat.party_cap(), Ui.sel + 1)
		"build":
			if St.busy or not Town.build_or_raise(int(Ui.msel), Ui.bk):
				return
			Ui.bk = ""
		"up":
			if St.busy or not Town.build_or_raise(int(Ui.msel), St.S.plots[int(Ui.msel)].k):
				return
		"repair":
			if St.busy or not (Town.repair_lodge() if Ui.msel == "lodge" else Town.repair_plot(int(Ui.msel))):
				return
		"watchtower":
			if St.busy or not Town.build_watchtower():
				return
		"openwk":
			Ui.tab = "work"
			Ui.wk = Ui.msel
			Ui.wsel = -1
			Ui.esel = -1
			Ui.erune = ""
			Ui.wmsg = ""
			Ui.emsg = ""
		"openlg": page("lodge")
		"opendef", "openjail":
			page("def")
			Ui.jail = k == "openjail"
		"opensy": page("synth")
		"openwild": page("wild")
		"contracts":
			page("wild")
			Guild.posting = true
		"openhm":
			page("homes")
			Ui.hsel = -1
			Ui.hmsg = ""
		"summon5": pass  # (the opening shows by itself)
		"found":
			g.ask({title = t("ask.found"), text = t("ask.foundWhy"), yes = t("ask.foundYes"), no = t("ask.foundNo")}, func() -> void: found(g))
			return
		"road": return open_road(g)
		"enter":
			if g.twice() or St.busy or (Ui.sel == 1 and Roads.on_foot()):
				return
			Raid.fight(Ui.sel)
		"mist":
			if g.twice() or St.busy:
				return
			Raid.fight(1, Guild.packing())
			if St.busy:
				Guild.contract = ""
				Guild.posting = false
				Ui.tab = "town"  # (where the player comes back to)
				Ui.msel = ""
		"trip": Trips.open = "page"
		"inside":
			var into: String = Ui.msel
			Ui.msel = ""
			Ui.bk = ""
			g.rooms.enter(into)
	g.draw()


static func page(name: String) -> void:
	Ui.tab = name
	Ui.lsel = ""
	Ui.dsel = -1
	Ui.lmsg = ""
	Ui.dmsg = ""
	Ui.sym = ""
	Ui.syf = []


## The streets or the map: kept with the settings.
static func keep_view() -> void:
	Prefs.put("town", Ui.town)
