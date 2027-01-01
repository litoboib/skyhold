# The Explorers' Guild, told from the save (js/guildview.js, mapmist.js): who goes into the Mist, what they pack
# and the job they take.
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const Ui := preload("res://ui/real/ui.gd")
const Work := preload("res://ui/real/work.gd")
const D := preload("res://rules/town/data.gd")
const J := preload("res://rules/town/js.gd")
const St := preload("res://rules/town/state.gd")
const Tables := preload("res://rules/core/tables.gd")
const Clock := preload("res://rules/core/clock.gd")
const Clocks := preload("res://rules/town/clock.gd")
const Contracts := preload("res://rules/battle/contracts.gd")
const Defenses := preload("res://rules/town/defenses.gd")
const Pack := preload("res://rules/battle/pack.gd")
const Mist := preload("res://rules/battle/mist.gd")
const Moments := preload("res://rules/town/moments.gd")
const Money := preload("res://rules/town/money.gd")
const Trip := preload("res://rules/battle/trip.gd")
const TripOdds := preload("res://rules/battle/tripodds.gd")

const ODDS := {safe = "9fe0b4", risky = "ffcf7a", doomed = "ff9d86"}  # the colour of each warning

## What the player has chosen for the next trip; kept while the game is open.
static var region := "woods"
static var said := ""  # how far out, once the player has said it
static var fed := 0
static var kits := 0
static var lantern := false
static var frame := false
static var contract := ""
static var posting := false


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


## Another town, or another save.
static func reset() -> void:
	region = "woods"
	said = ""
	fed = 0
	kits = 0
	lantern = false
	frame = false
	contract = ""
	posting = false


static func packing() -> Dictionary:
	return {region = region, far = said if said else TripOdds.far_start(St.S).far, fed = fed if fed else int(D.TRIP.days), kits = kits, lantern = lantern, frame = frame, contract = contract}


## A button of the page that packs: "kits2", "far-half" and so on (js/mapmist.js).
static func pack(key: String) -> void:
	if key == "frame":
		frame = not frame
	elif key == "light":
		lantern = not lantern
	elif key == "postings":
		posting = not posting
	elif key.begins_with("far-"):
		said = key.substr(4)
	elif key.begins_with("contract-"):
		var kind := key.substr(9)
		if Contracts.board(St.S, region).any(func(o: Dictionary) -> bool: return o.kind == kind):
			contract = "" if contract == kind else kind
	elif key in ["woods", "frost"]:
		if region != key:
			contract = ""
		region = key
	elif key in ["fed-", "fed+"]:
		var now := fed if fed else int(D.TRIP.days)
		fed = clampi(now + (1 if key == "fed+" else -1), 1, int(D.TRIP.days))
	elif key.begins_with("kits"):
		kits = clampi(int(key.right(1)), 0, 3)


# ---------- the page ----------

static func guild() -> Dictionary:
	var out := [C.title(t("guild.title"), Work.back("wdb"))]
	var all := St.all_c()
	if not Ui.walks() and all:
		out.append_array(Work.moment("sq.name.guild", "sq.title.guild", Moments.thirty_lines(Work.walker(all).name), "wdt"))
	out.append(C.words(t("guild.about"), true))
	var team: Array = St.S.champs
	var left := [C.title(t("guild.who"))]
	left.append(C.cards(team.map(func(c: Dictionary) -> Dictionary: return Work.card(c, [ready(c)], "", {}, true))) if team else C.words(t("portal.empty"), true))
	left.append(C.go([C.tap(t("guild.party"), "wdp")], "btn"))
	out.append({k = "two", left = left, right = [offer()]})
	out.append_array(pantry())
	return {parts = out, foot = foot()}


static func ready(c: Dictionary) -> String:
	if Trip.in_mist(c.name):
		return t("trip.away")
	var rest := Trip.rest_left(c)
	return t("trip.resting", {left = rest}) if rest else t("guild.ready")


## The trip under way, with the way to its page.
static func under_way() -> Array:
	if not St.S.has("trip"):
		return []
	return [C.words(C.trip_left()), C.go([C.tap(t("trip.title"), "act", {k = "trip"})])]


static func offer() -> Dictionary:
	var tower := [C.words(t("map.mist.towerOn"))]
	if not St.S.get("watchtower"):
		var line := t("map.mist.tower", {crystals = D.COST.watchtower, wood = Mist.tower_cost().wood})
		tower = [C.go([C.tap(line, "act", {k = "watchtower"}, St.busy or not Mist.can_build_tower(St.S))]), C.words(t("map.mist.towerTip"))]
	var head := [C.words("<b>%s</b>" % t("map.mist.title", {n = Money.town_money()}))]
	var now := under_way()
	if now:
		return C.box(head + now + tower)
	var p := packing()
	var plan: Dictionary = Mist.expedition_plan(St.S.champs.size(), p)
	var load_: Dictionary = Pack.measure(St.S.champs, plan)
	var burden := "over" if load_.weight > load_.capacity else "heavy" if load_.heavy else "light"
	var days: float = D.TRIP.days
	var pick := func(key: String, line: String, on: bool) -> Dictionary: return C.tap(line, "act", {k = "pack-" + key}, false, on)
	var out := head + [C.words("<b>%s</b> · %s" % [t("far.label"), t("far.tip")])]
	out.append(C.chips(D.HOWFAR.keys().map(func(k: String) -> Dictionary: return C.tap(t("far." + k), "far", {k = k}, false, plan.far == k))))
	var why := "" if said else str(TripOdds.far_start(St.S).why)
	if why:
		out.append(C.words(t("far.why." + why)))
	if contract and plan.far == "near":
		out.append(warn(t("far.job")))
	out.append(C.words(C.tm("map.mist.rules", {days = days, hours = days, rest = D.TRIP.rest})))
	if Defenses.LIMIT - (Clock.world_now() - St.S.clearedAt) < days * Clocks.DAY:
		out.append(warn(t("map.mist.break", {left = "<b>%s</b>" % Defenses.left()})))
	out.append(
		{
			k = "fewer", t = "%s · %s" % [t("map.mist.fed"), J.num(plan.fed)],
			less = pick.call("fed-", "−", false).merged({off = true} if plan.fed <= 1 else {}), more = pick.call("fed+", "+", false).merged({off = true} if plan.fed >= days else {}),
		}
	)
	out.append(C.words(t("map.mist.food", {n = plan.food, have = J.down(St.S.res.get("food", 0.0))})))
	# (The first meal they would miss, and whether they last until they are pulled home.)
	var food := TripOdds.food_lasts(plan.fed)
	if food != "full":
		out.append(warn(t("map.mist.foodThin" if food == "thin" else "map.mist.foodLow", {day = plan.fed + 1, hours = ceilf(100 / D.TRIP.hunger)})))
	out.append(C.words(t("map.mist.kits")))
	out.append(C.chips([0, 1, 2, 3].map(func(i: int) -> Dictionary: return pick.call("kits%d" % i, str(i), plan.kits == i))))
	out.append(C.chips([pick.call("light", ("✓ " if plan.lantern else "") + t("map.mist.lantern", {cost = D.COST.lantern}), plan.lantern)]))
	out.append(C.words(t("map.mist.night")))
	out.append({k = "tick", t = t("packtown.frame"), on = frame, what = "act", with = {k = "pack-frame"}})
	out.append(C.words(t("map.mist.wood", {n = plan.timber, have = J.down(St.S.res.get("wood", 0.0))})))
	var frost: bool = plan.region == "frost"
	out.append(C.words(t("map.mist.jobs")))
	out.append(C.chips([pick.call("woods", t("map.mist.woods"), not frost), pick.call("frost", t("map.mist.frost"), frost)]))
	out.append(C.words(t("map.mist.frostTip" if frost else "map.mist.woodsTip")))
	out.append_array(jobs())
	out.append(
		{
			k = "meter", t = t("packtown.load", {weight = load_.weight, capacity = load_.capacity}), share = minf(1, load_.weight / maxf(1, load_.capacity)),
			note = t("packtown.burden." + burden), col = {over = "ff9d91", heavy = "ffcf84", light = "83d5c2"}[burden],
		}
	)
	out.append(C.words("<b>%s</b>" % t("packtown.tips")))
	out.append_array([C.words(t("packtown.weight")), C.words(t("packtown.craft"))])
	out.append(C.words("<br>".join(["kit", "lantern", "repair"].map(func(k: String) -> String: return t("packtown.tip." + k, {n = D.COST.torch})))))
	return C.box(out + tower)


static func warn(line: String) -> Dictionary:
	var p := C.words(line)
	p.bad = true
	return p


static func jobs() -> Array:
	var offers: Array = Contracts.board(St.S, region)
	var chosen := offers.filter(func(o: Dictionary) -> bool: return o.kind == contract)
	if chosen.is_empty():
		contract = ""
	var out := [C.go([C.tap("%s %s · %s" % ["▾" if posting else "▸", t("board.label"), chosen[0].title if chosen else t("board.optional")], "act", {k = "pack-postings"})], "btn")]
	if posting:
		out.append(C.words(t("board.hint")))
		for o: Dictionary in offers:
			var on: bool = contract == o.kind
			out.append(C.box([C.go([C.tap("%s%s · +%s ◆" % ["✓ " if on else "", o.title, J.num(o.reward)], "act", {k = "pack-contract-" + o.kind}, false, on)], "btn"), C.words(o.brief, true)], "plate"))
		out.append(C.words(t("board.progress", {jobs = St.S.get("contractsDone", 0.0), scouts = St.S.get("scoutsSaved", 0.0), relics = St.S.get("mistRelics", 0.0)})))
	return out


## The way out, always in sight at the foot of the page: how dangerous it looks for these champions this far out, and
## the button, or what is missing.
static func foot() -> Array:
	if St.S.has("trip"):
		return []
	var team: Array = St.S.champs
	var plan: Dictionary = Mist.expedition_plan(team.size(), packing())
	var missing: String = Trip.trip_why(team)
	if not missing:
		missing = Mist.shortage(St.S, plan)
	var out := []
	if team:
		var odds := TripOdds.trip_odds(team, plan.far, plan.fed)
		var parts := {far = t("far." + plan.far).to_lower(), day = plan.fed + 1}
		var why := C.tm("odds.%s.why" % odds.why, parts) if odds.why in ["risky", "doomed"] else t("odds.%s.why" % odds.why, parts)
		var head := C.tm("odds.doomed") if odds.k == "doomed" else t("odds." + odds.k)
		out.append({k = "words", t = "[color=#%s][b]%s[/b][/color] %s" % [ODDS[odds.k], C.said(head), C.said(why)], size = 13})
	out.append(C.go([C.tap(missing if missing else t("map.mist.enter", {n = D.TRIP.days}), "act", {k = "mist"}, team.is_empty() or St.busy or missing != "")]))
	return out


## Every ingredient the farms grow, found or not yet, and what is left of the others.
static func pantry() -> Array:
	var has: Dictionary = St.S.get("ing", {})
	var by: Dictionary = Tables.of("ingredients").ING_BY
	var out := [C.title(t("wild.pantry"))]
	for how: String in by:
		var list := []
		for id: String in D.INGREDIENTS:
			var x: Dictionary = D.INGREDIENTS[id]
			var n: float = has.get(id, 0.0)
			if x.by != how or (how != "farm" and not n):
				continue
			list.append(["%s %s" % [x.e if n else "❔", J.num(n)], (x.n if n else t("wild.undiscovered")) + (" · " + ", ".join(x.season) if x.get("season") and how == "farm" else "")])
		if list:
			out.append_array([C.words("<b>%s</b>" % by[how], true), C.facts(list)])
	out.append(C.words(t("wild.pantryAbout"), true))
	return out
