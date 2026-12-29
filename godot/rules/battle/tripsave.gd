## The trip into the Mist as it lies in the save (js/mistpack.js and js/mistrecovery.js): written in the same go as the
## town's own things. Everybody and everything that is known from several sides (a target, whoever angered a monster) is
## written once and comes back as one. (Godot's own form: a trip saved by today's game cannot be read here, nor the other
## way round.) trip_fits and mend_trip say whether the trip in a save can go on.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
## What only a screen needs of a battle, and what is made again from the map.
const PASSING := ["fx", "txt", "sel", "packing", "hot", "grid", "dcell", "cell", "cols", "rows", "walled", "w", "h", "halls", "shut", "stop", "carried", "noisy"]

static var _last := 0.0
static var _fought := false
## on: a picture of the battle is being made. owed: a save waits for its end.
static var picture := {on = false, owed = false}


static func began(at := 0.0) -> void:
	_last = at


## The save is about to be written.
static func prepare(r: F.Battle) -> void:
	if r:
		State.S.mistRun = pack(r)
		_last = r.t
	else:
		State.S.erase("mistRun")


## Every couple of seconds in a fight, and as one begins, so closing the game takes back little of it; a death is saved at
## once (trip.gd). A calm party is saved less often. While a picture is being made it is only asked for (picture.owed),
## and the battle's screen sees to it as soon as the picture is done (save_owed).
static func step(r: F.Battle) -> void:
	if not r:
		return
	var fight := r.awake()
	if (fight and not _fought) or r.t - _last >= (Tables.TRIP.save.fight if fight else Tables.TRIP.save.calm):
		if picture.on:
			picture.owed = true
		else:
			State.save()
	_fought = fight


## Whether a save waits for the picture's end; it is the caller's to make now.
static func save_owed() -> bool:
	var owed: bool = picture.owed
	picture.on = false
	picture.owed = false
	return owed


## What a battle, a body or a fog is made of.
class Shape:
	extends RefCounted
	static var _fields := {}  # {"Body": {field: its first value}}
	static var _rows := {}  # {"Body": the same as lists: [names, first values, names as text]}

	static func make(kind: String) -> RefCounted:
		return F.Battle.new() if kind == "Battle" else F.Body.new() if kind == "Body" else F.Fog.new()

	static func fresh(kind: String) -> Dictionary:
		if not _fields.has(kind):
			var one := make(kind)
			var got := {}
			for p: Dictionary in one.get_property_list():
				if p.usage & PROPERTY_USAGE_SCRIPT_VARIABLE and not (kind == "Battle" and PASSING.has(p.name)):
					got[p.name] = one.get(p.name)
			_fields[kind] = got
		return _fields[kind]

	static func rows(kind: String) -> Array:
		if not _rows.has(kind):
			var first := fresh(kind)
			# (As StringName: Godot finds a field by one much quicker.)
			_rows[kind] = [first.keys().map(func(k: String) -> StringName: return StringName(k)), first.values(), first.keys()]
		return _rows[kind]


# ---------- does the trip fit the town? ----------
static func _number(v: Variant) -> bool:
	return (v is float or v is int) and is_finite(v)


static func _at(o: Variant) -> bool:
	return o is F.Body and _number(o.x) and _number(o.y) and _number(o.hp)


## The trip in a save, or null when it cannot carry on: missing or damaged. Whoever gets it clears it.
static func _whole(s: Dictionary) -> F.Battle:
	if not _sound(s.get("mistRun"), {}):
		return null
	var got: Variant = unpack(s.mistRun)
	var r: F.Battle = got if got is F.Battle else null
	if not r:
		return null
	var sound: bool = (
		_number(r.t) and r.mist is Dictionary and r.map and r.gobs.all(_at) and r.units and r.units.all(_at)
		and r.units.all(func(u: F.Body) -> bool: return champion_ok.call(u.c) and u.name == u.c.get("name"))
	)
	if not sound:
		r.clear()
		return null
	return r


## Whether data v has the form that pack() gives it; seen: the numbers given so far.
static func _sound(v: Variant, seen: Dictionary) -> bool:
	if not v is Dictionary:
		return v == null or v is bool or v is String or _number(v)
	if v.has("ref"):
		return _number(v.ref) and seen.has(int(v.ref))
	if v.has("num"):
		return v.num is String
	if v.has("bytes"):
		return v.bytes is String
	if not _number(v.get("id")):
		return false
	seen[int(v.id)] = true
	var pair := func(p: Variant) -> bool:
		return p is Array and p.size() == 2 and _sound(p[0], seen) and _sound(p[1], seen)
	if v.get("list") is Array:
		return v.list.all(func(x: Variant) -> bool: return _sound(x, seen))
	if v.has("keys"):
		if not v.keys is Array or not v.get("vals") is Array or v.keys.size() != v.vals.size():
			return false
		if v.has("of"):
			if not ["Battle", "Body", "Fog"].has(v.of):
				return false
			var known := Shape.fresh(v.of)
			if not v.keys.all(func(k: Variant) -> bool: return known.has(k)):
				return false
		var fine := func(x: Variant) -> bool: return _sound(x, seen)
		return v.keys.all(fine) and v.vals.all(fine)
	# (From here on: trips saved on 26 December 2026 and before, in pairs.)
	if v.get("pairs") is Array:
		return v.pairs.all(pair)
	if not ["Battle", "Body", "Fog"].has(v.get("of")) or not v.get("has") is Array or not v.has.all(pair):
		return false
	var fields := Shape.fresh(v.of)
	return v.has.all(func(p: Array) -> bool: return fields.has(p[0]))


## Whether a champion is one the game can go on with (the town's own judgment: jointown.gd).
static var champion_ok := func(c: Variant) -> bool: return c is Dictionary and c.get("name") is String


## Who is alive on the trip but nowhere in the town, neither living nor among its dead.
static func _lost(s: Dictionary, r: F.Battle) -> Array:
	var home: Array = s.champs + s.get("bench", [])
	return r.units.filter(func(u: F.Body) -> bool:
		if u.dead or home.any(func(c: Dictionary) -> bool: return c.name == u.name):
			return false
		if s.get("slain", []).any(func(d: Dictionary) -> bool: return d.n == u.name):
			return false
		# (A name may come back: the number tells who is meant, where both have one.)
		return not s.get("fallen", []).any(func(f: Dictionary) -> bool:
			var id: Variant = f.who.get("id") if f.get("who") else null
			return f.n == u.name and (not id or not u.c.get("id") or id == u.c.id)
		)
	)


## Whether a save's trip, if there is one, is whole and its party is this town's.
static func trip_fits(s: Dictionary) -> bool:
	if not s.get("trip") and not s.get("mistRun"):
		return true
	var r := _whole(s)
	if not r:
		return false
	var out := r.units.map(func(u: F.Body) -> String: return u.name)
	var fits: bool = not _lost(s, r) and (
		not s.get("trip") or s.trip.team.all(func(n: String) -> bool: return out.has(n))
	)
	r.clear()
	return fits


## The same for a town with no better copy. Whoever is missing from it alone comes back as they are on the trip (before
## the death notes are read: those still count). A trip that cannot carry on is over, with nothing for it, and nobody
## dies of that.
static func mend_trip(s: Dictionary) -> void:
	var r := _whole(s)
	if not r:
		s.erase("trip")
		s.erase("mistRun")
		return
	for u: F.Body in _lost(s, r):
		var c := u.c.duplicate(true)
		if s.champs.size() < Tables.PARTY_MAX:
			s.champs.append(c)
		else:
			s.bench = s.get("bench", []) + [c]
	r.clear()


## The battle as plain data.
static func pack(r: F.Battle) -> Variant:
	return Packer.new().put(r)


## (A save is made every couple of seconds in a fight: this must be quick. Names and values are copied as whole lists, and
## only what is not plain in them is looked at. Lists, not tables: the order must last, and some ways of writing a table to a
## file sort its names.)
class Packer:
	extends RefCounted
	var _ids := {}  # {a body: its number, or the look of a list or table: [[it, its number], ...]}
	var _n := 0

	func put(v: Variant) -> Variant:
		match typeof(v):
			TYPE_ARRAY, TYPE_DICTIONARY:
				return _many(v)
			TYPE_OBJECT:
				return _body(v)
			TYPE_FLOAT:
				return v if is_finite(v) else {num = str(v)}
			TYPE_STRING_NAME:
				return str(v)
			TYPE_PACKED_BYTE_ARRAY:
				return {bytes = Marshalls.raw_to_base64(v)}
			TYPE_PACKED_INT32_ARRAY, TYPE_PACKED_FLOAT64_ARRAY:
				_n += 1
				return {id = _n, list = Array(v)}
			TYPE_CALLABLE:
				return null
		return v

	func _body(v: Variant) -> Variant:
		if v == null:
			return null
		if _ids.has(v):
			return {ref = _ids[v]}
		_n += 1
		var id := _n
		_ids[v] = id
		var kind := "Battle" if v is F.Battle else "Body" if v is F.Body else "Fog"
		var rows := Shape.rows(kind)
		var first: Array = rows[1]
		var names: Array = rows[2]
		var keys := []
		var vals := []
		var it: Object = v
		var i := -1
		for field: StringName in rows[0]:
			i += 1
			var now: Variant = it.get(field)
			# (What is as it was at first need not be said. A list or a table is, unless it is empty: it may be shared.)
			if is_same(now, first[i]):
				continue
			var sort := typeof(now)
			if sort <= TYPE_STRING and (sort != TYPE_FLOAT or is_finite(now)):
				keys.append(names[i])
				vals.append(now)
			elif sort < TYPE_DICTIONARY or now:
				keys.append(names[i])
				vals.append(put(now))
		return {id = id, of = kind, keys = keys, vals = vals}

	func _many(v: Variant) -> Variant:
		var look := hash(v)
		if _ids.has(look):
			for one: Array in _ids[look]:
				if is_same(one[0], v):
					return {ref = one[1]}
		else:
			_ids[look] = []
		_n += 1
		var id := _n
		_ids[look].append([v, id])
		if v is Array:
			var list := Array(v.duplicate(), TYPE_NIL, "", null)
			_plain(list)
			return {id = id, list = list}
		var keys: Array = v.keys()
		var vals: Array = v.values()
		_plain(keys)
		_plain(vals)
		return {id = id, keys = keys, vals = vals}

	## What is not plain in this list (another list, a body, a number without end) is put in its place as data.
	func _plain(list: Array) -> void:
		var i := -1
		for one: Variant in list:
			i += 1
			var sort := typeof(one)
			if sort > TYPE_STRING or sort == TYPE_FLOAT and not is_finite(one):
				list[i] = put(one)


## The battle in such data, which may have been a text in between.
static func unpack(data: Variant) -> Variant:
	return Unpacker.new().take(data)


class Unpacker:
	extends RefCounted
	var _refs := {}

	func take(v: Variant) -> Variant:
		if not v is Dictionary:
			return v
		if v.has("ref"):
			return _refs[int(v.ref)]
		if v.has("num"):
			return NAN if v.num == "nan" else INF if v.num == "inf" else -INF
		if v.has("bytes"):
			return Marshalls.base64_to_raw(v.bytes)
		var id := int(v.id)
		if v.has("list"):
			var list := []
			_refs[id] = list
			for x: Variant in v.list:
				list.append(take(x))
			return list
		if v.has("keys"):
			var it: Variant = Shape.make(v.of) if v.has("of") else {}
			_refs[id] = it
			for i in v.keys.size():
				_give(it, take(v.keys[i]), take(v.vals[i]))
			return it
		if v.has("pairs"):
			var table := {}
			_refs[id] = table
			for x: Array in v.pairs:
				var k: Variant = take(x[0])
				table[k] = take(x[1])
			return table
		var one := Shape.make(v.of)
		_refs[id] = one
		for pair: Array in v.has:
			_give(one, pair[0], take(pair[1]))
		return one

	func _give(it: Variant, k: Variant, x: Variant) -> void:
		if it is Dictionary:
			it[k] = x
		elif x is Array and it.get(k) is Array[F.Body]:
			it.get(k).assign(x)
		else:
			it.set(k, x)
