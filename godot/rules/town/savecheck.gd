extends RefCounted
## Whether a save is sound (js/savecheck.js): the parts the game reads as it starts. It never stops
## on a value of the wrong kind; it only says no.

const OldMana := preload("res://rules/town/oldmana.gd")
const J = preload("js.gd")
const D = preload("data.gd")


static func _list(v: Variant, valid: Callable) -> bool:
	return v is Array and v.all(valid)


static func _name(v: Variant) -> bool:
	return v is String


static func _money(v: Variant) -> bool:
	return J.is_num(v) and v >= 0


static func _level(v: Variant, most: int) -> bool:
	return J.is_whole(v) and v >= 1 and v <= most


static func _opt(d: Dictionary, k: String, valid: Callable) -> bool:
	return d.get(k) == null or valid.call(d[k])


static func _names(v: Variant) -> bool:
	return _list(v, _name)


static func item(v: Variant) -> bool:
	return (
		v is Dictionary
		and v.get("k") is String
		and _opt(v, "saga", func(s): return (
			s is Dictionary and _names(s.get("bearers")) and J.is_whole(s.get("victories")))))


static func _slot(v: Variant) -> bool:
	return v == null or item(v)


static func _last_day(v: Variant) -> bool:
	return v is Dictionary and J.is_num(v.get("at")) and ["told", "hours"].all(
		func(k): return _opt(v, k, J.is_num))


static func _memory(m: Variant) -> bool:
	if not m is Dictionary or not _opt(m, "who", _name):
		return false
	if m.get("kind") in ["win", "loss"]:
		return _level(m.get("floor"), 100)
	return m.get("kind") == "wait" or (
		m.get("kind") in ["meal", "grief", "rescue", "spar", "feast", "swore"] and _name(m.get("who")))


static func _life(v: Variant) -> bool:
	return (
		v is Dictionary
		and ["training", "coin", "trust"].all(func(k): return J.is_num(v.get(k)))
		and _opt(v, "quest", func(q): return (
			q is Dictionary and _name(q.get("goal")) and _name(q.get("kind")))))


static func champion(c: Variant) -> bool:
	return (
		c is Dictionary
		and _name(c.get("name"))
		and _opt(c, "life", _life)
		and _opt(c, "missedRuns", func(n): return _level(n, 3))
		and _opt(c, "restUntil", J.is_num)
		and _opt(c, "hurtUntil", J.is_num)
		and _opt(c, "tax", _last_day)
		and _opt(c, "jail", func(j): return (
			j is Dictionary and J.is_num(j.get("at")) and _money(j.get("debt"))))
		and _opt(c, "owes", _money)
		and _opt(c, "memories", func(l): return _list(l, _memory) and l.size() <= 6)
		and c.get("role") is String
		and D.BASE.has(c.role)
		and _level(c.get("star"), D.STAR.size() - 1)
		and J.is_whole(c.get("tier"))
		and c.tier >= 0
		and c.tier < D.MULT.size()
		and _opt(c, "inv", func(l): return _list(l, _slot))
		and _opt(c, "eq", func(e): return e is Dictionary and _list(e.values(), _slot))
		and _opt(c, "path", func(p): return p is Dictionary and _name(p.get("id")) and _names(p.get("slots")) and _opt(p, "mastery", _name))
		and ["heals", "dskills", "sskills", "tskills", "wish"].all(func(k): return _opt(c, k, _names)))


static func _brewing(b: Variant) -> bool:
	return (
		b is Dictionary
		and b.get("k") is String
		# (Version 5 takes mana potions out of an order: oldmana.gd. Until then one may still stand in a kept town.)
		and (D.POTION.has(b.k) or OldMana.MANA_POTIONS.has(b.k))
		and _level(b.get("n"), D.BREW.most)
		and _money(b.get("h"))
		and b.get("paid") is Dictionary
		and _list(b.paid.values(), _money))


static func _plot(p: Variant) -> bool:
	return p == null or (
		p is Dictionary
		and p.get("k") is String
		and D.BLD.has(p.k)
		and _level(p.get("l"), 10)
		and _opt(p, "w", _names)
		and _opt(p, "brew", _brewing))


static func _journal(j: Variant) -> bool:
	return (
		j is Dictionary
		and J.is_num(j.get("rep"))
		and _names(j.get("decor"))
		and _list(j.get("news"), func(n): return (
			n is Dictionary and _name(n.get("line")) and J.is_whole(n.get("day")) and absf(n.day) < 100000000))
		and _list(j.get("honors"), func(h): return h is Dictionary and _name(h.get("name"))))


static func _quarter(q: Variant) -> bool:
	return q is Dictionary and _list(q.get("homes"), func(h): return (
		h == null or (h is Dictionary and _names(h.get("who")))))


static func _exact(v: Variant) -> bool:
	return J.is_whole(v) and absf(v) <= 9007199254740991.0


static func valid_town(s: Variant) -> bool:
	if not (
		s is Dictionary
		and J.is_whole(s.get("v"))
		and s.v >= 0
		and _opt(s, "mode", func(m): return m in ["normal", "hardcore"])
		and s.get("res") is Dictionary
		and _list(s.res.values(), J.is_num)
		and ["wood", "stone"].all(func(k): return s.res.has(k))
		and _opt(s, "journal", _journal)
		and _opt(s, "dayWins", func(w): return (
			w is Dictionary and _exact(w.get("day")) and _exact(w.get("n"))))
		and _opt(s, "market", func(m): return m is Dictionary and _list(m.values(), func(g): return (
			g is Dictionary and J.is_num(g.get("at")) and _money(g.get("level")) and g.level <= 1)))
		and _opt(s, "manaCrystals", _money)
		and _opt(s, "portal", func(p): return p is Dictionary and _money(p.get("held")))
		and _level(s.get("unlocked"), 100)
		and _list(s.get("champs"), champion)
		and _list(s.get("bench", []), champion)
		and _list(s.get("stash", []), item)
		and _list(s.get("plots", []), _plot)
		and _opt(s, "slain", func(l): return _list(l, func(d): return (
			d is Dictionary and _name(d.get("n")) and J.is_whole(d.get("L")))))
		and _opt(s, "trip", func(t): return t is Dictionary and _names(t.get("team")))
		and _opt(s, "tripReport", func(r): return r is Dictionary and ["home", "fallen", "gear", "notes"].all(
			func(k): return _names(r.get(k))) and _opt(r, "hurt", _names))
		and _opt(s, "lodge", func(l): return (
			l is Dictionary
			and _level(l.get("lv"), 5)
			and l.get("rooms") is Array
			and l.get("chefs") is Array))
		and _opt(s, "quarter", _quarter)
		and _opt(s, "def", func(d): return d is Dictionary and _list(d.get("guards"), func(g): return (
			g is Dictionary and _name(g.get("n")))))
		and _opt(s, "posts", func(l): return _list(l, func(p): return (
			p is Dictionary and _name(p.get("n")) and _name(p.get("at")))))
	):
		return false
	return (
		["used", "skins", "firstDone", "towns", "fallen", "evts", "wlog"].all(
			func(k): return _opt(s, k, func(v): return v is Array))
		and ["b", "seen", "rel", "relics", "ing", "mats", "decor", "furn"].all(
			func(k): return _opt(s, k, func(v): return v is Dictionary)))
