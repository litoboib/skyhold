## Bonds, rivalries, memories and grief between champions (js/relationships.js).
extends RefCounted

const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Text := preload("res://rules/core/text.gd")
const Clock := preload("res://rules/core/clock.gd")


static func rk(a: String, b: String) -> String:
	return a + "|" + b if a < b else b + "|" + a


## How two champions stand: -100 (rivals) to 100 (the best of friends).
static func rel_v(a: String, b: String) -> float:
	var rel: Variant = State.S.get("rel")
	return rel.get(rk(a, b), 0.0) if rel else 0.0


static func _num(c: Dictionary, key: String, or_else: float) -> float:
	return or_else if c.get(key) == null else c[key]


## A champion remembers an event {kind, who?, floor?}: the last six.
static func remember(c: Dictionary, event: Dictionary) -> void:
	var trip := ["win", "loss", "wait"]
	var kept := [event]
	for m: Dictionary in c.memories if c.get("memories") else []:
		if event.kind == "win" or event.kind == "loss":
			if trip.has(m.kind):
				continue
		elif m.kind == event.kind and m.get("who") == event.get("who"):
			continue
		kept.append(m)
	c.memories = kept.slice(0, 6)


static func recall(event: Dictionary) -> String:
	return Text.t("soc.recall." + event.kind, {name = event.get("who", ""), level = event.get("floor", "undefined")})


static func rel_add(a: String, b: String, v: float) -> void:
	if a == b:
		return
	var rel: Dictionary = State.have(State.S, "rel", {})
	var k := rk(a, b)
	rel[k] = clampf(rel.get(k, 0.0) + v, -100, 100)


static func rel_lab(v: float) -> Dictionary:
	if v >= 60:
		return {e = "💞", n = Text.t("rel.best")}
	if v >= 30:
		return {e = "🤝", n = Text.t("rel.friends")}
	if v <= -30:
		return {e = "⚡", n = Text.t("rel.rivals")}
	return {e = "🙂", n = Text.t("rel.known")}


static func clash(a: Dictionary, b: Dictionary) -> bool:
	var C: Dictionary = Tables.of("life").CLASH
	return C.get(a.get("pers"), []).has(b.get("pers")) or C.get(b.get("pers"), []).has(a.get("pers"))


static func bond_pairs(l: Array, v: float) -> void:
	for i in l.size():
		for j in range(i + 1, l.size()):
			var a: Dictionary = l[i]
			var b: Dictionary = l[j]
			rel_add(
				a.name, b.name,
				-absf(v) * 0.6 if clash(a, b) else (v * (_num(a, "soc", 50) + _num(b, "soc", 50))) / 100.0
			)


static func _by_names(names: Array) -> Array:
	var got := []
	var all := State.all_c()
	for n: Variant in names:
		for c: Dictionary in all:
			if n and c.name == n:
				got.append(c)
				break
	return got


static func rel_hour() -> void:
	var S := State.S
	var L: Variant = S.get("lodge")
	if L:
		for w in int(L.lv):
			bond_pairs(_by_names(L.rooms.slice(w * 5, w * 5 + 5)), 0.4)
		bond_pairs(_by_names(L.chefs), 0.4)
	for p: Variant in S.plots:
		if p and p.get("w"):
			bond_pairs(_by_names(p.w), 0.4)
	if S.get("def"):
		bond_pairs(_by_names(S.def.guards.map(func(x: Dictionary) -> String: return x.n)), 0.4)


static func grief_hour() -> void:
	var memorial: float = State.S.b.get("memorial", 0.0) if State.S.get("b") else 0.0
	var r := 1.0 + (1.0 + 0.5 * (memorial - 1.0) if memorial else 0.0)
	for c: Dictionary in State.all_c():
		if not c.get("grief"):
			continue
		c.grief.h -= r
		if memorial:
			c.rs = minf(100, _num(c, "rs", 50) + 1)
		if c.grief.h <= 0:
			c.erase("grief")


# Whether champion c is in bed after a fall (rules/battle/hurt.gd: is_hurt).
static func _hurt(c: Dictionary) -> bool:
	var until: Variant = c.get("hurtUntil")
	return until != null and until > Clock.world_now()


static func bf_events() -> void:
	var S := State.S
	var al := State.all_c().filter(func(c: Dictionary) -> bool: return not c.get("jail"))
	var away: Array = S.trip.team if S.get("trip") else []
	for i in al.size():
		for j in range(i + 1, al.size()):
			var a: Dictionary = al[i]
			var b: Dictionary = al[j]
			# (Out in the Mist and at home, they do not meet.)
			if away.has(a.name) != away.has(b.name):
				continue
			if rel_v(a.name, b.name) < 60 or Dice.rand() >= 0.02:
				continue
			var k := Dice.rnd(3)
			# (Whoever lies hurt in bed, in a Normal town, has company there, but no sword in hand.)
			if k == 1 and (_hurt(a) or _hurt(b)):
				continue
			var txt := ""
			if k == 0:
				a.hap = minf(100, _num(a, "hap", 50) + 10)
				b.hap = minf(100, _num(b, "hap", 50) + 10)
				txt = Text.t("rel.meal", {a = a.name, b = b.name})
			elif k == 1:
				rel_add(a.name, b.name, 10)
				txt = Text.t("rel.spar", {a = a.name, b = b.name})
			else:
				a.rs = minf(100, _num(a, "rs", 50) + 8)
				b.rs = minf(100, _num(b, "rs", 50) + 8)
				txt = Text.t("rel.swore", {a = a.name, b = b.name})
			var kind: String = ["feast", "spar", "swore"][k]
			remember(a, {kind = kind, who = b.name})
			remember(b, {kind = kind, who = a.name})
			var evts: Array = State.have(S, "evts", [])
			evts.append({t = Clock.world_now(), a = a.name, b = b.name, txt = txt})
			S.evts = evts.slice(-30)
			S.evNew = txt


## Forgets the bonds of those who are no more.
static func rel_fix() -> void:
	var names := {}
	for c: Dictionary in State.all_c():
		names[c.name] = true
	var rel: Dictionary = State.S.rel if State.S.get("rel") else {}
	for k: String in rel.keys():
		var two := k.split("|")
		if two.size() < 2 or not names.has(two[0]) or not names.has(two[1]):
			rel.erase(k)


## The friends of dn, who died, grieve (f: how hard). Gives what to tell the player.
static func grief_for(dn: String, f: float) -> Array:
	var out := []
	# (Once buried, only the grave still says whom they were married to.)
	var mates := []
	for grave: Dictionary in State.S.get("fallen", []):
		if grave.n == dn and grave.get("who") and grave.who.get("married"):
			mates.append(grave.who.get("partner"))
	for c: Dictionary in State.all_c():
		if c.name == dn:
			continue
		var v := rel_v(c.name, dn)
		if v < 30:
			continue
		var big := v >= 60
		var life: Dictionary = c.life if c.get("life") else {}
		var wed: bool = life.get("married", false) and life.get("partner") == dn or mates.has(c.name)
		c.hap = maxf(0, _num(c, "hap", 50) - (20 if big else 10) * f)
		c.rs = maxf(0, _num(c, "rs", 50) - (15 if big else 8) * f)
		remember(c, {kind = "grief", who = dn})
		c.grief = {n = dn, h = maxf(c.grief.h if c.get("grief") else 0.0, 48.0 if big else 24.0)}
		out.append(
			Text.t("rel.griefWed" if wed else "rel.griefBest" if big else "rel.grief", {name = c.name, dead = dn})
		)
	return out


## What a party's bonds do to c's health and attack: times 0.85 to 1.15.
static func bond_mul(c: Dictionary, party: Array) -> float:
	var b := 0.0
	for o: Dictionary in party:
		if is_same(o, c):
			continue
		var v := rel_v(c.name, o.name)
		b += 0.05 if v >= 60 else 0.03 if v >= 30 else -0.03 if v <= -30 else 0.0
	return 1.0 + clampf(b, -0.15, 0.15)
