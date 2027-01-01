extends RefCounted
## The start of a new town (js/opening.js): Stonebridge is under attack and calls five champions at once.
## The player chooses one, who arrives with 4 stars and is their main character; the other four have 1.
## Then a fight in the street, two companions chosen, and the goblin town. This file holds where the
## opening has got to (S.opening, saved at every step) and what each step does. Amounts:
## js/openingdata.js.
##
## The steps, in order: bells (three lines), choose, arrive (the square, the weapon), street, out (who
## comes along), fight (the goblin town), after (a last word). Then S.opening is gone. With
## OPENING.mistAfter two more come before the last word: more (win there again), and wait, while the
## town goes on as every other until those wins are in.

const D = preload("data.gd")
const J = preload("js.gd")
const Dice = preload("res://rules/core/dice.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const Device = preload("device.gd")
const Inv = preload("res://rules/core/inventory.gd")
const Moments = preload("moments.gd")
const Hurt = preload("res://rules/battle/hurt.gd")
const Mode = preload("res://rules/battle/mode.gd")
const Units = preload("units.gd")
const Words = preload("res://rules/core/text.gd")

# Kept on the device, not in the save: starting over does not make anyone a beginner again.
const MARK := "played"
## The colours of the roles (RCOL in js/raid.js).
const ROLE_COLOR := {
	"tank": "#5b7fb8",
	"healer": "#3fa86a",
	"damage": "#c4553c",
	"enhancer": "#d9a43a",
	"sabotager": "#8a5bb8",
}

static var _letters := RegEx.create_from_string("^\\p{L}[\\p{L}\\p{M}]*(?:[ -]\\p{L}[\\p{L}\\p{M}]*)*$")


static func played_before() -> bool:
	return Device.read(MARK) is PackedByteArray


static func mark_played() -> void:
	if not played_before():
		Device.write(MARK, "1".to_ascii_buffer())


# One of the five, before anyone is chosen.
static func _called(kind: Dictionary) -> Dictionary:
	var O: Dictionary = D.OPENING
	var c := {"name": Units.new_name(), "role": kind.role, "star": O.others}
	c.tier = float(Units.tier_roll())
	c.v = Units.vr()
	c.fl = 0.0
	c.lv = 1.0
	var cls: String = kind.get("cls", "")
	if cls:
		c.cls = cls
	if not O.plain.has(cls if cls else kind.role):
		c.look = {}
		for k in O.looks:
			c.look[k] = float(Dice.rnd(O.looks[k]))
	if cls and O.frames.has(cls):
		c.get_or_add("look", {}).frame = 1.0 + Dice.rnd(2)
	Units.add_cls(c)
	return c


## Where the opening has got to, or "" when there is none; a town not founded yet begins its own.
static func opening_step() -> String:
	var S := St.S
	if not S.has("opening") and not S.get("started", false):
		S.opening = {"step": "bells", "five": D.OPENING.five.map(_called)}
		St.save()
	if not S.has("opening"):
		return ""
	var o: Dictionary = S.opening
	if o.has("five"):
		if not S.get("started", false):
			return o.step
		S.erase("opening")
		return ""
	# The main character fell: the town goes on as any other does, with whoever is left.
	if _hero() == null:
		if St.battle == null:
			opening_end()
		return ""
	# (The app was closed in the goblin town: that battle never happened, as with any other.)
	if o.step == "fight" and St.battle == null:
		o.step = "out"
	# The main character is in bed (a Normal town, rules/battle/hurt.gd) before they led anyone out: the same.
	if o.step in ["street", "out"] and Hurt.is_hurt(_hero()):
		if St.battle == null:
			opening_end()
		return ""
	return "" if o.step == "wait" else o.step


static func _hero() -> Variant:
	for c in St.all_c():
		if c.get("hero", false):
			return c
	return null


static func _step() -> String:
	return St.S.get("opening", {}).get("step", "")


## Back to the first lines, while nobody is chosen.
static func opening_bells() -> void:
	if _step() != "choose" or St.S.get("started", false):
		return
	St.S.opening.step = "bells"
	St.save()


## From the first lines to the choice.
static func opening_choose() -> void:
	if _step() == "bells":
		St.S.opening.step = "choose"
		St.save()


## Why a hero cannot have name n, or "". (among: others not in the town yet.)
static func name_why(n: String, among: Array = []) -> String:
	if not n:
		return Words.t("hero.why.name")
	if J.length(n) > D.HERO.nameMax:
		return Words.t("hero.why.long", {"max": D.HERO.nameMax})
	# (Letters of any alphabet, with their accents.)
	if _letters.search(n) == null:
		return Words.t("hero.why.letters")
	if (
		(St.all_c() + among).any(func(c): return c.name == n)
		or St.S.get("fallen", []).any(func(f): return f.n == n)
		or D.LEG.values().any(func(l): return l.name == n)
	):
		return Words.t("hero.why.taken", {"name": n})
	return ""


## Number i of the five takes the name the player typed. Gives why not, or "".
static func opening_rename(i: float, typed: String) -> String:
	var five: Array = St.S.get("opening", {}).get("five", [])
	var n := typed.strip_edges()
	if i < 0 or i >= five.size() or five[i].name == n:
		return ""
	var why := name_why(n, J.without(five, [five[i]]))
	if why:
		return why
	five[i].name = n
	St.S.get_or_add("used", []).append(n)
	St.save()
	return ""


## The player takes number i of the five as their main character: they step out of the portal with 4
## stars, and the other four wait in the reserve. own: { look? } chosen for them.
static func opening_take(i: float, own: Dictionary = {}) -> Variant:
	var S := St.S
	var five: Array = S.get("opening", {}).get("five", [])
	if i < 0 or i >= five.size() or S.get("started", false):
		return null
	var c: Dictionary = five[i]
	if own.has("look"):
		c.look = own.look
	c.star = D.OPENING.star
	c.tier = D.OPENING.tier
	c.v = 1.0
	c.hero = true
	c.crest = Dice.pick(D.HERO.crests)
	c.col = ROLE_COLOR[c.role]
	# What comes with the stars is rolled for four of them, not for one.
	c.erase("heals")
	c.erase("dskills")
	c.erase("rs")
	for o in five:
		Units.add_cls(o)
		Inv.ensure_inv(o)
	S.champs = [c]
	S.bench = J.without(five, [c])
	S.walker = c.name
	S.heroName = c.name
	S.heroAsked = true
	S.started = true
	Mode.settle_mode()
	Moments.owe()
	S.clearedAt = Clock.world_now()
	# Their weapon is in the townspeople's hands until it is given (opening_gift).
	S.opening = {"step": "arrive"}
	if c.eq.get("main") != null:
		S.opening.gift = c.eq.main
	c.eq.main = null
	St.save()
	return c


## The townspeople hand over the weapon. Gives it, the first time; else null.
static func opening_gift() -> Variant:
	var c: Variant = _hero()
	if c == null or not St.S.has("opening") or not St.S.opening.has("gift"):
		return null
	var it: Dictionary = St.S.opening.gift
	St.S.opening.erase("gift")
	c.eq.main = it
	St.save()
	return it


## To the fight in the street, or (skip) past it.
static func opening_on(skip := false) -> void:
	if _step() != "arrive" and _step() != "street":
		return
	opening_gift()
	St.S.opening.step = "out" if skip else "street"
	St.save()


## The street is held (rules/battle/openingstreet.gd, which saves).
static func opening_held() -> void:
	if St.S.has("opening"):
		St.S.opening.step = "out"
	mark_played()


## Who can come along, and how many of them.
static func opening_friends() -> Array:
	return St.all_c().filter(func(c): return not c.get("hero", false) and not Hurt.is_hurt(c))


static func opening_along() -> float:
	return minf(minf(D.OPENING.along, D.PARTY_MAX - 1), opening_friends().size())


## The party sets out: the main character and those named go through the portal. True when they may; the
## battle side then starts the goblin town (level RAID.level).
static func opening_set_out(names: Array) -> bool:
	var c: Variant = _hero()
	if opening_step() != "out" or c == null or names.size() != opening_along():
		return false
	var all := St.all_c()
	St.S.champs = [c] + all.filter(func(o): return names.has(o.name))
	St.S.bench = J.without(all, St.S.champs)
	St.S.opening.step = "fight"
	St.save()
	return true


## A journey into the dungeon is over, won or not (rules/battle/raidresults.gd, which saves).
static func opening_home(won := false) -> void:
	if _step() == "fight":
		var o: Dictionary = St.S.opening
		o.step = "more" if D.OPENING.mistAfter else "after"
		if D.OPENING.mistAfter:
			o.wins = D.OPENING.mistAfter
	elif _step() == "wait" and won:
		var o: Dictionary = St.S.opening
		o.wins = o.get("wins", 1.0) - 1
		if o.wins < 1:
			o.step = "after"


## The guard has asked for more wins first: the town goes on, and he waits for them.
static func opening_wait() -> void:
	if _step() == "more":
		St.S.opening.step = "wait"
		St.save()


## The opening is over: the town goes on as every other.
static func opening_end() -> void:
	var S := St.S
	S.erase("opening")
	mark_played()
	# A party for whoever is left, should the main character have fallen before there was one.
	S.get_or_add("bench", [])
	if S.champs.is_empty():
		var up: Array = S.bench.filter(func(c): return not Hurt.is_hurt(c)).slice(0, D.PARTY_MAX)
		S.champs = up
		S.bench = J.without(S.bench, up)
	St.save()


## A town past its opening, at once: a hero of that name (a tank) and their first party. For tests.
static func found_plain(name: String) -> void:
	var S := St.S
	Dice.pick(D.SYL1)
	Dice.pick(D.SYL2)
	var c := {
		"name": name, "role": "tank", "star": D.HERO.star, "tier": D.HERO.tier, "v": 1.0, "fl": 0.0,
		"lv": 1.0, "hero": true}
	c.crest = Dice.pick(D.HERO.crests)
	c.col = Dice.pick(D.HERO.colors)
	c.pers = "Brave"
	Units.add_cls(c)
	S.get_or_add("used", []).append(name)
	S.walker = name
	S.heroName = name
	S.heroAsked = true
	S.erase("opening")
	Units.summon(c)
