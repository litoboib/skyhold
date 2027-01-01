# What the pages of ui/real/ share: a champion's face, and the parts of look/parts.gd that they are told in.
# Wording comes from the rules' t(), whose lines may hold <b> and <br> as in js/text.js: said() makes them
# what Godot's labels read.
extends RefCounted

const D := preload("res://rules/town/data.gd")
const J := preload("res://rules/town/js.gd")
const Text := preload("res://rules/core/text.gd")
const Words := preload("res://ui/words.gd")
const Tables := preload("res://rules/core/tables.gd")
const CoreUnits := preload("res://rules/core/units.gd")
const Trip := preload("res://rules/battle/trip.gd")
const Mist := preload("res://rules/battle/mist.gd")
const Tax := preload("res://rules/town/tax.gd")
const Jail := preload("res://rules/town/jail.gd")
const Defenses := preload("res://rules/town/defenses.gd")
const Money := preload("res://rules/town/money.gd")
const Clock := preload("res://rules/core/clock.gd")
const St := preload("res://rules/town/state.gd")
const Hurt := preload("res://rules/battle/hurt.gd")
const Mode := preload("res://rules/battle/mode.gd")

static var _champs := Tables.of("champions")
static var RI: Dictionary = _champs.RI
static var ROLED: Dictionary = _champs.ROLED


static func t(key: String, with := {}) -> String:
	return Words.t(key, with) if Words.Own.TEXT.has(key) else Text.t(key, with)


## A line of wording that speaks of a fall: its ".normal" twin in a Normal town (js/mode.js, tm).
static func tm(key: String, with := {}) -> String:
	return t(key + ".normal" if Mode.is_normal() else key, with)


static func n(v: Variant) -> String:
	return J.num(v)


## Words of the rules as a label shows them (BBCode).
static func said(line: String) -> String:
	var out := line.replace("[", "[lb]").replace("<br>", "\n").replace("<b>", "[b]").replace("</b>", "[/b]")
	return _tag().sub(out, "", true).replace("&amp;", "&").strip_edges() if out.contains("<") else out


## The same without its bold parts.
static func bare(line: String) -> String:
	return _tag().sub(line.replace("<br>", " "), "", true) if line.contains("<") else line


static var _re: RegEx


static func _tag() -> RegEx:
	if not _re:
		_re = RegEx.create_from_string("<[^>]*>")
	return _re


# ---------- people ----------

## Whose face it is (ui/face.gd).
static func who(c: Dictionary) -> Dictionary:
	var out := {name = c.name, role = c.role, star = int(c.star), lv = int(c.get("lv", 1))}
	for k: String in ["cls", "hero", "col", "crest", "look", "el", "legend", "skin"]:
		if c.get(k) and not (k == "skin" and c.skin == "default"):
			out[k] = c[k]
	return out


## Their tall card (look/card.gd).
static func champ(c: Dictionary, more := {}) -> Dictionary:
	var signs := [RI.get(c.role, "")]
	if c.get("el"):
		signs.append(D.ELS[c.el].e)
	if CoreUnits.fearful(c):
		signs.append("😨")
	if c.get("grief"):
		signs.append("🖤")
	var out := {c = who(c), signs = signs}
	var why := mist_tag(c)
	if why:
		out.away = why
	var owes := tax_tag(c)
	if owes:
		out.owes = owes
	out.merge(more)
	return out


static func hero_tag(c: Dictionary) -> String:
	return str(c.get("crest", "☀️")) + " " if c.get("hero") else ""


## Who cannot go into the Mist now, and for how long.
static func mist_tag(c: Dictionary) -> String:
	if Hurt.is_hurt(c):
		return hurt_tag(c)
	if Trip.in_mist(c.name):
		return trip_left()
	var rest := Trip.rest_left(c)
	return t("trip.resting", {left = rest}) if rest else ""


static func trip_left() -> String:
	var trip: Dictionary = St.S.get("trip", {})
	var mist: Variant = trip.get("mist")
	if not mist is Dictionary:
		return t("trip.away")
	return t("trip.awayLeft", {left = Mist.span(maxf(0, mist.duration - trip.t) / mist.hour)})


static func days(c: Dictionary) -> String:
	return days_of(Jail.jail_left(c))


## "Hurt 2d 4h" for champion c, or "" (js/modeview.js). (The days and hours stay on one line.)
static func hurt_tag(c: Dictionary) -> String:
	return "🩹 " + t("hurt.tag", {left = Hurt.hurt_left(c).replace(" ", "\u00a0")}) if Hurt.is_hurt(c) else ""


## Who of the town is hurt, the first to be well first.
static func the_hurt() -> Array:
	var all := St.all_c().filter(Hurt.is_hurt)
	all.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.get("hurtUntil", 0.0) < b.get("hurtUntil", 0.0))
	return all


## A time as "5 days" or "7 hours".
static func days_of(ms: float) -> String:
	var hours := ceilf(ms / 3600000.0)
	return t("tax.days", {n = floorf(hours / 24)}) if hours >= 48 else t("tax.hours", {n = hours})


# ---------- their money (js/taxview.js) ----------

static func tax_tag(c: Dictionary) -> String:
	if Jail.jailed(c):
		return t("lodge.at.jail") + "\n" + days(c)
	if c.get("owes"):
		return t("debt.card", {n = c.owes})
	var m: Variant = Tax.tax_mark(c)
	return t("tax.card", {n = m.need}) + "\n" + days_of(m.left) if m else ""


## What they have saved and when it is due.
static func tax_words(c: Dictionary) -> String:
	if c.get("jail"):
		return t("jail.owes", {n = c.jail.debt, left = days(c)})
	if c.get("owes"):
		return t("debt.owes", {n = c.owes})
	if not c.get("tax"):
		return ""
	var due: float = Tax.TAX.due
	return t("tax.saved", {n = minf(due, Money.purse(c)), due = due, left = days_of(maxf(0, c.tax.at - Clock.world_now()))})


## What is in their purse, on a small card.
static func purse(c: Dictionary) -> String:
	if not c.get("tax"):
		return "◆ " + n(Money.purse(c))
	return t("tax.purse", {n = Money.purse(c), due = Tax.TAX.due, left = days_of(maxf(0, c.tax.at - Clock.world_now())).replace(" ", "\u00a0")})


static func pay_button(c: Dictionary, off := false) -> Dictionary:
	var owed: Variant = Jail.debt(c)
	if not owed:
		owed = Tax.tax_need(c)
	return tap(t("tax.help", {n = owed}), "taxpay", {k = c.name}, off or Money.town_money() < owed)


# ---------- the parts of a page ----------

static func title(line: String, button: Variant = null, size := 0) -> Dictionary:
	var p := {k = "title", t = bare(line)}
	if button:
		p.button = button
	if size:
		p.size = size
	return p


static func words(line: String, mute := false) -> Dictionary:
	return {k = "words", t = said(line), mute = true} if mute else {k = "words", t = said(line)}


## A button or a chip: its words, and what it asks for.
static func tap(line: String, what: String, with := {}, off := false, on := false) -> Dictionary:
	var b := {t = bare(line), what = what, with = with}
	if off:
		b.off = true
	if on:
		b.on = true
	return b


static func go(list: Array, kind := "go") -> Dictionary:
	for b: Dictionary in list:
		if not b.has("kind"):
			b.kind = kind
	return {k = "go", list = list}


static func chips(list: Array) -> Dictionary:
	return {k = "chips", list = list}


static func cards(list: Array, least := 0) -> Dictionary:
	return {k = "cards", list = list, least = least} if least else {k = "cards", list = list}


static func rows(list: Array) -> Dictionary:
	return {k = "rows", list = list}


static func box(parts: Array, look := "") -> Dictionary:
	return {k = "box", parts = parts, look = look} if look else {k = "box", parts = parts}


static func facts(list: Array) -> Dictionary:
	return {k = "facts", list = list}


static func row(a: String, b: Variant) -> Dictionary:
	return {a = bare(a), b = said(b if b is String else n(b))}


## What something costs, with how much of it the town has (js/mappanel.js, matsHtml).
static func mats(cost: Dictionary, head: String, more := []) -> Dictionary:
	var list := more.duplicate()
	for k: String in cost:
		if cost[k] <= 0:
			continue
		var has: float = J.down(Money.stock(k))
		list.append({ic = D.RESI[k], t = "%s %s/%s" % [D.RESN[k], n(has), n(cost[k])], share = minf(1, has / cost[k]), ok = has >= cost[k]})
	return {k = "mats", t = head, list = list}
