# What is said in the streets of Stonebridge: by a place, by its shopkeeper, by whoever the player talks with,
# and by people as they pass (js/townwalkpanel.js, talkbox.js, square3dkeepers.js, square3dtalk.js,
# interiortalk.js). streets.gd shows it. A talk is { c: whose face, name, stars, post, line, note, acts,
# later: what they go on to say, told: a rule to call when the last of it shows }.
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const D := preload("res://rules/town/data.gd")
const J := preload("res://rules/town/js.gd")
const St := preload("res://rules/town/state.gd")
const Tables := preload("res://rules/core/tables.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Clock := preload("res://rules/town/clock.gd")
const Defenses := preload("res://rules/town/defenses.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Moments := preload("res://rules/town/moments.gd")
const Places := preload("res://rules/town/townplaces.gd")
const Weather := preload("res://rules/town/weather.gd")

## The shopkeepers, by the building they stand in. look: how they are drawn where they have no face of their own.
const KEEPERS := {
	"explorers-guild": {k = "guild", look = {role = "enhancer", col = "#5c4a7a", look = {frame = 1, cut = 2, hair = 5, skin = 1}}},
	"blacksmith": {k = "smith", look = {role = "damage", col = "#6b4a34", look = {frame = 2, cut = 6, hair = 1, face = 4, skin = 2}}},
	"budget-inn": {k = "inn", look = {role = "damage", col = "#a65a48", look = {frame = 2, cut = 3, hair = 4, skin = 1}}},
}
const BAKER := {k = "baker", look = {role = "tank", col = "#d9c9a3", look = {frame = 1, cut = 1, hair = 5, skin = 0}}}
## The square's things to look at and trade at: their key by the model that stands for them, and their picture.
const PROPS := {
	"fountain": ["fountain", "⛲", "walk.fountain"], "notice-board": ["board", "📜", "prop.board"], "market-stall": ["fruit", "🍎", "prop.fruit"],
	"market-stall-herbs": ["herbs", "🌿", "prop.herbs"], "market-stall-cloth": ["cloth", "🧵", "prop.cloth"],
}

static var seen := {}  # what these walks have seen of whoever was talked with (Acts.talk_to)


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


static func go(line: String, what: String, k := "") -> Dictionary:
	return C.tap(line, what, {k = k}).merged({kind = "go"})


## Whose face a keeper has.
static func face(keeper: Dictionary) -> Dictionary:
	return {name = "", star = 1, lv = 1, hero = true}.merged(keeper.look)


## What a keeper is called: { name, post }.
static func called(keeper: Dictionary) -> Dictionary:
	return {name = t("sq.name." + keeper.k), post = t("sq.title." + keeper.k)}


## The shopkeeper who speaks for a place, if its building is whole; {} for none.
static func keeper_of(p: Dictionary) -> Dictionary:
	if p.has("prop") or not p.get("model") or (p.q.get("p") and p.q.p.hp <= 0):
		return {}
	return KEEPERS.get(p.model, {})


## A shopkeeper's words in a place: what they answer ("keeper"), or call out as you pass ("call").
static func keeper_words(keeper: Dictionary, what: String, q: Dictionary) -> String:
	if q.get("wait"):
		return t("sbm.wait." + q.key, {name = D.BLD[q.wait].n})
	var key := "sq.%s.%s" % [what, keeper.k]
	if keeper.k == "smith":
		if q.get("p") and q.p.k == "forge":
			key += ".forge"
		elif what == "keeper" and q.get("p") and q.p.get("w"):
			key += ".busy"
	var works: Dictionary = Tables.of("works").WORKS
	return t(key, works.gear.merged({now = J.rounded(100 * works.forge * St.S.get("b", {}).get("forge", 0.0))}))


# ---------- a place, once you stand before it ----------

static func wrecked(p: Dictionary) -> bool:
	if p.has("prop"):
		return false
	return p.q.p.hp <= 0 if p.q.get("p") else p.key == "lodge" and St.S.lodge.hp <= 0


## What place p says to champion `you`: { parts } for the panel, or { talk }.
static func place(p: Dictionary, you: Dictionary) -> Dictionary:
	if p.has("prop"):
		var say := "prop.%s." % p.prop
		var phase: String = Weather.wx_now().phase
		var words := t(say + (phase if phase != "day" and Places.STALLS.has(p.prop) else "say"))
		var acts := [go(t("board.open"), "contracts")] if p.prop == "board" else []
		var trades: bool = Places.STALLS.has(p.prop)
		acts.append(go(t("prop.trade" if trades else "journal.title"), "journal", "Market" if trades else "Gazette"))
		return panel("<b>%s %s</b><br>%s" % [p.sign, p.name, words], acts)
	var q: Dictionary = p.q
	var b: Variant = q.get("p")
	if q.get("empty"):
		return panel(t("walk.empty"), [go(t("walk.buildHere"), "to", p.key)])
	if p.key == "portal":
		return panel(t("walk.portal", {level = St.S.unlocked, left = Defenses.left()}), [go(t("walk.chooseLevel"), "to", "portal")])
	if wrecked(p):
		return panel(t("walk.wrecked", {name = (D.BLD[b.k].e + " " if b else "") + p.name}), [go(t("walk.repair"), "to", p.key)])
	var keeper := keeper_of(p)
	if q.get("wait"):
		var says := t("sbm.wait." + p.key, {name = D.BLD[q.wait].n})
		var acts := [go(t("walk.details"), "to", p.key)]
		return speaks(keeper, says, p.name, acts) if keeper else panel("<b>%s</b><br>%s" % [p.name, says], acts)
	var acts := []
	if q.get("room") != null and (not b or D.ROOMS.has(b.k)):
		acts.append(go(t("walk.enter"), "in", p.key))
	if b and D.JOB.has(b.k):
		acts.append(go(t("walk.workers"), "wk", p.key))
	match p.key:
		"lodge": acts.append(go(t("walk.lodge"), "lg"))
		"guard": acts.append(go(t("walk.defenses"), "df"))
		"wild": acts.append(go(t("guild.plan"), "ex"))
	acts.append(go(t("walk.details"), "to", p.key))
	var name := "%s %s · %s" % [D.BLD[b.k].e, p.name, t("walk.lv", {l = b.l})] if b else p.name as String
	var what: String = D.BLD[b.k].d + "." if b else ""
	if not keeper:
		return panel("<b>%s</b><br>%s" % [name, what], acts)
	# (A small moment of the story comes first.)
	var story := Moments.thirty_lines(you.name) if p.key == "wild" else Moments.bowl_lines(you.name) if p.key == "lodge" else []
	if story:
		var out := speaks(keeper, story[0], "", acts)
		out.talk.later = story.slice(1)
		out.talk.told = Moments.thirty_told if p.key == "wild" else Moments.bowl_told
		return out
	return speaks(keeper, keeper_words(keeper, "keeper", q), name + (" · " + what if what else ""), acts)


static func panel(line: String, acts: Array) -> Dictionary:
	return {parts = [C.words(line), {k = "go", list = acts}]}


static func speaks(keeper: Dictionary, line: String, note: String, acts: Array) -> Dictionary:
	return {talk = called(keeper).merged({c = face(keeper), line = C.said(line), note = C.bare(note), acts = acts})}


static func baker() -> Dictionary:
	var lines: Array = Moments.doorstop_lines()
	var out := speaks(BAKER, lines[0], "", [])
	out.talk.later = lines.slice(1)
	out.talk.told = Moments.doorstop_told
	return out


# ---------- a champion ----------

## As you walk up to them. m: who, as strollers.gd has them.
static func hello(m: Dictionary, you: Dictionary) -> Dictionary:
	var c: Dictionary = m.c
	var bond := Rel.rel_v(you.name, c.name)
	var how := "cold" if Rel.clash(you, c) or bond <= -30 else "friend" if bond >= 30 else Weather.wx_now().phase as String
	var rel := Rel.rel_lab(bond)
	var mood: Dictionary = Lodge.mood(c)
	var why := t("duty." + m.duty) + ". " if m.get("duty") else t("walk.why." + m.r)
	var note := "%s %s · %s %s" % [mood.e, mood.n, why, t("walk.with", {rel = "%s %s" % [rel.e, rel.n], name = you.name})]
	return man(c, t("walk.hello." + how, {name = you.name}), note, [C.tap(t("walk.chat"), "chat"), C.tap(t("walk.as", {name = c.name}), "as", {k = c.name})])


static func man(c: Dictionary, line: String, note: String, acts: Array) -> Dictionary:
	return {c = C.who(c), name = c.name, stars = int(c.star), line = C.said(line), note = C.bare(note), acts = acts}


## After something was said: said is what Acts.talk_to gave for `action`.
static func answer(c: Dictionary, action: String, said: Dictionary) -> Dictionary:
	var acts := [C.tap(t("walk.ask"), "plans"), C.tap(t("walk.check"), "feel")]
	acts.append(C.tap(t("walk.fed"), "fed", {}, true) if c.get("mealDay", 0) >= Clock.date_of(Clock.world_now()) else C.tap(t("walk.meal"), "meal"))
	if c.get("memories"):
		acts.append(C.tap(t("soc.memories"), "recall"))
	var asked: bool = action == "askquest" and not c.get("life", {}).has("quest")
	acts.append(C.tap(t("walk.promise"), "promise") if asked else C.tap(t("walk.quest"), "askquest"))
	acts.append(C.tap(t("walk.rumor"), "rumor"))
	acts.append(C.tap(t("walk.bye"), "bye"))
	return man(c, said.line, said.get("note", ""), acts)


## The post someone in town really has: their job at a building, or their guard duty.
static func post(m: Dictionary) -> String:
	if m.r in ["post", "patrol"]:
		return t("sq.title." + m.r)
	if m.r == "work":
		for p: Variant in St.S.plots:
			if p and p.hp > 0 and p.get("w", []).has(m.c.name):
				return D.JOB[p.k].t
	return ""


## Someone's words to you as you come up to them.
static func calls(c: Dictionary, you: Dictionary) -> String:
	var bond := Rel.rel_v(you.name, c.name)
	if Rel.clash(you, c) or bond <= -30:
		return D.ROOMTALK.clash[1]
	return t("sq.call.friend" if bond >= 30 else "sq.call.hello", {name = you.name})


## A short line for someone close by: what they are doing, or the weather.
static func passing(m: Dictionary) -> String:
	var w: Dictionary = Weather.wx_now()
	var out := [t("sq.say." + (m.duty if m.get("duty") else "strolling"))]
	if m.c.get("grief"):
		out.append(t("sq.say.grief", {name = m.c.grief.n}))
	if not w.k in ["clear", "cloudy"]:
		out.append(t("sq.say." + w.k))
	elif w.phase == "night":
		out.append(t("sq.say.night"))
	if m.r == "wander":
		out.append(D.ROOMTALK.warm[3])
	return C.bare(out.pick_random())


# ---------- the list of places ----------

## One choice for each service, the nearest where there are several. near: nearest first.
static func places(list: Array, at: Vector2, near: bool) -> Array:
	var best := {}
	for p: Dictionary in list:
		var key := "empty" if not p.has("prop") and p.q.get("empty") else p.key as String
		var far: float = p.door.distance_to(at)
		if best.has(key) and best[key].far <= far:
			continue
		var broken := wrecked(p)
		var name: String = p.name
		if p.has("prop"):
			name = p.sign + " " + name
		elif p.q.get("p"):
			name = "%s %s · %s" % [D.BLD[p.q.p.k].e, name, t("walk.lv", {l = p.q.p.l})]
		var order := 0 if broken else 1 if key == "portal" else 2 if key == "prop-board" else 5 if key == "empty" else 4 if not p.has("prop") and p.q.get("p") else 3
		best[key] = {far = far, order = order, at = best.size(), tap = C.tap(t("sq.wrecked", {name = name}) if broken else name, "visit", {k = p.key})}
	var out := best.values()
	var first := func(a: Dictionary, b: Dictionary) -> bool:
		if not near and a.order != b.order:
			return a.order < b.order
		return a.far < b.far
	out.sort_custom(first)
	return out.map(func(x: Dictionary) -> Dictionary: return x.tap)
