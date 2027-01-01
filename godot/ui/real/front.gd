# The start screen, the guide's words, the town's report and the tax question, told from the save (js/ui.js,
# taxview.js).
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const Ui := preload("res://ui/real/ui.gd")
const Prefs := preload("res://ui/real/prefs.gd")
const D := preload("res://rules/town/data.gd")
const J := preload("res://rules/town/js.gd")
const St := preload("res://rules/town/state.gd")
const Tables := preload("res://rules/core/tables.gd")
const Clock := preload("res://rules/core/clock.gd")
const Clocks := preload("res://rules/town/clock.gd")
const Town := preload("res://rules/town/town.gd")
const Units := preload("res://rules/town/units.gd")
const Defenses := preload("res://rules/town/defenses.gd")
const Jail := preload("res://rules/town/jail.gd")
const Tax := preload("res://rules/town/tax.gd")
const Money := preload("res://rules/town/money.gd")
const Portal := preload("res://rules/town/portal.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Weather := preload("res://rules/town/weather.gd")
const Roads := preload("res://ui/real/roads.gd")
const Wild := preload("res://rules/town/wildgate.gd")
const Mode := preload("res://rules/battle/mode.gd")
const Hurt := preload("res://rules/battle/hurt.gd")


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


static func affords(k: String) -> bool:
	return St.afford(Town.bcost(k, 0)) and not Town.bld_locked(k)


static func lobby() -> Dictionary:
	var wx: Dictionary = Weather.wx_now().w
	var r: Dictionary = St.S.res
	var out := {
		res = {wood = r.wood, stone = r.stone, crystals = Money.town_money(), people = St.S.pop}, weather = "%s %s" % [wx.e, wx.n],
		say = C.bare(tip()),
	}
	out["break"] = C.bare(t("lobby.breakIn", {left = Defenses.left()}) if St.S.get("started") and St.S.get("clearedAt") else t("lobby.begin"))
	if St.S.get("started"):
		out.journal = true
		if not Mode.is_normal():
			out.hard = t("mode.hardcore")
	if D.BLD.keys().any(affords) or St.S.get("report"):
		out.dot = true
	if Ui.lobby_note:
		out.note = Ui.lobby_note
	if not Prefs.SET.get("anim", true):
		out.anim = false
	return out


# A job somebody can have now, in the words of tip.poor.
static func opening() -> String:
	if St.S.lodge.chefs.has(null):
		return t("tip.work.chef")
	for p: Variant in St.S.plots:
		if p and D.JOB.has(p.k) and p.hp > 0 and p.get("w", []).size() < Town.slots(p):
			return t("tip.work.building", {building = D.BLD[p.k].n})
	return t("tip.work.guard" if St.S.def.guards.size() < Defenses.g_slots() else "tip.work.none")


## The fairy's tip while a fall has left the party empty (js/modeview.js), or "".
static func hurt_tip() -> String:
	var down := C.the_hurt()
	if down.is_empty() or not St.S.champs.is_empty():
		return ""
	var well := St.all_c().size() > down.size()
	return t("tip.hurt" if well else "tip.hurtAll", {name = down[0].name, left = Hurt.hurt_left(down[0])})


## The guide's tip for right now.
static func tip() -> String:
	var S := St.S
	if St.busy:
		return t("tip.fighting")
	var opens: String = S.get("opening", {}).get("step", "")
	if opens and opens != "bells" and opens != "wait":
		return t("tip.openingAfter" if opens in ["after", "more"] else "tip.opening")
	if not S.get("started"):
		return t("tip.welcome")
	if S.get("legendNew"):
		return t("tip.legend")
	var came: Variant = S.get("portal", {}).get("came")
	for c: Dictionary in S.get("bench", []):
		if came and c.name == came and not c.get("jail"):
			return t("tip.came", {name = c.name})
	if S.get("evNew"):
		return "💞 " + S.evNew
	if S.lodge.hp <= 0:
		return t("tip.wrecked")
	if Units.short_handed():
		var held := Jail.prisoners()
		return t("tip.jailedOne" if held.size() == 1 else "tip.jailed", {n = float(held.size()), name = held[0].name, left = C.days(held[0])}) if held else t("tip.shortHanded")
	if hurt_tip():
		return hurt_tip()
	if S.champs.is_empty():
		return t("tip.noParty")
	if S.champs.size() < D.PARTY_MAX:
		return t("tip.smallParty", {n = float(S.champs.size()), max = D.PARTY_MAX})
	if S.get("report") and S.report != t("hero.lost", {name = S.get("heroName", "")}):
		return t("tip.breakHeld" if S.report.contains(t("raid.held", {n = "|", mon = "|"}).split("|")[2]) else "tip.breakLost")
	if S.get("trip"):
		return t("trip.tip")
	if opens == "wait":
		return t("tip.openingWait", {n = S.opening.get("wins", 1.0)})
	if S.unlocked == 1 and Roads.on_foot():
		return t("field.road.townHint")
	if S.get("last") == "loss":
		return t("tip.lost" if S.unlocked > 1 else "tip.lostFirst")
	if S.unlocked == 1 and not S.get("gear"):
		return t("tip.firstFloor" if Ui.walks() else "tip.firstMap")
	if Defenses.LIMIT - (Clock.world_now() - S.clearedAt) < Clocks.DAY:
		return t("tip.hurry", {left = Defenses.left(), level = S.unlocked})
	if S.plots.any(func(p: Variant) -> bool: return p != null and p.hp <= 0):
		return t("tip.wrecked")
	if S.lodge.get("fedOK", true) == false:
		return t("tip.hungry")
	var wait: Dictionary = Portal.portal_waits()
	if not wait.crystals and wait.bed:
		return t("tip.portalBed")
	# (Somebody without a bed: they have no work to pay for one, or the inn is full.)
	var full := ""
	for c: Dictionary in St.all_c():
		if Lodge.sleeps(c) != "stable":
			continue
		var why: Variant = c.get("life", {}).get("stable", {}).get("why")
		if why == "poor" and not Wild.has_job(c.name):
			return t("tip.poor", {name = c.name, work = opening()})
		if why == "full" and not full:
			full = c.name
	if full and S.lodge.lv < 5:
		return t("tip.full", {name = full})
	if S.lodge.rooms.any(func(n: Variant) -> bool: return n != null) and not S.lodge.chefs.any(func(n: Variant) -> bool: return n != null):
		return t("tip.chef")
	for k: String in D.BLD:
		if affords(k):
			return t("tip.build", {building = D.BLD[k].n})
	if not S.plots.any(func(p: Variant) -> bool: return p != null):
		return t("tip.firstBuild")
	return t("tip.keepSealed", {level = S.unlocked, left = Defenses.left()})


# ---------- the tax question ----------

## Those the question is about: for ui/pages/notice.gd.
static func tax(list: Array) -> Dictionary:
	var wage: float = D.PAY.day
	var all := 0.0
	for c: Dictionary in list:
		all += Tax.tax_need(c)
	var people := list.map(
		func(c: Dictionary) -> Dictionary:
			var need: float = Tax.tax_need(c)
			var m: Variant = Tax.tax_mark(c)
			var hint := Town.job_txt(c) if Wild.has_job(c.name) else t("tax.noWork")
			if need > wage:
				hint += " · " + t("tax.tooMuch")
			return {c = C.who(c), t = C.hero_tag(c) + c.name, what = t("tax.short", {n = need, left = C.days_of(m.left if m else 0.0)}), note = hint, button = C.pay_button(c)}
	)
	var foot := [C.tap(t("tax.helpAll", {n = all}), "tax", {k = "all"}, Money.town_money() < all)] if list.size() > 1 else []
	var work := can_earn(list)
	foot.append(C.tap(t("tax.leave" if work else "tax.unpaid"), "tax", {k = "leave"}).merged({kind = "go"} if work else {}))
	return {title = t("tax.title"), side = t("tax.town", {n = Money.town_money()}), parts = [C.words(t("tax.about", {n = Tax.TAX.due, wage = wage})), {k = "people", list = people}], foot = foot}


## Work is only the answer while a day of it can still be enough for someone.
static func can_earn(list: Array) -> bool:
	return list.any(func(c: Dictionary) -> bool: return Tax.tax_need(c) <= D.PAY.day)
