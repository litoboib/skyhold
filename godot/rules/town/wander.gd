extends RefCounted
## Free time in town (js/wander.js): each hour, champions with nothing to do may turn up small finds
## or run into each other (WANDER in js/life.js).

const D = preload("data.gd")
const J = preload("js.gd")
const Dice = preload("res://rules/core/dice.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const Inv = preload("res://rules/core/inventory.gd")
const Rel = preload("res://rules/core/relationships.gd")
const Wild = preload("wildgate.gd")
const Words = preload("res://rules/core/text.gd")


## Champions with free time: whoever has no job, and the party only when it isn't fighting or out in
## the Mist.
static func free_champs() -> Array:
	var party : Array = [] if St.busy else St.S.champs.filter(
		func(c): return not Wild.has_job(c.name) and not Wild.is_out(c.name))
	return Wild.free_reserve() + party


# Free-time spots open right now (LEISURE).
static func _open_spots() -> Array:
	return D.LEISURE.spots.keys().filter(func(k):
		var L: Dictionary = D.LEISURE.spots[k]
		if not L.get("live", false):
			return false
		if k == "lodge":
			return St.S.has("lodge") and St.S.lodge.get("hp", 0.0) > 0
		return not L.has("bld") or St.S.plots.any(
			func(p): return p != null and p.k == L.bld and p.get("hp", 0.0) > 0))


# Whether c is at the inn for a meal, a rest or the night.
static func _turned_in(c: Dictionary, open: Array) -> bool:
	return open.has("lodge") and (
		c.get("life", {}).get("activity", "") in ["Resting", "Sleeping", "Eating"])


# Where champion c is spending free time, choosing a new spot when the old one is up or closed.
static func _leisure_of(c: Dictionary) -> String:
	var open := _open_spots()
	if _turned_in(c, open):
		c.idle = {"k": "lodge", "h": 1.0}
		return "lodge"
	if not c.has("idle") or not open.has(c.idle.k):
		var likes: Dictionary = D.LEISURE.likes.get(c.get("pers", ""), {})
		var ws := open.map(func(k): return D.LEISURE.spots[k].w * likes.get(k, 1))
		var r: float = Dice.rand() * J.sum(ws)
		var spot: String = open[0] if open.size() else "wander"
		for i in open.size():
			r -= ws[i]
			if r < 0:
				spot = open[i]
				break
		var stay: Array = D.LEISURE.stay
		c.idle = {"k": spot, "h": stay[0] + Dice.rand() * (stay[1] - stay[0])}
	return c.idle.k


static func leisure_txt(c: Dictionary) -> String:
	var L: Dictionary = D.LEISURE.spots[_leisure_of(c)]
	return L.e + " " + L.n


static func wanderers() -> Array:
	return at_spot("wander")


## Who is out strolling as things stand, for the town to show at any moment: no dice are thrown, so
## looking changes nothing.
static func strollers() -> Array:
	var open := _open_spots()
	return free_champs().filter(func(c): return (
		not _turned_in(c, open)
		and (not c.has("idle") or not open.has(c.idle.k) or c.idle.k == "wander")))


static func at_spot(k: String) -> Array:
	return free_champs().filter(func(c): return _leisure_of(c) == k)


static func _cheer(c: Dictionary, n: float) -> void:
	c.hap = minf(100, c.get("hap", 50.0) + n)


static func _log(c: Dictionary, e: String, s: String, found: float) -> void:
	var wlog: Array = St.S.wlog
	wlog.append({"n": c.name, "e": e, "s": s, "t": Clock.world_now(), "f": found})
	if wlog.size() > D.WANDER.log:
		wlog.pop_front()


## One hour of free time for everyone: small finds, meetings and a little cheer.
static func wander_hour() -> void:
	var S := St.S
	const FOUND := 1
	for c in free_champs():
		_leisure_of(c)  # always sets c.idle
		c.idle.h -= 1
		if c.idle.h <= 0:
			c.erase("idle")
	for k in _open_spots():
		if k == "wander":
			continue
		var L: Dictionary = D.LEISURE.spots[k]
		var here := at_spot(k)
		for c in here:
			_cheer(c, L.get("cheer", 0.0))
		if L.has("bond"):
			Rel.bond_pairs(here, L.bond)
	var ws := wanderers()
	S.get_or_add("wlog", [])
	var W: Dictionary = D.WANDER
	for c in ws:
		var cu: float = W.curious if c.get("pers", "") == "Curious" else 1.0
		_cheer(c, W.cheer)
		if Dice.rand() < W.find * cu:
			var r: String = Dice.pick(W.res)
			var v: float = W.amt[0] + Dice.rnd(W.amt[1] - W.amt[0] + 1)
			S.res[r] = S.res.get(r, 0.0) + v
			var spot: String = Dice.pick(W.spots)
			_log(c, D.RESI[r], Words.t(
				"wander.found", {"n": v, "what": D.RESN[r].to_lower(), "spot": spot}), FOUND)
		elif Dice.rand() < W.item * cu:
			var it: Variant = Inv.new_consumable()
			if it == null:
				continue
			Inv.stash_add(it)
			var spot: String = Dice.pick(W.spots)
			var what: Dictionary = D.CONSUMABLE[it.k]
			_log(c, what.e, Words.t(
				"wander.foundItem", {"what": what.n.to_lower(), "spot": spot}), FOUND)
	for i in ws.size():
		for j in range(i + 1, ws.size()):
			if Dice.rand() >= W.meet:
				continue
			var a: Dictionary = ws[i]
			var b: Dictionary = ws[j]
			Rel.bond_pairs([a, b], W.bond)
			var cl := Rel.clash(a, b)
			_log(a, "⚡" if cl else "💬", Words.t(
				"wander.argued" if cl else "wander.chatted", {"name": b.name}), 0)
