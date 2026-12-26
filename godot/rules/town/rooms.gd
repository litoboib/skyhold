extends RefCounted
## A building's room in numbers (js/interiorroom.js, js/interiorwalk.js, js/interiorbuild.js): the
## furniture in it, who is inside, the way round the furniture, and furnishing it. A room's key is a
## plot's number as text ("0"), "lodge" or "guard".

const D = preload("data.gd")
const J = preload("js.gd")
const St = preload("state.gd")
const Money = preload("money.gd")
const Wander = preload("wander.gd")
const Wild = preload("wildgate.gd")
const Words = preload("res://rules/core/text.gd")

const W := 360.0
const H := 480.0
const WALL := 100.0
const CELL := 20.0  ## a square of the grid people walk on


static func _plot(key: String) -> Variant:
	return St.S.plots[int(key)] if key.is_valid_int() else null


## A room's furniture: its built-in pieces, then those the player has placed ({ f, x, y } in S.decor),
## which have decor, the placed piece itself.
static func room_props(key: String) -> Array:
	var p: Variant = _plot(key)
	var out: Array = D.ROOMS[p.k if p != null else key].props.duplicate()
	for d in St.S.get("decor", {}).get(key, []):
		var F: Dictionary = D.FURNITURE[d.f]
		var q := F.duplicate()
		q.merge({
			"x": d.x, "y": d.y, "w": F.w * D.FURN_TILE, "h": F.h * D.FURN_TILE, "decor": d}, true)
		out.append(q)
	return out


## Who is inside a building right now, and what for: [{ c, r: "job", "cook" or "rest" }].
static func room_people(key: String) -> Array:
	var S := St.S
	var out := []
	var add := func(c: Variant, r: String) -> void:
		if c != null and not out.any(func(o): return is_same(o.c, c)):
			out.append({"c": c, "r": r})
	var p: Variant = _plot(key)
	var k: String = p.k if p != null else key
	if p != null and D.JOB.has(k):
		for n in p.get("w", []):
			add.call(St.champion(n), "job")
	var guards: Array = S.get("def", {}).get("guards", [])
	match k:
		"barracks":
			if not St.busy:
				for c in S.champs:
					if not Wild.is_out(c.name):
						add.call(c, "job")
		"watch":
			for g in guards:
				if g.get("pat", false):
					add.call(St.champion(g.n), "job")
		"guard":
			for g in guards:
				if not g.get("pat", false):
					add.call(St.champion(g.n), "job")
		"memorial":
			for c in St.all_c():
				if c.has("grief") and not St.busy and not Wild.is_out(c.name):
					add.call(c, "rest")
		"lodge":
			for n in S.get("lodge", {}).get("chefs", []):
				if n != null:
					add.call(St.champion(n), "cook")
			for c in Wander.at_spot("lodge"):
				add.call(c, "rest")
	return out


static func _solid(q: Dictionary) -> bool:
	return q.get("solid", true)


## Whether nobody can stand at [x, y].
static func blocked(props: Array, x: float, y: float) -> bool:
	if x < 14 or x > W - 14 or y < WALL or y > H - 8:
		return true
	return props.any(func(q): return (
		_solid(q)
		and x > q.x - 10
		and x < q.x + q.w + 10
		and y > q.y - 8
		and y < q.y + q.h + 8))


## Where a champion stands to use a piece: just below it, or on it when it can be walked over.
static func spot(q: Dictionary) -> Array:
	var x: float = q.x + q.w / 2
	return [x, minf(H - 16, q.y + q.h + 16)] if _solid(q) else [x, q.y + q.h / 2]


## The way from a to b round the furniture: a list of points to walk through, empty when there is none.
static func path(props: Array, a: Array, b: Array) -> Array:
	var cw := int(W / CELL)
	var ch := int(H / CELL)
	var cell := func(p: Array) -> Vector2i:
		return Vector2i(
			clampi(floori(p[0] / CELL), 0, cw - 1), clampi(floori(p[1] / CELL), 0, ch - 1))
	var free := func(c: Vector2i) -> bool:
		return not blocked(props, c.x * CELL + CELL / 2, c.y * CELL + CELL / 2)
	var from: Vector2i = cell.call(a)
	var to: Vector2i = cell.call(b)
	if not free.call(to):
		# To the nearest free cell instead.
		var best := Vector2i(-1, -1)
		for r in range(1, 6):
			for di in range(-r, r + 1):
				for dj in range(-r, r + 1):
					var c := to + Vector2i(di, dj)
					if best.x < 0 and free.call(c) and c.x >= 0 and c.y >= 0:
						best = c
			if best.x >= 0:
				break
		if best.x < 0:
			return []
		to = best
	var prev := {from: null}
	var line := [from]
	var n := 0
	while n < line.size():
		var at: Vector2i = line[n]
		n += 1
		if at == to:
			break
		for d: Vector2i in [
			Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1),
			Vector2i(1, 1), Vector2i(1, -1), Vector2i(-1, 1), Vector2i(-1, -1)
		]:
			var c := at + d
			if c.x < 0 or c.y < 0 or c.x >= cw or c.y >= ch or prev.has(c) or not free.call(c):
				continue
			# (No corner cutting.)
			if d.x and d.y and not (
				free.call(at + Vector2i(d.x, 0)) and free.call(at + Vector2i(0, d.y))):
				continue
			prev[c] = at
			line.append(c)
	if not prev.has(to):
		return []
	var out := []
	var at: Variant = to
	while at != null:
		out.push_front([at.x * CELL + CELL / 2, at.y * CELL + CELL / 2])
		at = prev[at]
	out.pop_front()
	if out.size() and not blocked(props, b[0], b[1]):
		out[-1] = b
	return out


# ---------- furnishing ----------

static func furniture_owned(f: String) -> float:
	return St.S.get("furn", {}).get(f, 0)


## Why furniture f cannot stand at [x, y] (its corner) in a room, or "". skip: the piece being moved.
static func fit_why(key: String, f: String, x: float, y: float, skip: Variant = null) -> String:
	var F: Dictionary = D.FURNITURE[f]
	var w: float = F.w * D.FURN_TILE
	var h: float = F.h * D.FURN_TILE
	if x < 0 or x + w > W or y < WALL or y + h > H - 40:
		return Words.t("in.out")
	if x < W / 2 + 40 and x + w > W / 2 - 40 and y + h > H - 80:
		return Words.t("in.door")
	for q in room_props(key):
		if (
			not (skip != null and q.has("decor") and is_same(q.decor, skip))
			and x < q.x + q.w and x + w > q.x and y < q.y + q.h and y + h > q.y
		):
			return Words.t("in.taken")
	return ""


## Whether everyone can still reach every piece of built-in furniture from the door.
static func room_open(key: String) -> bool:
	var props := room_props(key)
	var door := [W / 2, H - 30]
	return props.all(func(q):
		if q.has("decor") or not (q.get("act") or q.get("job") or q.get("rest") or q.get("cook")):
			return true
		var s := spot(q)
		return (
			sqrt((s[0] - door[0]) ** 2 + (s[1] - door[1]) ** 2) < CELL
			or path(props, door, s).size() > 0))


# The square of the grid a piece's corner goes to when its middle is put down at [x, y].
static func _corner(f: String, x: float, y: float) -> Array:
	var T: float = D.FURN_TILE
	var F: Dictionary = D.FURNITURE[f]
	return [
		J.rounded((x - F.w * T / 2) / T) * T,
		WALL + J.rounded((y - F.h * T / 2 - WALL) / T) * T,
	]


## A new piece of furniture f in a room, its middle at [x, y]: out of storage, or bought. Gives why not,
## or "".
static func furnish(key: String, f: String, x: float, y: float) -> String:
	var S := St.S
	var at := _corner(f, x, y)
	var why := fit_why(key, f, at[0], at[1])
	if why:
		return why
	var cost: Dictionary = D.FURNITURE[f].cost
	if not furniture_owned(f) and not St.afford(cost):
		return Words.t("in.short")
	var list: Array = S.get_or_add("decor", {}).get_or_add(key, [])
	list.append({"f": f, "x": at[0], "y": at[1]})
	if not room_open(key):
		list.pop_back()
		return Words.t("in.block")
	S.get_or_add("furn", {})
	if furniture_owned(f):
		S.furn[f] -= 1
	else:
		Money.spend(cost)
	St.save()
	return ""


## The placed piece d of a room goes to [x, y]. Gives why not, or "".
static func move_piece(key: String, d: Dictionary, x: float, y: float) -> String:
	var at := _corner(d.f, x, y)
	var why := fit_why(key, d.f, at[0], at[1], d)
	if why:
		return why
	var old := [d.x, d.y]
	d.x = at[0]
	d.y = at[1]
	if not room_open(key):
		d.x = old[0]
		d.y = old[1]
		return Words.t("in.block")
	St.save()
	return ""


## The placed piece d goes into storage.
static func store_piece(key: String, d: Dictionary) -> void:
	St.S.decor[key] = J.without(St.S.decor[key], [d])
	var furn: Dictionary = St.S.get_or_add("furn", {})
	furn[d.f] = furn.get(d.f, 0.0) + 1
	St.save()
