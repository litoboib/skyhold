extends RefCounted
## The Budget Inn, S.lodge (js/lodge.js): its beds and what a night costs, the stable for who has no
## bed, the cooks, everyone's mood, and its upgrades.

const D = preload("data.gd")
const J = preload("js.gd")
const Dice = preload("res://rules/core/dice.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const CoreUnits = preload("res://rules/core/units.gd")
const Guards = preload("res://rules/battle/defenses.gd")
const Hold = preload("hold.gd")
const Homes = preload("homes.gd")
const Jail = preload("jail.gd")
const Hurt = preload("res://rules/battle/hurt.gd")
const Mode = preload("res://rules/battle/mode.gd")
const Money = preload("money.gd")
const Tax = preload("tax.gd")
const Town = preload("town.gd")
const Trip = preload("res://rules/battle/trip.gd")
const Weather = preload("weather.gd")
const Wild = preload("wildgate.gd")
const Words = preload("res://rules/core/text.gd")

const INN := {
	"beds": 5.0,  # beds at each level (a wing)
	"night": 20.0,  # crystals a night costs a guest, meals included; the innkeeper keeps them
	"opens": 20.0,  # the hour of the evening the night begins
	"closes": 6.0,  # the hour after which whoever comes home waits for the next evening
	"trips": 3.0,  # trips brought home that each new level asks for
	# What the mood of a guest who is fed moves toward: this, more for each level of the inn, and
	# more while someone patrols the town.
	"mood": {"fed": 60.0, "level": 10.0, "patrol": 5.0},
}


## A champion's mood: { e: a sign, n: the word, m: what it does to their strength }.
static func mood(c: Dictionary) -> Dictionary:
	return CoreUnits.mood(c)


static func lodge_fix() -> void:
	var S := St.S
	if not S.has("lodge"):
		S.lodge = {"lv": 1.0, "rooms": [], "chefs": [], "hp": Town.lodge_max({"lv": 1.0})}
	var L: Dictionary = S.lodge
	var rooms := []
	for i in INN.beds * L.lv:
		var n: Variant = L.rooms[i] if i < L.rooms.size() else null
		rooms.append(n if n != null and St.champion(n) != null else null)
	L.rooms = rooms
	var chefs := []
	for i in L.lv:
		var n: Variant = L.chefs[i] if i < L.chefs.size() else null
		var stays: bool = (
			n != null and St.champion(n) != null and not Wild.is_out(n) and not rooms.has(n))
		chefs.append(n if stays else null)
	L.chefs = chefs


# ---------- the night ----------

## The night a moment belongs to, as a number: a new one begins each evening.
static func night_of(time: float) -> float:
	return Clock.day_id(time) - (1 if Clock.hour_of(time) < INN.opens else 0)


## Where champion c sleeps instead of at the inn or in its stable: "jail", "mist", "home", "sick" or
## "kitchen"; "" for everyone else, whom the evening asks. They are never asked to pay for a bed, and
## the inn's pantry does not feed them.
static func elsewhere(c: Dictionary) -> String:
	if Jail.jailed(c):
		return "jail"
	if Trip.in_mist(c.name):
		return "mist"
	if Homes.is_home(c):
		return "home"
	if Mode.NORMAL.bed and Hurt.is_hurt(c):
		return "sick"  # (the inn's sickroom)
	if St.S.has("lodge") and St.S.lodge.chefs.has(c.name):
		return "kitchen"
	return ""


## The crystals champion c should have put aside for their tax by now. Whoever would fall behind that
## by paying for a bed sleeps in the stable.
static func keep_for_tax(c: Dictionary, time: Variant = null) -> float:
	return Tax.tax_pace(c, time)


## What champion c can spend and still pay for tonight's bed and be on time with the tax.
static func spare(c: Dictionary, tax: Variant = null) -> Variant:
	if tax == null:
		tax = keep_for_tax(c)
	return Money.purse(c) - tax - (0 if elsewhere(c) else INN.night)


## Why champion c gets no bed tonight even if one is free ("wrecked", "poor", "tax"), or "".
static func bed_why(c: Dictionary, tax: Variant = null) -> String:
	if not St.S.has("lodge") or St.S.lodge.hp <= 0:
		return "wrecked"
	if Money.purse(c) < INN.night:
		return "poor"
	return "tax" if spare(c, tax) < 0 else ""


## The inn's evening, run every hour of the town's day. In the first hour of the night everyone at
## home pays for it, or sleeps in the stable; whoever comes home later that night is asked then. Each
## champion is asked once a night (life.night); whoever is back in the same night from the kitchen, the
## Mist or a home, with neither bed nor stable, is asked again, but never pays twice (life.paid). Guests keep their beds as long as they pay. A free
## bed goes to whoever has slept in the stable the most nights in a row; among equals to the party
## first, then the reserve in its order.
static func inn_night(time: float) -> void:
	var h := Clock.hour_of(time)
	if h < INN.opens and h >= INN.closes:
		return
	lodge_fix()
	var L: Dictionary = St.S.lodge
	var night := night_of(time)
	# Nobody pays for a bed while they sleep somewhere else: those beds are free again.
	for c in St.all_c():
		var where := elsewhere(c)
		if where:
			L.rooms = L.rooms.map(func(n): return null if n == c.name else n)
		# (Whoever is out in the Mist will have waited no less when they come home.)
		if where and where != "mist" and where != "sick":
			Hold.resident(c).erase("stable")
	var nights := func(c: Dictionary) -> float:
		return c.get("life", {}).get("stable", {}).get("nights", 0.0)
	var guest := func(c: Dictionary) -> float: return 1 if L.rooms.has(c.name) else 0
	var asked := St.all_c().filter(func(c): return (
		(not Wild.is_out(c.name) or Hurt.is_hurt(c)) and elsewhere(c) == ""
		and (Hold.resident(c).get("night") != night or not (guest.call(c) or Hold.resident(c).has("stable")))))
	J.sort_by(asked, func(a, b):
		var d: float = guest.call(b) - guest.call(a)
		return d if d else nights.call(b) - nights.call(a))
	for c in asked:
		var p := Hold.resident(c)
		var own: float = L.rooms.find(c.name)
		var bed: float = own if own >= 0 else L.rooms.find(null)
		var paid: bool = p.get("paid") == night
		var why := "" if paid and L.hp > 0 else bed_why(c, keep_for_tax(c, time))
		if not why and bed < 0:
			why = "full"
		p.night = night
		if not why and (paid or Money.pays(c, INN.night)):
			L.rooms[bed] = c.name
			p.paid = night
			p.erase("stable")
		else:
			if own >= 0:
				L.rooms[own] = null
			p.stable = {"nights": nights.call(c) + 1, "why": why}


## Where champion c sleeps: "bed" at the inn, its "kitchen", the "stable", in the "mist", in "jail",
## at "home", or "evening": back since the last evening, so not asked yet.
static func sleeps(c: Dictionary, time: Variant = null) -> String:
	if time == null:
		time = St.S.get("hapT", 0.0)
		if not time:
			time = Clock.world_now()
	var other := elsewhere(c)
	if other:
		return other
	if St.S.has("lodge") and St.S.lodge.rooms.has(c.name):
		return "bed"
	var life: Dictionary = c.get("life", {})
	return "stable" if life.has("stable") and life.get("night") == night_of(time) else "evening"


## Where champion c sleeps, and why it is the stable, in words.
static func home_txt(c: Dictionary) -> String:
	var where := sleeps(c)
	if where == "home":
		return Homes.home_text(c)
	var why: String = c.get("life", {}).get("stable", {}).get("why", "")
	return Words.t("lodge.at." + where, {
		"n": St.S.lodge.rooms.find(c.name) + 1 if St.S.has("lodge") else 1,
		"why": Words.t("lodge.why." + (why if why else "poor"), {"cost": INN.night}),
		"hour": INN.opens - 12,
	})


## The guests who eat at the inn: whoever has a bed there and does not sleep somewhere else.
static func inn_guests() -> Array:
	if not St.S.has("lodge"):
		return []
	var away := St.all_c().filter(elsewhere).map(func(c): return c.name)
	return St.S.lodge.rooms.filter(func(n): return n != null and not away.has(n))


# ---------- mood ----------

# What champion c's mood moves toward; null while it stays as it is.
static func _hap_target(c: Dictionary, time: float) -> Variant:
	var base: Variant = _hap_base(c, time)
	if base == null:
		return null
	return minf(100, base + D.WISH.hap * wishes(c).filter(func(w): return w.ok).size())


static func _hap_base(c: Dictionary, time: float) -> Variant:
	var L: Dictionary = St.S.lodge
	var where := sleeps(c, time)
	# The inn has no say yet over someone away in the Mist, or back since the last evening; and whoever
	# is in the sickroom stays as they are.
	if where == "mist" or where == "sick" or where == "evening":
		return null
	if where == "home":
		return Homes.home_mood(c)
	if L.hp <= 0:
		return 40
	if where == "kitchen":
		return 60
	if where != "bed":
		return 40  # (the stable)
	var guests := inn_guests()
	if guests.find(c.name) >= chef_cap() or L.get("fedOK", true) == false:
		return 35
	var patrol: bool = St.S.get("def", {}).get("guards", []).any(func(g): return g.get("pat"))
	return minf(100, (
		INN.mood.fed
		+ INN.mood.level * L.lv
		+ (INN.mood.patrol if patrol else 0)
		+ Weather.wx_now().w.get("hap", 0.0)
		+ (J.rounded((c.get("soc", 50.0) - 50) / 10.0) if guests.size() >= 3 else 0)))


## The town lives the hours that have gone by (at most the last three days). True when there were
## any. Screens call it often; it does its own counting.
static func hap_tick() -> bool:
	var S := St.S
	# The game was closed on the goblin road, and the party is still on it: these hours wait until they are
	# home, as in any battle.
	if S.get("road") and S.road.get("run") and not St.busy:
		return false
	var now := Clock.world_now()
	const H := Clock.HOUR
	if not S.get("hapT", 0.0):
		S.hapT = now
		return false
	var n := minf(72, J.down((now - S.hapT) / H))
	if n <= 0:
		return false
	# After more than three days the town lives only the last three. Its hours follow each other
	# exactly, so every hour of the day (work's pay, the inn's evening) comes once a day.
	var from: float = now - n * H if now - S.hapT > (n + 1) * H else S.hapT
	S.hapT = from + n * H
	for i in range(1, n + 1):
		var time := from + i * H
		Town.prod_hour(time)
		for c in St.all_c():
			var h: float = c.get("hap", 50.0)
			var to: Variant = _hap_target(c, time)
			if to != null:
				c.hap = h + (to - (15 if c.has("grief") else 0) - h) * 0.15
			var r0: float = c.get("rs", 50.0)
			c.rs = r0 + (50 - r0) * 0.03
		Hurt.heal_hour(time)
		Tax.tax_hour(time)
	St.save()
	return true


# ---------- its upgrades and its kitchen ----------

## Trips into the Mist brought home (S.tripsHome) that level n of the inn asks for.
static func lodge_trips(n: float) -> float:
	return INN.trips * (n - 1)


## Whether the inn can go up a level now: enough trips brought home, paid for, not damaged.
static func lodge_ready() -> bool:
	if not St.S.has("lodge"):
		return false
	var L: Dictionary = St.S.lodge
	if L.lv >= 5 or L.hp < Town.lodge_max(L):
		return false
	return St.S.get("tripsHome", 0.0) >= lodge_trips(L.lv + 1) and St.afford(lodge_cost(L.lv + 1))


## Takes the inn up a level; false when it is not ready. The caller saves.
static func lodge_raise() -> bool:
	if not lodge_ready() or not Money.spend(lodge_cost(St.S.lodge.lv + 1)):
		return false
	St.S.lodge.lv += 1
	St.S.lodge.hp += 100
	lodge_fix()  # (the new wing's beds)
	return true


static func lodge_cost(n: float) -> Dictionary:
	return {"wood": 200 * (n - 1), "stone": 140 * (n - 1), "crystals": D.COST.inn * (n - 1)}


## Beds nobody needs: every champion in town takes one, or will when they are home from the Mist, but
## not those who live somewhere else, nor who lies hurt (the owner, 1 January 2027: the portal's
## crystals are enough to bring a newcomer then).
static func free_beds() -> float:
	if not St.S.has("lodge"):
		return 0
	return INN.beds * St.S.lodge.lv - St.all_c().filter(
		func(c): return (
			not Homes.is_home(c) and not (Mode.NORMAL.crowd and Hurt.is_hurt(c))
			and elsewhere(c) in ["", "mist", "sick"])).size()


## How many guests the cooks can feed.
static func chef_cap() -> float:
	var a := 0.0
	for n in St.S.get("lodge", {}).get("chefs", []):
		if n != null:
			var c: Variant = St.champion(n)
			a += 5 + (J.down((Town.j_lv(c, "cook") - 1) / 2.0) if c != null else 0)
	return a


# The room a champion thinks of as theirs: their workplace, the Town Hall, or the inn. A plot's room
# is its number, written as in the save's list of furniture.
static func _home_room(c: Dictionary) -> String:
	for i in St.S.plots.size():
		var p: Variant = St.S.plots[i]
		if p != null and p.get("w", []).has(c.name):
			if D.ROOMS.has(p.k):
				return J.num(i)
			break
	return "guard" if Guards.is_guard(c.name) else "lodge"


## A champion's wishes [{ f: furniture, k: room, ok: whether it is placed there }]; picked once and
## kept.
static func wishes(c: Dictionary) -> Array:
	if not c.has("wish"):
		var pool: Array = D.WISH.likes.get(c.get("pers", ""), D.FURNITURE.keys()).filter(
			func(f): return D.FURNITURE.has(f))
		c.wish = Dice.shuffle(pool).slice(0, D.WISH.count)
	var k := _home_room(c)
	var here: Array = St.S.get("decor", {}).get(k, []).map(func(d): return d.f)
	return c.wish.map(func(f): return {"f": f, "k": k, "ok": here.has(f)})
