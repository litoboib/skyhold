# The start of a new town on screen (js/openingview.js), the making of a hero (js/hero.js), the looks of a
# champion (js/atelier.js) and the screen of a town where nobody is left (js/unitsview.js, lostCheck).
extends RefCounted

const Hooks := preload("res://rules/core/hooks.gd")
const C := preload("res://ui/real/tell.gd")
const Ui := preload("res://ui/real/ui.gd")
const Packs := preload("res://ui/real/packs.gd")
const D := preload("res://rules/town/data.gd")
const J := preload("res://rules/town/js.gd")
const St := preload("res://rules/town/state.gd")
const Tables := preload("res://rules/core/tables.gd")
const Dice := preload("res://rules/core/dice.gd")
const Acts := preload("res://rules/town/acts.gd")
const Opening := preload("res://rules/town/opening.gd")
const Money := preload("res://rules/town/money.gd")
const Portal := preload("res://rules/town/portal.gd")
const Mode := preload("res://rules/battle/mode.gd")
const Clocks := preload("res://rules/core/clock.gd")

const BELLS := 3
const COATS := ["#a8743a", "#5d6b78", "#7a8c4a", "#a65a48", "#c2b490", "#6d5a8c", "#4f7f86"]

## Where the player is within a step: line, of the bells or the arrival; pick, which of the five; duo, who
## comes along; naming, whether the name is being changed; mode, the one looked at of the two.
static var step := ""
static var line := 0
static var pick := -1
static var duo: Array = []
static var naming := false
static var typed := ""
static var why := ""
static var mode := ""


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


static func begin(now: String) -> void:
	if step == now or (step == "arrive" and now == "street"):
		step = now
		return
	step = now
	if now == "bells":
		Hooks.emit("sound", "bells")
	line = 0
	pick = -1
	duo = []
	naming = false
	why = ""
	mode = ""


## The step as the page shows it: first of all, before anybody has lived here, the town's mode (js/modeview.js).
static func shown_step(now: String) -> String:
	return "mode" if now == "bells" and Mode.mode_open() and not St.S.get("mode") else now


## The days in bed and the hours of play they are, for a line of wording.
static func bed() -> Dictionary:
	return {days = Mode.NORMAL.hurt, hours = roundf(Mode.NORMAL.hurt * 24 / Clocks.SPEED)}


static func op(k: String, words: String, main := true, off := false) -> Dictionary:
	return C.tap(words, "op", {k = k}, off).merged({kind = "go" if main else "btn"})


static func kind(c: Dictionary) -> String:
	return t("open.kind." + (c.cls if c.get("cls") else c.role))


static func you() -> Dictionary:
	for c: Dictionary in St.all_c():
		if c.get("hero"):
			return c
	return {}


## One of the townspeople, and one of the guards, for their faces.
static func townsman(i: int) -> Dictionary:
	return {name = "Townsperson %d" % i, role = "damage", hero = true, col = COATS[i % COATS.size()], look = {frame = 1 + ((i + 1) % 2), cut = (i * 3) % 6, hair = 1 + ((i * 3) % 6), skin = i % 4}, star = 1, lv = 1}


static func guard() -> Dictionary:
	return {name = "Guard 0", role = "tank", col = "#5b7fb8", look = {frame = 1, cut = 0, hair = 0, skin = 0}, star = 1, lv = 1}


static func cast(list: Array, on: Callable) -> Array:
	var i := -1
	var out := []
	for c: Dictionary in list:
		i += 1
		out.append({c = C.who(c), kind = kind(c), on = on.call(c, i)})
	return out


## The step the opening has got to, for ui/pages/opening.gd.
static func opening(now: String) -> Dictionary:
	begin(now)
	var out := {look = "town", top = "", away = false, cast = [], name = "", words = "", more = "", acts = []}
	var c := you()
	if c and now not in ["choose", "bells", "mode"]:
		out.you = C.who(c)
	match now:
		"mode":
			var lines := {
				normal = [t("mode.normal.1", bed()), t("mode.normal.2")] + ([t("mode.normal.3")] if Mode.NORMAL.harden else []),
				hardcore = [t("mode.hardcore.1"), t("mode.hardcore.2"), t("mode.hardcore.3")],
			}
			out.merge({
				look = "mode", away = true, top = t("mode.title"), words = t("mode.same" if mode else "mode.pick"),
				modes = ["normal", "hardcore"].map(func(m: String) -> Dictionary:
					return {m = m, t = t("mode." + m), lead = t("mode.%s.0" % m), lines = lines[m].map(C.said), on = mode == m, hard = m == "hardcore"}),
				acts = [op("found", t("mode.go." + mode if mode else "open.next"), true, mode == "")],
			}, true)
		"bells":
			out.merge({look = "bells", away = true, words = t("open.bells.%d" % (line + 1)), acts = [op("line", t("open.next"))]}, true)
			if Opening.played_before():
				out.acts.append(op("skipLines", t("open.skipLines"), false))
		"choose":
			choice(out)
		"arrive", "street":
			arrival(out, c)
		"out":
			along(out, c)
		"more":
			out.merge({who = guard(), name = t("open.guard"), words = t("open.more", {n = St.S.opening.get("wins", 1.0)}), acts = [op("wait", t("open.around"))]}, true)
		"after":
			out.merge({who = guard(), name = t("open.guard"), words = last_word(c), acts = [op("guild", t("open.guild")), op("done", t("open.around"), false)]}, true)
	out.words = C.said(out.words)
	out.more = C.said(out.more)
	if out.look == "town":
		out.crowd = [2, 3, 0, 4, 5].map(func(i: int) -> Dictionary: return townsman(i).merged({name = ""}, true))
	return out


static func choice(out: Dictionary) -> void:
	var five: Array = St.S.opening.get("five", [])
	out.merge({look = "cast", away = true, top = t("open.five"), cast = cast(five, func(_c: Dictionary, i: int) -> bool: return i == pick)}, true)
	# (A mode tapped by mistake can still be changed: nobody lives here yet.)
	if St.S.get("mode"):
		out.remode = {t = t("mode." + St.S.mode), note = t("mode.change"), hard = St.S.mode == "hardcore"}
	if pick < 0:
		out.words = t("open.pick")
		out.more = t("open.stars")
		return
	var c: Dictionary = five[pick]
	if naming:
		out.input = {label = t("open.name"), text = typed, why = why}
		out.acts = [op("named", t("open.named")), op("looks", t("open.looks"), false)]
		return
	out.name = "%s · %s%s" % [c.name, kind(c), " " + D.ELS[c.el].e if c.get("el") else ""]
	out.words = t("open.does." + (c.cls if c.get("cls") else c.role))
	out.acts = [op("take", t("open.take", {name = c.name})), op("naming", t("open.change"), false)]


static func arrival(out: Dictionary, c: Dictionary) -> void:
	var gift: Variant = St.S.opening.get("gift")
	if St.S.opening.step == "street":
		line = 2
	if line == 1 and not gift:
		line = 2
	if line == 0:
		out.merge({who = townsman(0), name = t("open.crowd"), words = t("open.cheer", {name = c.name}), acts = [op("line", t("open.next"))]}, true)
	elif line == 1:
		out.merge({who = townsman(1), name = t("open.smith"), words = t("open.gift." + (c.cls if c.get("cls") else c.role)), gift = {pic = Packs.pic(gift), t = gift.n}, acts = [op("gift", t("open.take2"))]}, true)
	else:
		out.merge({who = guard(), name = t("open.guard"), words = t("open.street"), acts = [op("fight", t("open.toStreet"))]}, true)
		if Opening.played_before():
			out.acts.append(op("skipFight", t("open.skipFight"), false))


static func along(out: Dictionary, c: Dictionary) -> void:
	var four: Array = Opening.opening_friends()
	var n := int(Opening.opening_along())
	var left := n - duo.size()
	# (Whom the guard would take: the healer, or for a healer the archer.)
	var need := "Archer" if c.role == "healer" else "healer"
	var best := four.filter(func(x: Dictionary) -> bool: return (x.cls if x.get("cls") else x.role) == need)
	out.merge({look = "cast", away = true, cast = cast(four, func(x: Dictionary, _i: int) -> bool: return duo.has(x.name)), who = guard(), name = t("open.guard"), words = t("open.out", {name = c.name})}, true)
	if left > 0:
		out.more = Mode.tm("open.duo." + need, {name = best[0].name, n = float(left)}) if n > 1 and best else Mode.tm("open.duo.any" if n > 1 else "open.duo.one", {n = float(left)})
	else:
		var stay := four.filter(func(x: Dictionary) -> bool: return not duo.has(x.name))
		out.more = ["", t("open.duoDoneOne", {name = stay[0].name if stay else ""}), t("open.duoDone")][clampi(four.size() - n, 0, 2)]
	out.acts = [op("go", t("open.portal"), true, left > 0)]


## The guard's last word: who to take, if they still live; after a lost journey, to try again.
static func last_word(c: Dictionary) -> String:
	if St.S.get("last") == "loss":
		return t("open.after.lost")
	var healer: bool = c.role == "healer"
	var alive := Opening.opening_friends().any(func(x: Dictionary) -> bool: return x.get("cls", "") in ["Archer", "Mage"] if healer else x.role == "healer")
	return t("open.after." + ("none" if not alive else "healer" if healer else "other"))


# ---------- a hero for a town without one ----------

static var hero := {}


static func new_hero() -> void:
	hero = {name = Acts.hero_name(), role = "tank", cls = "", el = "", skills = [], pers = "Brave", crest = Dice.pick(D.HERO.crests), col = Dice.pick(D.HERO.colors)}


## One choice of the hero's: { k, v }.
static func hero_set(k: String, v: String) -> void:
	match k:
		"role":
			hero.merge({role = v, cls = "", el = "", skills = []}, true)
		"cls":
			hero.cls = v
			if v != "Mage":
				hero.el = ""
		"skill":
			var knows := int(D.SUPPORT_LEARN[D.HERO.star])
			var list: Array = hero.skills.filter(func(x: String) -> bool: return x != v)
			# (One too many: the first chosen makes way.)
			hero.skills = list if hero.skills.has(v) else (list + [v]).slice(-knows)
		_:
			hero[k] = v


static func creator() -> Dictionary:
	var roles: Dictionary = Tables.of("champions").ROLE
	var desc: Dictionary = Tables.of("skills").DESC
	var h := hero
	var opt := func(k: String, v: String, words: String, on: bool) -> Dictionary: return C.tap(words, "h", {k = k, v = v}, false, on)
	var parts := []
	var sec := func(head: String, list: Array, note := "") -> void:
		parts.append(C.title(head, null, 14))
		parts.append(C.chips(list))
		if note:
			parts.append(C.words(note, true))
	parts.append_array([C.title(t("hero.name"), null, 14), {k = "input", t = t("hero.name"), text = h.name, most = int(D.HERO.nameMax), what = "name", dice = "dice"}])
	sec.call(t("hero.role"), roles.keys().map(func(r: String) -> Dictionary: return opt.call("role", r, C.RI[r] + " " + roles[r], h.role == r)), t("hero.role." + h.role))
	if h.role == "damage":
		sec.call(t("hero.class"), Tables.of("champions").CLASSES.map(func(k: String) -> Dictionary: return opt.call("cls", k, k, h.cls == k)), desc[h.cls] if h.cls else t("hero.classNote"))
		if h.cls == "Mage":
			sec.call(t("hero.element"), D.ELS.keys().map(func(k: String) -> Dictionary: return opt.call("el", k, D.ELS[k].e + " " + D.ELS[k].n, h.el == k)), t("hero.elementNote"))
	elif D.SKILLS.has(h.role):
		var say := "<br>".join(h.skills.map(func(k: String) -> String: return "<b>%s:</b> %s" % [k, desc[k]]))
		sec.call(t("hero.skills"), D.SKILLS[h.role].map(func(k: String) -> Dictionary: return opt.call("skill", k, k, h.skills.has(k))), say if say else t("hero.skillNote", {n = D.SUPPORT_LEARN[D.HERO.star]}))
	sec.call(t("hero.pers"), D.PERS.keys().map(func(k: String) -> Dictionary: return opt.call("pers", k, k, h.pers == k)), D.PERS[h.pers] + " " + t("hero.persNote"))
	sec.call(t("hero.crest"), D.HERO.crests.map(func(k: String) -> Dictionary: return opt.call("crest", k, k, h.crest == k)))
	parts.append(C.title(t("hero.colour"), null, 14))
	parts.append({k = "colours", list = D.HERO.colors.map(func(k: String) -> Dictionary: return opt.call("col", k, t("hero.colour"), h.col == k).merged({col = k}))})
	parts.append(C.words(t("hero.starts", {star = D.HERO.star}), true))
	var sub: String = h.cls if h.role == "damage" else ", ".join(h.skills)
	if sub:
		sub = " · " + (D.ELS[h.el].e + " " if h.el else "") + sub
	var name: String = h.name.strip_edges()
	return {
		c = {col = h.col, crest = h.crest}, sign = C.RI[h.role], name = name if name else t("hero.yours"), sub = "%s %s%s · %s" % ["★".repeat(int(D.HERO.star)), roles[h.role], sub, h.pers],
		intro = t("hero.introJoin") + " " + Mode.tm("hero.falls"), parts = parts, why = Acts.hero_why(h),
	}


# ---------- nobody left ----------

static func empty() -> Dictionary:
	var held := J.down(Money.portal().held)
	var price: float = Portal.portal_price()
	return {
		sign = "🌀", title = t("lost.empty"), text = t("lost.empty.text"),
		parts = [{k = "mats", list = [{ic = "◆", t = t("bld.chamber.held", {n = held, price = price}), share = minf(1, held / price), ok = false}]}], note = t("lost.empty.town"),
	}


# ---------- how a champion looks (js/atelier.js) ----------

const RACKS := {Hair = ["cut", "hair"], Face = ["face", "skin"], Build = ["frame", "build"], Outfit = ["dye", "trim", "hideHead"]}
const MANY := {cut = 7, face = 4, build = 4, frame = 3, hair = 8, dye = 8, skin = 5, trim = 8, hideHead = 2}
const TONES := {
	hair = ["", "39201a", "77402d", "c85927", "f5bd68", "e7e6e2", "22203e", "c66080"], dye = ["", "17c8bf", "467bff", "ad63e3", "e93354", "50ab57", "ffc549", "fff1d7"],
	trim = ["", "ffce60", "d9e5fe", "ef815f", "6edcaf", "78baff", "cf9afe", "343048"], skin = ["", "cd9677", "965f49", "633b32", "ffcfac"],
}

## Whose looks are being changed ({} when nobody's), as chosen so far, and what to do with them.
static var tailor := {}


## creating: for someone who is only being made; what comes after sees to the save.
static func looks_open(c: Dictionary, creating := false, then := Callable()) -> void:
	tailor = {c = c, look = (c.look if c.get("look") else {}).duplicate(), tab = "Hair", near = true, creating = creating, then = then, why = ""}


static func looks() -> Dictionary:
	var c: Dictionary = tailor.c.duplicate()
	c.look = tailor.look
	if not c.has("star"):
		c.star = D.HERO.star
	return {
		c = C.who(c), name = c.name, near = tailor.near, tab = tailor.tab, tabs = RACKS.keys().map(func(k: String) -> Array: return [k, t("look.tab." + k)]),
		racks = RACKS[tailor.tab].map(rack), note = t("look.outfitNote") if tailor.tab == "Outfit" else "", why = tailor.why,
	}


static func rack(k: String) -> Dictionary:
	var now := int(tailor.look.get(k, 0))
	var list := []
	for n: int in MANY[k]:
		var one := {n = n, t = t("look.%s.%d" % [k, n])}
		if TONES.has(k):
			one.col = TONES[k][n] if TONES[k][n] else "8a7a60"
		if now == n:
			one.on = true
		list.append(one)
	return {k = k, t = t("look.part." + k), now = t("look.%s.%d" % [k, now]), list = list}


## A tap on that page. True when it is done with, and closes.
static func looks_tap(what: String, with: Dictionary) -> bool:
	match what:
		"tab":
			tailor.tab = with.k
			tailor.near = with.k in ["Hair", "Face"]
		"look":
			tailor.look[with.k] = float(with.n)
		"zoom":
			tailor.near = not tailor.near
		"reset":
			tailor.look = {}
		"shuffle":
			var parts: Array = RACKS[tailor.tab]
			var was := parts.map(func(k: String) -> int: return int(tailor.look.get(k, 0)))
			for k: String in parts:
				tailor.look[k] = float(randi() % MANY[k])
			if was == parts.map(func(k: String) -> int: return int(tailor.look[k])):
				tailor.look[parts[0]] = float((was[0] + 1) % MANY[parts[0]])
		"cancel", "away":
			tailor = {}
			return true
		"apply":
			var c: Dictionary = tailor.c
			var old: Variant = c.get("look")
			var plain: bool = tailor.look.values().all(func(n: float) -> bool: return n == 0)
			if plain:
				c.erase("look")
			else:
				c.look = tailor.look
			# (Not saved, it is not worn either: the old look stays, and the page with the new one to try again.)
			if not tailor.creating and J.has(St.all_c(), c) and not St.save():
				if old:
					c.look = old
				else:
					c.erase("look")
				tailor.why = t("look.saveFail")
				return false
			var then: Callable = tailor.then
			tailor = {}
			if then:
				then.call()
			return true
	return false
